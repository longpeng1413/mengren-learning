"""工业级中文数字 ITN、多点版本号规范化与安全标点归一化（移植自猛人输入法 v0.6.10 / v0.6.11）。

四重防误杀：
1. 老师术语表 / 显式热词锁定区间（金钟罩）全量跳过，保护「二反转」「归零轴」「三段结构」等专词；
2. 序数 `第一`~`第十` 保留中文，仅 `第十一` 及以上转阿拉伯数字；
3. 215 条成语/惯用语/星期/历史词/泛指词保护表 + 程度副词「十分」与非小数「一点」护栏；
4. 全部单/复合约数概数（`两三个`/`十五六万`/`三四五百块`/`数十万`）严格保持汉字，对已有阿拉伯数字严格幂等。
"""
from __future__ import annotations

import re

# ------------------------------------------------------------------ 词表 ----
TIME_LEADERS = (
    '凌晨', '早上', '早晨', '上午', '中午', '下午', '傍晚', '晚上', '夜里', '昨晚', '今晚', '明早', '明晚',
)

PRECISION_ASCII_UNITS = (
    'GHz', 'MHz', 'kHz', 'mAh', 'fps', 'GB', 'MB', 'KB', 'TB', 'PB', 'Hz', 'ms', 'us', 'ns', 'px',
    'dB', 'kW', 'km', 'cm', 'mm', 'ml', 'kg',
)

PRECISION_HAN_UNITS = (
    '人民币', '平方米', '立方米', '日均线', '日线', '美元', '欧元', '英镑', '日元', '港元',
    '毫秒', '微秒', '秒钟', '分钟', '小时', '千克', '公斤', '厘米', '毫米', '公里', '千米',
    '毫升', '平米', '千瓦', '点位', '元', '秒',
)

TENS_FRACTION_HAN_UNITS = (
    '人民币', '平方米', '立方米', '美元', '欧元', '英镑', '日元', '港元',
    '千克', '公斤', '厘米', '毫米', '公里', '千米', '毫升', '平米', '千瓦',
    '块钱', '元', '块', '倍', '米', '克', '斤', '吨', '升', '瓦',
)

NON_TIME_MEASURE_HAN_UNITS = (
    '人民币', '平方米', '立方米', '日均线', '日线', '美元', '欧元', '英镑', '日元', '港元',
    '千克', '公斤', '厘米', '毫米', '公里', '千米', '毫升', '平米', '千瓦', '点位',
    '块钱', '毛钱', '角钱', '分钱', '元', '块', '毛', '角', '倍', '万', '亿',
    '克', '斤', '吨', '米', '升', '度', '瓦', '页', '行', '条', '款', '项',
    '轮', '步', '档', '级', '帧', '核', '手', '股', '层', '楼', '岁',
)

SHIFEN_DEGREE_FOLLOWERS = (
    '重要', '关键', '明显', '清楚', '满意', '开心', '难得', '罕见', '危险', '严重', '简单', '方便',
    '顺畅', '好用', '稳定', '必要', '准确', '明确', '突出', '显著', '有效', '合理', '充分', '自然',
    '正常', '清晰', '丰富', '强烈', '高兴', '激动', '紧张', '担心', '遗憾', '抱歉', '感谢', '值得',
    '适合', '喜欢', '有趣', '优秀', '厉害', '出色', '复杂', '困难', '容易', '安全', '舒适', '划算',
)

GENERAL_HAN_UNITS = (
    '块钱', '毛钱', '角钱', '分钱', '块', '毛', '倍', '层', '楼', '岁', '天', '周', '年', '克',
    '斤', '吨', '米', '升', '度', '瓦', '页', '行', '条', '款', '项', '轮', '步', '档', '级', '帧',
    '核', '手', '股',
)

