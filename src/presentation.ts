// Render-side polish: stage, Special Move / impact art, sound effects and Portrait screens.
// Everything here only reads sim state (or events derived from it by `observe`); it never feeds back into the sim.
import backUrl from '../assets/stage/back.png'
import floorUrl from '../assets/stage/floor.png'
import fireballUrl from '../assets/fx/fireball.png'
import iceShardUrl from '../assets/fx/ice-shard.png'
import castUrl from '../assets/fx/cast-flash.png'
import explosionUrl from '../assets/fx/explosion.png'
import iceSparksAUrl from '../assets/fx/ice-sparks-a.png'
import iceSparksBUrl from '../assets/fx/ice-sparks-b.png'
import columnUrl from '../assets/fx/light-column.png'
import snowUrl from '../assets/fx/snow.png'
import punchHitUrl from '../assets/fx/punch-hit.png'
import kickHitUrl from '../assets/fx/kick-hit.png'
import blockUrl from '../assets/fx/block.png'
import punchSfx from '../assets/sfx/punch.mp3'
import kickSfx from '../assets/sfx/kick.mp3'
import blockSfx from '../assets/sfx/block.wav'
import specialSfx from '../assets/sfx/special.wav'
import koSfx from '../assets/sfx/ko.wav'
import { CINEMATIC_FRAMES, MAX_HP, MATCH_END_FRAMES, METER_MAX, ROUNDS_TO_WIN, RUSH, STAGE_W, hitbox, projectileBox, type Match, type Side } from './sim/sim'
import type { Fx } from './events'

export const W = 640, H = 360, GROUND = 320
// A window wider than 16:9 shows more of the Stage either side of the 640-wide picture, so whatever spans the screen is drawn this wide.
// shortcut: reaches one picture-width past each edge (a 48:9 window), widen if a wider screen ever turns up.
const WIDE_X = -W, WIDE_W = 3 * W
/** Fill the whole screen with a colour. */
export const cover = (ctx: CanvasRenderingContext2D, colour: string) => { ctx.fillStyle = colour; ctx.fillRect(WIDE_X, 0, WIDE_W, H) }
/** Black letterbox bars `top` and `bottom` px tall. */
export const letterbox = (ctx: CanvasRenderingContext2D, top: number, bottom: number) => { ctx.fillStyle = '#000'; ctx.fillRect(WIDE_X, 0, WIDE_W, top); ctx.fillRect(WIDE_X, H - bottom, WIDE_W, bottom) }
export const NAMES = ['Stefan', 'Noche'] as const
// Fighter colours (Portrait frames): magenta and cyan stand out from Stefan's blonde/blue jeans and Noche's orange jacket/green skirt.
export const FIGHTER_COLOURS = ['#ff3ec8', '#2de2e6'] as const

export const load = (src: string) => Object.assign(new Image(), { src })
const ready = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0
const back = load(backUrl), floor = load(floorUrl)
// Special Move art (Mira Forge): 8-frame loops of 64×64 hard-edged pixel art facing right, drawn at the Fighters' pixel size.
// (hx, hy): the source pixel put on the stage point (the fireball's centre, the shard's tip).
type Spell = { img: HTMLImageElement; hx: number; hy: number }
const FIREBALL: Spell = { img: load(fireballUrl), hx: 47, hy: 32 }
const ICE_SHARD: Spell = { img: load(iceShardUrl), hx: 61, hy: 32 }
const SPELL_CELL = 64, BALL_R = 14 // BALL_R: the fireball's radius in source px
const column = load(columnUrl), snow = load(snowUrl) // Noche's cinematic: frost light and snowfall (SpritePilot, CC0)
const FX_CELL = 32, FX_SCALE = 2 // same pixel size as the Fighters
const HANDS_UP = 90 // Stefan's raised hands above the ground

// One-shot effect sheets: `frames` cells of w×h side by side, drawn facing right; (ax, ay) is the source pixel put on the event point.
type Sheet = { img: HTMLImageElement; w: number; h: number; frames: number; ms: number; ax: number; ay: number; scale: number }
const sheet = (url: string, w: number, h: number, frames: number, ms: number, ax = w / 2, ay = h / 2, scale = FX_SCALE): Sheet => ({ img: load(url), w, h, frames, ms, ax, ay, scale })
const CAST = sheet(castUrl, 32, 32, 5, 250, 3, 16) // the flash starts at the left of its frame: on the hand
const SPECIAL_HIT = sheet(explosionUrl, 32, 32, 10, 700, 16, 16, 4)
const ICE_HIT = [sheet(iceSparksAUrl, 64, 64, 4, 600, 32, 32, 4), sheet(iceSparksBUrl, 64, 64, 4, 600, 32, 32, 4)] // two variations, played together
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
const play = (k: string, volume = 0.6, rate = 1) => { const a = sfx[k]!.cloneNode() as HTMLAudioElement; a.volume = volume; a.playbackRate = rate; a.play().catch(() => {}) } // blocked until the first key press; fine

