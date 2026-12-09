# Pozac brawler bodies, recoloured; AI only for Portraits

The **Fighters** use two packs by Pozac, one artist with one frame format (96×96 frames). Stefan uses "Street Brawler Character" (about 44px tall). Noche uses "Street Brawler Character Girl" (about 40px tall). The two Fighters are close in height and drawn in the same style, so attacks visibly land on each other. Each **Skin** is made by swapping colours on the original sprites. AI is never used on body frames. The **Player**'s likeness comes from hair and outfit colours in the fight, and from an AI-generated **Portrait** that is snapped to the pixel grid, locked to a palette, and cleaned up by hand. Gameplay hitboxes and hurtboxes are identical for both Fighters, whatever their art looks like.

The Pozac licence permits use and modification in games but forbids redistribution. Because this repo is public, the packs and anything derived from them stay out of git and are uploaded to the VPS at deploy time.

## Considered Options

- **Godinez Fighter + Pocket Fighter-style big heads** (the previous version of this ADR): CC0, but the 13×22 bodies looked too crude.
- **Streets of Fight (ansimuz)**: CC0 and polished. Rejected because its bodies (a ponytail girl and a muscular brawler with a headband) are far from the Players' looks.
- **Pozac Rebel for Stefan**: about 61px tall next to the 40px Girl, so his punches would visibly pass over her head. Shrinking pixel art by a non-integer factor damages the face and makes it flicker.
- **Pozac Urban for Stefan**: a close size match, but it has no block animation and longer hair.
- **AI-drawn bodies or reshaped clothing**: frames come out inconsistent and look AI-made. Shape changes, such as removing Girl's jacket, would need every frame redrawn.

## Consequences

- Neither pack has a dedicated crouch, so the crouched frames of the "lift object" animation stand in. Neither pack has a separate hair layer either, so recolours work on exact colours and are limited by region where a colour is shared.
- Noche's white skirt flowers are single pixels placed on every frame, not a colour swap.
