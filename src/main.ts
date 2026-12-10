import { TICK_MS, type Lockstep } from './net/lockstep'
import { openConnection } from './net/connection'
import stefanUrl from '../assets/generated/stefan.png'
import nocheUrl from '../assets/generated/noche.png'
import { CELL, SCALE, SKINS, pose } from './skins'
import { GROUND, W, H, VS_MS, cover, drawEffects, drawFight, drawHud, drawSpecials, drawStage, drawVs, letterbox, load, playEvents, shake, text } from './presentation'
import { observe } from './events'
import { BLOCK, BODY_HALF_W, DOWN, KICK, LEFT, PUNCH, RIGHT, RUSH, SPECIAL, UP, createMatch, hitbox, hurtHeight, step, type Fighter, type Input, type Match, type Side } from './sim/sim'

// `?local`: both Players on one keyboard. Online: each device reads only its own keyboard (either key set).
const KEYS: Record<string, [Side, Input]> = {
  KeyA: [0, LEFT], KeyD: [0, RIGHT], KeyW: [0, UP], KeyS: [0, DOWN], KeyF: [0, PUNCH], KeyG: [0, KICK], KeyH: [0, SPECIAL], KeyR: [0, BLOCK],
  ArrowLeft: [1, LEFT], ArrowRight: [1, RIGHT], ArrowUp: [1, UP], ArrowDown: [1, DOWN], KeyK: [1, PUNCH], KeyL: [1, KICK], Semicolon: [1, SPECIAL], KeyO: [1, BLOCK],
}
const sheets = [stefanUrl, nocheUrl].map(load)
let showBoxes = false // B toggles the hurtbox/hitbox overlay (dev builds only)
const held: [Input, Input] = [0, 0]
addEventListener('keydown', (e) => { if (import.meta.env.DEV && e.code === 'KeyB') showBoxes = !showBoxes; const k = KEYS[e.code]; if (k) { held[k[0]] |= k[1]; e.preventDefault() } })
addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) held[k[0]] &= ~k[1] })

const canvas = document.getElementById('game') as HTMLCanvasElement
const ctx = canvas.getContext('2d')!
// The canvas spans the window's width. The 640×360 picture is drawn centred at the screen's real pixel size (not stretched by CSS, so text
// and Portraits stay sharp); a window wider than 16:9 shows `margin` more of the Stage on each side instead of black bars.
let margin = 0
const fit = () => {
  canvas.width = Math.round(canvas.clientWidth * devicePixelRatio); canvas.height = Math.round(canvas.clientHeight * devicePixelRatio)
  const s = canvas.height / H, dx = Math.round((canvas.width - W * s) / 2)
  margin = dx / s
  ctx.setTransform(s, 0, 0, s, dx, 0); ctx.imageSmoothingEnabled = false // resizing the canvas resets both
}
fit()
addEventListener('resize', fit)
let state = createMatch()

const box = (x0: number, y0: number, y1: number, w: number, fill?: string, stroke?: string) => {
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x0, GROUND - y1, w, y1 - y0) }
  if (stroke) { ctx.strokeStyle = stroke; ctx.strokeRect(x0, GROUND - y1, w, y1 - y0) }
}
const drawFighter = (f: Fighter, n: Side, inputs: readonly Input[], m = state) => {
  const skin = SKINS[n]
  const { row, col, flip } = pose(skin, f, inputs[n]!, m)
  const trail = f.attack === RUSH && hitbox(f) && !f.attackHit ? 3 : 0 // Frost Rush leaves afterimages behind her
  for (let g = trail; g >= 0; g--) {
    ctx.save()
    ctx.globalAlpha = 1 / (1 + g)
    ctx.translate(f.x - f.facing * g * 18, GROUND - f.y - skin.foot * SCALE) // sprite feet on the ground line, centred on the Fighter
    ctx.scale(flip ? -f.facing : f.facing, 1) // sheets face right, except rows marked facesLeft
    ctx.drawImage(sheets[n]!, col * CELL, row * CELL, CELL, CELL, -(CELL / 2) * SCALE, 0, CELL * SCALE, CELL * SCALE)
    ctx.restore()
  }
  if (!showBoxes) return
  box(f.x - BODY_HALF_W, f.y, f.y + hurtHeight(f), 2 * BODY_HALF_W, undefined, f.stun > 0 ? (f.blocked ? '#6cf' : '#f44') : '#0f0')
  const hb = hitbox(f)
  if (hb) box(hb.x0, hb.y0, hb.y1, hb.x1 - hb.x0, 'rgba(255,60,60,.5)')
}
const draw = () => {
  const s = shake()
  ctx.save()
  ctx.translate(s, -s)
  drawStage(ctx, state)
  const inputs = local ? held : lockstep?.inputs ?? [0, 0] // each Player's own input, for the walk and Block poses
  state.fighters.forEach((f, n) => drawFighter(f, n as Side, inputs))
  drawSpecials(ctx, state)
  drawEffects(ctx)
  ctx.restore()
  drawHud(ctx, state)
}