// One-shot animations (hit, Block, cast flash, Special Move hit), timed by wall clock: presentation only.
type Effect = { sheet: Sheet; ice: boolean; x: number; y: number; dir: 1 | -1; at: number }
const effects: Effect[] = []
let shakeUntil = 0

/** Play the sound and spawn the effect for each event. */
export const playEvents = (events: Fx[], now = performance.now()) => {
  const spawn = (sheet: Sheet, e: Fx, dir: 1 | -1, ice = false) => effects.push({ sheet, ice, x: e.x, y: e.y, dir, at: now })
  for (const e of events) {
    if (e.kind === 'cinematic') play('special', 0.5)
    else if (e.kind === 'special') { play('special', 0.4, 1.5); shakeUntil = now + 150; spawn(CAST, e, e.dir, e.fighter === 1) }
    else if (e.kind === 'ko') play('ko')
    else if (e.kind === 'block') { play('block'); spawn(BLOCK_HIT, e, e.dir) } // sparks fly back at the attacker
    else if (e.source === 'special') { // the attacker's element: Stefan (hit Fighter 1) explodes, Noche shatters ice
      play('kick'); shakeUntil = now + 400
      if (e.fighter === 0) for (const s of ICE_HIT) { spawn(s, e, 1); spawn(s, e, -1) } // mirrored too: a dense burst
      else spawn(SPECIAL_HIT, e, 1)
    }
    else if (e.source === 'punch') { play('punch'); spawn(PUNCH_HIT, e, e.dir === 1 ? -1 : 1) } // sprays into the Fighter hit
    else { play('kick'); spawn(KICK_HIT, e, 1) }
  }
}

/** Screen shake offset after a Special Move lands (draw the world translated by it). */
export const shake = (now = performance.now()) => (now < shakeUntil ? ((now / 33) & 1 ? 3 : -3) : 0)

// ---- World
// The Stage is tiled once into one canvas (WIDE_W across) and drawn as one image: tiles drawn separately at a
// non-integer screen scale leave hairline gaps between them.
let stage: HTMLCanvasElement | undefined
const STAGE_FLOOR_Y = 150
/** 0..1: how far the picture is pushed into the Special Move cinematic (in over its first 12 ticks, out over its last 8); 0 outside it.
 *  Timed by the sim's `cinematic` phase, so both devices show the same frame. */
const push = (m: Match) => (m.phase === 'cinematic' ? Math.min(1, (m.timer + 1) / 12, (CINEMATIC_FRAMES - m.timer) / 8) : 0)

/** During a cinematic the camera pushes in on the caster (the transform stays on `ctx` for the rest of the world) and the Stage dims. */
export const drawStage = (ctx: CanvasRenderingContext2D, m: Match) => {
  if (!stage && ready(back) && ready(floor)) {
    stage = Object.assign(document.createElement('canvas'), { width: WIDE_W, height: H })
    const g = stage.getContext('2d')!
    g.imageSmoothingEnabled = false
    g.fillStyle = '#10151f'; g.fillRect(0, 0, WIDE_W, H)
    const bw = back.naturalWidth * 2
    for (let x = (W % bw) - bw; x < WIDE_W; x += bw) g.drawImage(back, x, 0, bw, back.naturalHeight * 2) // a tile still starts at the picture's left edge
    const fw = floor.naturalWidth * 2
    for (let x = (W % fw) - fw; x < WIDE_W; x += fw) g.drawImage(floor, x, STAGE_FLOOR_Y, fw, floor.naturalHeight * 2)
    g.fillStyle = 'rgba(8,10,18,.72)'; g.fillRect(0, 0, WIDE_W, 82) // keeps the HUD readable over the skyline
  }
  const p = push(m)
  if (p) { const x = m.fighters[m.caster].x, k = 1 + 0.4 * p; ctx.translate(x, GROUND); ctx.scale(k, k); ctx.translate(-x, -GROUND) }
  if (stage) ctx.drawImage(stage, WIDE_X, 0)
  else cover(ctx, '#10151f')
  if (p) cover(ctx, `rgba(4,6,14,${0.6 * p})`)
}

