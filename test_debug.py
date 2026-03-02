"""Debug script to test each step of the pipeline."""
import os, sys, json, traceback

# Force UTF-8 output on Windows
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
sys.stderr.reconfigure(encoding='utf-8', errors='replace')

from dotenv import load_dotenv
load_dotenv()

print("="*60)
print("STEP 1: Check .env loaded and API key")
print("="*60)
api_key = os.getenv("GEMINI_API_KEY", "")
print(f"  GEMINI_API_KEY present: {bool(api_key)}")
print(f"  GEMINI_API_KEY length: {len(api_key)}")
print(f"  First 8 chars: {api_key[:8]}...")
print()

print("="*60)
print("STEP 2: Download reel")
print("="*60)
from services.reel_downloader import download_reel
try:
    reel = download_reel("https://www.instagram.com/reel/DUN9D_AEkP4/")
    print(f"  reel_id: {reel.reel_id}")
    print(f"  video_path: {reel.video_path}")
    print(f"  video exists: {os.path.exists(reel.video_path) if reel.video_path else False}")
    caption_ascii = reel.caption[:200].encode('ascii', 'replace').decode('ascii') if reel.caption else 'NONE'
    print(f"  caption (ascii-safe): {caption_ascii}")
    print(f"  creator: {reel.creator}")
except Exception as e:
    traceback.print_exc()
    sys.exit(1)
print()

print("="*60)
print("STEP 3: Test caption extraction with Gemini")
print("="*60)
from services.ai_extractor import extract_from_caption, extract_from_video
try:
    cap_result = extract_from_caption(reel.caption)
    print(f"  Caption result: {json.dumps(cap_result, indent=2, ensure_ascii=True)}")
except Exception as e:
    print(f"  Caption extraction FAILED: {e}")
    traceback.print_exc()
print()

print("="*60)
print("STEP 4: Test video extraction with Gemini")
print("="*60)
if reel.video_path and os.path.exists(reel.video_path):
    file_size_mb = os.path.getsize(reel.video_path) / (1024*1024)
    print(f"  Video file size: {file_size_mb:.1f} MB")
    try:
        vid_result = extract_from_video(reel.video_path)
        print(f"  Video result: {json.dumps(vid_result, indent=2, ensure_ascii=True)}")
    except Exception as e:
        print(f"  Video extraction FAILED: {e}")
        traceback.print_exc()
else:
    print("  SKIPPED: no video file")
print()

print("="*60)
print("STEP 5: Test restaurant matcher")
print("="*60)
from services.restaurant_matcher import match_restaurant
match = match_restaurant("Indian Accent", "Delhi")
print(f"  Match result: matched={match.matched}, name={match.restaurant_name}, id={match.eazydiner_id}, score={match.score}, address={match.address}")
print()

print("ALL DONE")
