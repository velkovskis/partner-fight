// Deterministic fight simulation (ADR 0001): integers only, fixed 60 Hz tick, no clock, no randomness.
// Coordinates: x is world pixels, y is height above the ground (up is positive).

// Input bitmask, one per Player per tick. Punch, Kick and Special act on a new press (buffered), not while held; BLOCK guards while held.
export const LEFT = 1, RIGHT = 2, UP = 4, DOWN = 8, PUNCH = 16, KICK = 32, SPECIAL = 64, BLOCK = 128
export type Input = number
/** Which Player/Fighter: 0 = left (opener), 1 = right. */
export type Side = 0 | 1

export const STAGE_W = 640
export const MAX_HP = 100
export const ROUNDS_TO_WIN = 2
export const BODY_HALF_W = 20
// Hurtbox heights and attack boxes are fitted to the Pozac art (Stefan 86px and Noche 80px standing at 2x) and shared by both Fighters.
export const STAND_H = 84
export const CROUCH_H = 52
export const JUMP_V = 14
const WALK = 3, GRAVITY = 1
export const HITSTUN = 18, BLOCKSTUN = 10
const KNOCK = 6, BLOCK_KNOCK = 4
export const KNOCKDOWN_FRAMES = 60 // on the floor (fall, lie, get up); no hurtbox meanwhile
export const BUFFER_FRAMES = 6 // a press made while the Fighter is busy still fires if they can act within this many frames
export const MAX_HITSTOP = 12 // on impact the whole fight freezes for damage / 2 frames, capped here
// Special Move: each Fighter has their own, bought with a full Special Bar that fills as the Fighter lands and takes hits.
// It opens with a cinematic that freezes the fight; when that ends Stefan throws his Meteor (a heavy projectile) and
// Noche starts her Frost Rush (a charge across the stage). A clean hit from either knocks down.
export const METER_MAX = 100, METER_PER_DAMAGE = 2, CINEMATIC_FRAMES = 90
export const PROJECTILE_SPEED = 9, PROJECTILE_SIZE = 40, PROJECTILE_Y = 24, PROJECTILE_DAMAGE = 28
const ROUND_END_FRAMES = 120
export const MATCH_END_FRAMES = 60 // rematch can't be accepted before the end screen has shown

