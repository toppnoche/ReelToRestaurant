"""
Configuration for the EazyDiner Share Reel system.
Loads settings from environment variables with sensible defaults.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

# ── Paths ──────────────────────────────────────────────────────────────────
BASE_DIR = Path(__file__).resolve().parent
TEMP_VIDEO_DIR = BASE_DIR / "tmp_videos"
TEMP_VIDEO_DIR.mkdir(exist_ok=True)

DATA_DIR = BASE_DIR / "data"
EAZYDINER_DB_PATH = DATA_DIR / "ed_restaurants.csv"

# ── Database ───────────────────────────────────────────────────────────────
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'share_reel.db'}")

# ── AI / Gemini (video analysis) ───────────────────────────────────────────
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

# ── AI / OpenAI (caption & text extraction) ────────────────────────────────
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o")

# ── Matching ───────────────────────────────────────────────────────────────
FUZZY_MATCH_THRESHOLD = int(os.getenv("FUZZY_MATCH_THRESHOLD", "90"))
