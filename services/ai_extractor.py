"""
AI Extraction Pipeline
──────────────────────
Hybrid AI extraction:
  • Caption / text  → OpenAI GPT-4o  (best-in-class text understanding)
  • Video analysis  → Google Gemini   (native video file support)
"""

from __future__ import annotations

import json
import re
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

from google import genai
from google.genai import types
import openai as openai_module

from config import (
    GEMINI_API_KEY, GEMINI_MODEL,
    OPENAI_API_KEY, OPENAI_MODEL,
)


@dataclass
class ExtractionResult:
    """Structured output from AI extraction."""
    restaurant_name: Optional[str] = None
    city: Optional[str] = None
    address: Optional[str] = None
    dishes: list[str] = field(default_factory=list)
    confidence: float = 0.0
    source_signals: list[str] = field(default_factory=list)
    raw_response: str = ""


# ── Prompt templates ──────────────────────────────────────────────────────

_CAPTION_PROMPT = """\
You are a food & restaurant extraction assistant for EazyDiner, an Indian restaurant discovery platform.

Analyse the following Instagram reel caption and extract:
1. **restaurant_name** — the full name of the restaurant mentioned (often multiple words, extract the complete name)
2. **city** — the city/location mentioned
3. **address** — any address, locality, landmark, or area mentioned (e.g., "Cyber Hub", "Khan Market", "Sector 29")
4. **dishes** — a list of specific dish names mentioned, along with a perceived rating out of 10

Important rules:
- Extract the FULL restaurant name even if it's multiple words (e.g., "Masala Synergy" not just "Masala")
- Only include actual dish names, NOT generic words like "food" or "meal"
- For each dish, assign a `rating` (integer 1-10) based on how enthusiastically it is described, explicit scores given, or visual reactions. Default to 7 if neutral.
- The city could be mentioned explicitly or inferred from locality names (e.g., "Cyber Hub" → "Gurgaon")
- For address, extract any locality, area, mall name, or street info even if partial
- If multiple restaurants are mentioned, pick the primary one
- Return ONLY valid JSON with no markdown formatting

Caption:
\"\"\"
{caption}
\"\"\"

Respond with this exact JSON structure:
{{"restaurant_name": "...", "city": "...", "address": "...", "dishes": [{{"name": "...", "rating": 9}}], "confidence": 0.0-1.0}}
"""

_VIDEO_PROMPT = """\
You are a food & restaurant extraction assistant for EazyDiner.

Analyse this Instagram reel video. Look for:
1. **Restaurant name** — from signage, menus, watermarks, or text overlays (extract the FULL multi-word name if present)
2. **City/Location** — from any location tags, text, or recognisable landmarks
3. **Address** — any locality, area, mall name, or street visible in signage, location tags, or text overlays
4. **Dish names** — identify specific dishes shown or mentioned (voiceover/text), along with a perceived rating out of 10

Important rules:
- Extract the FULL restaurant name even if it's multiple words
- Only include ACTUAL dish names, not generic terms
- For each dish, assign a `rating` (integer 1-10) based on creator's enthusiasm, explicit scores given, or visual reactions. Default to 7 if neutral.
- If multiple restaurants are mentioned, pick the primary one
- Return ONLY valid JSON with no markdown fences

Respond with this exact JSON structure:
{{"restaurant_name": "...", "city": "...", "address": "...", "dishes": [{{"name": "...", "rating": 9}}], "confidence": 0.0-1.0}}
"""


# ── Helpers ────────────────────────────────────────────────────────────────

def _parse_json_response(text: str) -> dict:
    """Best-effort extraction of JSON from an AI response that might
    include markdown fences or extra prose."""
    text = text.strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # Strip markdown code fences
    cleaned = re.sub(r"```(?:json)?\s*", "", text)
    cleaned = re.sub(r"```", "", cleaned).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    # Find first { … } block
    m = re.search(r"\{.*\}", cleaned, re.DOTALL)
    if m:
        try:
            return json.loads(m.group())
        except json.JSONDecodeError:
            pass

    return {}


def _build_gemini_client() -> genai.Client:
    """Create a Gemini client for video analysis."""
    if not GEMINI_API_KEY:
        raise RuntimeError(
            "GEMINI_API_KEY is not set. Please set it in your .env file."
        )
    return genai.Client(api_key=GEMINI_API_KEY)


def _build_openai_client() -> openai_module.OpenAI:
    """Create an OpenAI client for caption/text extraction."""
    if not OPENAI_API_KEY:
        raise RuntimeError(
            "OPENAI_API_KEY is not set. Please set it in your .env file."
        )
    return openai_module.OpenAI(api_key=OPENAI_API_KEY)


# ── Extraction functions ──────────────────────────────────────────────────

def extract_from_caption(caption: str) -> dict:
    """Use OpenAI GPT-4o to parse restaurant & dish info from the caption text."""
    if not caption or not caption.strip():
        return {}

    client = _build_openai_client()
    response = client.chat.completions.create(
        model=OPENAI_MODEL,
        messages=[
            {
                "role": "system",
                "content": "You are a precise food & restaurant data extractor for EazyDiner. Always respond with valid JSON only.",
            },
            {
                "role": "user",
                "content": _CAPTION_PROMPT.format(caption=caption),
            },
        ],
        temperature=0,
        response_format={"type": "json_object"},
    )
    raw = response.choices[0].message.content or ""
    return _parse_json_response(raw)