// The shared Moveset's attacks. Punch is high (above a crouching hurtbox), kick is mid (reaches a crouching Fighter).
// Command attacks: forward+punch Lunge Punch, back+punch Hook, down+punch Uppercut, forward+kick Spin Kick (Noche only; Stefan just kicks), kick in the air Jump Kick, Block+punch Throw.
// box: starts `dx` in front of the Fighter, `w` wide, `y` above the feet, `h` tall. advance: px moved forward per tick until
// the hitbox ends; hits: the active window splits into that many separate hits; knockdown: a clean hit floors the target;
// launch: a clean hit throws the target up at this speed, and they fall into the knockdown; throw: can't be Blocked, and only
// catches a grounded Fighter who isn't in hit or block stun.
export const HOOK = 1, LUNGE = 2, SPIN_KICK = 3, JUMP_KICK = 4, METEOR = 5, RUSH = 6, UPPERCUT = 7, THROW = 8 // attack ids beyond the PUNCH/KICK buttons
type AttackKey = typeof PUNCH | typeof KICK | typeof HOOK | typeof LUNGE | typeof SPIN_KICK | typeof JUMP_KICK | typeof METEOR | typeof RUSH | typeof UPPERCUT | typeof THROW
type Attack = {
  startup: number; active: number; recovery: number; damage: number; box: { dx: number; w: number; y: number; h: number }
  advance?: number; hits?: number; knockdown?: true; launch?: number; throw?: true
}
export const ATTACKS: Readonly<Record<AttackKey, Attack>> = {
  [PUNCH]: { startup: 5, active: 3, recovery: 8, damage: 8, box: { dx: 20, w: 38, y: 52, h: 22 } },
  [KICK]: { startup: 8, active: 4, recovery: 14, damage: 12, box: { dx: 20, w: 48, y: 24, h: 34 } },
  [HOOK]: { startup: 7, active: 3, recovery: 12, damage: 11, box: { dx: 18, w: 34, y: 52, h: 26 } },
  [LUNGE]: { startup: 8, active: 4, recovery: 16, damage: 12, box: { dx: 20, w: 44, y: 50, h: 22 }, advance: 3 },
  // from a crouch, stepping in; the tall box reaches over the head, so it also catches a jumping Fighter
  [UPPERCUT]: { startup: 6, active: 4, recovery: 18, damage: 13, box: { dx: 8, w: 30, y: 40, h: 80 }, advance: 3, knockdown: true, launch: 12 },
  [SPIN_KICK]: { startup: 8, active: 14, recovery: 14, damage: 7, box: { dx: 18, w: 50, y: 26, h: 32 }, hits: 2 },
  // recovery outlasts any jump: the kick ends on landing, so one per jump
  [JUMP_KICK]: { startup: 3, active: 10, recovery: 40, damage: 12, box: { dx: 6, w: 42, y: 0, h: 34 }, knockdown: true },
  // Special Moves, started when the cinematic ends. Meteor has no hitbox of its own: the throw only recovers while the projectile flies.
  [METEOR]: { startup: 0, active: 0, recovery: 36, damage: 0, box: { dx: 0, w: 0, y: 0, h: 0 } },
  [RUSH]: { startup: 4, active: 26, recovery: 24, damage: 28, box: { dx: 10, w: 44, y: 20, h: 50 }, advance: 11, knockdown: true },
  // short reach, beats a Fighter who sits on Block
  [THROW]: { startup: 3, active: 2, recovery: 22, damage: 12, box: { dx: 10, w: 26, y: 10, h: 60 }, knockdown: true, throw: true },
}

export type Fighter = {
  x: number; y: number; vx: number; vy: number
  hp: number
  facing: 1 | -1
  crouch: boolean
  attack: 0 | AttackKey // an ATTACKS key, or 0 for none
  attackFrame: number
  attackHit: boolean // the current attack has already connected
  stun: number // frames of hit/block stun left
  blocked: boolean // current stun came from a Block
  meter: number // Special Bar: full at METER_MAX, emptied by the Special Move
  down: number // frames left on the floor after a knockdown
  last: Input // this Player's input on the previous fight tick, to tell new presses from held buttons
  buffered: Input // Punch/Kick/Special pressed and not yet used
  bufferLeft: number // frames until `buffered` expires
}
export type Projectile = { x: number; y: number; vx: number; owner: Side }
export type Match = {
  tick: number
  round: number
  wins: [number, number]
  phase: 'fight' | 'cinematic' | 'roundOver' | 'matchOver'
  timer: number // frames spent in the current non-fight phase
  caster: Side // whose Special Move cinematic is playing (or played last)
  rematch: [boolean, boolean]
  fighters: [Fighter, Fighter]
  projectiles: Projectile[]
  hitstop: number // frames left of the impact freeze
}

const newFighter = (x: number, facing: 1 | -1): Fighter => ({
  x, y: 0, vx: 0, vy: 0, hp: MAX_HP, facing, crouch: false,
  attack: 0, attackFrame: 0, attackHit: false, stun: 0, blocked: false, meter: 0, down: 0, last: 0, buffered: 0, bufferLeft: 0,
})
const newFighters = (): [Fighter, Fighter] => [newFighter(160, 1), newFighter(480, -1)]

export const createMatch = (): Match => ({
  tick: 0, round: 1, wins: [0, 0], phase: 'fight', timer: 0, caster: 0, rematch: [false, false], fighters: newFighters(), projectiles: [], hitstop: 0,
})

export const airborne = (f: Fighter) => f.y > 0 || f.vy > 0
export const hurtHeight = (f: Fighter) => (f.crouch ? CROUCH_H : STAND_H)

