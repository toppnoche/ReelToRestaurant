"""
EazyDiner Restaurant Matcher
─────────────────────────────
Fuzzy-matches an extracted restaurant name + city against the
EazyDiner restaurant CSV database using RapidFuzz.
"""

from __future__ import annotations

import csv
import functools
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

from rapidfuzz import fuzz, process

from config import EAZYDINER_DB_PATH, FUZZY_MATCH_THRESHOLD

# ── City alias mapping ────────────────────────────────────────────────────
# The CSV uses grouped city names like "Delhi NCR".  The AI extractor may
# return sub-cities like "Delhi", "Gurgaon", "Noida", "Gurugram", etc.
# This mapping lets us translate those into the CSV's city_name values.

CITY_ALIASES: dict[str, list[str]] = {
    "delhi ncr": [
        "delhi", "new delhi", "gurgaon", "gurugram", "noida",
        "greater noida", "faridabad", "ghaziabad", "indirapuram",
    ],
    "mumbai": ["bombay", "navi mumbai", "thane"],
    "bangalore": ["bengaluru", "bangaluru"],
    "kolkata": ["calcutta"],
    "chennai": ["madras"],
    "hyderabad": ["secunderabad"],
    "pune": ["pimpri", "chinchwad", "pimpri-chinchwad"],
    "goa": ["panjim", "panaji", "calangute", "baga"],
}

# Build a reverse lookup:  alias → canonical csv city_name
_ALIAS_TO_CANONICAL: dict[str, str] = {}
for canonical, aliases in CITY_ALIASES.items():
    _ALIAS_TO_CANONICAL[canonical] = canonical
    for alias in aliases:
        _ALIAS_TO_CANONICAL[alias] = canonical


@dataclass
class MatchResult:
    """Result of matching against EazyDiner's DB."""
    matched: bool = False
    eazydiner_id: Optional[int] = None
    restaurant_name: Optional[str] = None
    city: Optional[str] = None
    address: Optional[str] = None
    score: float = 0.0


# ── Data loading (cached) ─────────────────────────────────────────────────

@functools.lru_cache(maxsize=1)
def _load_restaurant_db() -> list[dict]:
    """
    Load the restaurant CSV database and cache it in memory.

    Returns a list of dicts with keys: id, name, city, address.
    The CSV column 'city_name' is normalised to 'city' for consistency.
    """
    db_path = Path(EAZYDINER_DB_PATH)
    if not db_path.exists():
        return []

    restaurants: list[dict] = []
    with open(db_path, encoding="utf-8-sig", errors="replace") as f:
        reader = csv.DictReader(f)
        for row in reader:
            name = (row.get("name") or "").strip()
            if not name:
                continue
            restaurants.append({
                "id": int(row.get("id", 0)),
                "name": name,
                "city": (row.get("city_name") or "").strip(),
                "address": (row.get("address") or "").strip(),
            })
    return restaurants


@functools.lru_cache(maxsize=64)
def _get_city_candidates(city_key: str) -> tuple[list[dict], ...]:
    """
    Return (city_filtered, city_partial) candidate lists for a given city.
    Cached per unique city key to avoid re-filtering on repeated queries.
    Returns as a tuple of two lists.
    """
    restaurants = _load_restaurant_db()

    # Resolve alias → canonical CSV city name
    canonical = _ALIAS_TO_CANONICAL.get(city_key)

    if canonical:
        # Exact match on the canonical CSV city_name
        city_filtered = [
            r for r in restaurants
            if r["city"].lower() == canonical
        ]
        if city_filtered:
            return (city_filtered, [])

    # Substring / partial matching as fallback
    city_partial = [
        r for r in restaurants
        if city_key in r["city"].lower()
        or r["city"].lower() in city_key
    ]
    return ([], city_partial)


# ── Scoring weights ────────────────────────────────────────────────────────

NAME_WEIGHT = 0.7
ADDRESS_WEIGHT = 0.3


# ── Public API ─────────────────────────────────────────────────────────────

