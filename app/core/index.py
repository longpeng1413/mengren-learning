"""SQLite 可重建本地元数据索引（缓存于 CACHE_DIR/index.db）。

严格只做派生缓存：
- 视频旁 .猛人学习.json 始终是唯一真源；
- index.db 损坏、schema 升级或被删除时自动重建，绝不报错阻断主流程；
- 采用 WAL 模式 + 线程局部连接 + 写锁保护，消除媒体库 N+1 读盘放大与全 Vault os.walk。
"""
import atexit
import os
import sqlite3
import threading
import time
from pathlib import Path

from . import paths
from .log import log

SCHEMA_VERSION = 1

_local = threading.local()
_write_lock = threading.RLock()
_conns_lock = threading.Lock()
_all_conns = []  # [(conn, db_path_str)]，便于 close_all() 干净释放 Windows 文件句柄


def db_path() -> Path:
    return paths.cache_dir() / 'index.db'


def _key(p) -> str:
    return os.path.normcase(os.path.abspath(str(p or '')))


def _close_conn(conn):
    try:
        conn.close()
    except Exception:
        pass


def close_all() -> None:
    """关闭所有已打开的 SQLite 连接（清理缓存或测试删除临时目录前调用）。"""
    with _conns_lock:
        items = list(_all_conns)
        _all_conns.clear()
    for conn, _ in items:
        _close_conn(conn)
    if getattr(_local, 'conn', None) is not None:
        _local.conn = None
        _local.db_path = None


def _unlink_db_files(p: Path) -> None:
    for suffix in ('', '-wal', '-shm'):
        target = p.with_name(p.name + suffix) if suffix else p
        try:
            target.unlink(missing_ok=True)
        except OSError:
            pass


def _init_schema(conn: sqlite3.Connection) -> None:
    conn.execute('PRAGMA journal_mode=WAL')
    conn.execute('PRAGMA synchronous=NORMAL')
    conn.execute('PRAGMA busy_timeout=5000')
    cur_ver = conn.execute('PRAGMA user_version').fetchone()[0]
    if cur_ver != SCHEMA_VERSION:
        conn.executescript(
            '''
            DROP TABLE IF EXISTS media_index;
            DROP TABLE IF EXISTS note_index;
            CREATE TABLE media_index (
                path_key TEXT PRIMARY KEY,
                media_path TEXT NOT NULL,
                media_mtime_ns INTEGER NOT NULL DEFAULT 0,
                sidecar_path TEXT NOT NULL DEFAULT '',
                sidecar_mtime_ns INTEGER NOT NULL DEFAULT 0,
                sidecar_size INTEGER NOT NULL DEFAULT -1,
                rev INTEGER NOT NULL DEFAULT 0,
                env_sig TEXT NOT NULL DEFAULT '',
                status_json TEXT NOT NULL
            );
            CREATE TABLE note_index (
                media_key TEXT PRIMARY KEY,
                vault_root TEXT NOT NULL,
                note_path TEXT NOT NULL,
                note_mtime_ns INTEGER NOT NULL DEFAULT 0,
                updated_at REAL NOT NULL DEFAULT 0
            );
            '''
        )
        conn.execute(f'PRAGMA user_version = {SCHEMA_VERSION}')
        conn.commit()
    else:
        conn.execute(
            '''
            CREATE TABLE IF NOT EXISTS media_index (
                path_key TEXT PRIMARY KEY,
                media_path TEXT NOT NULL,
                media_mtime_ns INTEGER NOT NULL DEFAULT 0,
                sidecar_path TEXT NOT NULL DEFAULT '',
                sidecar_mtime_ns INTEGER NOT NULL DEFAULT 0,
                sidecar_size INTEGER NOT NULL DEFAULT -1,
                rev INTEGER NOT NULL DEFAULT 0,
                env_sig TEXT NOT NULL DEFAULT '',
                status_json TEXT NOT NULL
            )
            '''
        )
        conn.execute(
            '''
            CREATE TABLE IF NOT EXISTS note_index (
                media_key TEXT PRIMARY KEY,
                vault_root TEXT NOT NULL,
                note_path TEXT NOT NULL,
                note_mtime_ns INTEGER NOT NULL DEFAULT 0,
                updated_at REAL NOT NULL DEFAULT 0
            )
            '''
        )
        conn.commit()


def _open_conn(p: Path) -> sqlite3.Connection:
    p.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(p), timeout=5.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        _init_schema(conn)
    except Exception:
        _close_conn(conn)
        raise
    with _conns_lock:
        _all_conns.append((conn, str(p)))
    return conn


def _conn() -> sqlite3.Connection:
    p = db_path()
    p_str = str(p)
    conn = getattr(_local, 'conn', None)
    cur_path = getattr(_local, 'db_path', None)
    if conn is not None and cur_path == p_str:
        if p.exists():
            return conn
        # 外部删掉了 index.db（例如清空缓存）：丢弃旧句柄重建
        _close_conn(conn)
        _local.conn = None
    elif conn is not None:
        _close_conn(conn)
        _local.conn = None
    try:
        conn = _open_conn(p)
    except (sqlite3.DatabaseError, OSError):
        log.warning('index.db 异常，自动重建：%s', p, exc_info=True)
        close_all()
        _unlink_db_files(p)
        conn = _open_conn(p)
    _local.conn = conn
    _local.db_path = p_str
    return conn


