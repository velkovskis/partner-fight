// Render-side polish: stage, Special Move / impact art, sound effects and Portrait screens.
// Everything here only reads sim state (or events derived from it by `observe`); it never feeds back into the sim.
import backUrl from '../assets/stage/back.png'
import floorUrl from '../assets/stage/floor.png'
import orbUrl from '../assets/fx/orb.png'
import sparksUrl from '../assets/fx/sparks.png'
import punchSfx from '../assets/sfx/punch.mp3'
import kickSfx from '../assets/sfx/kick.mp3'
import blockSfx from '../assets/sfx/block.wav'
import specialSfx from '../assets/sfx/special.wav'
import koSfx from '../assets/sfx/ko.wav'
import { COOLDOWN_FRAMES, MAX_HP, MATCH_END_FRAMES, PROJECTILE_SIZE, ROUNDS_TO_WIN, STAGE_W, projectileBox, type Match, type Side } from './sim/sim'
import type { Fx } from './events'

export const W = 640, H = 360, GROUND = 320
export const NAMES = ['Stefan', 'Noche'] as const
// Special Move colours: magenta and cyan stand out from Stefan's blonde/blue jeans and Noche's orange jacket/green skirt, and from each other.
export const FIGHTER_COLOURS = ['#ff3ec8', '#2de2e6'] as const
const BLOCK_SPARK = '#9ad8ff', HIT_SPARK = '#ffe14d'

export const load = (src: string) => Object.assign(new Image(), { src })
const ready = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0
const back = load(backUrl), floor = load(floorUrl), orb = load(orbUrl), sparks = load(sparksUrl)

// Portraits are dropped into assets/portraits/{stefan,noche}.png (#10); until then a placeholder is drawn.
const portraitFiles = import.meta.glob<string>('../assets/portraits/*.png', { eager: true, query: '?url', import: 'default' })
const portraits = NAMES.map((n) => { const u = portraitFiles[`../assets/portraits/${n.toLowerCase()}.png`]; return u ? load(u) : null })

const tints = new Map<string, HTMLCanvasElement>()
/** The black-and-white sheet multiplied by `colour` (the art is meant to be coloured in-engine). */
const tinted = (sheet: HTMLImageElement, colour: string) => {
  const key = sheet.src + colour
  let c = tints.get(key)
  if (!c) {
    c = Object.assign(document.createElement('canvas'), { width: sheet.naturalWidth, height: sheet.naturalHeight })
    const g = c.getContext('2d')!
    g.drawImage(sheet, 0, 0)
    g.globalCompositeOperation = 'multiply'; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height)
    g.globalCompositeOperation = 'destination-in'; g.drawImage(sheet, 0, 0)
    tints.set(key, c)
  }
  return c
}

// ---- Sound: triggered by observed state changes, never from inside the sim.
const sfx = Object.fromEntries(Object.entries({ punch: punchSfx, kick: kickSfx, block: blockSfx, special: specialSfx, ko: koSfx }).map(([k, u]) => [k, Object.assign(new Audio(u), { preload: 'auto' })]))
const play = (k: string, volume = 0.6) => { const a = sfx[k]!.cloneNode() as HTMLAudioElement; a.volume = volume; a.play().catch(() => {}) } // blocked until the first key press; fine

const SPARK_MS = 360
const activeSparks: { x: number; y: number; at: number; colour: string }[] = []

/** Play the sound and spawn the impact spark for each event. */
export const playEvents = (events: Fx[], now = performance.now()) => {
  for (const e of events) {
    if (e.kind === 'special') play('special', 0.4)
    else if (e.kind === 'ko') play('ko')
    else if (e.kind === 'block') { play('block'); activeSparks.push({ x: e.x, y: e.y, at: now, colour: BLOCK_SPARK }) }
    else { play(e.source === 'punch' ? 'punch' : 'kick'); activeSparks.push({ x: e.x, y: e.y, at: now, colour: HIT_SPARK }) }
  }
}

// ---- World
export const drawStage = (ctx: CanvasRenderingContext2D) => {
  ctx.fillStyle = '#10151f'; ctx.fillRect(0, 0, W, H)
  if (!ready(back) || !ready(floor)) return
  const bw = back.naturalWidth * 2
  for (let x = 0; x < W; x += bw) ctx.drawImage(back, x, 0, bw, back.naturalHeight * 2)
  const fw = floor.naturalWidth * 2
  for (let x = 0; x < W; x += fw) ctx.drawImage(floor, x, STAGE_FLOOR_Y, fw, floor.naturalHeight * 2)
  ctx.fillStyle = 'rgba(8,10,18,.72)'; ctx.fillRect(0, 0, W, 82) // keeps the HUD readable over the skyline
}
const STAGE_FLOOR_Y = 150

export const drawProjectiles = (ctx: CanvasRenderingContext2D, m: Match) => {
  if (!ready(orb)) return
  const frame = (m.tick >> 2) % 6, size = PROJECTILE_SIZE * 2
  for (const p of m.projectiles) {
    const b = projectileBox(p)
    ctx.drawImage(tinted(orb, FIGHTER_COLOURS[p.owner]), frame * 16, 0, 16, 16, (b.x0 + b.x1) / 2 - size / 2, GROUND - (b.y0 + b.y1) / 2 - size / 2, size, size)
  }
}

export const drawSparks = (ctx: CanvasRenderingContext2D, now = performance.now()) => {
  for (let i = activeSparks.length - 1; i >= 0; i--) {
    const s = activeSparks[i]!, f = Math.floor(((now - s.at) / SPARK_MS) * 6)
    if (f >= 6) { activeSparks.splice(i, 1); continue }
    if (ready(sparks)) ctx.drawImage(tinted(sparks, s.colour), f * 16, 0, 16, 16, s.x - 48, GROUND - s.y - 48, 96, 96)
  }
}

// ---- Portraits
/** A Player's Portrait in a `size` square at (x, y), or a placeholder until #10 delivers the picture. */
export const drawPortrait = (ctx: CanvasRenderingContext2D, n: Side, x: number, y: number, size: number) => {
  const p = portraits[n]
  ctx.fillStyle = '#1a1f2e'; ctx.fillRect(x, y, size, size)
  if (p && ready(p)) ctx.drawImage(p, x, y, size, size)
  else {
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