type Rect = { x0: number; x1: number; y0: number; y1: number }
const hurtbox = (f: Fighter): Rect => ({ x0: f.x - BODY_HALF_W, x1: f.x + BODY_HALF_W, y0: f.y, y1: f.y + hurtHeight(f) })

/** The attack's hitbox while it is active, else null. */
export const hitbox = (f: Fighter): Rect | null => {
  if (!f.attack) return null
  const a = ATTACKS[f.attack]
  if (f.attackFrame < a.startup || f.attackFrame >= a.startup + a.active) return null
  const a0 = f.x + f.facing * a.box.dx, a1 = a0 + f.facing * a.box.w
  return { x0: Math.min(a0, a1), x1: Math.max(a0, a1), y0: f.y + a.box.y, y1: f.y + a.box.y + a.box.h }
}
export const projectileBox = (p: Projectile): Rect => ({ x0: p.x - (PROJECTILE_SIZE >> 1), x1: p.x + (PROJECTILE_SIZE >> 1), y0: p.y, y1: p.y + PROJECTILE_SIZE })
const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1

export const canBlock = (f: Fighter, i: Input) => !airborne(f) && !f.attack && f.stun === 0 && !f.down && (i & BLOCK) !== 0

const endAttack = (f: Fighter) => { f.attack = 0; f.attackFrame = 0; f.attackHit = false }

/** Remember a new Punch/Kick/Special press for BUFFER_FRAMES; the buffer doesn't run down while the fight is frozen in hitstop. */
const readPresses = (f: Fighter, i: Input, frozen: boolean) => {
  const press = i & ~f.last & (PUNCH | KICK | SPECIAL)
  f.last = i
  if (press) { f.buffered = press; f.bufferLeft = BUFFER_FRAMES }
  else if (!frozen && f.bufferLeft > 0 && --f.bufferLeft === 0) f.buffered = 0
}

const control = (f: Fighter, i: Input, n: Side) => {
  if (f.down > 0) f.down--
  else if (f.stun > 0) f.stun--
  else if (f.attack) {
    const a = ATTACKS[f.attack], t = ++f.attackFrame - a.startup
    if (a.advance && t < a.active && !f.attackHit) f.x += f.facing * a.advance // stops where it connects
    if (a.hits && t > 0 && t < a.active && t % Math.floor(a.active / a.hits) === 0) f.attackHit = false // next hit of a multi-hit
    if (t >= a.active + a.recovery) endAttack(f)
  } else if (!airborne(f)) {
    f.crouch = (i & DOWN) !== 0
    const dir = (i & RIGHT ? 1 : 0) - (i & LEFT ? 1 : 0), fwd = dir === f.facing, back = dir === -f.facing
    if (i & BLOCK) { // guarding stands still; Block+punch throws
      if (f.buffered & PUNCH) { f.attack = THROW; f.buffered = 0; f.crouch = false }
      return
    }
    if (f.buffered & PUNCH) f.attack = f.crouch ? UPPERCUT : fwd ? LUNGE : back ? HOOK : PUNCH
    else if (f.buffered & KICK) { if (!f.crouch) f.attack = fwd && n ? SPIN_KICK : KICK; f.buffered = 0 } // kicks are standing only; a crouching press is spent
    if (f.attack) { f.crouch = false; f.buffered = 0 }
    else if (i & UP) { f.vy = JUMP_V; f.vx = dir * WALK; f.crouch = false }
    else if (!f.crouch) f.x += dir * WALK
  } else if (f.buffered & KICK) { f.attack = JUMP_KICK; f.buffered = 0 }
  if (airborne(f)) {
    f.x += f.vx
    f.y += f.vy
    f.vy -= GRAVITY
    if (f.y <= 0) { f.y = 0; f.vy = 0; f.vx = 0; if (f.attack === JUMP_KICK) endAttack(f) }
  }
}

