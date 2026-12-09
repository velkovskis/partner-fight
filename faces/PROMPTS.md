# Portrait prompts (free ChatGPT / Gemini)

One **Portrait** per **Player**, in the style of the Pozac **Fighters** (ADR 0003). Raw photos and
raw AI output go in `faces/photos/` and `faces/raw/` (gitignored; the repo is public, never commit them).

## Before you start
1. `faces/style-ref` (needs the Pozac packs in `assets/vendor/pozac`) writes `faces/style/`:
   `stefan-head-x8.png`, `noche-head-x8.png`, `palette.png`. These are Pozac-derived: never commit.
2. Fill the `{HAIR}` / `{OUTFIT}` slots below with the colours chosen for that Player's **Skin**.
   Defaults match the unrecoloured packs: Stefan = teal hair, purple tee; Noche = ginger-brown hair, red jacket with blue denim skirt. Use the same colours as the Fighter's recolour so Portrait and body agree.

## Attach to every request
- The Player's photo (front-facing, good light, from `faces/photos/`).
- That Player's `faces/style/<name>-head-x8.png` (style/shading reference).
- `faces/style/palette.png` (colour reference).

## Prompt (same for both; ChatGPT and Gemini)

> Using the attached photo, draw a bust portrait of this person as 16-bit pixel art in the style of
> Street Fighter 2 / Capcom CPS-1 character-select portraits. Front-facing or slight 3/4 view, head
> and shoulders, confident fighting-game expression. Keep their real face shape, hairstyle, glasses
> and facial hair so they are recognisable. Hair colour: {HAIR}. Outfit: {OUTFIT}.
> Style: chunky hand-placed pixels, hard 1px dark outline, flat cel shading with 2–3 tones per
> material, dithering only sparingly, NO anti-aliasing, NO gradients, NO blur, NO soft glow.
> Use only a small palette (at most 16 colours) close to the attached palette image and shading like
> the attached sprite head crop. Plain solid flat single-colour background (pure #FF00FF magenta) so
> it can be removed. Square canvas, subject centred and filling most of the frame. No text, no
> frame, no watermark.

Per-Player fill-ins:
- **Stefan**: `{HAIR}` = teal / cyan, `{OUTFIT}` = dark purple t-shirt (change to his Skin colours).
- **Noche**: `{HAIR}` = ginger brown, `{OUTFIT}` = red jacket over a dark top (change to her Skin colours).

Tips: ask for "larger pixels / lower resolution, around 64x64 pixel grid" if the result looks smooth;
regenerate until the face reads at small size. Save the winner to `faces/raw/<name>.png`.

## Snap to the pixel grid
```
faces/snap faces/raw/stefan.png -o faces/stefan.png   # -> stefan.png (<=48px, palette-locked, transparent) + stefan-x8.png preview
```
Options: `--size 48`, `--colors 16` (used only when no palette is found), `--palette FILE`, `--box`
(average instead of nearest-neighbour; try it if nearest looks noisy). With `faces/style/palette.png`
present, colours are locked to the Pozac palette; otherwise an adaptive palette is built from the
image. Compare the `-x8.png` previews, pick one, then hand-clean the 48x48 PNG in any pixel editor.
Test: `python3 -m unittest faces/test_snap.py`.
