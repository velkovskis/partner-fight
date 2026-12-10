# Credits

## Fighter sprites (Pozac)

Both **Fighter** bodies are by **Pozac**, purchased packs. Their licence permits use and modification in games but forbids
redistribution, so the packs and every file derived from them (`assets/vendor/pozac/`, `assets/generated/`) are gitignored and
never committed; they are placed on the build machine and the generated Skins are made at build time (`npm run skins`, `tools/skins.py`).

| Asset | Used for | Licence |
| --- | --- | --- |
| Pozac, "Street Brawler Character" (`Player.rar`), tile sheet `Player 96X96 (1).png` | Stefan's Skin, recoloured (hair, trousers) | Pozac commercial licence: use and modify in games, no redistribution |
| Pozac, "Street Brawler Character Girl – 2D Beat 'Em Up Character Pack", tile sheet `Player 96X96 (1).png` | Noche's Skin, recoloured (hair, jacket, crop top, skirt and flowers, boots) | Pozac commercial licence: use and modify in games, no redistribution |
| `uppercut.png` in each pack folder, a row of six already-recoloured frames drawn from the Pozac bodies | Both Skins' Uppercut, appended as the last sheet row | Pozac commercial licence: use and modify in games, no redistribution |

No frame of either body is AI-generated; the only edits are colour swaps and Noche's single-pixel skirt flowers.

## Special Move and impact art (CC0, except where a row says otherwise)

| Asset | Used for | Source | Licence |
| --- | --- | --- | --- |
| **Mira Forge**, Free Pixel Spell Effects: `fireball_64x64_sheet.png`, `ice_shard_64x64_sheet.png`, unchanged (`assets/fx/fireball.png`, `assets/fx/ice-shard.png`) | Stefan's Too Hot 2 Handle fireball (also the one he gathers in his Cinematic), the ice shard of Noche's Ice Ice Baby | https://miraforge.itch.io/free-pixel-spell-effects | Mira Forge free licence: free to use and modify in any project, credit optional, not to be redistributed as an asset pack |
| **SpritePilot**, Magic & Projectiles pack: `teleport-32px_strip12.png` (`assets/fx/light-column.png`) | The frost light in Noche's Cinematic | https://spritepilot.com/free-game-assets/magic | CC0 |
| **SpritePilot**, Combat Effects pack: `muzzle-flash-32px_strip5.png` (`assets/fx/cast-flash.png`), `parry-flash-32px_strip7.png` (`assets/fx/block.png`) | Special Move release flash (red/blue swapped at runtime for Noche), Block flash | https://spritepilot.com/free-game-assets/combat | CC0 |
| **SpritePilot**, Effects pack: `explosion-32px_strip10.png` (`assets/fx/explosion.png`) | Too Hot 2 Handle impact | https://spritepilot.com/free-game-assets/effects | CC0 |
| "Sparks (Fire, Ice, Blood)" by **Clint Bellanger**: the two ice rows of `sparks.png`, cropped unchanged (`assets/fx/ice-sparks-a.png`, `assets/fx/ice-sparks-b.png`) | Ice Ice Baby impact | https://opengameart.org/content/sparks-fire-ice-blood | [CC-BY 3.0](https://creativecommons.org/licenses/by/3.0/), attribution required |
| **SpritePilot**, Weather & Ambient pack: `snow-32px_strip16.png` (`assets/fx/snow.png`) | Snowfall in Noche's Cinematic | https://spritepilot.com/free-game-assets/weather | CC0 |
| **nerijs**, PVFX Foundry 1.3.0: `effects/impacts/punch-hit/lit/grid/sprite-sheet.png`, laid out as one row (`assets/fx/punch-hit.png`) | Punch hit | https://nerijs.itch.io/pvfx-foundry | CC0 |
| **cs5475**, Free Pixel Effects: `hit-sparks/hit-spark-32-b.png` (`assets/fx/kick-hit.png`) | Kick hit | https://cs5475.itch.io/free-pixel-effects | CC0 |

## Stage (CC0)

| Asset | Used for | Source | Licence |
| --- | --- | --- | --- |
| **Luis Zuno (ansimuz)**, "Streets of Fight": `back.png` (city skyline) and the pavement/road tile cropped from `tileset.png` (`assets/stage/`) | The one Stage | https://opengameart.org/content/streets-of-fight | CC0 |

## Main menu (CC-BY 3.0)

| Asset | Used for | Source | Licence |
| --- | --- | --- | --- |
| "Cyberpunk Street Environment" by **Luis Zuno (ansimuz)**, ansimuz.com: the three parallax layers, unchanged (`assets/menu/`) | Main menu background | https://opengameart.org/content/cyberpunk-street-environment | [CC-BY 3.0](https://creativecommons.org/licenses/by/3.0/), attribution required |

## Sound effects (CC0)

`assets/sfx/`. Vorbis originals converted to WAV (Safari does not play Ogg).

| File | Used for | Source | Licence |
| --- | --- | --- | --- |
| `punch.mp3` (`attack_hit_1.mp3`), `kick.mp3` (`attack_hit.mp3`) by **pauliuw** | Punch / kick hit | https://opengameart.org/content/attack-miss-or-hit-sounds2 | CC0 |
| `block.wav` (`impact.2.ogg`) by **StarNinjas** | Block | https://opengameart.org/content/10-impactshield-blocks | CC0 |
| `special.wav` (`105016__julien-matthey__jm-fx-fireball-01`) by **Julien Matthey** (submitted by diligentcircle) | Special Move Cinematic and release | https://opengameart.org/content/fireball-1 | CC0 |
| `ko.wav` (`die1.ogg`) by **TinyWorlds** | KO | https://opengameart.org/content/5-hit-sounds-dying | CC0 |

## Portraits

`assets/portraits/{stefan,noche}.png`: AI-generated pixel-art Portraits of the two Players, made for this game (ADR 0003), cropped and downscaled to 256×256. Not derived from the Pozac packs; the source photos are not in the repo.
