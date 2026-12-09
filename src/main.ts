import { TICK_MS, type Lockstep } from './net/lockstep'
import { openSession } from './net/session'
import stefanUrl from '../assets/generated/stefan.png'
import nocheUrl from '../assets/generated/noche.png'
import { CELL, SCALE, SKINS, pose } from './skins'
import { NAMES, GROUND, W, H, VS_MS, drawPortrait, drawProjectiles, drawSparks, drawStage, drawVs, drawWin, handle } from './presentation'
import { observe } from './events'
import { BODY_HALF_W, COOLDOWN_FRAMES, DOWN, KICK, LEFT, PUNCH, RIGHT, SPECIAL, UP, ROUNDS_TO_WIN, MAX_HP, STAGE_W, createMatch, hitbox, hurtHeight, step, type Fighter, type Input, type Match } from './sim/sim'

// `?local`: both Players on one keyboard. Online: each device reads only its own keyboard (either key set).
const KEYS: Record<string, [0 | 1, Input]> = {
  KeyA: [0, LEFT], KeyD: [0, RIGHT], KeyW: [0, UP], KeyS: [0, DOWN], KeyF: [0, PUNCH], KeyG: [0, KICK], KeyH: [0, SPECIAL],
  ArrowLeft: [1, LEFT], ArrowRight: [1, RIGHT], ArrowUp: [1, UP], ArrowDown: [1, DOWN], KeyK: [1, PUNCH], KeyL: [1, KICK], Semicolon: [1, SPECIAL],
}
const sheets = [stefanUrl, nocheUrl].map((src) => Object.assign(new Image(), { src }))
let showBoxes = false // B toggles the hurtbox/hitbox overlay
const held: [Input, Input] = [0, 0]
addEventListener('keydown', (e) => { if (e.code === 'KeyB') showBoxes = !showBoxes; const k = KEYS[e.code]; if (k) { held[k[0]] |= k[1]; e.preventDefault() } })
addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) held[k[0]] &= ~k[1] })

const ctx = (document.getElementById('game') as HTMLCanvasElement).getContext('2d')!
ctx.imageSmoothingEnabled = false
let state = createMatch()

const box = (x0: number, y0: number, y1: number, w: number, fill?: string, stroke?: string) => {
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x0, GROUND - y1, w, y1 - y0) }
  if (stroke) { ctx.strokeStyle = stroke; ctx.strokeRect(x0, GROUND - y1, w, y1 - y0) }
}
const drawFighter = (f: Fighter, n: 0 | 1) => {
  const skin = SKINS[n]
  const { row, col } = pose(skin, f, held[n], state)
  ctx.save()
  ctx.translate(f.x, GROUND - f.y - skin.foot * SCALE) // sprite feet on the ground line, centred on the Fighter
  ctx.scale(f.facing, 1) // sheets face right
  ctx.drawImage(sheets[n]!, col * CELL, row * CELL, CELL, CELL, -(CELL / 2) * SCALE, 0, CELL * SCALE, CELL * SCALE)
  ctx.restore()
  if (!showBoxes) return
  box(f.x - BODY_HALF_W, f.y, f.y + hurtHeight(f), 2 * BODY_HALF_W, undefined, f.stun > 0 ? (f.blocked ? '#6cf' : '#f44') : '#0f0')
  const hb = hitbox(f)
  if (hb) box(hb.x0, hb.y0, hb.y1, hb.x1 - hb.x0, 'rgba(255,60,60,.5)')
}
const centred = (t: string, y: number, size = 32) => { ctx.fillStyle = '#fff'; ctx.font = `bold ${size}px monospace`; ctx.textAlign = 'center'; ctx.fillText(t, W / 2, y) }