FIXED_PROTECTED_WORDS = (
    '一心一意', '三心二意', '七上八下', '一模一样', '不三不四', '十全十美', '万无一失', '千方百计',
    '九牛一毛', '独一无二', '一举两得', '五湖四海', '一五一十', '一清二楚', '七零八落', '三三两两',
    '七七八八', '半斤八两', '十拿九稳', '十有八九', '十万火急', '十万八千里', '千军万马', '成千上万',
    '千千万万', '百发百中', '百战百胜', '百里挑一', '百年好合', '一诺千金', '一呼百应', '千钧一发',
    '万众一心', '五颜六色', '四面八方', '九死一生', '三言两语', '三番五次', '五花八门', '五光十色',
    '六神无主', '七嘴八舌', '八面玲珑', '九霄云外', '十面埋伏', '二话不说', '一干二净', '一石二鸟',
    '一分为二', '一差二错', '一穷二白', '一日三餐', '一日千里', '一日游', '三长两短', '三天打鱼',
    '两天晒网', '两手准备', '两手抓', '两手空空', '两全其美', '两败俱伤', '两厢情愿', '两面三刀',
    '四分五裂', '四平八稳', '四通八达', '五体投地', '五谷丰登', '五脏六腑', '六亲不认', '七拼八凑',
    '七手八脚', '七颠八倒', '八仙过海', '九牛二虎', '十指连心', '百思不解', '百折不挠', '千变万化',
    '千差万别', '千篇一律', '千真万确', '千锤百炼', '千山万水', '万水千山', '万紫千红', '万事如意',
    '万象更新', '万不得已', '万万不能', '千万不要', '千万别', '梅开二度', '五四运动', '七七事变',
    '九一八', '一二九', '三轮车', '五角星', '五角大楼', '一点都不', '一点儿', '一点点', '好一点',
    '差一点', '快一点', '慢一点', '早一点', '晚一点', '多一点', '少一点', '高一点', '低一点',
    '大一点', '小一点', '近一点', '远一点', '有一点', '有点', '张三', '李四', '王五', '赵六',
    '归零', '清零', '零件', '零售', '零碎', '零星', '零散', '零头', '零钱', '零花钱', '零落',
    '凋零', '万一', '十分', '统一', '单一', '唯一', '二手', '三角', '四季', '四周', '五官', '五谷',
    '五行', '七夕', '八卦', '九泉', '百姓', '百科', '百合', '千里', '万岁', '八角', '四角', '三毛',
    '英语四六级', '四六级', '三天两头', '五十步笑百步', '三步并作两步', '一目十行', '五月天',
    '十一国庆节', '零元购', '两点一线', '三点一线', '一点一滴', '百八十', '千八百', '万八千',
    '海陆', '背负', '欺负', '辜负', '担负', '正负', '胜负', '抱负', '自负', '减负', '身负', '肩负',
    '大陆', '登陆', '陆地', '陆续', '着陆', '内陆', '陆军', '队伍', '退伍', '入伍', '落伍', '收拾',
    '拾起', '一般', '一下', '一起', '一样', '一些', '一直', '一定', '一会', '一边', '一面', '一块',
    '一旦', '一共', '一致', '一切',
)

_LOWER_DIGITS = {
    '〇': 0, '零': 0, '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9,
}
_UPPER_DIGITS = {
    '壹': 1, '贰': 2, '叁': 3, '肆': 4, '伍': 5, '陆': 6, '柒': 7, '捌': 8, '玖': 9,
}
_CN_UNITS = frozenset('十百千万亿拾佰仟萬億')
_UPPER_UNITS = frozenset('拾佰仟萬億')
_LOWER_UNITS = frozenset('十百千万亿')
_UPPER_CURRENCY = ('万元', '亿元', '元整', '角整', '分整', '角钱', '分钱', '元', '圆')
_APPROX_PAIRS = frozenset({
    ('一', '两'), ('一', '二'), ('二', '三'), ('两', '三'), ('三', '四'),
    ('三', '五'), ('四', '五'), ('五', '六'), ('六', '七'), ('七', '八'), ('八', '九'),
})
_YI_PHRASE_FOLLOW = frozenset('直下般起天年个点步次切致共旦边面会些样定块同路秒分小百千万亿')
_NON_DECIMAL_FOLLOW = frozenset('天页分秒小次个步线滴句遍轮条项段篇年月周人下起直般样些定会边面块旦共致切')
_NON_DECIMAL_DEMO = ('关键', '核心', '重要', '最后', '以下', '以上', '上述', '下面', '前面', '后面')
_YIDIAN_PREV_BAD = frozenset('好差快慢早晚多少高低大小近远有这那每某哪第')
_JAN_PREV_WORDS = ('今年', '明年', '去年', '前年', '后年')
_MERGEABLE_PUNCT = frozenset('，、,。？！；.?!;')
_LEADING_ORPHAN_PUNCT = frozenset('，。、,')
_HAN_RE = re.compile(r'[\u3400-\u4dbf\u4e00-\u9fff]')


# -------------------------------------------------------------- 标点归一化 ----
def _punct_strength(c: str) -> int:
    if c in '？?！!':
        return 3
    if c in '。.；;':
        return 2
    if c in '，、,':
        return 1
    return 0


def _merge_punct_pair(prev: str, nxt: str) -> str | None:
    if prev == nxt:
        return prev
    sp = _punct_strength(prev)
    sn = _punct_strength(nxt)
    if sp == 3 and sn == 3:
        return prev if (prev, nxt) in (('？', '?'), ('?', '？'), ('！', '!'), ('!', '！')) else None
    if sp > sn:
        return prev
    if sn > sp:
        return nxt
    return prev


def normalize_punctuation(text: str) -> str:
    """安全标点归一化：清理连续重复/冲突标点与句首孤立标点，严格保留省略号、双点路径、小数点与英文缩写后逗号。"""
    if not text:
        return text
    n = len(text)
    merged: list[str] = []
    i = 0
    while i < n:
        ch = text[i]
        if ch in '…—':
            merged.append(ch)
            i += 1
            continue
        if ch == '.':
            end = i
            while end < n and text[end] == '.':
                end += 1
            if end - i >= 2:
                merged.extend(text[i:end])
                i = end
                continue
            left_digit = i > 0 and text[i - 1].isascii() and text[i - 1].isdigit()
            right_digit = i + 1 < n and text[i + 1].isascii() and text[i + 1].isdigit()
            if left_digit and right_digit:
                merged.append('.')
                i += 1
                continue
        after_dot_run = len(merged) >= 2 and merged[-1] == '.' and merged[-2] == '.'
        after_abbrev_comma = (
            ch == ',' and len(merged) >= 2 and merged[-1] == '.'
            and merged[-2].isascii() and merged[-2].isalpha()
        )
        if not after_dot_run and not after_abbrev_comma and ch in _MERGEABLE_PUNCT and merged and merged[-1] in _MERGEABLE_PUNCT:
            combined = _merge_punct_pair(merged[-1], ch)
            if combined is not None:
                merged[-1] = combined
                i += 1
                continue
        merged.append(ch)
        i += 1
    start = 0
    while start < len(merged) and merged[start] in _LEADING_ORPHAN_PUNCT:
        start += 1
    if start > 0:
        while start < len(merged) and merged[start].isspace():
            start += 1
    return ''.join(merged[start:])