const ENTRANCE_MS = 2200
/** The Entrance, after the versus screen: both Fighters walk on from off-stage to their marks under letterbox bars while the camera pulls back.
 *  `t` runs 0..1 on the wall clock, like the versus screen: the sim waits. */
const drawEntrance = (t: number) => {
  const walk = Math.min(1, t / 0.8), k = 1.15 - 0.15 * walk, bars = 36 * Math.min(1, (1 - t) * 6) // they stand a beat on their marks as the bars open
  const m = { ...state, tick: Math.floor((t * ENTRANCE_MS) / TICK_MS) } // the tick only drives the walk cycle
  ctx.save()
  ctx.translate(W / 2, GROUND); ctx.scale(k, k); ctx.translate(-W / 2, -GROUND)
  drawStage(ctx, m)
  state.fighters.forEach((f, n) => drawFighter({ ...f, x: f.x - f.facing * (1 - walk) * (220 + margin) }, n as Side, walk < 1 ? [RIGHT, LEFT] : [0, 0], m))
  ctx.restore()
  letterbox(ctx, bars, bars)
}

// Wall-clock only drives how many fixed 60 Hz ticks to run; it never enters the sim.
const params = new URLSearchParams(location.search)
let local = params.has('local')
let notice = '' // online status screen; empty while a Match is running
let lockstep: Lockstep | undefined
const share = document.getElementById('share') as HTMLInputElement
share.addEventListener('click', () => { share.select(); void navigator.clipboard?.writeText(share.value) })

const startOnline = () => {
  notice = 'Connecting…'; lockstep = undefined
  const s = openConnection(params.get('room'), (tick) => { console.error('desync at tick', tick); s.close(); drop('Out of sync') })
  s.onShareLink = (url) => { share.value = url; share.hidden = false; notice = 'Share this link with your partner:' }
  s.onStart = (l, side) => { lockstep = l; notice = ''; share.hidden = true; vsUntil = performance.now() + VS_MS; console.log(`Match start: side ${side}, Input Delay ${l.delay} frames`) }
  // Hidden tabs get no rAF: advance on message arrival (paced by the visible peer) so it never stalls.
  s.onRx = () => { if (document.hidden) while (lockstep?.advance(() => held[0] | held[1])) adopt(lockstep.match) }
  s.onLost = () => drop('Connection lost')
  // Each device simulates its own copy of the fight; once they differ there's no way back to one fight, so start over.
  const drop = (why: string) => { lockstep = undefined; state = createMatch(); notice = `${why}. Reconnecting…`; params.delete('room'); share.hidden = true; setTimeout(startOnline, 2000) }
}

// Main menu opens the game; `?local` and an invite link (`?room=`) skip straight in.
const menu = document.getElementById('menu')!
const menuButtons = [...menu.querySelectorAll('button')]
if (!local && !params.has('room')) { menu.hidden = false; menuButtons[0]!.focus() }
else if (!local) startOnline()
document.getElementById('play-online')!.addEventListener('click', () => { menu.hidden = true; startOnline() })
document.getElementById('play-local')!.addEventListener('click', () => { menu.hidden = true; local = true; state = createMatch(); vsUntil = performance.now() + VS_MS })
menu.addEventListener('keydown', (e) => { // up/down (either key set) moves between the buttons
  const d = ({ ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 } as Record<string, number>)[e.code]
  const i = menuButtons.indexOf(document.activeElement as HTMLButtonElement)
  if (d && i >= 0) menuButtons[(i + d + menuButtons.length) % menuButtons.length]!.focus()
})

// Every state change goes through here so sound/FX see it and a new Match (rematch) brings the versus screen back.
const adopt = (next: Match) => {
  playEvents(observe(state, next))
  if (next.tick < state.tick) vsUntil = performance.now() + VS_MS
  state = next
}

const drawNotice = () => {
  cover(ctx, 'rgba(0,0,0,.7)')
  text(ctx, notice, W / 2, 140, 24)
}

let last = performance.now(), acc = 0, vsUntil = local ? last + VS_MS : -Infinity // the versus screen, then the Entrance, open every Match (online: once connected)
const frame = (now: number) => {
  if (now < vsUntil + ENTRANCE_MS) { last = now; acc = 0; if (now < vsUntil) drawVs(ctx); else drawEntrance((now - vsUntil) / ENTRANCE_MS); requestAnimationFrame(frame); return }
  acc = Math.min(acc + now - last, 250); last = now
  for (; acc >= TICK_MS; acc -= TICK_MS) {
    if (local) adopt(step(state, held[0], held[1]))
    else if (lockstep) { if (!lockstep.advance(() => held[0] | held[1])) break; adopt(lockstep.match) }
  }
  if (now < vsUntil) drawVs(ctx)
  else {
    draw()
    if (now < vsUntil + ENTRANCE_MS + 700) drawFight(ctx) // the go signal: the fight is live while it shows
    if (!local && notice) drawNotice()
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
