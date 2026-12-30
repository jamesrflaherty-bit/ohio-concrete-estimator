"""Recolors tools/logo.png (gold on navy) to each estimator's own colors and writes logo.webp beside its config.json.
Run again after changing branding.primaryDark or branding.accent:  python3 tools/logo.py   (needs Pillow)"""
import json, pathlib
from PIL import Image

root = pathlib.Path(__file__).resolve().parent.parent
art = Image.open(root / "tools/logo.png").convert("RGBA")
art = art.crop(art.getbbox())
NAVY, GOLD = (10, 30, 52), (221, 172, 90)
span = [g - n for g, n in zip(GOLD, NAVY)]
size = sum(s * s for s in span)
rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]

for folder in ["", "fence", "roof", "septic", "remodel"]:
    b = json.loads((root / folder / "config.json").read_text())["branding"]
    dark, light = rgb(b["primaryDark"]), rgb(b["accent"])
    out = Image.new("RGBA", art.size)
    px = []
    for p in zip(*[iter(art.tobytes())] * 4):
        k = max(0, min(1, sum((p[i] - NAVY[i]) * span[i] for i in range(3)) / size))  # 0 = the navy, 1 = the gold
        px.append(tuple(round(dark[i] + (light[i] - dark[i]) * k) for i in range(3)) + (p[3],))
    out.putdata(px)
    side = max(out.size)
    sq = Image.new("RGBA", (side, side))
    sq.paste(out, ((side - out.width) // 2, (side - out.height) // 2))
    sq.resize((144, 144), Image.LANCZOS).save(root / folder / "logo.webp", quality=90)
