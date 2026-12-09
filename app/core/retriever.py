"""纯 Python 零依赖本地检索引擎（供老师对话、主题蒸馏、整本书问答使用）。

核心能力：
1. 中英文混合分词（英文/数字保留完整词元，中文 1/2/3-gram，1-gram 降权、2/3-gram 主权）+ 停用词过滤；
2. 术语词典加权（命中老师术语表/观点库术语表的词元给予 2.5× 权重，且作为完整词元保留）；
3. 标准 BM25 (k1=1.2, b=0.75) 长度归一化打分；
4. 45s 窗口 / 30s 步长（15s 重叠滑窗）切片与召回后相邻重叠窗口智能合并去重；
5. 多轮对话查询权重衰减（如 [(当前问题, 1.0), (上一轮问题, 0.3)]）；
6. 按文件 (mtime_ns, size) 缓存滑窗，按语料签名缓存倒排表，单次检索 < 5ms。
"""
import math
import os
import re
import threading
from collections import Counter, OrderedDict

K1 = 1.2
B = 0.75
TERM_BOOST = 2.5
DEFAULT_WINDOW_SEC = 45.0
DEFAULT_STEP_SEC = 30.0

STOPWORDS_ZH = {
    '的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都', '一', '一个', '上', '也', '很', '到', '说', '要', '去',
    '你', '会', '着', '没有', '看', '好', '自己', '这', '那', '什么', '怎么', '为什么', '哪里', '哪个', '哪些', '多少',
    '吗', '呢', '吧', '啊', '呀', '哦', '嗯', '呃', '哈', '嘛', '啦', '呗', '的话', '其实', '然后', '所以', '但是',
    '就是', '这个', '那个', '这样', '那样', '这些', '那些', '可以', '可能', '应该', '因为', '如果', '虽然', '而且',
    '或者', '以及', '关于', '对于', '通过', '按照', '根据', '请问', '一下', '一些', '一点', '老师', '课程', '里面',
    '觉得', '认为', '讲过', '说过', '提到', '如何', '怎样',
}

STOPWORDS_EN = {
    'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'where', 'why', 'how', 'what', 'which',
    'who', 'whom', 'this', 'that', 'these', 'those', 'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being',
    'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'should', 'could', 'can', 'may', 'might', 'must',
    'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'into', 'about', 'it', 'its', 'they', 'them',
    'we', 'you', 'he', 'she', 'i', 'me', 'my', 'your', 'our', 'not', 'no', 'so', 'very', 'just',
}

_CHUNK_RE = re.compile(r'[\u4e00-\u9fff]+|[a-z0-9]+(?:[._-][a-z0-9]+)*')
_TERM_SPLIT_RE = re.compile(r'[,，、;；/|\r\n]+')

_lock = threading.RLock()
_window_cache = OrderedDict()  # (norm_path, mtime_ns, size, win_sec, step_sec) -> list[dict]
_index_cache = OrderedDict()   # cache_key -> BM25Index
_MAX_WIN_CACHE = 256
_MAX_IDX_CACHE = 64


def normalize_terms(terms) -> set:
    """将术语集合/列表/文本规范化为小写去空词集合（保留多词英文术语空格）。"""
    out = set()
    if not terms:
        return out
    if isinstance(terms, str):
        parts = _TERM_SPLIT_RE.split(terms)
    else:
        parts = terms
    for t in parts:
        raw = str(t or '').strip().lower()
        if not raw:
            continue
        s = re.sub(r'\s+', ' ', raw) if raw.isascii() else re.sub(r'\s+', '', raw)
        if len(s) >= 2:
            out.add(s)
    return out


def extract_mentor_terms(teacher_terms_text: str = '', atoms_md: str = '') -> set:
    """从老师术语表与观点库「老师的术语」表自动提取专有术语词典。"""
    terms = set()
    if teacher_terms_text:
        for line in re.split(r'[\r\n]+', teacher_terms_text):
            line = line.strip().strip('|').strip()
            if not line or line.startswith(('#', '//')):
                continue
            m = re.match(r'^.+?\s*(?:=>|->|→|＝>)\s*(?:!|！)?\s*(.+)$', line)
            if m:
                right = m.group(1).split('#', 1)[0].strip()
                if len(right) >= 2:
                    terms.add(right.lower())
            else:
                for w in re.split(r'[,，、;；]', line):
                    w = w.strip()
                    if 2 <= len(w) <= 30:
                        terms.add(w.lower())
    if atoms_md:
        for m in re.finditer(r'^\|\s*([^|\n]{2,30})\s*\|\s*[^|\n]+\|\s*S\d{2,3}[^|\n]*\|', atoms_md, re.M):
            w = m.group(1).strip()
            if w not in ('术语', '---') and not w.startswith('-'):
                terms.add(w.lower())
    return normalize_terms(terms)