/** Open the Special Move cinematic if the Fighter is idle on the ground with a full Special Bar. */
const startSpecial = (s: Match, n: Side) => {
  const f = s.fighters[n]
  if (!(f.buffered & SPECIAL) || f.meter < METER_MAX || f.attack || f.stun > 0 || f.down > 0 || airborne(f)) return false
  f.meter = 0; f.buffered = 0; f.crouch = false
  s.phase = 'cinematic'; s.timer = 0; s.caster = n
  return true
}

/** The cinematic is over: the fight resumes with the caster's Special Move under way. */
const releaseSpecial = (s: Match) => {
  const f = s.fighters[s.caster]
  s.phase = 'fight'; s.timer = 0
  f.attack = s.caster ? RUSH : METEOR
  if (!s.caster) s.projectiles.push({ x: f.x + f.facing * (BODY_HALF_W + (PROJECTILE_SIZE >> 1)), y: PROJECTILE_Y, vx: f.facing * PROJECTILE_SPEED, owner: s.caster })
}

/** Damage, stun and knockback (`dir`: +1 pushes right) for a hit that connects, or is Blocked; a clean `knockdown` hit floors the target.
 *  The damage dealt fills the Special Bar of the target and of the attacker `by` (null for a Special Move, which fills only the target's). */
const applyHit = (s: Match, t: Fighter, by: Fighter | null, damage: number, blocked: boolean, dir: 1 | -1, knockdown = false, launch = 0) => {
  s.hitstop = Math.max(s.hitstop, Math.min(MAX_HITSTOP, damage >> 1))
  const dealt = blocked ? damage >> 2 : damage
  t.hp = Math.max(0, t.hp - dealt)
  for (const f of by ? [t, by] : [t]) f.meter = Math.min(METER_MAX, f.meter + METER_PER_DAMAGE * dealt)
  t.down = knockdown && !blocked ? KNOCKDOWN_FRAMES : 0
  t.stun = t.down ? 0 : blocked ? BLOCKSTUN : HITSTUN
  t.blocked = blocked
  endAttack(t); t.crouch = false
  t.x += dir * (blocked ? BLOCK_KNOCK : KNOCK)
  if (t.down && launch) { t.vy = launch; t.vx = dir * 2 } // flies up and back, lands still floored
}

const moveProjectiles = (s: Match, inputs: [Input, Input]) => {
  const fs = s.fighters
  s.projectiles = s.projectiles.filter((p) => {
    p.x += p.vx
    if (p.x < 0 || p.x > STAGE_W) return false
    const o: Side = p.owner ? 0 : 1, t = fs[o]
    if (t.down || !overlap(projectileBox(p), hurtbox(t))) return true // a floored Fighter is passed over
    applyHit(s, t, null, PROJECTILE_DAMAGE, canBlock(t, inputs[o]), p.vx > 0 ? 1 : -1, true)
    return false // a projectile hits once
  })
}

const resolveHits = (s: Match, inputs: [Input, Input]) => {
  const fs = s.fighters
  // Both attacks are judged against the pre-hit state so a trade is possible.
  const hits = [0, 1].map((a) => {
    const box = hitbox(fs[a]!), t = fs[1 - a]!
    if (box === null || fs[a]!.attackHit || t.down || !overlap(box, hurtbox(t))) return null
    const atk = ATTACKS[fs[a]!.attack as AttackKey]
    return atk.throw && (airborne(t) || t.stun > 0) ? null : atk
  })
  const blocks = [canBlock(fs[0], inputs[0]), canBlock(fs[1], inputs[1])]
  for (const a of [0, 1] as const) {
    const hit = hits[a]
    if (!hit) continue
    const atk = fs[a], t = fs[a ? 0 : 1], dir = t.x >= atk.x ? 1 : -1
    atk.attackHit = true
    applyHit(s, t, hit === ATTACKS[RUSH] ? null : atk, hit.damage, !hit.throw && blocks[a ? 0 : 1]!, dir, hit.knockdown, hit.launch)
    // knockback the wall absorbs pushes the attacker back instead, so a cornered Fighter can't be juggled forever
    atk.x -= dir * Math.max(0, BODY_HALF_W - t.x, t.x - (STAGE_W - BODY_HALF_W))
  }
}

