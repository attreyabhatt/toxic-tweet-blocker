"""Render Chrome Web Store images into store/ using headless Chrome.

Screenshots come from the real popup/dashboard/content script running on
seeded demo data (fake accounts) with a mocked chrome.* API.

Usage: python tools/render_store_assets.py
"""
import functools
import http.server
import re
import shutil
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
TEST = ROOT / "test"
OUT = ROOT / "store"
SHOTS = OUT / "screenshots"
PORT = 8799

CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "google-chrome",
]

JOBS = [
    # (output path, url path, width, height)
    (SHOTS / "1-feed-and-popup.png", "test/store-hero.html", 1280, 800),
    (SHOTS / "2-blocked-posts.png", "test/_dashboard-preview.html#blocked", 1280, 800),
    (SHOTS / "3-test-the-filter.png", "test/_dashboard-preview.html#test", 1280, 800),
    (SHOTS / "4-settings.png", "test/_dashboard-preview.html#settings", 1280, 800),
    (OUT / "promo-small-440x280.png", "test/store-tile.html", 440, 280),
    (OUT / "promo-marquee-1400x560.png", "test/store-tile.html?marquee", 1400, 560),
]


def find_chrome():
    for c in CHROME_CANDIDATES:
        if Path(c).exists() or shutil.which(c):
            return c
    sys.exit("Chrome or Edge not found")


def make_preview(page):
    """Copy popup/dashboard HTML into test/ with the mock + demo seed injected."""
    html = (ROOT / page / f"{page}.html").read_text(encoding="utf-8")
    html = html.replace(f'href="{page}.css"', f'href="../{page}/{page}.css"')
    html = html.replace(f'src="{page}.js"', f'src="../{page}/{page}.js"')
    inject = (
        '<script src="../src/shared.js"></script>\n'
        '  <script src="../src/classifier.js"></script>\n'
        '  <script src="store-seed.js"></script>\n'
        '  <script src="mock-chrome.js"></script>\n'
        '  <script src="../src/shared.js"></script>'
    )
    html = re.sub(r'<script src="\.\./src/shared\.js"></script>', inject, html, count=1)
    path = TEST / f"_{page}-preview.html"
    path.write_text(html, encoding="utf-8")
    return path


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = functools.partial(Quiet, directory=str(ROOT))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def shoot(chrome, url, out, w, h):
    with tempfile.TemporaryDirectory() as profile:
        subprocess.run(
            [
                chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
                "--force-device-scale-factor=1", f"--user-data-dir={profile}",
                f"--window-size={w},{h}", "--virtual-time-budget=5000",
                f"--screenshot={out}", url,
            ],
            check=True, capture_output=True, timeout=120,
        )
    img = Image.open(out).convert("RGB")  # Web Store wants 24-bit PNG, no alpha
    if img.size != (w, h):
        img = img.crop((0, 0, w, h)) if img.width >= w and img.height >= h else img.resize((w, h), Image.LANCZOS)
    img.save(out)
    print(f"{out.relative_to(ROOT)}  {img.size[0]}x{img.size[1]}")


def store_icon():
    """128x128 store icon: 96x96 artwork with 16px transparent padding (Web Store guideline)."""
    sys.path.insert(0, str(ROOT / "tools"))
    from make_icons import draw_master

    master = draw_master()
    master.resize((512, 512), Image.LANCZOS).save(TEST / "_icon-512.png")
    icon = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    icon.paste(master.resize((96, 96), Image.LANCZOS), (16, 16))
    icon.save(OUT / "store-icon-128.png")
    print("store/store-icon-128.png  128x128")


def main():
    chrome = find_chrome()
    SHOTS.mkdir(parents=True, exist_ok=True)
    temp = [make_preview("popup"), make_preview("dashboard")]
    store_icon()
    temp.append(TEST / "_icon-512.png")
    httpd = serve()
    try:
        for out, path, w, h in JOBS:
            shoot(chrome, f"http://127.0.0.1:{PORT}/{path}", out, w, h)
    finally:
        httpd.shutdown()
        for t in temp:
            t.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