def tokenize(text: str, *, terms=None, drop_stopwords: bool = True) -> Counter:
    """中英文混合分词并返回词元权重 Counter。

    - 英文/数字保留完整词元（权重 1.0）；
    - 中文生成 2-gram (1.0)、3-gram (0.9) 与降权 1-gram (0.25)；
    - 含中文的术语词典词元额外保留并作为完整词元参与检索。
    """
    counts = Counter()
    s = str(text or '').lower()
    if not s:
        return counts
    term_set = terms if isinstance(terms, set) else normalize_terms(terms)
    for m in _CHUNK_RE.finditer(s):
        tok = m.group(0)
        if tok[0].isascii():
            if drop_stopwords and tok in STOPWORDS_EN:
                continue
            if len(tok) == 1 and not tok.isdigit():
                continue
            counts[tok] += 1.0
            continue
        # 中文连续片段
        n = len(tok)
        if n == 1:
            if not (drop_stopwords and tok in STOPWORDS_ZH):
                counts[tok] += 0.25
            continue
        for i in range(n):
            ch = tok[i]
            if not (drop_stopwords and ch in STOPWORDS_ZH):
                counts[ch] += 0.25
            if i + 2 <= n:
                g2 = tok[i:i + 2]
                if not (drop_stopwords and g2 in STOPWORDS_ZH):
                    counts[g2] += 1.0
            if i + 3 <= n:
                g3 = tok[i:i + 3]
                if not (drop_stopwords and g3 in STOPWORDS_ZH):
                    counts[g3] += 0.9
    if term_set:
        compact = re.sub(r'\s+', '', s)
        for t in term_set:
            if t.isascii():
                # 纯英文/数字术语（含多词如 price action）用词边界精确匹配，防止短词 ma 误匹配 market
                pat = r'(?<![a-z0-9])' + r'\s+'.join(re.escape(w) for w in t.split()) + r'(?![a-z0-9])'
                c = len(re.findall(pat, s))
                if c:
                    counts[t] = max(counts[t], float(c))
            elif t in compact:
                c = compact.count(t)
                counts[t] = max(counts[t], float(c))
    return counts


class BM25Index:
    """轻量纯 Python BM25 倒排索引。"""

    def __init__(self, items, key_fn, terms=None, k1: float = K1, b: float = B):
        self.items = list(items or [])
        self.terms = normalize_terms(terms)
        self.k1 = float(k1)
        self.b = float(b)
        self.n = len(self.items)
        self.doc_lens = []
        self.postings = {}  # token -> [(doc_idx, tf)]
        self.idf = {}
        total_len = 0.0
        for idx, it in enumerate(self.items):
            tf = tokenize(key_fn(it), terms=self.terms)
            dl = sum(tf.values()) or 1.0
            self.doc_lens.append(dl)
            total_len += dl
            for tok, cnt in tf.items():
                self.postings.setdefault(tok, []).append((idx, cnt))
        self.avgdl = (total_len / self.n) if self.n else 1.0
        for tok, plist in self.postings.items():
            df = len(plist)
            self.idf[tok] = math.log(1.0 + (self.n - df + 0.5) / (df + 0.5))

    def search(self, query, k: int) -> list:
        """query 可以是字符串，或 [(text, weight), ...] 加权查询列表。"""
        if not self.n or k <= 0:
            return []
        q_weights = Counter()
        pairs = query if isinstance(query, (list, tuple)) else [(query, 1.0)]
        for part, w in pairs:
            if not part or not w:
                continue
            for tok, cnt in tokenize(part, terms=self.terms).items():
                scale = cnt if cnt <= 1.0 else (1.0 + 0.2 * (cnt - 1.0))
                q_weights[tok] += float(w) * scale
        if not q_weights:
            return []
        scores = {}
        k1, b, avgdl = self.k1, self.b, self.avgdl
        for tok, qw in q_weights.items():
            plist = self.postings.get(tok)
            if not plist:
                continue
            idf = self.idf[tok]
            boost = TERM_BOOST if tok in self.terms else 1.0
            for idx, tf in plist:
                dl = self.doc_lens[idx]
                denom = tf + k1 * (1.0 - b + b * (dl / avgdl))
                s = idf * ((tf * (k1 + 1.0)) / denom) * qw * boost
                scores[idx] = scores.get(idx, 0.0) + s
        if not scores:
            return []
        ranked = sorted(scores.items(), key=lambda kv: (-kv[1], kv[0]))
        return [self.items[idx] for idx, _ in ranked[:k]]


def _get_cached_index(cache_key, items, key_fn, terms):
    with _lock:
        idx = _index_cache.get(cache_key)
        if idx is not None and idx.n == len(items):
            _index_cache.move_to_end(cache_key)
            return idx
    idx = BM25Index(items, key_fn, terms=terms)
    with _lock:
        _index_cache[cache_key] = idx
        _index_cache.move_to_end(cache_key)
        while len(_index_cache) > _MAX_IDX_CACHE:
            _index_cache.popitem(last=False)
    return idx


