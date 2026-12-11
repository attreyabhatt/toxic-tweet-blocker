"""Build the Chrome Web Store upload zip: store/toxic-tweet-blocker-<version>.zip

Usage: python tools/package.py
"""
import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INCLUDE = ["manifest.json", "src", "popup", "dashboard", "ui", "icons"]


def main():
    version = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))["version"]
    out = ROOT / "store" / f"toxic-tweet-blocker-{version}.zip"
    out.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for item in INCLUDE:
            p = ROOT / item
            files = [p] if p.is_file() else sorted(f for f in p.rglob("*") if f.is_file())
            for f in files:
                z.write(f, f.relative_to(ROOT).as_posix())  # forward slashes
    print(out, out.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
