// Presentation events: what a viewer would see or hear between two sim states. Derived only by comparing
// states, so the deterministic sim stays free of sound/FX concerns and both Players' devices can observe independently.
import { BODY_HALF_W, STAND_H, PUNCH, type Match } from './sim/sim'

export type Fx = {
  kind: 'throw' | 'hit' | 'block' | 'ko'
  source?: 'punch' | 'kick' | 'special' // what hit (kind 'hit')
  player: 0 | 1 // thrower, or the Fighter that was hit / KO'd
  x: number; y: number // stage coordinates (y up from the ground) of the event
}

const CHEST = STAND_H * 0.65

export const observe = (prev: Match, next: Match): Fx[] => {
  const out: Fx[] = []
  for (const n of [0, 1] as const) {
    const a = prev.fighters[n], b = next.fighters[n], foe = prev.fighters[1 - n]!
    if (b.cooldown > a.cooldown) out.push({ kind: 'throw', player: n, x: b.x, y: b.y + CHEST })
    if (b.stun > a.stun) {
      const x = b.x - b.facing * BODY_HALF_W, y = b.y + CHEST
      if (b.blocked) out.push({ kind: 'block', player: n, x, y })
      else out.push({ kind: 'hit', source: foe.attack ? (foe.attack === PUNCH ? 'punch' : 'kick') : 'special', player: n, x, y })
    }
    if (a.hp > 0 && b.hp === 0) out.push({ kind: 'ko', player: n, x: b.x, y: b.y + CHEST })
  }
  return out
}
