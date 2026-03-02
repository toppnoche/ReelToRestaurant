"""
Reel Ingestion Service
──────────────────────
Downloads an Instagram reel video and extracts its metadata
(caption, creator, reel ID) using yt-dlp and instaloader.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

from config import TEMP_VIDEO_DIR


@dataclass
class ReelData:
    """All data extracted from an Instagram reel."""
    reel_id: str
    video_path: Optional[str] = None
    caption: Optional[str] = None
    creator: Optional[str] = None
    title: Optional[str] = None
    like_count: Optional[int] = None
    comment_count: Optional[int] = None
    raw_meta: dict = field(default_factory=dict)


# ── Helpers ────────────────────────────────────────────────────────────────

_REEL_ID_RE = re.compile(r"/reel/([A-Za-z0-9_-]+)")


def extract_reel_id(url: str) -> str:
    """Pull the short-code out of an Instagram reel URL."""
    m = _REEL_ID_RE.search(url)
    if not m:
        raise ValueError(f"Could not extract reel ID from URL: {url}")
    return m.group(1)


def _yt_dlp_bin() -> str:
    """Return the yt-dlp binary path (prefer the venv copy)."""
    venv_bin = Path(sys.executable).parent / "yt-dlp.exe"
    if venv_bin.exists():
        return str(venv_bin)
    venv_bin = Path(sys.executable).parent / "yt-dlp"
    if venv_bin.exists():
        return str(venv_bin)
    return "yt-dlp"


# ── Main entry-point ──────────────────────────────────────────────────────

def download_reel(url: str) -> ReelData:
    """
    Download reel video + metadata via yt-dlp.

    Returns a populated ReelData instance.
    """
    reel_id = extract_reel_id(url)
    output_template = str(TEMP_VIDEO_DIR / f"{reel_id}.%(ext)s")
    info_file = TEMP_VIDEO_DIR / f"{reel_id}.info.json"

    # Clean URL — strip query params for yt-dlp reliability
    clean_url = url.split("?")[0]

    cmd = [
        _yt_dlp_bin(),
        "--no-check-certificates",
        "--write-info-json",
        "--output", output_template,
        "--format", "mp4/best",
        "--no-playlist",
        clean_url,
    ]

    result = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        timeout=120,
    )

    if result.returncode != 0:
        raise RuntimeError(
            f"yt-dlp failed (exit {result.returncode}):\n"
            f"stdout: {result.stdout[-500:]}\n"
            f"stderr: {result.stderr[-500:]}"
        )

    # Find the downloaded video file
    video_path: Optional[str] = None
    for ext in ("mp4", "webm", "mkv"):
        candidate = TEMP_VIDEO_DIR / f"{reel_id}.{ext}"
        if candidate.exists():
            video_path = str(candidate)
            break

    # Parse info JSON
    raw_meta: dict = {}
    caption: Optional[str] = None
    creator: Optional[str] = None
    title: Optional[str] = None
    like_count: Optional[int] = None
    comment_count: Optional[int] = None

    if info_file.exists():
        with open(info_file, encoding="utf-8") as f:
            raw_meta = json.load(f)
        caption = raw_meta.get("description", "")
        creator = raw_meta.get("uploader") or raw_meta.get("channel")
        title = raw_meta.get("title", "")
        like_count = raw_meta.get("like_count")
        comment_count = raw_meta.get("comment_count")

    return ReelData(
        reel_id=reel_id,
        video_path=video_path,
        caption=caption,
        creator=creator,
        title=title,
        like_count=like_count,
        comment_count=comment_count,
        raw_meta=raw_meta,
    )