const draw = () => {
  drawStage(ctx)
  state.fighters.forEach((f, n) => drawFighter(f, n as 0 | 1))
  drawProjectiles(ctx, state)
  drawSparks(ctx)
  state.fighters.forEach((f, n) => {
    const w = 220, x = n === 0 ? 76 : STAGE_W - 76 - w
    drawPortrait(ctx, n as 0 | 1, n === 0 ? 12 : STAGE_W - 12 - 56, 12, 56)
    ctx.fillStyle = '#400'; ctx.fillRect(x, 30, w, 18)
    const fill = (w * f.hp) / MAX_HP
    ctx.fillStyle = '#e33'; ctx.fillRect(n === 0 ? x : x + w - fill, 30, fill, 18)
    ctx.fillStyle = '#fff'; ctx.font = 'bold 16px monospace'; ctx.textAlign = n === 0 ? 'left' : 'right'
    ctx.fillText(NAMES[n]!, n === 0 ? x : x + w, 24)
    const cd = (w * (COOLDOWN_FRAMES - f.cooldown)) / COOLDOWN_FRAMES // Cooldown bar: full = Special Move ready
    ctx.fillStyle = '#334'; ctx.fillRect(x, 70, w, 6)
    ctx.fillStyle = f.cooldown === 0 ? '#6f6' : '#68a'; ctx.fillRect(n === 0 ? x : x + w - cd, 70, cd, 6)
    for (let r = 0; r < ROUNDS_TO_WIN; r++) { ctx.fillStyle = r < state.wins[n]! ? '#fc0' : '#555'; ctx.fillRect(n === 0 ? x + r * 16 : x + w - 12 - r * 16, 54, 12, 12) }
  })
  if (state.phase === 'roundOver') centred('KO!', 150, 64)
  if (state.phase === 'matchOver' && state.timer >= 60) drawWin(ctx, state)
}

// Wall-clock only drives how many fixed 60 Hz ticks to run; it never enters the sim.
const params = new URLSearchParams(location.search)
const local = params.has('local')
let notice = '' // online status screen; empty while a Match is running
let lockstep: Lockstep | undefined
let shareLink = ''

const startOnline = () => {
  notice = 'Connecting…'; lockstep = undefined
  const s = openSession(params.get('room'), (tick) => console.error('desync at tick', tick))
  s.onShareLink = (url) => { console.log('share link', url); shareLink = url; notice = 'Share this link with your partner:' }
  s.onStart = (l, side) => { lockstep = l; notice = ''; vsUntil = performance.now() + VS_MS; console.log(`Match start: side ${side}, Input Delay ${l.delay} frames`) }
  // Hidden tabs get no rAF: advance on message arrival (paced by the visible peer) so it never stalls.
  s.onRx = () => { if (document.hidden) while (lockstep?.advance(() => held[0] | held[1])) adopt(lockstep.match) }
  s.onLost = () => { lockstep = undefined; state = createMatch(); notice = 'Connection lost'; params.delete('room'); shareLink = ''; setTimeout(startOnline, 2000) }
}
if (!local) startOnline()

// Every state change goes through here so sound/FX see it and a new Match (rematch) brings the versus screen back.
const adopt = (next: Match) => {
  handle(observe(state, next))
  if (next.tick < state.tick) vsUntil = performance.now() + VS_MS
  state = next
}

const drawNotice = () => {
  ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, H)
  centred(notice, 140, 24)
  if (shareLink) { centred(shareLink, 180, 14) }
}

let last = performance.now(), acc = 0, vsUntil = local ? last + VS_MS : 0 // the versus screen opens every Match (online: once connected)
const frame = (now: number) => {
  if (now < vsUntil) { last = now; acc = 0; drawVs(ctx); requestAnimationFrame(frame); return }
  acc = Math.min(acc + now - last, 250); last = now
  for (; acc >= TICK_MS; acc -= TICK_MS) {
    if (local) adopt(step(state, held[0], held[1]))
    else if (lockstep) { if (!lockstep.advance(() => held[0] | held[1])) break; adopt(lockstep.match) }
  }
  if (now < vsUntil) drawVs(ctx)
  else { draw(); if (!local && notice) drawNotice() }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
