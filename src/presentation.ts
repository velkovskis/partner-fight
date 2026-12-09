// Render-side polish: stage, Special Move / impact art, sound effects and Portrait screens.
// Everything here only reads sim state (or events derived from it by `observe`); it never feeds back into the sim.
import backUrl from '../assets/stage/back.png'
import floorUrl from '../assets/stage/floor.png'
import fireballUrl from '../assets/fx/fireball.png'
import iceShardUrl from '../assets/fx/ice-shard.png'
import castUrl from '../assets/fx/cast-flash.png'
import burstUrl from '../assets/fx/special-hit.png'
import punchHitUrl from '../assets/fx/punch-hit.png'
import kickHitUrl from '../assets/fx/kick-hit.png'
import blockUrl from '../assets/fx/block.png'
import punchSfx from '../assets/sfx/punch.mp3'
import kickSfx from '../assets/sfx/kick.mp3'
import blockSfx from '../assets/sfx/block.wav'
import specialSfx from '../assets/sfx/special.wav'
import koSfx from '../assets/sfx/ko.wav'
import { COOLDOWN_FRAMES, MAX_HP, MATCH_END_FRAMES, ROUNDS_TO_WIN, STAGE_W, projectileBox, type Match, type Side } from './sim/sim'
import type { Fx } from './events'

export const W = 640, H = 360, GROUND = 320
export const NAMES = ['Stefan', 'Noche'] as const
// Fighter colours (Portrait frames): magenta and cyan stand out from Stefan's blonde/blue jeans and Noche's orange jacket/green skirt.
export const FIGHTER_COLOURS = ['#ff3ec8', '#2de2e6'] as const

export const load = (src: string) => Object.assign(new Image(), { src })
const ready = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0
const back = load(backUrl), floor = load(floorUrl)
// Special Move art (SpritePilot, CC0): 32px strips facing right. Stefan throws fire, Noche ice.
const SPECIAL_ART = [load(fireballUrl), load(iceShardUrl)] as const
const FX_CELL = 32, FX_SCALE = 2 // same pixel size as the Fighters
const HEAD = 7 // source px from frame centre to the projectile's head, which sits on the hitbox

// One-shot effect sheets: `frames` cells of w×h side by side, drawn facing right; (ax, ay) is the source pixel put on the event point.
type Sheet = { img: HTMLImageElement; w: number; h: number; frames: number; ms: number; ax: number; ay: number }
const sheet = (url: string, w: number, h: number, frames: number, ms: number, ax = w / 2, ay = h / 2): Sheet => ({ img: load(url), w, h, frames, ms, ax, ay })
const CAST = sheet(castUrl, 32, 32, 5, 250, 3, 16) // the flash starts at the left of its frame: on the hand
const SPECIAL_HIT = sheet(burstUrl, 32, 32, 8, 530)
const PUNCH_HIT = sheet(punchHitUrl, 48, 40, 11, 660, 17, 21) // sprays right from its pivot
const KICK_HIT = sheet(kickHitUrl, 32, 32, 8, 530)
const BLOCK_HIT = sheet(blockUrl, 32, 32, 7, 390) // shield arc on the left, sparks thrown right

// Portraits are dropped into assets/portraits/{stefan,noche}.png (#10); until then a placeholder is drawn.
const portraitFiles = import.meta.glob<string>('../assets/portraits/*.png', { eager: true, query: '?url', import: 'default' })
const portraits = NAMES.map((n) => { const u = portraitFiles[`../assets/portraits/${n.toLowerCase()}.png`]; return u ? load(u) : null })

const icedSheets = new Map<HTMLImageElement, HTMLCanvasElement>()
/** A fire-coloured sheet with red and blue swapped, so Noche's cast flash and impact match her ice. */
const iced = (sheet: HTMLImageElement) => {
  let c = icedSheets.get(sheet)
  if (!c) {
    c = Object.assign(document.createElement('canvas'), { width: sheet.naturalWidth, height: sheet.naturalHeight })
    const g = c.getContext('2d')!
    g.drawImage(sheet, 0, 0)
    const img = g.getImageData(0, 0, c.width, c.height), d = img.data
    for (let i = 0; i < d.length; i += 4) { const r = d[i]!; d[i] = d[i + 2]!; d[i + 2] = r }
    g.putImageData(img, 0, 0)
    icedSheets.set(sheet, c)
  }
  return c
}

// ---- Sound: triggered by observed state changes, never from inside the sim.
const sfx = Object.fromEntries(Object.entries({ punch: punchSfx, kick: kickSfx, block: blockSfx, special: specialSfx, ko: koSfx }).map(([k, u]) => [k, Object.assign(new Audio(u), { preload: 'auto' })]))
const play = (k: string, volume = 0.6) => { const a = sfx[k]!.cloneNode() as HTMLAudioElement; a.volume = volume; a.play().catch(() => {}) } // blocked until the first key press; fine

