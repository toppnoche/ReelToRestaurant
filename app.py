"""
EazyDiner Share Reel — FastAPI Application
───────────────────────────────────────────
REST API + web dashboard for submitting Instagram reels
and viewing extracted restaurant & dish information.
"""

from __future__ import annotations

import traceback
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, Depends, HTTPException, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db, init_db
from models import User, SavedReel, SavedRestaurant, SavedDish
from services.reel_downloader import download_reel
from services.ai_extractor import extract_reel_info
from services.restaurant_matcher import match_restaurant

# ── App setup ──────────────────────────────────────────────────────────────

app = FastAPI(
    title="EazyDiner Share Reel",
    description="Extract restaurant & dish info from Instagram reels",
    version="1.0.0",
)

STATIC_DIR = Path(__file__).parent / "static"
STATIC_DIR.mkdir(exist_ok=True)
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

# New frontend (AIReelProject_new)
V2_PUBLIC_DIR = Path(__file__).parent / "AIReelProject_new" / "public"
if V2_PUBLIC_DIR.exists():
    app.mount("/v2/static", StaticFiles(directory=str(V2_PUBLIC_DIR)), name="static_v2")

templates = Jinja2Templates(directory=str(STATIC_DIR))


@app.on_event("startup")
def on_startup():
    init_db()
    # Seed a default user if none exist
    from database import SessionLocal
    db = SessionLocal()
    if db.query(User).count() == 0:
        db.add(User(name="Demo User", email="demo@eazydiner.com"))
        db.commit()
    db.close()


# ── Pydantic schemas ──────────────────────────────────────────────────────

class ShareReelRequest(BaseModel):
    reel_url: str
    user_id: int = 1


class SavedItemResponse(BaseModel):
    id: int
    reel_url: str
    reel_id: Optional[str]
    creator: Optional[str]
    caption: Optional[str]
    status: str
    restaurant_name: Optional[str] = None
    city: Optional[str] = None
    eazydiner_id: Optional[int] = None
    match_confidence: Optional[float] = None
    dishes: list[str] = []
    saved_at: Optional[str] = None

    class Config:
        from_attributes = True


# ── API Endpoints ─────────────────────────────────────────────────────────

@app.get("/v2", response_class=HTMLResponse)
def serve_v2_frontend():
    """Serve the new AIReelProject frontend."""
    html_path = V2_PUBLIC_DIR / "index.html"
    if html_path.exists():
        return HTMLResponse(content=html_path.read_text(encoding="utf-8"))
    raise HTTPException(status_code=404, detail="V2 frontend not found")

