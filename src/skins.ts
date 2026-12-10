// Skins: which Pozac sprite frame a Fighter shows. Pure and render-only: the sim never sees it, so both
// Fighters share identical hitboxes/hurtboxes whatever their art looks like (ADR 0003); only the Special Move differs per Fighter.
import { ATTACKS, BLOCKSTUN, CINEMATIC_FRAMES, HITSTUN, HOOK, JUMP_KICK, JUMP_V, KICK, KNOCKDOWN_FRAMES, LEFT, LUNGE, METEOR, PUNCH, RIGHT, RUSH, SPIN_KICK, THROW, UPPERCUT, airborne, canBlock, type Fighter, type Input, type Match } from './sim/sim'

export const CELL = 96 // source frame size; the sheets are 96x96 cells (row, col)
export const SCALE = 2 // integer scale, nearest-neighbour

type Frames = { row: number; frames: readonly number[]; facesLeft?: true } // facesLeft: this row's art is drawn facing left
type Attack = { row: number; startup: readonly number[]; active: readonly number[]; recovery: readonly number[] }
export type Skin = {
  foot: number // sheet row just below the feet, so every frame stands on the ground line
  idle: Frames; walk: Frames; jump: Frames; crouch: Frames; block: Frames; hit: Frames; knockdown: Frames; getUp: Frames
  punch: Attack; kick: Attack; hook: Attack; lunge: Attack; uppercut: Attack; spinKick: Attack; jumpKick: Attack
  charge: Frames // gathering power through the Special Move cinematic
  special: Attack // the Fighter's own Special Move
}

// Stefan's pack has no hook or second kick: his Hook is the Special Move's overhand throw. He has no Spin Kick (forward+kick is his plain kick), so that slot repeats his kick.
export const STEFAN: Skin = {
  foot: 94,
  idle: { row: 0, frames: [0, 1, 2, 3, 4, 5, 6, 7] },
  walk: { row: 10, frames: [0, 1, 2, 3, 4, 5, 6, 7] },
  jump: { row: 5, frames: [0, 1, 2, 3], facesLeft: true },
  crouch: { row: 12, frames: [1, 2] },
  block: { row: 7, frames: [0, 1, 2] },
  hit: { row: 8, frames: [0, 1, 2, 3] },
  knockdown: { row: 16, frames: [0, 1, 2, 3] },
  getUp: { row: 17, frames: [0, 1, 2, 3, 4, 5, 6, 7] },
  punch: { row: 2, startup: [0, 1], active: [2, 3, 4], recovery: [5] },
  kick: { row: 4, startup: [0, 1, 2], active: [3], recovery: [4, 5, 6] },
  hook: { row: 13, startup: [0, 1], active: [2, 3], recovery: [4, 5, 6] },
  lunge: { row: 3, startup: [0, 1], active: [2, 3], recovery: [4, 5] },
  uppercut: { row: 18, startup: [1], active: [2, 3], recovery: [4, 5] }, // uppercut.png, appended by tools/skins.py
  spinKick: { row: 4, startup: [0, 1, 2], active: [3], recovery: [4, 5, 6] },
  jumpKick: { row: 5, startup: [4], active: [5, 6], recovery: [7] },
  charge: { row: 12, frames: [0, 3, 4, 3, 4, 3, 4, 3] }, // lifts the flame overhead
  special: { row: 13, startup: [], active: [], recovery: [2, 3, 4, 5, 6] }, // Meteor: the overhand throw
}