/** A Special Move strip's current frame with its (hx, hy) on the stage point (x, y up from the ground). `turn` rotates it. */
const spell = (ctx: CanvasRenderingContext2D, s: Spell, x: number, y: number, tick: number, dir: 1 | -1 = 1, scale = FX_SCALE, turn = 0) => {
  if (!ready(s.img)) return
  ctx.save()
  ctx.translate(x, GROUND - y)
  ctx.rotate(turn)
  ctx.scale(dir * scale, scale)
  ctx.drawImage(s.img, (Math.floor(tick / 5) % 8) * SPELL_CELL, 0, SPELL_CELL, SPELL_CELL, -s.hx, -s.hy, SPELL_CELL, SPELL_CELL) // 12 fps
  ctx.restore()
}

/** Special Move art read straight from sim state: what the caster gathers in the cinematic, Stefan's Meteor in flight, the ice spear ahead of Noche's Frost Rush. */
export const drawSpecials = (ctx: CanvasRenderingContext2D, m: Match) => {
  if (m.phase === 'cinematic') {
    const x = m.fighters[m.caster].x, t = m.timer
    if (m.caster === 0) { // the fireball grows over Stefan's raised hands, turned so its embers rise
      const k = FX_SCALE * (0.25 + 0.75 * Math.min(1, t / 60))
      spell(ctx, FIREBALL, x, HANDS_UP + BALL_R * k, t, 1, k, Math.PI / 2)
    } else if (m.caster === 1 && ready(column)) { // a column of frost light comes down on Noche, once over the cinematic
      const size = FX_CELL * 5
      ctx.globalAlpha = 0.45 // she shows through it
      ctx.drawImage(column, Math.floor((t * 12) / CINEMATIC_FRAMES) * FX_CELL, 0, FX_CELL, FX_CELL, x - size / 2, GROUND - size, size, size)
      ctx.globalAlpha = 1
    }
  }
  for (const p of m.projectiles) { const b = projectileBox(p); spell(ctx, FIREBALL, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, m.tick, p.vx < 0 ? -1 : 1) }
  const n = m.fighters[1]
  if (n.attack === RUSH && hitbox(n) && !n.attackHit) spell(ctx, ICE_SHARD, n.x + n.facing * 84, n.y + 44, m.tick, n.facing) // the crystal starts at her fist and leads her charge
}

export const drawEffects = (ctx: CanvasRenderingContext2D, now = performance.now()) => {
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i]!, s = e.sheet, f = Math.floor(((now - e.at) / s.ms) * s.frames)
    if (f >= s.frames) { effects.splice(i, 1); continue }
    if (!ready(s.img)) continue
    ctx.save()
    ctx.translate(e.x, GROUND - e.y)
    ctx.scale(e.dir, 1)
    ctx.drawImage(e.ice ? iced(s.img) : s.img, f * s.w, 0, s.w, s.h, -s.ax * s.scale, -s.ay * s.scale, s.w * s.scale, s.h * s.scale)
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

export const text = (ctx: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, align: CanvasTextAlign = 'center', colour = '#fff') => {
  ctx.fillStyle = colour; ctx.font = `bold ${size}px monospace`; ctx.textAlign = align; ctx.fillText(t, x, y)
}

/** The FIGHT! callout in the title's neon: glowing magenta and cyan copies (the Fighter colours) offset behind the white letters. */
export const drawFight = (ctx: CanvasRenderingContext2D) => {
  ctx.save()
  ctx.shadowBlur = 6 * ctx.getTransform().a // shadows ignore the canvas scale: keep the glow the same size on every screen
  FIGHTER_COLOURS.forEach((c, n) => { const d = n ? -3 : 3; ctx.shadowColor = c; text(ctx, 'FIGHT!', W / 2 + d, 150 + d, 64, 'center', c) })
  ctx.shadowColor = '#fff'; text(ctx, 'FIGHT!', W / 2, 150, 64)
  ctx.restore()
}

export const VS_MS = 2500
/** The versus screen shown before a Match. */
export const drawVs = (ctx: CanvasRenderingContext2D) => {
  cover(ctx, '#0b0e17')
  const size = 150, y = 70
  drawPortrait(ctx, 0, 60, y, size); drawPortrait(ctx, 1, W - 60 - size, y, size)
  text(ctx, 'VS', W / 2, y + size / 2 + 20, 64)
  text(ctx, NAMES[0], 60 + size / 2, y + size + 34, 24)
  text(ctx, NAMES[1], W - 60 - size / 2, y + size + 34, 24)
}