# ------------------------------------------------------------ 多点版本号 ITN ----
def _ver_digit(c: str) -> int | None:
    if c == '两':
        return None
    return _LOWER_DIGITS.get(c)


def _parse_cn_ver_segment(text: str, start: int) -> tuple[str, int] | None:
    n = len(text)
    if start >= n:
        return None
    ch = text[start]
    if ch == '十':
        if start + 1 < n:
            ones = _ver_digit(text[start + 1])
            if ones is not None and ones > 0:
                return str(10 + ones), start + 2
        return '10', start + 1
    d1 = _ver_digit(ch)
    if d1 is None:
        return None
    if d1 > 0 and start + 1 < n and text[start + 1] == '十':
        if start + 2 < n:
            d2 = _ver_digit(text[start + 2])
            if d2 is not None and d2 > 0:
                return str(d1 * 10 + d2), start + 3
        return str(d1 * 10), start + 2
    if d1 == 0:
        return '0', start + 1
    end = start + 1
    buf = [str(d1)]
    while end < n and end - start < 4:
        next_d = _ver_digit(text[end])
        if next_d is None:
            break
        if text[end] == '一' and end + 1 < n and text[end + 1] in _YI_PHRASE_FOLLOW:
            break
        buf.append(str(next_d))
        end += 1
    return ''.join(buf), end


def _parse_dotted_version(text: str, start: int) -> tuple[str, int] | None:
    first = _parse_cn_ver_segment(text, start)
    if first is None:
        return None
    parts = [first[0]]
    pos = first[1]
    n = len(text)
    while pos < n and text[pos] == '点':
        seg = _parse_cn_ver_segment(text, pos + 1)
        if seg is None:
            break
        parts.append(seg[0])
        pos = seg[1]
    if len(parts) >= 3 and (pos >= n or text[pos] != '点'):
        return '.'.join(parts), pos
    return None


def normalize_dotted_versions(text: str) -> str:
    """规整至少包含两个「点」的中文版本号（如「零点六点一零」→「0.6.10」）。"""
    if '点' not in text:
        return text
    out: list[str] = []
    i = 0
    n = len(text)
    while i < n:
        res = _parse_dotted_version(text, i)
        if res is not None:
            out.append(res[0])
            i = res[1]
        else:
            out.append(text[i])
            i += 1
    return ''.join(out)


# ------------------------------------------------------------ 中文数字解析 ----
def _is_cn_digit(c: str) -> bool:
    return c in _LOWER_DIGITS or c in _UPPER_DIGITS


def _is_cn_unit(c: str) -> bool:
    return c in _CN_UNITS


def _is_cn_num_char(c: str) -> bool:
    return _is_cn_digit(c) or _is_cn_unit(c)


def _is_upper_only_num(c: str) -> bool:
    return c in _UPPER_DIGITS or c in _UPPER_UNITS


def _is_lower_only_num(c: str) -> bool:
    return (c in _LOWER_DIGITS and c not in ('零', '〇')) or c in _LOWER_UNITS


def _pure_read_digit(c: str) -> int | None:
    if c == '两':
        return None
    return _LOWER_DIGITS.get(c)


def _any_digit(c: str) -> int | None:
    d = _LOWER_DIGITS.get(c)
    return d if d is not None else _UPPER_DIGITS.get(c)


def _starts_with_any(text: str, pos: int, words: tuple[str, ...]) -> bool:
    return any(text.startswith(w, pos) for w in words)


def _ends_with_any(text: str, end: int, words: tuple[str, ...]) -> bool:
    for w in words:
        wl = len(w)
        if end >= wl and text[end - wl:end] == w:
            return True
    return False


def _is_compound_unit_qian(text: str, pos: int) -> bool:
    return pos + 1 < len(text) and text[pos] == '千' and text[pos + 1] in '克米瓦'


def _has_ascii_precision_unit(text: str, pos: int) -> int | None:
    n = len(text)
    if pos >= n:
        return None
    for u in PRECISION_ASCII_UNITS:
        ul = len(u)
        if pos + ul <= n and text[pos:pos + ul].lower() == u.lower():
            if pos + ul >= n or not (text[pos + ul].isascii() and text[pos + ul].isalnum()):
                return ul
    return None


def _is_tens_fraction_unit(text: str, pos: int) -> bool:
    return _has_ascii_precision_unit(text, pos) is not None or _starts_with_any(text, pos, TENS_FRACTION_HAN_UNITS)


def _is_non_time_measure_unit(text: str, pos: int) -> bool:
    return _has_ascii_precision_unit(text, pos) is not None or _starts_with_any(text, pos, NON_TIME_MEASURE_HAN_UNITS)


