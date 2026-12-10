// Presentation events: what a viewer would see or hear between two sim states. Derived only by comparing
// states, so the deterministic sim stays free of sound/FX concerns and both Players' devices can observe independently.
import { BODY_HALF_W, HOOK, LUNGE, METEOR, PROJECTILE_SIZE, PROJECTILE_Y, RUSH, STAGE_W, STAND_H, PUNCH, THROW, UPPERCUT, type Match, type Side } from './sim/sim'

export type Fx = {
  kind: 'cinematic' | 'special' | 'hit' | 'block' | 'ko' // cinematic: a Special Move's cinematic opens; special: it ends and the move is released
  source?: 'punch' | 'kick' | 'special' // what hit (kind 'hit')
  fighter: Side // thrower, or the Fighter that was hit / KO'd
  x: number; y: number // stage coordinates (y up from the ground) of the event; for 'special', the throwing hand
  dir: 1 | -1 // the way `fighter` faces
}

const CHEST = STAND_H * 0.65

/** Did one of `owner`'s projectiles land this tick (it vanished without leaving the stage)? */
const projectileLanded = (prev: Match, next: Match, owner: Side) => {
  const count = (m: Match) => m.projectiles.filter((p) => p.owner === owner).length
  const leftStage = prev.projectiles.filter((p) => p.owner === owner && (p.x + p.vx < 0 || p.x + p.vx > STAGE_W)).length
  return count(next) < count(prev) - leftStage
}

export const observe = (prev: Match, next: Match): Fx[] => {
  const out: Fx[] = []
  for (const n of [0, 1] as const) {
    const a = prev.fighters[n], b = next.fighters[n], foeSide: Side = n ? 0 : 1, foe = prev.fighters[foeSide]
    if (next.caster === n && next.phase === 'cinematic' && prev.phase !== 'cinematic') out.push({ kind: 'cinematic', fighter: n, x: b.x, y: b.y + CHEST, dir: b.facing })
    if (prev.caster === n && prev.phase === 'cinematic' && next.phase !== 'cinematic') out.push({ kind: 'special', fighter: n, x: b.x + b.facing * BODY_HALF_W, y: b.y + PROJECTILE_Y + (PROJECTILE_SIZE >> 1), dir: b.facing })
    if (b.stun > a.stun || b.down > a.down) {
      const x = b.x + b.facing * BODY_HALF_W, y = b.y + CHEST // the front of the Fighter that was hit
      const melee = foe.attack && foe.attack !== METEOR && foe.attack !== RUSH && !projectileLanded(prev, next, foeSide)
      const source = melee ? (foe.attack === PUNCH || foe.attack === HOOK || foe.attack === LUNGE || foe.attack === UPPERCUT || foe.attack === THROW ? 'punch' : 'kick') : 'special'
      if (b.blocked) out.push({ kind: 'block', fighter: n, x, y, dir: b.facing })
      else out.push({ kind: 'hit', source, fighter: n, x, y, dir: b.facing })
    }
    if (a.hp > 0 && b.hp === 0) out.push({ kind: 'ko', fighter: n, x: b.x, y: b.y + CHEST, dir: b.facing })
  }
  return out
}
