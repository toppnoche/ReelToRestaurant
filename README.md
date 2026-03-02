# 🍽️ EazyDiner ShareReel

EazyDiner ShareReel is an AI-powered pipeline and web application designed to automatically extract, identify, cross-reference, and save restaurant recommendations and signature dishes directly from Instagram Reels.

## 🚀 The Tech Stack

The application is built using a modern, lightweight, and incredibly fast stack:

### Backend
*   **[FastAPI](https://fastapi.tiangolo.com/)**: The core web framework. Chosen for its high performance, async capabilities, and auto-generated API documentation.
*   **[Uvicorn](https://www.uvicorn.org/)**: The lightning-fast ASGI server that runs the FastAPI application.
*   **[SQLAlchemy](https://www.sqlalchemy.org/)**: The Object Relational Mapper (ORM) used to interface seamlessly with our SQLite database, storing users, saved reels, restaurants, and dishes.

### Frontend (The "Aura" Theme)
*   **Vanilla HTML / JS / CSS**: No heavy JS frameworks required. The frontend uses a heavily customized, premium styling system featuring an animated mesh gradient background and highly responsive glassmorphism (frosted glass) components. 

### AI & Intelligence Libraries
*   **[Google GenAI API (`google-genai`)](https://aistudio.google.com/)**: Powers the primary intelligence. We use **Gemini 2.5 Flash** due to its incredible multimodal capabilities, allowing it to natively watch reels, read text overlays, and "listen" to audio simultaneously.
*   **[OpenAI API (`openai`)](https://platform.openai.com/)**: Operates as our highly resilient fallback intelligence and transcription layer (using Whisper / GPT-4o).
*   **[RapidFuzz (`rapidfuzz`)](https://github.com/maxbachmann/RapidFuzz)**: The blistering-fast string matching library used to cross-reference extracted restaurant names against the official EazyDiner candidate database.
*   **[yt-dlp](https://github.com/yt-dlp/yt-dlp) & [Instaloader](https://github.com/instaloader/instaloader)**: Redundant fetching mechanisms to ensure we can accurately download Instagram Reels and their metadata (captions, authors) regardless of platform obfuscation.

---

## 💡 Core Use Cases

### 1. Culinary Discovery & Bookmarking
Food enthusiasts frequently discover incredible restaurants in short-form Instagram Reels, but often lose track of the names or visually stunning dishes. EazyReel solves this by allowing users to simply paste the reel URL; the AI watches the video, extracts the restaurant's identity and signature dishes, and permanently bookmarks it in a beautifully organized digital dashboard.

### 2. Frictionless Deal Hunting
When a user sees an appetizing reel, they immediately want to know if they can afford to eat there or get a discount. EazyReel seamlessly bridges this gap. By instantly cross-referencing the extracted restaurant against the EazyDiner database, it surfaces active dining discounts (e.g., "15% Off + 25% Off") precisely when the user's intent is highest.

### 3. Trend Tracking for Content Creators
Food bloggers and content creators can use EazyReel to catalog the places they review or plan to visit. Instead of manually typing addresses and menus into a spreadsheet, dropping a reel link automatically builds a searchable database of trending dining spots.

### 4. Zero-Touch Dining Context
Instead of opening Google Maps or Zomato to painstakingly search for a place mentioned briefly in a 15-second video, the user delegates the tedious context-gathering to Gemini 2.5 Flash and OpenAI. The AI handles the visual reading, audio listening, and data extraction autonomously.

---

## 🌊 Pipeline Architecture & Data Flow

When a user pastes an Instagram Reel URL (`https://www.instagram.com/reel/...`) into the frontend, it triggers the core extraction pipeline.

### Phase 1: Ingestion (`services/reel_fetcher.py`)
1.  **Metadata Extraction**: We attempt to extract the video ID, the creator's handle (`@username`), and the original text caption.
2.  **Video Fetching**: The raw `.mp4` video file is downloaded locally.

### Phase 2: AI Intelligence Extraction (`services/ai_extractor.py`)
1.  **Primary Engine (Gemini 2.5 Flash)**: The `.mp4` file and the text caption are uploaded together to Gemini. Gemini is prompted to act as a food critic and extract the restaurant's `Name`, `City`, `Address Component`, and a list of visually/audibly mentioned `Dishes`.
2.  **Fallback Engine (OpenAI)**: If Gemini fails (or rate-limits), the pipeline seamlessly falls back to OpenAI. The video's audio is transcribed using Whisper, and GPT-4o parses the transcript and the Instagram caption together to extract the same data points.

### Phase 3: Cross-Reference Matching (`services/restaurant_matcher.py`)
Once AI extracts the raw `restaurant_name` and `city`, we must map it to a real `eazydiner_id` within our candidate database.

1.  **Strict Name Sanitization**: Both the AI's extracted name and the database candidate names are rigorously stripped of stop words (e.g., "The", "Cafe", "Restaurant", "Kitchen") to expose the core branded identity.
2.  **Threshold Enforcement**: We utilize `rapidfuzz` to score similarity. We enforce a strict minimum threshold of **80% similarity**.
3.  **Subset Sieve Algorithm (Anti-Hallucination):** To prevent generic words from matching long exact names (e.g., preventing "Sandwich" from matching "Savage Sandwich Shop"), we enforce a length-ratio check. If one name is significantly shorter than the other, we require an even tighter exact-character overlap, effectively blocking false positives while still gracefully allowing shorthand matches (like matching "Masala Synergy" to "Masala Synergy - IFC").

### Phase 4: Persistence & UI
1.  **Database Storage**: The sanitized restaurant name, the matched EazyDiner ID, confidence score, and extracted dishes are saved to the SQLite database under the user's profile.
2.  **Interactive Rendering**: The frontend displays the newly saved restaurant as a glass card. Any matched restaurant automatically receives an interactive "✓ EazyDiner" verification badge, which users can click to reveal the exact DB `eazydiner_id`.

---

## 🛠️ Running the Application

1. Ensure all dependencies are installed: `pip install -r requirements.txt`
2. Ensure you have the required API keys in simply `.env`:
   - `GEMINI_API_KEY`
   - `OPENAI_API_KEY`
3. Launch the Uvicorn server:
   ```bash
   python -m uvicorn app:app --host 127.0.0.1 --port 8000
   ```
4. Open your browser to `http://127.0.0.1:8000/`.
