"""Generate the extension icons (teal rounded square, white shield, teal check).

Usage: python tools/make_icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"
S = 1024  # draw large, then downsample for smooth edges


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def draw_master():
    top, bottom = (20, 184, 166), (13, 116, 106)  # teal-500 -> teal-700
    grad = Image.new("RGB", (S, S))
    gd = ImageDraw.Draw(grad)
    for y in range(S):
        gd.line([(0, y), (S, y)], fill=lerp(top, bottom, y / (S - 1)))

    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.23), fill=255)
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    img.paste(grad, (0, 0), mask)

    d = ImageDraw.Draw(img)
    # Shield outline as a polygon (top flat-ish, pointed bottom).
    cx = S / 2
    shield = []
    w, top_y, mid_y, bot_y = S * 0.30, S * 0.20, S * 0.52, S * 0.84
    shield.append((cx, top_y - S * 0.02))
    shield.append((cx + w, top_y + S * 0.07))
    shield.append((cx + w, mid_y))
    # curve down to the point
    steps = 24
    for i in range(1, steps + 1):
        t = i / steps
        x = cx + w * (1 - t) ** 1.4
        y = mid_y + (bot_y - mid_y) * (t ** 0.85)
        shield.append((x, y))
    for i in range(steps, -1, -1):
        t = i / steps
        x = cx - w * (1 - t) ** 1.4
        y = mid_y + (bot_y - mid_y) * (t ** 0.85)
        shield.append((x, y))
    shield.append((cx - w, mid_y))
    shield.append((cx - w, top_y + S * 0.07))
    d.polygon(shield, fill=(255, 255, 255, 255))

    # Check mark.
    check = [(S * 0.375, S * 0.515), (S * 0.47, S * 0.61), (S * 0.645, S * 0.425)]
    d.line(check, fill=(13, 148, 136, 255), width=int(S * 0.075), joint="curve")
    r = S * 0.0375
    for x, y in (check[0], check[-1]):
        d.ellipse([x - r, y - r, x + r, y + r], fill=(13, 148, 136, 255))
    return img


def main():
    OUT.mkdir(exist_ok=True)
    master = draw_master()
    for size in (16, 32, 48, 128):
        master.resize((size, size), Image.LANCZOS).save(OUT / f"icon{size}.png")
    print("icons written to", OUT)


if __name__ == "__main__":
    main()