const separate = (fs: [Fighter, Fighter]) => {
  const [a, b] = fs
  const gap = 2 * BODY_HALF_W - Math.abs(a.x - b.x)
  if (gap > 0 && Math.abs(a.y - b.y) < STAND_H) {
    const dir = a.x <= b.x ? -1 : 1
    a.x += dir * (gap >> 1)
    b.x -= dir * (gap - (gap >> 1))
  }
  for (const f of fs) f.x = Math.min(STAGE_W - BODY_HALF_W, Math.max(BODY_HALF_W, f.x))
}

const faceEachOther = (fs: [Fighter, Fighter]) => {
  for (const f of fs) {
    const o = fs[f === fs[0] ? 1 : 0]
    if (!airborne(f) && !f.attack && f.stun === 0 && !f.down && f.x !== o.x) f.facing = o.x > f.x ? 1 : -1
  }
}

/** Advance one tick. Pure: returns a new state and leaves `prev` untouched. */
export const step = (prev: Match, p1: Input, p2: Input): Match => {
  const s = structuredClone(prev)
  const fs = s.fighters
  s.tick++
  if (s.phase === 'matchOver') {
    s.timer++
    ;([p1, p2] as const).forEach((i, n) => { if (s.timer >= MATCH_END_FRAMES && i & PUNCH) s.rematch[n] = true })
    return s.rematch[0] && s.rematch[1] ? createMatch() : s
  }
  if (s.phase === 'cinematic') { // the fight is frozen until the cinematic ends
    if (++s.timer >= CINEMATIC_FRAMES) releaseSpecial(s)
    return s
  }
  const fighting = s.phase === 'fight'
  if (fighting) { readPresses(fs[0], p1, s.hitstop > 0); readPresses(fs[1], p2, s.hitstop > 0) }
  else for (const f of fs) f.buffered = 0 // no attack carries over a KO
  if (s.hitstop > 0) { s.hitstop--; return s } // the fight freezes for a beat on impact
  if (fighting && (startSpecial(s, 0) || startSpecial(s, 1))) return s
  const inputs: [Input, Input] = fighting ? [p1, p2] : [0, 0]
  faceEachOther(fs)
  control(fs[0], inputs[0], 0)
  control(fs[1], inputs[1], 1)
  if (fighting) {
    moveProjectiles(s, inputs)
    resolveHits(s, inputs)
  }
  separate(fs)

  if (!fighting) {
    if (++s.timer >= ROUND_END_FRAMES) {
      s.phase = 'fight'; s.timer = 0; s.round++; s.fighters = newFighters(); s.projectiles = []
    }
  } else if (fs[0].hp === 0 || fs[1].hp === 0) {
    // Double KO: nobody scores and the Round is replayed (Rounds end only by KO, never by time).
    if (fs[0].hp > 0) s.wins[0]++
    else if (fs[1].hp > 0) s.wins[1]++
    else s.round--
    s.phase = s.wins[0] >= ROUNDS_TO_WIN || s.wins[1] >= ROUNDS_TO_WIN ? 'matchOver' : 'roundOver'
    s.timer = 0
  }
  return s
}

/** FNV-1a over every field of the state; for desync detection and determinism tests. */
export const hashState = (s: Match): number => {
  let h = 0x811c9dc5
  const mix = (n: number) => { h = Math.imul(h ^ n, 0x01000193) }
  const walk = (v: unknown): void => {
    if (typeof v === 'number') mix(v | 0)
    else if (typeof v === 'boolean') mix(v ? 1 : 0)
    else if (typeof v === 'string') for (let k = 0; k < v.length; k++) mix(v.charCodeAt(k))
    else for (const k of Object.keys(v as object)) walk((v as Record<string, unknown>)[k])
  }
  walk(s)
  return h >>> 0
}