def _rebuild_and_retry(fn):
    p = db_path()
    close_all()
    _unlink_db_files(p)
    return fn()


def reset() -> None:
    """删除并重建索引库。"""
    with _write_lock:
        p = db_path()
        close_all()
        _unlink_db_files(p)


def load_all_media() -> dict:
    """一次 SQL 拉取全部媒体元数据缓存 → {path_key: dict}。"""
    def _run():
        c = _conn()
        rows = c.execute(
            'SELECT path_key, media_path, media_mtime_ns, sidecar_path, sidecar_mtime_ns, sidecar_size, rev, env_sig, status_json '
            'FROM media_index'
        ).fetchall()
        return {
            r['path_key']: {
                'path_key': r['path_key'],
                'media_path': r['media_path'],
                'media_mtime_ns': r['media_mtime_ns'],
                'sidecar_path': r['sidecar_path'],
                'sidecar_mtime_ns': r['sidecar_mtime_ns'],
                'sidecar_size': r['sidecar_size'],
                'rev': r['rev'],
                'env_sig': r['env_sig'],
                'status_json': r['status_json'],
            }
            for r in rows
        }
    try:
        return _run()
    except (sqlite3.DatabaseError, OSError):
        log.warning('读取 media_index 失败，自动重建', exc_info=True)
        try:
            return _rebuild_and_retry(_run)
        except Exception:
            return {}


def get_media(media_path: str):
    k = _key(media_path)

    def _run():
        r = _conn().execute(
            'SELECT path_key, media_path, media_mtime_ns, sidecar_path, sidecar_mtime_ns, sidecar_size, rev, env_sig, status_json '
            'FROM media_index WHERE path_key = ?',
            (k,),
        ).fetchone()
        return dict(r) if r else None
    try:
        return _run()
    except (sqlite3.DatabaseError, OSError):
        try:
            return _rebuild_and_retry(_run)
        except Exception:
            return None


def upsert_media_batch(rows: list) -> None:
    if not rows:
        return
    params = [
        (
            r['path_key'],
            r['media_path'],
            int(r.get('media_mtime_ns') or 0),
            r.get('sidecar_path') or '',
            int(r.get('sidecar_mtime_ns') or 0),
            int(r.get('sidecar_size') if r.get('sidecar_size') is not None else -1),
            int(r.get('rev') or 0),
            r.get('env_sig') or '',
            r['status_json'],
        )
        for r in rows
    ]

    def _run():
        with _write_lock:
            c = _conn()
            c.executemany(
                '''
                INSERT INTO media_index (path_key, media_path, media_mtime_ns, sidecar_path, sidecar_mtime_ns, sidecar_size, rev, env_sig, status_json)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(path_key) DO UPDATE SET
                    media_path = excluded.media_path,
                    media_mtime_ns = excluded.media_mtime_ns,
                    sidecar_path = excluded.sidecar_path,
                    sidecar_mtime_ns = excluded.sidecar_mtime_ns,
                    sidecar_size = excluded.sidecar_size,
                    rev = excluded.rev,
                    env_sig = excluded.env_sig,
                    status_json = excluded.status_json
                ''',
                params,
            )
            c.commit()
    try:
        _run()
    except (sqlite3.DatabaseError, OSError):
        log.warning('写入 media_index 失败，自动重建', exc_info=True)
        try:
            _rebuild_and_retry(_run)
        except Exception:
            pass


def invalidate_media(media_path: str) -> None:
    if not media_path:
        return
    k = _key(media_path)
    try:
        with _write_lock:
            c = _conn()
            c.execute('DELETE FROM media_index WHERE path_key = ?', (k,))
            c.commit()
    except (sqlite3.DatabaseError, OSError):
        pass


def get_note(mkey: str, vault_root: str):
    vk = _key(vault_root)

    def _run():
        r = _conn().execute(
            'SELECT vault_root, note_path, note_mtime_ns FROM note_index WHERE media_key = ?',
            (str(mkey),),
        ).fetchone()
        if not r or _key(r['vault_root']) != vk:
            return None
        return r['note_path'], int(r['note_mtime_ns'] or 0)
    try:
        return _run()
    except (sqlite3.DatabaseError, OSError):
        try:
            return _rebuild_and_retry(_run)
        except Exception:
            return None


def put_note(mkey: str, vault_root: str, note_path: str, note_mtime_ns: int = 0) -> None:
    def _run():
        with _write_lock:
            c = _conn()
            c.execute(
                '''
                INSERT INTO note_index (media_key, vault_root, note_path, note_mtime_ns, updated_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(media_key) DO UPDATE SET
                    vault_root = excluded.vault_root,
                    note_path = excluded.note_path,
                    note_mtime_ns = excluded.note_mtime_ns,
                    updated_at = excluded.updated_at
                ''',
                (str(mkey), str(vault_root), str(note_path), int(note_mtime_ns or 0), time.time()),
            )
            c.commit()
    try:
        _run()
    except (sqlite3.DatabaseError, OSError):
        try:
            _rebuild_and_retry(_run)
        except Exception:
            pass


def delete_note(mkey: str) -> None:
    try:
        with _write_lock:
            c = _conn()
            c.execute('DELETE FROM note_index WHERE media_key = ?', (str(mkey),))
            c.commit()
    except (sqlite3.DatabaseError, OSError):
        pass


atexit.register(close_all)