def extract_from_video(video_path: str) -> dict:
    """Use Gemini multimodal to analyse the reel video file."""
    path = Path(video_path)
    if not path.exists():
        return {}

    client = _build_gemini_client()

    # Upload the video file to Gemini
    video_file = client.files.upload(file=path)

    # Wait for the file to become ACTIVE
    max_wait = 60  # seconds
    poll_interval = 3
    waited = 0
    while waited < max_wait:
        video_file = client.files.get(name=video_file.name)
        if video_file.state and video_file.state.name == "ACTIVE":
            break
        print(f"[INFO] Video file state: {video_file.state}, waiting... ({waited}s)")
        time.sleep(poll_interval)
        waited += poll_interval
    else:
        print(f"[WARN] Video file did not become ACTIVE after {max_wait}s, state: {video_file.state}")

    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=[
            types.Content(
                role="user",
                parts=[
                    types.Part.from_uri(
                        file_uri=video_file.uri,
                        mime_type=video_file.mime_type,
                    ),
                    types.Part.from_text(text=_VIDEO_PROMPT),
                ],
            )
        ],
    )
    return _parse_json_response(response.text or "")


# ── Merge & deduplicate ───────────────────────────────────────────────────

def _merge_results(caption_result: dict, video_result: dict) -> ExtractionResult:
    """Combine caption and video extraction, prioritizing caption dicts and sorting/filtering dishes by rating."""
    sources: list[str] = []
    if caption_result:
        sources.append("caption")
    if video_result:
        sources.append("video")

    cap_conf = caption_result.get("confidence", 0) or 0
    vid_conf = video_result.get("confidence", 0) or 0

    # PRIORITY: Force use caption if it found a restaurant name. Fall back to video.
    if caption_result.get("restaurant_name"):
        primary = caption_result
    elif video_result.get("restaurant_name"):
        primary = video_result
    else:
        primary = caption_result or video_result or {}

    # Merge dishes: { "dish_name": highest_rating }
    dish_ratings: dict[str, int] = {}
    
    def _add_dishes(raw_dishes):
        for d in raw_dishes:
            if isinstance(d, dict):
                name = d.get("name", "").strip()
                rating = d.get("rating", 7)
            elif isinstance(d, str):
                name = d.strip()
                rating = 7
            else:
                continue
                
            if not name:
                continue
                
            lower_name = name.lower()
            # In case the exact same dish has different casings, we store the first casing
            # we see, but use lower() for deduplication. Let's find the existing preferred case name if it exists.
            existing_name = next((k for k in dish_ratings.keys() if k.lower() == lower_name), name)
            
            # Keep highest rating for duplicates
            if existing_name in dish_ratings:
                dish_ratings[existing_name] = max(dish_ratings[existing_name], rating)
            else:
                dish_ratings[existing_name] = rating

    _add_dishes(caption_result.get("dishes") or [])
    _add_dishes(video_result.get("dishes") or [])

    # Filter out dishes rated < 6, sort descending by rating
    filtered_sorted = sorted(
        [(name, r) for name, r in dish_ratings.items() if r >= 6],
        key=lambda x: x[1],
        reverse=True
    )
    final_dishes = [item[0] for item in filtered_sorted]

    # Pick address (always prefer primary source, fall back if missing)
    address = primary.get("address")
    if not address:
        fallback = video_result if primary is caption_result else caption_result
        address = (fallback or {}).get("address")

    return ExtractionResult(
        restaurant_name=primary.get("restaurant_name"),
        city=primary.get("city"),
        address=address,
        dishes=final_dishes,
        confidence=max(cap_conf, vid_conf),
        source_signals=sources,
    )


# ── Public API ─────────────────────────────────────────────────────────────

def extract_reel_info(
    caption: Optional[str] = None,
    video_path: Optional[str] = None,
) -> ExtractionResult:
    """
    Run the full multi-signal extraction pipeline.

    • Caption/text  → OpenAI GPT-4o  (fast, high accuracy, generous limits)
    • Video         → Google Gemini  (native video understanding)
    """
    caption_result: dict = {}
    video_result: dict = {}

    max_retries = 3
    retry_delay = 10  # seconds, doubles each retry

    if caption:
        for attempt in range(max_retries):
            try:
                caption_result = extract_from_caption(caption)
                if caption_result:
                    break
            except Exception as exc:
                wait = retry_delay * (2 ** attempt)
                print(f"[WARN] Caption extraction failed (attempt {attempt + 1}/{max_retries}): {exc}")
                if attempt < max_retries - 1:
                    print(f"[INFO] Retrying in {wait}s...")
                    time.sleep(wait)

    if video_path:
        for attempt in range(max_retries):
            try:
                video_result = extract_from_video(video_path)
                if video_result:
                    break
            except Exception as exc:
                wait = retry_delay * (2 ** attempt)
                print(f"[WARN] Video extraction failed (attempt {attempt + 1}/{max_retries}): {exc}")
                if attempt < max_retries - 1:
                    print(f"[INFO] Retrying in {wait}s...")
                    time.sleep(wait)

    result = _merge_results(caption_result, video_result)
    result.raw_response = json.dumps(
        {"caption": caption_result, "video": video_result}, indent=2, default=str
    )
    return result