def match_restaurant(
    restaurant_name: Optional[str],
    city: Optional[str] = None,
    address: Optional[str] = None,
) -> MatchResult:
    """
    Find the best matching EazyDiner restaurant.

    Uses fuzzy string matching on the restaurant name, with optional
    city filtering to narrow results.  When *address* is provided,
    it is used as a secondary signal to re-rank candidates that share
    the same name but sit at different locations.
    """
    if not restaurant_name:
        return MatchResult()

    restaurants = _load_restaurant_db()
    if not restaurants:
        return MatchResult()

    # If city is provided, try city-filtered match first
    if city:
        city_key = city.strip().lower()
        city_filtered, city_partial = _get_city_candidates(city_key)

        if city_filtered:
            result = _best_match(restaurant_name, city_filtered, address)
            if result.matched:
                return result

        if city_partial:
            result = _best_match(restaurant_name, city_partial, address)
            if result.matched:
                return result

    # Fall back to matching across all restaurants
    return _best_match(restaurant_name, restaurants, address)


def _best_match(
    query: str,
    candidates: list[dict],
    address: Optional[str] = None,
) -> MatchResult:
    """
    Find the best fuzzy match from a list of restaurant dicts.

    When *address* is provided and multiple candidates score above the
    threshold on name, each candidate is re-ranked using a combined
    score:  0.7 × name_score  +  0.3 × address_score.
    """
    if not candidates:
        return MatchResult()

    query_norm = query.strip().lower()

    def _is_strict_match(extracted: str, db_name: str) -> bool:
        """Enforce strict exact or subset matching requirement with a similarity floor."""
        ext = extracted.lower()
        dbn = db_name.lower()
        
        # Exact or subset check
        is_subset = (ext == dbn or ext in dbn or dbn in ext)
        if not is_subset:
            return False
            
        # Similarity ratio floor (prevents generic words like "Sandwich" matching "Savage Sandwich Shop")
        ratio = fuzz.ratio(ext, dbn)
        return ratio >= 80

    names = [r["name"] for r in candidates]

    # ── Without address: simple best-of-one ──────────────────────────
    if not address or not address.strip():
        best = process.extractOne(
            query.strip(),
            names,
            scorer=fuzz.token_set_ratio,
        )
        if best is None:
            return MatchResult()

        matched_name, score, idx = best
        if score < FUZZY_MATCH_THRESHOLD:
            return MatchResult(score=score)

        if not _is_strict_match(query_norm, matched_name):
            return MatchResult(score=score)

        restaurant = candidates[idx]
        return MatchResult(
            matched=True,
            eazydiner_id=restaurant.get("id"),
            restaurant_name=restaurant.get("name"),
            city=restaurant.get("city"),
            address=restaurant.get("address"),
            score=score,
        )

    # ── With address: get top-N name matches and re-rank ─────────────
    top_n = process.extract(
        query.strip(),
        names,
        scorer=fuzz.token_set_ratio,
        limit=10,
    )

    if not top_n:
        return MatchResult()

    # Filter to those above the threshold
    above_threshold = [(name, score, idx) for name, score, idx in top_n
                       if score >= FUZZY_MATCH_THRESHOLD]

    if not above_threshold:
        # Best name score is below threshold
        return MatchResult(score=top_n[0][1])

    # Re-rank using combined name + address score
    addr_query = address.strip()
    best_combined = 0.0
    best_restaurant = None
    best_name_score = 0.0

    for matched_name, name_score, idx in above_threshold:
        if not _is_strict_match(query_norm, matched_name):
            continue

        candidate = candidates[idx]
        addr_score = fuzz.token_set_ratio(
            addr_query, candidate.get("address", "")
        )
        combined = (NAME_WEIGHT * name_score) + (ADDRESS_WEIGHT * addr_score)

        if combined > best_combined:
            best_combined = combined
            best_restaurant = candidate
            best_name_score = name_score

    if best_restaurant is None:
        return MatchResult()

    return MatchResult(
        matched=True,
        eazydiner_id=best_restaurant.get("id"),
        restaurant_name=best_restaurant.get("name"),
        city=best_restaurant.get("city"),
        address=best_restaurant.get("address"),
        score=best_combined,
    )