/** The Match-over overlay: both Portraits (the winner large, the other dimmed) and the rematch prompt. */
export const drawWin = (ctx: CanvasRenderingContext2D, m: Match) => {
  const w: Side = m.wins[0] > m.wins[1] ? 0 : 1
  cover(ctx, 'rgba(0,0,0,.7)')
  drawPortrait(ctx, w, W / 2 - 170, 40, 140)
  ctx.globalAlpha = 0.5; drawPortrait(ctx, w ? 0 : 1, W / 2 + 40, 90, 90); ctx.globalAlpha = 1
  text(ctx, `${NAMES[w]} wins the Match`, W / 2, 230, 36)
  text(ctx, 'Press the punch button to rematch', W / 2, 270, 20)
  text(ctx, `${m.rematch.filter(Boolean).length}/2 ready`, W / 2, 300, 20)
}

const SPECIAL_NAMES = ['TOO HOT 2 HANDLE', 'ICE ICE BABY'] as const
/** The cinematic's screen layer, shown instead of the HUD: letterbox bars, speed lines, and the caster's Portrait and move name sliding in from their side. */
const drawCutIn = (ctx: CanvasRenderingContext2D, m: Match) => {
  const n = m.caster, p = push(m), t = m.timer, dir = m.fighters[n].facing
  if (n === 1 && ready(snow)) for (let x = WIDE_X; x < WIDE_X + WIDE_W; x += 64) for (let y = 0; y < H; y += 64) ctx.drawImage(snow, (Math.floor(t / 4) % 16) * FX_CELL, 0, FX_CELL, FX_CELL, x, y, 64, 64)
  ctx.fillStyle = FIGHTER_COLOURS[n]; ctx.globalAlpha = 0.4 * p
  for (let i = 0; i < 12; i++) { // speed lines streaking the way the caster faces
    const x = ((i * 173 + t * (24 + (i % 5) * 6)) % (W + 200)) - 200
    ctx.fillRect(dir === 1 ? x : W - x - 140, 70 + ((i * 53) % 230), 140, 2)
  }
  ctx.globalAlpha = 1
  letterbox(ctx, 56 * p, 24 * p)
  const slide = (1 - p) * (n === 0 ? -260 : 260) // off-screen on the caster's side until pushed in
  drawPortrait(ctx, n, (n === 0 ? 16 : W - 112) + slide, 8, 96)
  text(ctx, SPECIAL_NAMES[n], (n === 0 ? 128 : W - 128) + slide, 42, 32, n === 0 ? 'left' : 'right')
}

/** Health, Special Bar and Round-win bars with each Fighter's Portrait and name. */
export const drawHud = (ctx: CanvasRenderingContext2D, m: Match) => {
  if (m.phase === 'cinematic') return drawCutIn(ctx, m)
  m.fighters.forEach((f, n) => {
    const w = 220, x = n === 0 ? 76 : STAGE_W - 76 - w
    drawPortrait(ctx, n as Side, n === 0 ? 12 : STAGE_W - 12 - 56, 12, 56)
    ctx.fillStyle = '#400'; ctx.fillRect(x, 30, w, 18)
    const fill = (w * f.hp) / MAX_HP
    ctx.fillStyle = '#e33'; ctx.fillRect(n === 0 ? x : x + w - fill, 30, fill, 18)
    text(ctx, NAMES[n]!, n === 0 ? x : x + w, 24, 16, n === 0 ? 'left' : 'right')
    const sp = (w * f.meter) / METER_MAX // Special Bar: full and blinking = Special Move ready
    ctx.fillStyle = '#334'; ctx.fillRect(x, 70, w, 8)
    ctx.fillStyle = f.meter < METER_MAX ? '#68a' : m.tick & 16 ? '#fff' : FIGHTER_COLOURS[n]!; ctx.fillRect(n === 0 ? x : x + w - sp, 70, sp, 8)
    for (let r = 0; r < ROUNDS_TO_WIN; r++) { ctx.fillStyle = r < m.wins[n]! ? '#fc0' : '#555'; ctx.fillRect(n === 0 ? x + r * 16 : x + w - 12 - r * 16, 54, 12, 12) }
  })
  if (m.phase === 'roundOver') text(ctx, 'KO!', W / 2, 150, 64)
  if (m.phase === 'matchOver' && m.timer >= MATCH_END_FRAMES) drawWin(ctx, m)
}