def rank(query, items, key_fn, k: int, *, terms=None, cache_key=None) -> list:
    """统一排序入口，支持字符串或加权多轮查询 [(q, weight), ...]。"""
    items = list(items or [])
    if not items or k <= 0:
        return []
    if cache_key is not None:
        idx = _get_cached_index((cache_key, tuple(sorted(normalize_terms(terms)))), items, key_fn, terms)
    else:
        idx = BM25Index(items, key_fn, terms=terms)
    return idx.search(query, k)


def _join_seg_texts(parts: list) -> str:
    """拼接相邻字幕段，ASCII 字母数字边界自动补空格防英文单词粘连。"""
    out = ''
    for p in parts:
        s = str(p or '').strip()
        if not s:
            continue
        if out and ((out[-1].isascii() and (out[-1].isalnum() or out[-1] in ',.;:!?)]}')) and s[0].isascii() and s[0].isalnum()):
            out += ' ' + s
        else:
            out += s
    return out


def build_windows(sid: str, segments: list, window_sec: float = DEFAULT_WINDOW_SEC, step_sec: float = DEFAULT_STEP_SEC) -> list:
    """将字幕按 45s 窗口 / 30s 步长（15s 重叠滑窗）切片。"""
    segs = [s for s in (segments or []) if str(s.get('text') or '').strip()]
    if not segs:
        return []
    out = []
    n = len(segs)
    i = 0
    while i < n:
        w_start = float(segs[i].get('start') or 0.0)
        w_end = w_start
        parts = []
        seg_indices = []
        j = i
        while j < n:
            seg = segs[j]
            s_start = float(seg.get('start') or 0.0)
            s_end = float(seg.get('end') or s_start)
            if parts and s_end - w_start > window_sec:
                break
            parts.append(str(seg.get('text') or '').strip())
            seg_indices.append(j)
            w_end = max(w_end, s_end)
            j += 1
        if parts:
            out.append({
                'sid': sid,
                'start': w_start,
                'end': w_end,
                'text': _join_seg_texts(parts),
                '_segs': [(float(segs[idx].get('start') or 0.0), float(segs[idx].get('end') or 0.0), str(segs[idx].get('text') or '').strip()) for idx in seg_indices],
            })
        if j >= n:
            break
        target_next = w_start + step_sec
        nxt = i + 1
        while nxt < j and float(segs[nxt].get('start') or 0.0) < target_next:
            nxt += 1
        if nxt <= i:
            nxt = i + 1
        i = nxt
    return out


def cached_file_windows(sid: str, media_path: str, loader_fn, window_sec: float = DEFAULT_WINDOW_SEC, step_sec: float = DEFAULT_STEP_SEC) -> list:
    """按 sidecar 文件的 (mtime_ns, size) 缓存重叠滑窗结果。"""
    from . import doc as docs
    side = docs.stored_file(media_path)
    sig = None
    if side is not None:
        try:
            st = side.stat()
            sig = (os.path.normcase(os.path.abspath(str(side))), st.st_mtime_ns, st.st_size, float(window_sec), float(step_sec), sid)
        except OSError:
            sig = None
    if sig is not None:
        with _lock:
            cached = _window_cache.get(sig)
            if cached is not None:
                _window_cache.move_to_end(sig)
                return cached
    d = loader_fn(media_path) or {}
    wins = build_windows(sid, d.get('segments') or [], window_sec=window_sec, step_sec=step_sec)
    if sig is not None:
        with _lock:
            _window_cache[sig] = wins
            _window_cache.move_to_end(sig)
            while len(_window_cache) > _MAX_WIN_CACHE:
                _window_cache.popitem(last=False)
    return wins


def merge_windows(wins: list) -> list:
    """对召回的同一课程相邻重叠窗口做智能合并去重，避免重复文本占满上下文。"""
    if not wins:
        return []
    ordered = sorted(wins, key=lambda w: (str(w.get('sid') or ''), float(w.get('start') or 0.0), float(w.get('end') or 0.0)))
    merged = []
    for w in ordered:
        if not merged or merged[-1]['sid'] != w['sid'] or float(w['start']) > float(merged[-1]['end']) + 1.0:
            merged.append(dict(w, _segs=list(w.get('_segs') or [])))
            continue
        prev = merged[-1]
        prev_segs = prev.get('_segs') or []
        cur_segs = w.get('_segs') or []
        if prev_segs and cur_segs:
            seen = {(round(s[0], 2), s[2]) for s in prev_segs}
            combined = list(prev_segs)
            for s in cur_segs:
                key = (round(s[0], 2), s[2])
                if key not in seen:
                    seen.add(key)
                    combined.append(s)
            combined.sort(key=lambda s: s[0])
            prev['_segs'] = combined
            prev['end'] = max(float(prev['end']), float(w['end']))
            prev['text'] = _join_seg_texts([s[2] for s in combined])
        else:
            prev['end'] = max(float(prev['end']), float(w['end']))
            if w['text'] not in prev['text']:
                prev['text'] = prev['text'] + ' ' + w['text']
    out = []
    for w in merged:
        item = {k: v for k, v in w.items() if k != '_segs'}
        out.append(item)
    return out


def clear_caches() -> None:
    with _lock:
        _window_cache.clear()
        _index_cache.clear()
