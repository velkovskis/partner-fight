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
import { PROJECTILE_SIZE, projectileBox, type Match } from './sim/sim'
import type { Fx } from './events'

export const W = 640, H = 360, GROUND = 320
export const NAMES = ['Stefan', 'Noche'] as const
// Special Move colours: magenta and cyan stand out from Stefan's blonde/blue jeans and Noche's orange jacket/green skirt, and from each other.
export const PLAYER_COLOURS = ['#ff3ec8', '#2de2e6'] as const
const BLOCK_SPARK = '#9ad8ff', HIT_SPARK = '#ffe14d'

const load = (src: string) => Object.assign(new Image(), { src })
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
const live: { x: number; y: number; at: number; colour: string }[] = []

/** Play the sound and spawn the impact spark for each event. */
export const handle = (events: Fx[], now = performance.now()) => {
  for (const e of events) {
    if (e.kind === 'throw') play('special', 0.4)
    else if (e.kind === 'ko') play('ko')
    else if (e.kind === 'block') { play('block'); live.push({ x: e.x, y: e.y, at: now, colour: BLOCK_SPARK }) }
    else { play(e.source === 'punch' ? 'punch' : 'kick'); live.push({ x: e.x, y: e.y, at: now, colour: HIT_SPARK }) }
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
    ctx.drawImage(tinted(orb, PLAYER_COLOURS[p.owner]), frame * 16, 0, 16, 16, (b.x0 + b.x1) / 2 - size / 2, GROUND - (b.y0 + b.y1) / 2 - size / 2, size, size)
  }
}

export const drawSparks = (ctx: CanvasRenderingContext2D, now = performance.now()) => {
  for (let i = live.length - 1; i >= 0; i--) {
    const s = live[i]!, f = Math.floor(((now - s.at) / SPARK_MS) * 6)
    if (f >= 6) { live.splice(i, 1); continue }
    if (ready(sparks)) ctx.drawImage(tinted(sparks, s.colour), f * 16, 0, 16, 16, s.x - 48, GROUND - s.y - 48, 96, 96)
  }
}

// ---- Portraits
/** A Player's Portrait in a `size` square at (x, y), or a placeholder until #10 delivers the picture. */
export const drawPortrait = (ctx: CanvasRenderingContext2D, n: 0 | 1, x: number, y: number, size: number) => {
  const p = portraits[n]
  ctx.fillStyle = '#1a1f2e'; ctx.fillRect(x, y, size, size)
  if (p && ready(p)) ctx.drawImage(p, x, y, size, size)
  else {
    ctx.fillStyle = PLAYER_COLOURS[n]; ctx.globalAlpha = 0.35
    ctx.beginPath(); ctx.arc(x + size / 2, y + size * 0.4, size * 0.22, 0, 7); ctx.fill()
    ctx.fillRect(x + size * 0.2, y + size * 0.7, size * 0.6, size * 0.3)
    ctx.globalAlpha = 1
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(size / 2.5)}px monospace`; ctx.textAlign = 'center'; ctx.fillText(NAMES[n][0]!, x + size / 2, y + size * 0.55)
  }
  ctx.lineWidth = 2; ctx.strokeStyle = PLAYER_COLOURS[n]; ctx.strokeRect(x, y, size, size)
}

const text = (ctx: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, align: CanvasTextAlign = 'center') => {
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

/** The Match-over overlay: the winner's Portrait and the rematch prompt. */
export const drawWin = (ctx: CanvasRenderingContext2D, m: Match) => {
  const w = m.wins[0] > m.wins[1] ? 0 : 1
  ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, H)
  drawPortrait(ctx, w, W / 2 - 70, 40, 140)
  text(ctx, `${NAMES[w]} wins the Match`, W / 2, 230, 36)
  text(ctx, 'Rematch: both Players press punch', W / 2, 270, 20)
  text(ctx, `${m.rematch.filter(Boolean).length}/2 ready`, W / 2, 300, 20)
}
