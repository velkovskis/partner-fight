# Credits

## Fighter sprites (Pozac)

Both **Fighter** bodies are by **Pozac**, purchased packs. Their licence permits use and modification in games but forbids
redistribution, so the packs and every file derived from them (`assets/vendor/pozac/`, `assets/generated/`) are gitignored and
never committed; they are placed on the build machine and the generated Skins are made at build time (`npm run skins`, `tools/skins.py`).

| Asset | Used for | Licence |
| --- | --- | --- |
| Pozac, "Street Brawler Character" (`Player.rar`), tile sheet `Player 96X96 (1).png` | Stefan's Skin, recoloured (hair, trousers) | Pozac commercial licence: use and modify in games, no redistribution |
| Pozac, "Street Brawler Character Girl – 2D Beat 'Em Up Character Pack", tile sheet `Player 96X96 (1).png` | Noche's Skin, recoloured (hair, jacket, crop top, skirt and flowers, boots) | Pozac commercial licence: use and modify in games, no redistribution |

No frame of either body is AI-generated; the only edits are colour swaps and Noche's single-pixel skirt flowers.

## Special Move and impact art (CC0)

| Asset | Used for | Source | Licence |
| --- | --- | --- | --- |
| **SpritePilot**, Magic & Projectiles pack: `fireball-32px_strip8.png` (`assets/fx/fireball.png`), `ice-shard-32px_strip8.png` (`assets/fx/ice-shard.png`) | Stefan's and Noche's Special Move projectiles | https://spritepilot.com/free-game-assets/magic | CC0 |
| **SpritePilot**, Combat Effects pack: `muzzle-flash-32px_strip5.png` (`assets/fx/cast-flash.png`), `critical-hit-32px_strip8.png` (`assets/fx/special-hit.png`), `parry-flash-32px_strip7.png` (`assets/fx/block.png`) | Special Move cast flash and impact (red/blue swapped at runtime for Noche), Block flash | https://spritepilot.com/free-game-assets/combat | CC0 |
| **nerijs**, PVFX Foundry 1.3.0: `effects/impacts/punch-hit/lit/grid/sprite-sheet.png`, laid out as one row (`assets/fx/punch-hit.png`) | Punch hit | https://nerijs.itch.io/pvfx-foundry | CC0 |
| **cs5475**, Free Pixel Effects: `hit-sparks/hit-spark-32-b.png` (`assets/fx/kick-hit.png`) | Kick hit | https://cs5475.itch.io/free-pixel-effects | CC0 |

## Stage (CC0)

| Asset | Used for | Source | Licence |
| --- | --- | --- | --- |
| **Luis Zuno (ansimuz)**, "Streets of Fight": `back.png` (city skyline) and the pavement/road tile cropped from `tileset.png` (`assets/stage/`) | The one Stage | https://opengameart.org/content/streets-of-fight | CC0 |

## Sound effects (CC0)

`assets/sfx/`. Vorbis originals converted to WAV (Safari does not play Ogg).

| File | Used for | Source | Licence |
| --- | --- | --- | --- |
| `punch.mp3` (`attack_hit_1.mp3`), `kick.mp3` (`attack_hit.mp3`) by **pauliuw** | Punch / kick hit | https://opengameart.org/content/attack-miss-or-hit-sounds2 | CC0 |
| `block.wav` (`impact.2.ogg`) by **StarNinjas** | Block | https://opengameart.org/content/10-impactshield-blocks | CC0 |
| `special.wav` (`105016__julien-matthey__jm-fx-fireball-01`) by **Julien Matthey** (submitted by diligentcircle) | Special Move throw | https://opengameart.org/content/fireball-1 | CC0 |
| `ko.wav` (`die1.ogg`) by **TinyWorlds** | KO | https://opengameart.org/content/5-hit-sounds-dying | CC0 |

## Portraits

`assets/portraits/{stefan,noche}.png`: AI-generated pixel-art Portraits of the two Players, made for this game (ADR 0003), cropped and downscaled to 256×256. Not derived from the Pozac packs; the source photos are not in the repo.
