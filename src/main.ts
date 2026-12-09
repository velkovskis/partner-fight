import { TICK_MS, type Lockstep } from './net/lockstep'
import { openSession } from './net/session'
import stefanUrl from '../assets/generated/stefan.png'
import nocheUrl from '../assets/generated/noche.png'
import { CELL, SCALE, SKINS, pose } from './skins'
import { BODY_HALF_W, COOLDOWN_FRAMES, projectileBox, DOWN, KICK, LEFT, PUNCH, RIGHT, SPECIAL, UP, ROUNDS_TO_WIN, MAX_HP, STAGE_W, createMatch, hitbox, hurtHeight, step, type Fighter, type Input } from './sim/sim'

// `?local`: both Players on one keyboard. Online: each device reads only its own keyboard (either key set).
const KEYS: Record<string, [0 | 1, Input]> = {
  KeyA: [0, LEFT], KeyD: [0, RIGHT], KeyW: [0, UP], KeyS: [0, DOWN], KeyF: [0, PUNCH], KeyG: [0, KICK], KeyH: [0, SPECIAL],
  ArrowLeft: [1, LEFT], ArrowRight: [1, RIGHT], ArrowUp: [1, UP], ArrowDown: [1, DOWN], KeyK: [1, PUNCH], KeyL: [1, KICK], Semicolon: [1, SPECIAL],
}
const NAMES = ['Stefan', 'Noche']
const COLOURS = ['#4a7bd0', '#e8892b'] // projectile placeholders until a Special Move sprite exists
const sheets = [stefanUrl, nocheUrl].map((src) => Object.assign(new Image(), { src }))
let showBoxes = false // B toggles the hurtbox/hitbox overlay
const held: [Input, Input] = [0, 0]
addEventListener('keydown', (e) => { if (e.code === 'KeyB') showBoxes = !showBoxes; const k = KEYS[e.code]; if (k) { held[k[0]] |= k[1]; e.preventDefault() } })
addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) held[k[0]] &= ~k[1] })

const ctx = (document.getElementById('game') as HTMLCanvasElement).getContext('2d')!
ctx.imageSmoothingEnabled = false
const W = 640, GROUND = 320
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
  ctx.fillStyle = '#223'; ctx.fillRect(0, 0, W, 360)
  ctx.fillStyle = '#343'; ctx.fillRect(0, GROUND, W, 40)
  state.fighters.forEach((f, n) => drawFighter(f, n as 0 | 1))
  ctx.globalAlpha = 1
  for (const p of state.projectiles) { const b = projectileBox(p); box(b.x0, b.y0, b.y1, b.x1 - b.x0, COLOURS[p.owner]) }
  state.fighters.forEach((f, n) => {
    const w = 250, x = n === 0 ? 20 : STAGE_W - 20 - w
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
  if (state.phase === 'matchOver' && state.timer >= 60) {
    const w = state.wins[0]! > state.wins[1]! ? 0 : 1
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, W, 360)
    centred(`${NAMES[w]} wins the Match`, 150, 40)
    centred('Rematch: both Players press punch', 200, 20)
    centred(`${state.rematch.filter(Boolean).length}/2 ready`, 230, 20)
  }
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
  s.onStart = (l, side) => { lockstep = l; notice = ''; console.log(`Match start: side ${side}, Input Delay ${l.delay} frames`) }
  // Hidden tabs get no rAF: advance on message arrival (paced by the visible peer) so it never stalls.
  s.onRx = () => { if (document.hidden) while (lockstep?.advance(() => held[0] | held[1])) state = lockstep.match }
  s.onLost = () => { lockstep = undefined; state = createMatch(); notice = 'Connection lost'; params.delete('room'); shareLink = ''; setTimeout(startOnline, 2000) }
}
if (!local) startOnline()

const drawNotice = () => {
  ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, 360)
  centred(notice, 140, 24)
  if (shareLink) { centred(shareLink, 180, 14) }
}

let last = performance.now(), acc = 0
const frame = (now: number) => {
  acc = Math.min(acc + now - last, 250); last = now
  for (; acc >= TICK_MS; acc -= TICK_MS) {
    if (local) state = step(state, held[0], held[1])
    else if (lockstep) { if (!lockstep.advance(() => held[0] | held[1])) break; state = lockstep.match }
  }
  draw()
  if (!local && notice) drawNotice()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