// One-shot animations (hit, Block, cast flash, Special Move hit), timed by wall clock: presentation only.
type Effect = { sheet: Sheet; ice: boolean; x: number; y: number; dir: 1 | -1; at: number }
const effects: Effect[] = []
let shakeUntil = 0

/** Play the sound and spawn the effect for each event. */
export const playEvents = (events: Fx[], now = performance.now()) => {
  const spawn = (sheet: Sheet, e: Fx, dir: 1 | -1, ice = false) => effects.push({ sheet, ice, x: e.x, y: e.y, dir, at: now })
  for (const e of events) {
    if (e.kind === 'special') { play('special', 0.4); spawn(CAST, e, e.dir, e.fighter === 1) }
    else if (e.kind === 'ko') play('ko')
    else if (e.kind === 'block') { play('block'); spawn(BLOCK_HIT, e, e.dir) } // sparks fly back at the attacker
    else if (e.source === 'special') { play('kick'); shakeUntil = now + 200; spawn(SPECIAL_HIT, e, 1, e.fighter === 0) } // thrower's colours
    else if (e.source === 'punch') { play('punch'); spawn(PUNCH_HIT, e, e.dir === 1 ? -1 : 1) } // sprays into the Fighter hit
    else { play('kick'); spawn(KICK_HIT, e, 1) }
  }
}

/** Screen shake offset after a Special Move lands (draw the world translated by it). */
export const shake = (now = performance.now()) => (now < shakeUntil ? ((now / 33) & 1 ? 3 : -3) : 0)

// ---- World
// The Stage is tiled once into a 640×360 canvas and drawn as one image: tiles drawn separately at a
// non-integer screen scale leave hairline gaps between them.
let stage: HTMLCanvasElement | undefined
const STAGE_FLOOR_Y = 150
export const drawStage = (ctx: CanvasRenderingContext2D) => {
  if (!stage && ready(back) && ready(floor)) {
    stage = Object.assign(document.createElement('canvas'), { width: W, height: H })
    const g = stage.getContext('2d')!
    g.imageSmoothingEnabled = false
    g.fillStyle = '#10151f'; g.fillRect(0, 0, W, H)
    const bw = back.naturalWidth * 2
    for (let x = 0; x < W; x += bw) g.drawImage(back, x, 0, bw, back.naturalHeight * 2)
    const fw = floor.naturalWidth * 2
    for (let x = 0; x < W; x += fw) g.drawImage(floor, x, STAGE_FLOOR_Y, fw, floor.naturalHeight * 2)
    g.fillStyle = 'rgba(8,10,18,.72)'; g.fillRect(0, 0, W, 82) // keeps the HUD readable over the skyline
  }
  if (stage) ctx.drawImage(stage, 0, 0)
  else { ctx.fillStyle = '#10151f'; ctx.fillRect(0, 0, W, H) }
}

export const drawProjectiles = (ctx: CanvasRenderingContext2D, m: Match) => {
  const frame = Math.floor(m.tick / 5) % 8, size = FX_CELL * FX_SCALE // 8 frames at 12 fps
  for (const p of m.projectiles) {
    const art = SPECIAL_ART[p.owner]
    if (!ready(art)) continue
    const b = projectileBox(p)
    ctx.save()
    ctx.translate((b.x0 + b.x1) / 2, GROUND - (b.y0 + b.y1) / 2)
    ctx.scale(p.vx < 0 ? -1 : 1, 1)
    ctx.drawImage(art, frame * FX_CELL, 0, FX_CELL, FX_CELL, -size / 2 - HEAD * FX_SCALE, -size / 2, size, size)
    ctx.restore()
  }
}

export const drawEffects = (ctx: CanvasRenderingContext2D, now = performance.now()) => {
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i]!, s = e.sheet, f = Math.floor(((now - e.at) / s.ms) * s.frames)
    if (f >= s.frames) { effects.splice(i, 1); continue }
    if (!ready(s.img)) continue
    ctx.save()
    ctx.translate(e.x, GROUND - e.y)
    ctx.scale(e.dir, 1)
    ctx.drawImage(e.ice ? iced(s.img) : s.img, f * s.w, 0, s.w, s.h, -s.ax * FX_SCALE, -s.ay * FX_SCALE, s.w * FX_SCALE, s.h * FX_SCALE)
    ctx.restore()
  }
}

