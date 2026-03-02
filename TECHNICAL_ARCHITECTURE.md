# 📘 EazyDiner ShareReel: Technical Architecture & Data Flow

This document provides a deep dive into how **ShareReel** processes Instagram Reels, extracts dining information using AI, and persists that data across a structured database for the frontend dashboard.

---

## 🏗️ System Architecture

ShareReel is built as a modular pipeline where each service handles a specific stage of the "Reel-to-Restaurant" transformation.

```mermaid
graph TD
    A[User Dashboard] -->|POST /api/reels/share| B[FastAPI Backend]
    B --> C[Phase 1: Ingestion]
    C --> D[Phase 2: AI Extraction]
    D --> E[Phase 3: Restaurant Matcher]
    E --> F[Phase 4: Persistence]
    F --> G[Dashboard: Refresh]
```

---

## 🗄️ Database Schema (`share_reel.db`)

The system uses a **SQLite** database with four interconnected tables to manage the lifecycle of a saved Reel.

### 1. `users`
Tracks the dashboard users.
*   **Columns:** `id`, `name`, `email`, `created_at`.

### 2. `saved_reels`
The central registry for every submitted URL.
*   **Columns:** `id`, `user_id`, `reel_url`, `reel_id`, `creator`, `caption`, `status` (processing/completed/failed), `processed_at`, `created_at`.

### 3. `saved_restaurants`
Stores the identified dining locations linked to a Reel.
*   **Columns:** `saved_reel_id`, `restaurant_name`, `city`, `extracted_address`, `eazydiner_address`, `eazydiner_id`, `match_confidence`.
*   **Note:** The `eazydiner_id` is only populated if our matching algorithm finds a confirmed entry in the EazyDiner database.

### 4. `saved_dishes`
Stores individual food items identified within the video.
*   **Columns:** `saved_restaurant_id`, `dish_name`, `detected_from` (caption/video/audio).

---

## 🌊 Step-by-Step Data Flow

When a user submits a Reel URL, the following **sequential lifecycle** occurs in the database:

### Phase 1: The "Seed" Phase (Instant)
As soon as the link is received, the backend creates a "placeholder" so the UI can show immediate feedback.
1.  **DB Action:** `INSERT` into `saved_reels`.
2.  **State:** `status = "processing"`.
3.  **UI:** A "Loading" glass card appears on the dashboard.

### Phase 2: The "Enrichment" Phase (2-4s)
The `reel_downloader` service scrapes Instagram for metadata.
1.  **DB Action:** `UPDATE` the `saved_reels` row.
2.  **State:** Fills in the `creator` handle and the raw text `caption`.

### Phase 3: The "Discovery" Phase (10-20s)
The core AI intelligence and matching logic execute in parallel.
1.  **AI Extraction:** Gemini/OpenAI analyzes the video and caption.
2.  **Fuzzy Matching:** `restaurant_matcher` compares extraction against the EazyDiner DB.
3.  **DB Action:** `INSERT` into `saved_restaurants` (linked to the Reel).
4.  **DB Action:** `INSERT` into `saved_dishes` (multiple rows for each food item found).

### Phase 4: The "Finalization" Phase (Final)
The pipeline closes the loop.
1.  **DB Action:** `UPDATE` the `saved_reels` row.
2.  **State:** `status = "completed"`.
3.  **UI:** The dashboard refreshes; the card now shows the restaurant name, dishes, and the **"✓ EazyDiner Verified"** badge.

---

## 🧠 Core Intelligence Logic

### 1. Multimodal AI Extraction (`services/ai_extractor.py`)
We use **Gemini 2.5 Flash** to simultaneously:
*   **Watch the Video:** Detect text in the background (menus, signage).
*   **Listen to Audio:** Transcribe voiceovers describing dishes.
*   **Read the Caption:** Parse emojis and hashtags for location cues.

### 2. High-Precision Matching (`services/restaurant_matcher.py`)
To prevent "hallucinations," we use **RapidFuzz** with two strict filters:
*   **80% Similarity Threshold:** Prevents weak matches.
*   **Subset Sieve Algorithm:** Ensures we don't match a generic word like "Pizza" to a specific shop like "Pista & Pizza" unless the core brand matches.

---

## 🛠️ Management & Monitoring

*   **Database File:** Located at `d:\antigravity\projects\share_reel\share_reel.db`.
*   **Logs:** The server output (via Uvicorn) tracks every extraction's confidence score and API latency.
*   **Retry Logic:** If AI extraction fails, the system automatically marks the Reel as `failed` in the DB, allowing the user to try again later.
