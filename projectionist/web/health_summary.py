"""Admin → Health summary: the four stat cards and Recent problems (owner only).

Every part degrades on its own: a missing log, an unreachable Plex or an empty
backup folder returns ``None`` for that card rather than failing the page.
"""

from __future__ import annotations

import logging
import shutil
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

from projectionist._version import __version__

logger = logging.getLogger(__name__)

PROBLEM_WINDOW_S = 24 * 60 * 60
PROBLEM_LIMIT = 8


def _server_card(uptime_s: float, problems: List[Dict[str, Any]]) -> Dict[str, Any]:
    errors = sum(1 for line in problems if line.get("level") in {"ERROR", "CRITICAL"})
    return {
        "version": __version__,
        "uptime_s": round(max(0.0, float(uptime_s)), 1),
        "status": "attention" if errors else "healthy",
        "errors_24h": errors,
    }


def _plex_session_count(settings: Any) -> Optional[int]:
    plex_url = str(getattr(settings, "plex_url", "") or "").strip()
    token = getattr(settings, "plex_token", "")
    if not plex_url or not token:
        return None
    from projectionist.circuit_breaker import is_host_circuit_open
    from projectionist.connectors.plex import PlexClient

    if is_host_circuit_open(plex_url):
        return None
    try:
        return len(PlexClient(plex_url, token, timeout=5).active_sessions())
    except Exception:  # noqa: BLE001
        logger.debug("health summary: Plex sessions unavailable", exc_info=True)
        return None


def _playing_card(settings: Any, *, now: float, plex_counter: Callable[[Any], Optional[int]]) -> Dict[str, Any]:
    from projectionist.engine.session import active_engine_sessions

    engine = len(active_engine_sessions(now=now))
    plex = plex_counter(settings)
    total = engine + (plex or 0)
    return {"total": total, "engine": engine, "plex": plex}


def _disk_paths(settings: Any, data_dir: Optional[Path]) -> List[str]:
    paths: List[str] = []
    for attr in ("movies_root", "tv_root"):
        raw = str(getattr(settings, attr, "") or "").strip()
        if raw:
            paths.append(raw)
    if data_dir is not None:
        paths.append(str(data_dir))
    return paths


def _disk_card(settings: Any, data_dir: Optional[Path]) -> Optional[Dict[str, Any]]:
    """The fullest volume among the media roots and the data folder."""
    best: Optional[Dict[str, Any]] = None
    for raw in _disk_paths(settings, data_dir):
        try:
            usage = shutil.disk_usage(raw)
        except OSError:
            continue
        if usage.total <= 0:
            continue
        percent = round(100.0 * (usage.total - usage.free) / usage.total)
        if best is None or percent > best["used_percent"]:
            best = {"path": raw, "used_percent": percent, "free_bytes": usage.free, "total_bytes": usage.total}
    return best


def _backup_card(data_dir: Optional[Path]) -> Optional[Dict[str, Any]]:
    if data_dir is None:
        return None
    from projectionist.backups import list_snapshots

    snapshots = list_snapshots(Path(data_dir))
    if not snapshots:
        return None
    try:
        stat = snapshots[0].stat()
    except OSError:
        return None
    return {"latest_at": stat.st_mtime, "size_bytes": stat.st_size, "kept": len(snapshots)}


def _line_epoch(timestamp: str) -> Optional[float]:
    text = str(timestamp or "").strip().replace(",", ".").replace("Z", "+00:00")
    if not text:
        return None
    try:
        return datetime.fromisoformat(text).timestamp()
    except ValueError:
        return None


def recent_problems(*, now: float, reader: Optional[Callable[..., Dict[str, Any]]] = None) -> List[Dict[str, Any]]:
    """WARNING and above from the last 24 hours, newest first."""
    if reader is None:
        from projectionist.web.log_viewer import read_log_tail

        reader = read_log_tail
    try:
        tail = reader(limit=200, min_level="WARNING")
    except Exception:  # noqa: BLE001
        logger.debug("health summary: log tail unavailable", exc_info=True)
        return []
    out: List[Dict[str, Any]] = []
    for line in reversed(tail.get("lines") or []):
        at = _line_epoch(line.get("timestamp", ""))
        if at is None or at < now - PROBLEM_WINDOW_S:
            continue
        out.append(
            {
                "at": at,
                "level": line.get("level", ""),
                "logger": line.get("logger", ""),
                "message": line.get("message", ""),
            }
        )
        if len(out) >= PROBLEM_LIMIT:
            break
    return out


def build_health_summary(
    settings: Any,
    data_dir: Optional[Path],
    *,
    now: Optional[float] = None,
    uptime_s: Optional[float] = None,
    plex_counter: Callable[[Any], Optional[int]] = _plex_session_count,
    log_reader: Optional[Callable[..., Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    now = time.time() if now is None else float(now)
    if uptime_s is None:
        from projectionist.web.runtime_metrics import _STARTED_AT

        uptime_s = now - _STARTED_AT
    problems = recent_problems(now=now, reader=log_reader)
    return {
        "server": _server_card(float(uptime_s or 0.0), problems),
        "playing": _playing_card(settings, now=now, plex_counter=plex_counter),
        "disk": _disk_card(settings, data_dir),
        "backup": _backup_card(data_dir),
        "problems": problems,
        "generated_at": now,
    }