// ---- Portraits
/** A Player's Portrait in a `size` square at (x, y), or a placeholder until #10 delivers the picture. */
export const drawPortrait = (ctx: CanvasRenderingContext2D, n: Side, x: number, y: number, size: number) => {
  const p = portraits[n]
  ctx.fillStyle = '#1a1f2e'; ctx.fillRect(x, y, size, size)
  if (p && ready(p)) {
    // Portraits are stored larger than they are drawn: smooth the downscale, unlike the pixel-art sprites.
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(p, x, y, size, size)
    ctx.imageSmoothingEnabled = false
  } else {
    ctx.save(); ctx.fillStyle = FIGHTER_COLOURS[n]; ctx.globalAlpha *= 0.35
    ctx.beginPath(); ctx.arc(x + size / 2, y + size * 0.4, size * 0.22, 0, 7); ctx.fill()
    ctx.fillRect(x + size * 0.2, y + size * 0.7, size * 0.6, size * 0.3)
    ctx.restore()
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(size / 2.5)}px monospace`; ctx.textAlign = 'center'; ctx.fillText(NAMES[n][0]!, x + size / 2, y + size * 0.55)
  }
  ctx.lineWidth = 2; ctx.strokeStyle = FIGHTER_COLOURS[n]; ctx.strokeRect(x, y, size, size)
}

export const text = (ctx: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, align: CanvasTextAlign = 'center') => {
  ctx.fillStyle = '#fff'; ctx.font = `bold ${size}px monospace`; ctx.textAlign = align; ctx.fillText(t, x, y)
}

export const VS_MS = 2500
/** The versus screen shown before a Match. */
export const drawVs = (ctx: CanvasRenderingContext2D) => {
  ctx.fillStyle = '#0b0e17'; ctx.fillRect(0, 0, W, H)
  const size = 150, y = 70
  drawPortrait(ctx, 0, 60, y, size); drawPortrait(ctx, 1, W - 60 - size, y, size)
  text(ctx, 'VS', W / 2, y + size / 2 + 20, 64)
  text(ctx, NAMES[0], 60 + size / 2, y + size + 34, 24)
  text(ctx, NAMES[1], W - 60 - size / 2, y + size + 34, 24)
}

/** The Match-over overlay: both Portraits (the winner large, the other dimmed) and the rematch prompt. */
export const drawWin = (ctx: CanvasRenderingContext2D, m: Match) => {
  const w: Side = m.wins[0] > m.wins[1] ? 0 : 1
  ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, H)
  drawPortrait(ctx, w, W / 2 - 170, 40, 140)
  ctx.globalAlpha = 0.5; drawPortrait(ctx, w ? 0 : 1, W / 2 + 40, 90, 90); ctx.globalAlpha = 1
  text(ctx, `${NAMES[w]} wins the Match`, W / 2, 230, 36)
  text(ctx, 'Rematch: both Players press punch', W / 2, 270, 20)
  text(ctx, `${m.rematch.filter(Boolean).length}/2 ready`, W / 2, 300, 20)
}

/** Health, Cooldown and Round-win bars with each Fighter's Portrait and name. */
export const drawHud = (ctx: CanvasRenderingContext2D, m: Match) => {
  m.fighters.forEach((f, n) => {
    const w = 220, x = n === 0 ? 76 : STAGE_W - 76 - w
    drawPortrait(ctx, n as Side, n === 0 ? 12 : STAGE_W - 12 - 56, 12, 56)
    ctx.fillStyle = '#400'; ctx.fillRect(x, 30, w, 18)
    const fill = (w * f.hp) / MAX_HP
    ctx.fillStyle = '#e33'; ctx.fillRect(n === 0 ? x : x + w - fill, 30, fill, 18)
    text(ctx, NAMES[n]!, n === 0 ? x : x + w, 24, 16, n === 0 ? 'left' : 'right')
    const cd = (w * (COOLDOWN_FRAMES - f.cooldown)) / COOLDOWN_FRAMES // Cooldown bar: full = Special Move ready
    ctx.fillStyle = '#334'; ctx.fillRect(x, 70, w, 6)
    ctx.fillStyle = f.cooldown === 0 ? '#6f6' : '#68a'; ctx.fillRect(n === 0 ? x : x + w - cd, 70, cd, 6)
    for (let r = 0; r < ROUNDS_TO_WIN; r++) { ctx.fillStyle = r < m.wins[n]! ? '#fc0' : '#555'; ctx.fillRect(n === 0 ? x + r * 16 : x + w - 12 - r * 16, 54, 12, 12) }
  })
  if (m.phase === 'roundOver') text(ctx, 'KO!', W / 2, 150, 64)
  if (m.phase === 'matchOver' && m.timer >= MATCH_END_FRAMES) drawWin(ctx, m)
}