export const NOCHE: Skin = {
  foot: 95,
  idle: { row: 0, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
  walk: { row: 10, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
  jump: { row: 8, frames: [0, 1, 2] },
  crouch: { row: 12, frames: [1, 2] },
  block: { row: 7, frames: [0, 1, 2] },
  hit: { row: 7, frames: [4, 5, 6, 7] },
  knockdown: { row: 16, frames: [0, 1, 2, 3, 4, 5, 6] },
  getUp: { row: 17, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
  punch: { row: 1, startup: [0, 1], active: [2, 3, 4], recovery: [5, 6] },
  kick: { row: 6, startup: [0, 1], active: [3, 4], recovery: [5, 6, 7] },
  hook: { row: 2, startup: [0, 1], active: [2, 3], recovery: [4] },
  lunge: { row: 3, startup: [0, 1], active: [2, 3, 4], recovery: [5, 6, 7] },
  uppercut: { row: 19, startup: [1], active: [2, 3], recovery: [4, 5] }, // uppercut.png, appended by tools/skins.py
  spinKick: { row: 4, startup: [0, 1, 2], active: [3, 4, 5, 6, 7], recovery: [8, 9] },
  jumpKick: { row: 4, startup: [5], active: [6, 7], recovery: [7] },
  charge: { row: 3, frames: [0, 1, 0, 1, 0, 1] }, // fist drawn back
  special: { row: 3, startup: [2], active: [3, 4, 5, 3, 4, 5], recovery: [6, 7] }, // Frost Rush: the Lunge Punch's step, sustained
}

export const SKINS: readonly [Skin, Skin] = [STEFAN, NOCHE]

const FALL_TICKS = 24, GET_UP_TICKS = 30 // a knockdown: topple, lie still, then get up over its last ticks
const ATTACK_ART = { [PUNCH]: 'punch', [KICK]: 'kick', [HOOK]: 'hook', [LUNGE]: 'lunge', [UPPERCUT]: 'uppercut', [SPIN_KICK]: 'spinKick', [JUMP_KICK]: 'jumpKick', [METEOR]: 'special', [RUSH]: 'special', [THROW]: 'hook' } as const // no throw art: the Hook's reach stands in

export type Pose = { row: number; col: number; flip?: boolean } // flip: mirror the frame so it faces the way the Fighter does

/** `i` of `n` steps spread evenly over `frames`. */
const spread = (frames: readonly number[], i: number, n: number) => frames[Math.min(frames.length - 1, Math.floor((i * frames.length) / n))]!
const cycle = (a: Frames, tick: number, every: number): Pose => ({ row: a.row, col: a.frames[Math.floor(tick / every) % a.frames.length]! })
const pick = (a: Frames, i: number, n: number): Pose => ({ row: a.row, col: spread(a.frames, i, n), flip: a.facesLeft })

/** The sprite frame for a Fighter this tick. `held` is that Player's input on the last stepped tick (walk and Block show before the sim moves). */
export const pose = (skin: Skin, f: Fighter, held: Input, m: Match): Pose => {
  if (m.phase === 'cinematic' && f === m.fighters[m.caster]) return pick(skin.charge, m.timer, CINEMATIC_FRAMES)
  if (f.hp === 0) return pick(skin.knockdown, Math.min(m.timer, 47), 48) // KO: topple over the first 48 ticks, then stay down
  if (f.down > 0) return f.down > GET_UP_TICKS ? pick(skin.knockdown, Math.min(KNOCKDOWN_FRAMES - f.down, FALL_TICKS - 1), FALL_TICKS) : pick(skin.getUp, GET_UP_TICKS - f.down, GET_UP_TICKS)
  if (f.stun > 0) return f.blocked ? pick(skin.block, BLOCKSTUN - f.stun, BLOCKSTUN) : pick(skin.hit, HITSTUN - f.stun, HITSTUN)
  if (f.attack) {
    const a = skin[ATTACK_ART[f.attack]]
    const { startup, active, recovery } = ATTACKS[f.attack]
    const t = f.attackFrame
    const col = t < startup ? spread(a.startup, t, startup) : t < startup + active ? spread(a.active, t - startup, active) : spread(a.recovery, t - startup - active, recovery)
    return { row: a.row, col }
  }
  if (airborne(f)) return pick(skin.jump, JUMP_V - f.vy, 2 * JUMP_V + 1)
  if (f.crouch) return pick(skin.crouch, 0, 1)
  if (canBlock(f, held)) return pick(skin.block, 0, 1)
  return cycle(held & (LEFT | RIGHT) ? skin.walk : skin.idle, m.tick, 6)
}
