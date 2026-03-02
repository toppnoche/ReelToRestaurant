import os
import json
from dotenv import load_dotenv
load_dotenv()

from services.reel_downloader import download_reel
from services.ai_extractor import extract_reel_info

url = "https://www.instagram.com/reel/DUN9D_AEkP4/"
print(f"Downloading {url} ...")
reel_data = download_reel(url)
print(f"Downloaded: {reel_data.video_path}, caption: {bool(reel_data.caption)}")

print("Extracting...")
try:
    result = extract_reel_info(
        caption=reel_data.caption,
        video_path=reel_data.video_path,
    )
    print("Result:", result)
except Exception as e:
    import traceback
    traceback.print_exc()

print("Done.")
