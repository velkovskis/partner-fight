# Pocket Fighter big-head style; AI draws heads only, never bodies

**Fighter** bodies come from one CC0 base sprite pack (Godinez Fighter) shared by both Fighters; each **Skin** adds an oversized head (~16×16 on the body's pixel grid), in the style of Capcom's *Pocket Fighter*, so the Players' likenesses stay readable on a 13×22 body. Heads are AI-generated from a photo plus a base-sprite style reference, then mechanically snapped to the pixel grid and the base pack's palette, then hand-cleaned. Only a few head states per Player are drawn (neutral, hurt, KO) and pinned onto every body frame by code.

## Considered Options

- **AI-drawn bodies/animation frames**: frames don't line up with each other and the result looks AI-made, which is exactly what we're avoiding. Missing frames (e.g. crouch) are faked from existing frames instead.
- **Normal proportions**: a ~5px face can't carry a likeness.
- **Ripped Capcom sprites**: copyrighted; only CC0/CC-BY assets are allowed so the game can be public.