@app.post("/api/reels/share")
def share_reel(req: ShareReelRequest, db: Session = Depends(get_db)):
    """Submit a reel URL for processing — downloads, extracts, matches, and saves."""

    # 1. Validate user
    user = db.query(User).filter(User.id == req.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # 2. Create the saved reel record (status = processing)
    saved_reel = SavedReel(
        user_id=req.user_id,
        reel_url=req.reel_url,
        status="processing",
    )
    db.add(saved_reel)
    db.commit()
    db.refresh(saved_reel)

    try:
        # 3. Download reel
        reel_data = download_reel(req.reel_url)
        saved_reel.reel_id = reel_data.reel_id
        saved_reel.creator = reel_data.creator
        saved_reel.caption = reel_data.caption

        # 4. AI extraction
        extraction = extract_reel_info(
            caption=reel_data.caption,
            video_path=reel_data.video_path,
        )

        # 5. Match against EazyDiner DB
        match = match_restaurant(extraction.restaurant_name, extraction.city, extraction.address)

        # 6. Save restaurant
        saved_restaurant = SavedRestaurant(
            saved_reel_id=saved_reel.id,
            restaurant_name=extraction.restaurant_name or "Unknown",
            city=extraction.city,
            extracted_address=extraction.address,
            eazydiner_address=match.address if match.matched else None,
            eazydiner_id=match.eazydiner_id,
            match_confidence=match.score if match.matched else extraction.confidence,
        )
        db.add(saved_restaurant)
        db.flush()

        # 7. Save dishes
        for dish_name in extraction.dishes:
            db.add(SavedDish(
                saved_restaurant_id=saved_restaurant.id,
                dish_name=dish_name,
                detected_from=", ".join(extraction.source_signals),
            ))

        saved_reel.status = "completed"
        saved_reel.processed_at = datetime.now(timezone.utc)
        db.commit()

        return {
            "status": "completed",
            "reel_id": reel_data.reel_id,
            "restaurant": {
                "name": saved_restaurant.restaurant_name,
                "city": saved_restaurant.city,
                "extracted_address": saved_restaurant.extracted_address,
                "eazydiner_id": saved_restaurant.eazydiner_id,
                "match_confidence": saved_restaurant.match_confidence,
            },
            "dishes": extraction.dishes,
            "source_signals": extraction.source_signals,
        }

    except Exception as exc:
        saved_reel.status = "failed"
        db.commit()
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Processing failed: {str(exc)}")


@app.get("/api/saved")
def get_saved_items(user_id: int = 1, db: Session = Depends(get_db)):
    """Get all saved restaurants & dishes for a user, grouped by restaurant name."""
    reels = (
        db.query(SavedReel)
        .filter(SavedReel.user_id == user_id, SavedReel.status == "completed")
        .order_by(SavedReel.created_at.desc())
        .all()
    )

    # Group by restaurant name to deduplicate
    grouped: dict[str, dict] = {}

    for reel in reels:
        for rest in reel.restaurants:
            name = rest.restaurant_name or "Unknown"

            if name not in grouped:
                grouped[name] = {
                    "id": reel.id,
                    "reel_url": reel.reel_url,
                    "reel_id": reel.reel_id,
                    "creator": reel.creator,
                    "caption": reel.caption,
                    "status": reel.status,
                    "restaurant_name": name,
                    "city": rest.city,
                    "extracted_address": rest.extracted_address,
                    "eazydiner_id": rest.eazydiner_id,
                    "match_confidence": rest.match_confidence,
                    "dishes": set(),
                    "saved_at": reel.created_at.isoformat() if reel.created_at else None,
                    "save_count": 0,
                }

            entry = grouped[name]
            entry["save_count"] += 1

            # Merge unique dishes
            for d in rest.dishes:
                entry["dishes"].add(d.dish_name)

    # Convert sets to lists for JSON serialisation
    items = []
    for entry in grouped.values():
        entry["dishes"] = list(entry["dishes"])
        items.append(entry)

    return {"saved_items": items}


@app.get("/api/popular")
def get_popular_restaurants(user_id: int = 1, db: Session = Depends(get_db)):
    """Get restaurants that appear more than once in the user's saved items."""
    from collections import Counter

    reels = (
        db.query(SavedReel)
        .filter(SavedReel.user_id == user_id, SavedReel.status == "completed")
        .all()
    )

    # Count restaurant occurrences and collect data
    restaurant_counts: Counter = Counter()
    restaurant_data: dict[str, dict] = {}  # name -> latest data

    for reel in reels:
        for rest in reel.restaurants:
            name = rest.restaurant_name or "Unknown"
            restaurant_counts[name] += 1

            # Keep the data from the most recent occurrence
            if name not in restaurant_data or (reel.created_at and (
                not restaurant_data[name].get("saved_at") or
                reel.created_at.isoformat() > restaurant_data[name]["saved_at"]
            )):
                restaurant_data[name] = {
                    "restaurant_name": name,
                    "city": rest.city,
                    "extracted_address": rest.extracted_address,
                    "eazydiner_id": rest.eazydiner_id,
                    "match_confidence": rest.match_confidence,
                    "dishes": list({d.dish_name for d in rest.dishes}),
                    "saved_at": reel.created_at.isoformat() if reel.created_at else None,
                }

            # Merge unique dishes from all occurrences
            existing_dishes = set(restaurant_data[name].get("dishes", []))
            for d in rest.dishes:
                existing_dishes.add(d.dish_name)
            restaurant_data[name]["dishes"] = list(existing_dishes)

    # Filter to restaurants appearing 2+ times
    popular = []
    for name, count in restaurant_counts.most_common():
        if count < 2:
            break
        entry = restaurant_data[name].copy()
        entry["save_count"] = count
        popular.append(entry)

    return {"popular_restaurants": popular}


@app.get("/api/saved/{reel_id}")
def get_saved_item(reel_id: int, db: Session = Depends(get_db)):
    """Get details of a specific saved reel."""
    reel = db.query(SavedReel).filter(SavedReel.id == reel_id).first()
    if not reel:
        raise HTTPException(status_code=404, detail="Saved reel not found")

    restaurants = []
    for rest in reel.restaurants:
        restaurants.append({
            "name": rest.restaurant_name,
            "city": rest.city,
            "eazydiner_id": rest.eazydiner_id,
            "match_confidence": rest.match_confidence,
            "dishes": [{"name": d.dish_name, "detected_from": d.detected_from} for d in rest.dishes],
        })

    return {
        "id": reel.id,
        "reel_url": reel.reel_url,
        "reel_id": reel.reel_id,
        "creator": reel.creator,
        "caption": reel.caption,
        "status": reel.status,
        "restaurants": restaurants,
        "saved_at": reel.created_at.isoformat() if reel.created_at else None,
    }


@app.delete("/api/saved/{reel_id}")
def delete_saved_item(reel_id: int, db: Session = Depends(get_db)):
    """Remove a saved reel."""
    reel = db.query(SavedReel).filter(SavedReel.id == reel_id).first()
    if not reel:
        raise HTTPException(status_code=404, detail="Saved reel not found")
    db.delete(reel)
    db.commit()
    return {"status": "deleted", "id": reel_id}


# ── Web Dashboard ─────────────────────────────────────────────────────────

@app.get("/", response_class=HTMLResponse)
def dashboard(request: Request):
    """Serve the web dashboard."""
    return templates.TemplateResponse("index.html", {"request": request})
