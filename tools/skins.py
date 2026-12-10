#!/usr/bin/env python3
"""Build the two Skins: recolour the Pozac tile sheets into assets/generated/{stefan,noche}.png.

  python3 tools/skins.py [--contact]   (from repo root; needs only Pillow)

Sources live in assets/vendor/pozac/ (gitignored, licence forbids redistribution); the outputs
keep the 96x96 cell layout of the source sheets and are gitignored too (ADR 0003).
Both packs are palette-limited (19 exact colours each), so recolouring is an exact-colour map.
Colours shared between body parts are split by region (neighbour majority / connected parts).
--contact also writes assets/generated/contact.png (idle frames of the original and the Skin) for a visual check.
Each assets/vendor/pozac/<name>/uppercut.png (a row of already-skinned 96x96 frames) is appended as the sheet's last row.
"""
import sys
from collections import Counter
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
VENDOR = ROOT / "assets/vendor/pozac"
OUT = ROOT / "assets/generated"
SOURCES = {
    "stefan": VENDOR / "stefan/Player/Player tile/Player 96X96 (1).png",
    "noche": VENDOR / "noche/Street Brawler Character Girl – 2D Beat 'Em Up Character Pack/Player tile/Player 96X96 (1).png",
}
CELL = 96


def hexc(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def table(pairs):
    return {hexc(a): hexc(b) for a, b in pairs.items()}


# Dark blonde, shared by both Skins (dark / mid / light / highlight).
BLOND = {"dark": "5a3f1c", "mid": "9a7232", "light": "c9a35a", "hi": "e8d29a"}

# ---- Stefan: hair cyan -> dark blonde, orange trousers -> blue jeans. Nothing is shared with these colours.
STEFAN = table({
    "047fa9": BLOND["dark"], "01c0d2": BLOND["mid"], "6be0ea": BLOND["light"], "d9f4f9": BLOND["hi"],
    "8d1113": "1d2f66", "cb2c17": "2f4f99", "f26b29": "4a78c8",
})

# ---- Noche
HAIR = table({"c26223": BLOND["light"], "a83e1e": BLOND["mid"]})
HAIR_DARK = (0x40, 0x0f, 0x22)  # also on the jacket: split by region
JACKET = table({"c01126": "ec7a1c", "8e0828": "bd5410", "5e0928": "8a3a0b"})
SKIRT = table({"4f799c": "62b04f", "436991": "4a9642", "2d4677": "2f6c33"})
BOOT = table({"414243": "744a2a", "404142": "5f3b20"})  # boots and smears behind them
INK = (0x1a, 0x14, 0x2a)  # outline/fists, but also part of the black crop top and boots
CROP_TOP = table({"1a142a": "f2f2fa", "414243": "c4c4d4", "404142": "c4c4d4"})
BOOT_PART = {**table({"1a142a": "3b2414"}), **BOOT}
FLOWER = hexc("ffffff")
NOCHE_PLAIN = {**HAIR, **JACKET, **SKIRT}


def neighbours(px, x, y, r=1):
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if (dx or dy) and 0 <= x + dx < CELL and 0 <= y + dy < CELL:
                p = px[x + dx, y + dy]
                if p[3]:
                    yield p[:3]


def recolour_plain(frame, mapping):
    px = frame.load()
    for y in range(CELL):
        for x in range(CELL):
            p = px[x, y]
            if p[3] and p[:3] in mapping:
                px[x, y] = mapping[p[:3]] + (255,)
    return frame


def recolour_stefan(frame):
    return recolour_plain(frame, STEFAN)


def dark_labels(frame):
    """{(x, y): 'hair'|'jacket'} for the colour shared by hair and jacket: majority of hair/jacket
    colours around the pixel, widening the radius on ties (hair also streams over the jacket)."""
    px = frame.load()
    label = {}
    for y in range(CELL):
        for x in range(CELL):
            if px[x, y][3] and px[x, y][:3] == HAIR_DARK:
                label[x, y] = "hair"
                for r in (1, 2, 3):
                    h = sum(c in HAIR for c in neighbours(px, x, y, r))
                    j = sum(c in JACKET for c in neighbours(px, x, y, r))
                    if h != j:
                        label[x, y] = "hair" if h > j else "jacket"
                        break
    return label


BLACKS = {INK, *BOOT}  # the black crop top and the black boots are drawn with the same colours
MIN_PART = 6  # smaller dark bits are fist/eye outlines and stay as drawn
MAX_CROP = 60  # ...and a long dark streak is a kick smear, not a crop top
JACKET_SHARE = 0.25  # a dark part mostly bordered by jacket is the crop top
BOOT_ZONE = 12  # ...unless it reaches the bottom of the sprite (crouched boots touch the jacket); not for a Fighter lying down, whose body is at the bottom


def black_parts(frame):
    """{(x, y): 'crop'|'boot'} for connected black parts big enough to be crop top or boots."""
    px = frame.load()
    opaque = [(x, y) for y in range(CELL) for x in range(CELL) if px[x, y][3]]
    bottom = max(y for _, y in opaque) if opaque else 0
    lying = bool(opaque) and 3 * (max(x for x, _ in opaque) - min(x for x, _ in opaque)) > 4 * (bottom - min(y for _, y in opaque))
    zone = 0 if lying else BOOT_ZONE
    seen, label = set(), {}
    for start in opaque:
        if start in seen or px[start][:3] not in BLACKS:
            continue
        part, todo = [], [start]
        seen.add(start)
        while todo:
            x, y = todo.pop()
            part.append((x, y))
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    q = (x + dx, y + dy)
                    if 0 <= q[0] < CELL and 0 <= q[1] < CELL and q not in seen and px[q][3] and px[q][:3] in BLACKS:
                        seen.add(q)
                        todo.append(q)
        if len(part) < MIN_PART:
            continue
        around = [c for x, y in part for c in neighbours(px, x, y) if c not in BLACKS]
        jacket = sum(c in JACKET for c in around) / max(1, len(around))
        crop = jacket >= JACKET_SHARE and len(part) <= MAX_CROP and max(y for _, y in part) < bottom - zone
        for q in part:
            label[q] = "crop" if crop else "boot"
    return label


SKIRT_FLOWERS = ((0.30, 0.45), (0.65, 0.30), (0.55, 0.80))  # (fraction across, fraction down) of the skirt's box


def flower_pixels(frame):
    """Single-pixel flowers: fixed fractions of the skirt's bounding box, snapped to a skirt pixel.
    Anchoring to the box keeps them riding with the skirt from frame to frame."""
    px = frame.load()
    cells = [(x, y) for y in range(CELL) for x in range(CELL) if px[x, y][3] and px[x, y][:3] in SKIRT]
    if len(cells) < 12:
        return []
    x0, x1 = min(c[0] for c in cells), max(c[0] for c in cells)
    y0, y1 = min(c[1] for c in cells), max(c[1] for c in cells)
    out = []
    for fx, fy in SKIRT_FLOWERS:
        tx, ty = x0 + fx * (x1 - x0), y0 + fy * (y1 - y0)
        best = min((c for c in cells if c not in out and all(abs(c[0] - o[0]) + abs(c[1] - o[1]) > 2 for o in out)),
                   key=lambda c: (c[0] - tx) ** 2 + (c[1] - ty) ** 2, default=None)
        if best:
            out.append(best)
    return out


def recolour_noche(frame):
    px = frame.load()
    dark, black, flowers = dark_labels(frame), black_parts(frame), flower_pixels(frame)
    for y in range(CELL):
        for x in range(CELL):
            if not px[x, y][3]:
                continue
            c = px[x, y][:3]
            if (x, y) in dark:
                px[x, y] = REGION_COLOUR[dark[x, y]] + (255,)
            elif (x, y) in black:
                px[x, y] = (CROP_TOP if black[x, y] == "crop" else BOOT_PART)[c] + (255,)
            elif c in NOCHE_PLAIN:
                px[x, y] = NOCHE_PLAIN[c] + (255,)
    for x, y in flowers:
        px[x, y] = FLOWER + (255,)
    return frame


REGION_COLOUR = {"hair": hexc(BLOND["dark"]), "jacket": hexc("5c2408")}
RECOLOUR = {"stefan": recolour_stefan, "noche": recolour_noche}


def build_sheet(name, src):
    sheet = Image.open(src).convert("RGBA")
    out = Image.new("RGBA", sheet.size)
    for cy in range(sheet.height // CELL):
        for cx in range(sheet.width // CELL):
            box = (cx * CELL, cy * CELL, (cx + 1) * CELL, (cy + 1) * CELL)
            out.paste(RECOLOUR[name](sheet.crop(box)), box[:2])
    return sheet, out


def main(argv):
    OUT.mkdir(parents=True, exist_ok=True)
    contact = []
    for name, src in SOURCES.items():
        if not src.exists():
            sys.exit(f"missing {src}: Pozac packs go in assets/vendor/pozac/ (see CREDITS.md)")
        orig, skin = build_sheet(name, src)
        extra = Image.open(VENDOR / name / "uppercut.png").convert("RGBA")
        full = Image.new("RGBA", (skin.width, skin.height + CELL))
        full.paste(skin)
        full.paste(extra, (0, skin.height))
        full.save(OUT / f"{name}.png")
        contact.append((orig, skin))
    if "--contact" in argv:  # rows: Stefan original, Stefan Skin, Noche original, Noche Skin
        picks, sc = ((0, 0), (2, 3), (4, 3), (7, 1), (12, 1), (16, 0), (9, 2)), 3
        sheet = Image.new("RGBA", (len(picks) * CELL * sc, 4 * CELL * sc), (60, 70, 90, 255))
        for i, im in enumerate(sum(contact, ())):
            for k, (r, c) in enumerate(picks):
                f = im.crop((c * CELL, r * CELL, (c + 1) * CELL, (r + 1) * CELL)).resize((CELL * sc,) * 2, Image.NEAREST)
                sheet.alpha_composite(f, (k * CELL * sc, i * CELL * sc))
        sheet.save(OUT / "contact.png")


if __name__ == "__main__":
    main(sys.argv[1:])