def _match_unit_len(text: str, pos: int, precision_only: bool) -> int | None:
    if pos >= len(text):
        return None
    if precision_only:
        al = _has_ascii_precision_unit(text, pos)
        if al is not None:
            return al
        for u in PRECISION_HAN_UNITS:
            if text.startswith(u, pos):
                return len(u)
        return None
    for u in GENERAL_HAN_UNITS:
        if text.startswith(u, pos):
            return len(u)
    return None


def _eval_under_wan(s: str, allow_leading_zero: bool) -> int | None:
    if not s or (not allow_leading_zero and s[0] in '零〇') or s[-1] in '零〇':
        return None
    total = 0
    pending: int | None = None
    last_unit = 10_000
    saw_zero = False
    prev_was_zero = False
    for idx, ch in enumerate(s):
        d = _any_digit(ch)
        if d is not None:
            if pending is not None:
                return None
            if d == 0:
                if prev_was_zero:
                    return None
                saw_zero = True
                prev_was_zero = True
            else:
                pending = d
                prev_was_zero = False
            continue
        if ch in '十拾':
            unit = 10
        elif ch in '百佰':
            unit = 100
        elif ch in '千仟':
            unit = 1000
        else:
            return None
        if unit >= last_unit:
            return None
        if pending is not None:
            coef = pending
            pending = None
        elif unit == 10 and (idx == 0 or saw_zero):
            coef = 1
        else:
            return None
        total += coef * unit
        last_unit = unit
        saw_zero = False
        prev_was_zero = False
    if pending is not None:
        if not saw_zero and 100 <= last_unit <= 1000:
            total += pending * (last_unit // 10)
        else:
            total += pending
    return total


def _eval_under_yi(s: str, allow_leading_zero: bool) -> int | None:
    if not s or (not allow_leading_zero and s[0] in '零〇') or s[-1] in '零〇':
        return None
    wp = next((i for i, c in enumerate(s) if c in '万萬'), None)
    if wp is not None:
        if wp == 0:
            return None
        head = _eval_under_wan(s[:wp], allow_leading_zero)
        if head is None:
            return None
        rest = s[wp + 1:]
        if not rest:
            return head * 10_000
        if len(rest) == 1:
            d = _any_digit(rest[0])
            if d is not None and d > 0:
                return head * 10_000 + d * 1_000
        tail = _eval_under_wan(rest, True)
        if tail is None:
            return None
        return head * 10_000 + tail
    return _eval_under_wan(s, allow_leading_zero)


def _eval_cn_cardinal(s: str) -> tuple[str, int] | None:
    if not s or s[0] in '零〇' or s[-1] in '零〇':
        return None
    yp = next((i for i, c in enumerate(s) if c in '亿億'), None)
    if yp is not None:
        if yp == 0 or any(c in '亿億' for c in s[yp + 1:]):
            return None
        head = _eval_under_yi(s[:yp], False)
        if head is None:
            return None
        tail_s = s[yp + 1:]
        if not tail_s:
            return f'{head}亿', head * 100_000_000
        if len(tail_s) == 1:
            d = _any_digit(tail_s[0])
            if d is not None and d > 0:
                return f'{head}.{d}亿', head * 100_000_000 + d * 10_000_000
        tail = _eval_under_yi(tail_s, True)
        if tail is None:
            return None
        total = head * 100_000_000 + tail
        if tail > 0 and tail % 10_000_000 == 0 and tail < 100_000_000:
            return f'{head}.{tail // 10_000_000}亿', total
        return str(total), total
    wp = next((i for i, c in enumerate(s) if c in '万萬'), None)
    if wp is not None:
        if wp == 0 or any(c in '万萬' for c in s[wp + 1:]):
            return None
        head = _eval_under_wan(s[:wp], False)
        if head is None:
            return None
        tail_s = s[wp + 1:]
        if not tail_s:
            return f'{head}万', head * 10_000
        if len(tail_s) == 1:
            d = _any_digit(tail_s[0])
            if d is not None and d > 0:
                return f'{head}.{d}万', head * 10_000 + d * 1_000
        tail = _eval_under_wan(tail_s, True)
        if tail is None:
            return None
        total = head * 10_000 + tail
        return str(total), total
    val = _eval_under_wan(s, False)
    if val is None:
        return None
    return str(val), val


def _parse_cardinal_number(text: str, start: int) -> tuple[str, int, int] | None:
    n = len(text)
    if start >= n:
        return None
    first = text[start]
    if first in '零〇' or (not _is_cn_digit(first) and first not in '十拾'):
        return None
    upper_mode = _is_upper_only_num(first)
    end = start
    has_unit = False
    while end < n:
        c = text[end]
        if upper_mode:
            allowed = _is_upper_only_num(c) or c in '零〇'
        else:
            allowed = (_is_lower_only_num(c) or c in '零〇') and not _is_compound_unit_qian(text, end)
        if not allowed:
            break
        if _is_cn_unit(c):
            has_unit = True
        end += 1
    if not has_unit or end - start < 2:
        return None
    if (start > 0 and text[start - 1] in '几上数') or (end < n and text[end] == '几'):
        return None
    res = _eval_cn_cardinal(text[start:end])
    if res is None:
        return None
    return res[0], end, res[1]


def _parse_small_or_cardinal(text: str, start: int) -> tuple[int, int] | None:
    card = _parse_cardinal_number(text, start)
    if card is not None:
        return card[2], card[1]
    if start >= len(text):
        return None
    ch = text[start]
    if ch in '十拾':
        return 10, start + 1
    d = _any_digit(ch)
    if d is None:
        return None
    return d, start + 1


def _parse_tens_fraction(text: str, start: int) -> tuple[int, int] | None:
    n = len(text)
    if start >= n:
        return None
    ch = text[start]
    if ch == '十':
        if start + 1 < n:
            d = _pure_read_digit(text[start + 1])
            if d is not None and d > 0:
                return 10 + d, start + 2
        return None
    d1 = _pure_read_digit(ch)
    if d1 is None or d1 == 0 or start + 1 >= n or text[start + 1] != '十':
        return None
    if start + 2 < n:
        d2 = _pure_read_digit(text[start + 2])
        if d2 is not None and d2 > 0:
            return d1 * 10 + d2, start + 3
    return d1 * 10, start + 2


def _parse_decimal_core(text: str, start: int, allow_tens_fraction: bool) -> tuple[str, int] | None:
    n = len(text)
    head = _parse_small_or_cardinal(text, start)
    if head is None:
        return None
    int_val, int_end = head
    if int_end >= n or text[int_end] != '点':
        return None
    after_dot = int_end + 1
    if allow_tens_fraction:
        tf = _parse_tens_fraction(text, after_dot)
        if tf is not None and _is_tens_fraction_unit(text, tf[1]):
            return f'{int_val}.{tf[0]}', tf[1]
    pos = after_dot
    frac: list[str] = []
    while pos < n:
        d = _pure_read_digit(text[pos])
        if d is None:
            break
        frac.append(str(d))
        pos += 1
    bad_trailing_dot = pos < n and text[pos] == '点' and (pos + 1 >= n or text[pos + 1] != '位')
    if (
        not frac
        or bad_trailing_dot
        or (pos < n and _is_cn_unit(text[pos]) and text[pos] not in '万亿' and not _is_compound_unit_qian(text, pos))
    ):
        return None
    return f'{int_val}.{"".join(frac)}', pos


def _parse_month_or_day(text: str, start: int, max_val: int) -> tuple[int, int] | None:
    n = len(text)
    if start >= n:
        return None
    ch = text[start]
    if ch == '十':
        if start + 1 < n:
            d = _pure_read_digit(text[start + 1])
            if d is not None and d > 0 and 10 + d <= max_val:
                return 10 + d, start + 2
        return 10, start + 1
    d1 = _pure_read_digit(ch)
    if d1 is None or d1 == 0:
        return None
    if start + 1 < n and text[start + 1] == '十':
        if start + 2 < n:
            d2 = _pure_read_digit(text[start + 2])
            if d2 is not None and d2 > 0 and d1 * 10 + d2 <= max_val:
                return d1 * 10 + d2, start + 3
        return (d1 * 10, start + 2) if d1 * 10 <= max_val else None
    return (d1, start + 1) if d1 <= max_val else None


def _parse_hour(text: str, start: int) -> tuple[int, int] | None:
    if start >= len(text):
        return None
    ch = text[start]
    if ch in '零〇':
        return 0, start + 1
    if ch == '两':
        return 2, start + 1
    return _parse_month_or_day(text, start, 24)


def _parse_minute(text: str, start: int) -> tuple[int, int, bool, bool] | None:
    n = len(text)
    if start >= n:
        return None
    ch = text[start]
    if ch in '零〇':
        if start + 1 >= n:
            return None
        d = _pure_read_digit(text[start + 1])
        return (d, start + 2, False, True) if d is not None and d > 0 else None
    if ch == '十':
        if start + 1 < n:
            d = _pure_read_digit(text[start + 1])
            if d is not None and d > 0:
                return 10 + d, start + 2, True, False
        return 10, start + 1, True, False
    d1 = _pure_read_digit(ch)
    if d1 is None:
        return None
    if start + 1 < n and text[start + 1] == '十':
        if start + 2 < n:
            d2 = _pure_read_digit(text[start + 2])
            if d2 is not None and d2 > 0 and d1 * 10 + d2 <= 59:
                return d1 * 10 + d2, start + 3, True, False
        return (d1 * 10, start + 2, True, False) if d1 * 10 <= 59 else None
    return d1, start + 1, False, False


# -------------------------------------------------------------- 防误杀护栏 ----
def _is_non_decimal_yidian(text: str, start: int, dot_idx: int, val: int) -> bool:
    if val != 1 or dot_idx != start + 1:
        return False
    prev_bad = start > 0 and text[start - 1] in _YIDIAN_PREV_BAD
    next_bad = dot_idx + 1 < len(text) and text[dot_idx + 1] in '都儿点'
    return prev_bad or next_bad


def _is_non_decimal_dot_phrase(text: str, start: int, end: int) -> bool:
    n = len(text)
    if end != start + 3 or start + 2 >= n or text[start + 1] != '点' or text[start + 2] != '一':
        return False
    if text[start] not in '一二两三四五':
        return False
    has_demo = (start > 0 and text[start - 1] in '那这有每哪') or _ends_with_any(text, start, _NON_DECIMAL_DEMO)
    has_follow = end < n and text[end] in _NON_DECIMAL_FOLLOW
    return has_demo and has_follow


def _should_allow_shifen_time(text: str, i: int) -> bool:
    n = len(text)
    if i + 2 < n and text[i + 2] == '钟':
        return True
    if i < 2 or text[i - 1] != '点' or _starts_with_any(text, i + 2, SHIFEN_DEGREE_FOLLOWERS):
        return False
    hour_start = i - 1
    while hour_start > 0 and _is_cn_num_char(text[hour_start - 1]):
        hour_start -= 1
    return hour_start < i - 1 and _ends_with_any(text, hour_start, TIME_LEADERS)


def _match_chained_dian_enum(text: str, start: int) -> int | None:
    n = len(text)
    pos = start
    count = 0
    while True:
        h = _parse_hour(text, pos)
        if h is None or h[1] >= n or text[h[1]] != '点':
            break
        pos = h[1] + 1
        count += 1
    if count >= 2 and not (count == 2 and pos < n and text[pos] == '位'):
        return pos
    return None


def _build_fixed_protection(text: str) -> list[bool]:
    n = len(text)
    prot = [False] * n

    for word in FIXED_PROTECTED_WORDS:
        wl = len(word)
        if wl == 0 or wl > n:
            continue
        pos = text.find(word)
        while pos != -1:
            if not (word == '十分' and _should_allow_shifen_time(text, pos)):
                for k in range(pos, pos + wl):
                    prot[k] = True
            pos = text.find(word, pos + 1)

    for i in range(n):
        if text.startswith('星期', i) or text.startswith('礼拜', i):
            s, dp = i, i + 2
        elif text[i] == '周':
            s, dp = i, i + 1
        else:
            s, dp = -1, -1
        if s >= 0 and dp < n and text[dp] in '一二三四五六日天':
            for k in range(s, dp + 1):
                prot[k] = True

    for i in range(n):
        if text[i] == '第' and i + 1 < n and text[i + 1] in '一二三四五六七八九十':
            if i + 2 >= n or not _is_cn_num_char(text[i + 2]):
                prot[i] = True
                prot[i + 1] = True

    for i in range(n):
        if not prot[i]:
            ce = _match_chained_dian_enum(text, i)
            if ce is not None:
                for k in range(i, ce):
                    prot[k] = True
        if not prot[i] and text[i] in '零〇' and (i == 0 or not _is_cn_num_char(text[i - 1])) and (i + 1 >= n or text[i + 1] != '点'):
            end = i + 1
            has_unit = False
            while end < n and _is_cn_num_char(text[end]):
                if _is_cn_unit(text[end]):
                    has_unit = True
                end += 1
            if has_unit:
                for k in range(i, end):
                    prot[k] = True
        if text[i] == '数' and i + 1 < n and text[i + 1] in '十百千万亿':
            end = i + 2
            while end < n and text[end] in '十百千万亿':
                end += 1
            for k in range(i, end):
                prot[k] = True
        if text[i] == '几' and i + 1 < n and _is_cn_unit(text[i + 1]):
            prot[i] = True
            prot[i + 1] = True
        if _is_cn_unit(text[i]) and i + 1 < n and text[i + 1] == '几':
            s = i
            while s > 0 and _is_cn_num_char(text[s - 1]):
                s -= 1
            for k in range(s, i + 2):
                prot[k] = True
        if text[i] == '上' and i + 1 < n and text[i + 1] in '百千万亿':
            prot[i] = True
            prot[i + 1] = True
        # 三连递增约数带位权：三四五百块、一二三百
        if (
            i + 3 < n
            and (text[i], text[i + 1]) in _APPROX_PAIRS
            and (text[i + 1], text[i + 2]) in _APPROX_PAIRS
            and (i == 0 or (not _is_cn_num_char(text[i - 1]) and text[i - 1] != '点'))
            and text[i + 3] != '十'
            and _is_cn_unit(text[i + 3])
        ):
            end = i + 4
            while end < n and _is_cn_unit(text[end]):
                end += 1
            if end >= n or not _is_cn_num_char(text[end]):
                for k in range(i, end):
                    prot[k] = True
        # 两连约数及带位权复合约数
        if i + 1 < n and (text[i], text[i + 1]) in _APPROX_PAIRS:
            bare_left = i == 0 or (not _is_cn_num_char(text[i - 1]) and text[i - 1] != '点')
            unit_left = i > 0 and _is_cn_unit(text[i - 1])
            if bare_left or unit_left:
                end = i + 2
                while end < n and _is_cn_unit(text[end]):
                    end += 1
                if end >= n or not _is_cn_num_char(text[end]):
                    s = i
                    if unit_left:
                        while s > 0 and _is_cn_num_char(text[s - 1]):
                            s -= 1
                    for k in range(s, end):
                        prot[k] = True
    return prot


# ------------------------------------------------------------ 9 路数字匹配 ----
def _try_percent(text: str, i: int) -> tuple[str, int, int] | None:
    n = len(text)
    neg = i < n and text[i] == '负'
    p = i + (1 if neg else 0)
    if not text.startswith('百分之', p):
        return None
    num_start = p + 3
    sign = '-' if neg else ''
    if num_start < n and text[num_start] == '百' and (num_start + 1 >= n or not _is_cn_num_char(text[num_start + 1])):
        return f'{sign}100%', num_start + 1, num_start + 1
    dec = _parse_decimal_core(text, num_start, False)
    if dec is not None:
        return f'{sign}{dec[0]}%', dec[1], dec[1]
    sc = _parse_small_or_cardinal(text, num_start)
    if sc is None:
        return None
    val, end = sc
    if end < n and text[end] == '点':
        return None
    return f'{sign}{val}%', end, end


def _try_year(text: str, i: int) -> tuple[str, int, int] | None:
    if i + 4 >= len(text) or text[i + 4] != '年' or text[i] not in '一二':
        return None
    digits: list[str] = []
    for ch in text[i:i + 4]:
        d = _pure_read_digit(ch)
        if d is None:
            return None
        digits.append(str(d))
    return ''.join(digits) + '年', i + 5, i + 5


def _has_january_context(text: str, start: int, after_m: int) -> bool:
    prev_ok = (start > 0 and text[start - 1] in '年每从到至和') or _ends_with_any(text, start, _JAN_PREV_WORDS)
    next_ok = after_m < len(text) and text[after_m] in '份初中底到至和'
    return prev_ok or next_ok


def _try_date(text: str, i: int) -> tuple[str, int, int] | None:
    n = len(text)
    md = _parse_month_or_day(text, i, 12)
    if md is None:
        return None
    month, m_end = md
    if m_end >= n or text[m_end] != '月':
        return None
    after_m = m_end + 1
    day_res = _parse_month_or_day(text, after_m, 31)
    if day_res is not None:
        day, d_end = day_res
        if d_end < n and text[d_end] in '日号':
            return f'{month}月{day}{text[d_end]}', d_end + 1, d_end + 1
    if month == 1 and not _has_january_context(text, i, after_m):
        return None
    return f'{month}月', after_m, after_m


def _try_time(text: str, i: int) -> tuple[str, int, int] | None:
    n = len(text)
    hr = _parse_hour(text, i)
    if hr is None:
        return None
    hour, h_end = hr
    if h_end >= n or text[h_end] != '点' or _is_non_decimal_yidian(text, i, h_end, hour):
        return None
    p = h_end + 1
    if p < n and text[p] in '半钟整':
        return f'{hour}点{text[p]}', p + 1, p + 1
    if text.startswith('一刻', p) or text.startswith('三刻', p):
        return f'{hour}点{text[p:p + 2]}', p + 2, p + 2
    has_leader = _ends_with_any(text, i, TIME_LEADERS)
    mn = _parse_minute(text, p)
    if mn is not None:
        minute, m_end, has_ten, leading_zero = mn
        if m_end < n and text[m_end] == '分' and (m_end + 1 >= n or text[m_end + 1] != '钟'):
            fmt = f'{hour}点0{minute}分' if (leading_zero and minute < 10) else f'{hour}点{minute}分'
            return fmt, m_end + 1, m_end + 1
        non_time_measure_tail = (m_end < n and text[m_end] in '百千万亿') or _is_non_time_measure_unit(text, m_end)
        non_time_tail = (m_end < n and text[m_end] == '点') or non_time_measure_tail
        if has_ten and not non_time_tail:
            return f'{hour}点{minute}', m_end, m_end
        if has_leader and non_time_measure_tail:
            return f'{hour}点', p, p
        if (
            leading_zero and minute < 10 and (has_leader or hour >= 10)
            and not non_time_tail
            and (m_end >= n or _pure_read_digit(text[m_end]) is None)
        ):
            return f'{hour}点0{minute}', m_end, m_end
    if has_leader and (p >= n or not _is_cn_num_char(text[p])):
        return f'{hour}点', p, p
    return None


def _try_decimal(text: str, i: int) -> tuple[str, int, int] | None:
    n = len(text)
    neg = i < n and text[i] == '负'
    start = i + (1 if neg else 0)
    if not neg and start < n and text[start] == '一' and _is_non_decimal_yidian(text, start, start + 1, 1):
        return None
    allow_tens = neg or not _ends_with_any(text, start, TIME_LEADERS)
    dec = _parse_decimal_core(text, start, allow_tens)
    if dec is None:
        return None
    num_str, end = dec
    if not neg and _is_non_decimal_dot_phrase(text, start, end):
        return None
    out = ('-' if neg else '') + num_str
    if end < n and text[end] in '万亿':
        out += text[end]
        end += 1
    return out, end, end


def _try_negative(text: str, i: int) -> tuple[str, int, int] | None:
    n = len(text)
    if i >= n or text[i] != '负':
        return None
    start = i + 1
    card = _parse_cardinal_number(text, start)
    if card is not None:
        return f'-{card[0]}', card[1], card[1]
    if start >= n:
        return None
    ch = text[start]
    if ch == '十':
        val = 10
    else:
        d = _LOWER_DIGITS.get(ch)
        if d is None or d == 0:
            return None
        val = d
    nxt = start + 1
    if nxt < n and _is_cn_num_char(text[nxt]) and not _is_compound_unit_qian(text, nxt):
        return None
    ulen = _match_unit_len(text, nxt, True) or _match_unit_len(text, nxt, False)
    if ulen is None:
        return None
    return f'-{val}', nxt, nxt + ulen


def _try_cardinal(text: str, i: int) -> tuple[str, int, int] | None:
    card = _parse_cardinal_number(text, i)
    if card is None:
        return None
    return card[0], card[1], card[1]


def _try_digit_run(text: str, i: int) -> tuple[str, int, int] | None:
    n = len(text)
    end = i
    buf: list[str] = []
    while end < n:
        d = _pure_read_digit(text[end])
        if d is None:
            break
        buf.append(str(d))
        end += 1
    if end - i < 3 or (end < n and _is_cn_unit(text[end]) and not _is_compound_unit_qian(text, end)):
        return None
    return ''.join(buf), end, end


def _try_single_with_unit(text: str, i: int) -> tuple[str, int, int] | None:
    n = len(text)
    if i >= n:
        return None
    ch = text[i]
    nxt = i + 1
    if nxt < n and _is_cn_num_char(text[nxt]) and not _is_compound_unit_qian(text, nxt):
        return None
    ud = _UPPER_DIGITS.get(ch)
    if ud is not None:
        for u in _UPPER_CURRENCY:
            if text.startswith(u, nxt):
                return str(ud), nxt, nxt + len(u)
        return None
    if ch == '十':
        val = 10
    else:
        val = _LOWER_DIGITS.get(ch)
        if val is None:
            return None
    ulen = _match_unit_len(text, nxt, True)
    if ulen is None and val >= 2:
        ulen = _match_unit_len(text, nxt, False)
    if ulen is None:
        return None
    return str(val), nxt, nxt + ulen


def _normalize_segment(seg: str) -> str:
    if not seg or not any(_is_cn_num_char(c) for c in seg):
        return seg
    n = len(seg)
    prot = _build_fixed_protection(seg)
    out: list[str] = []
    i = 0
    while i < n:
        if prot[i]:
            out.append(seg[i])
            i += 1
            continue
        m = (
            _try_percent(seg, i)
            or _try_year(seg, i)
            or _try_date(seg, i)
            or _try_time(seg, i)
            or _try_decimal(seg, i)
            or _try_negative(seg, i)
            or _try_cardinal(seg, i)
            or _try_digit_run(seg, i)
            or _try_single_with_unit(seg, i)
        )
        if m is not None:
            rep, end, guard_end = m
            check_end = min(max(end, guard_end), n)
            if not any(prot[i:check_end]):
                out.append(rep)
                i = end
                continue
        out.append(seg[i])
        i += 1
    return ''.join(out)


# ------------------------------------------------------------ 锁定区间与入口 ----
def build_locked_ranges(text: str, locked_words=None) -> list[tuple[int, int]]:
    """按最长匹配找出术语表/显式热词在文本中的所有出现位置，排序并合并重叠区间（金钟罩）。"""
    if not text or not locked_words:
        return []
    uniq = sorted({str(w).strip() for w in locked_words if w and len(str(w).strip()) >= 2}, key=len, reverse=True)
    if not uniq:
        return []
    raw: list[tuple[int, int]] = []
    for w in uniq:
        pos = text.find(w)
        while pos != -1:
            raw.append((pos, pos + len(w)))
            pos = text.find(w, pos + 1)
    if not raw:
        return []
    raw.sort()
    merged: list[tuple[int, int]] = [raw[0]]
    for s, e in raw[1:]:
        ps, pe = merged[-1]
        if s <= pe:
            if e > pe:
                merged[-1] = (ps, e)
        else:
            merged.append((s, e))
    return merged


def normalize_chinese_numbers(text: str, locked_ranges: list[tuple[int, int]] | tuple[tuple[int, int], ...] = ()) -> str:
    """仅对非锁定区间执行中文数字逆文本正则化；锁定区间原样保留，对阿拉伯数字严格幂等。"""
    if not text or not any(_is_cn_num_char(c) for c in text):
        return text
    if not locked_ranges:
        return _normalize_segment(text)
    out: list[str] = []
    pos = 0
    n = len(text)
    for start, end in locked_ranges:
        s = min(max(start, pos), n)
        e = min(max(end, s), n)
        if s > pos:
            out.append(_normalize_segment(text[pos:s]))
        if e > s:
            out.append(text[s:e])
            pos = e
    if pos < n:
        out.append(_normalize_segment(text[pos:]))
    return ''.join(out)


def normalize_text(text: str, locked_words=None, language: str = 'zh') -> str:
    """统一后处理入口：安全标点归一化 → 非锁定区间多点版本号 ITN → 中文数字 ITN。"""
    if not text:
        return text
    s = normalize_punctuation(text)
    if language == 'en' or (not _HAN_RE.search(s) and not any(_is_cn_num_char(c) for c in s)):
        return s
    locked = build_locked_ranges(s, locked_words)
    if not locked:
        s = normalize_dotted_versions(s)
        return normalize_chinese_numbers(s)
    out: list[str] = []
    pos = 0
    n = len(s)
    for start, end in locked:
        a = min(max(start, pos), n)
        b = min(max(end, a), n)
        if a > pos:
            seg = normalize_dotted_versions(s[pos:a])
            out.append(normalize_chinese_numbers(seg))
        if b > a:
            out.append(s[a:b])
            pos = b
    if pos < n:
        seg = normalize_dotted_versions(s[pos:])
        out.append(normalize_chinese_numbers(seg))
    return ''.join(out)
