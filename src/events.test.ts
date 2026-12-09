import { describe, expect, it } from 'vitest'
import { observe, type Fx } from './events'
import { BLOCK, BLOCKSTUN, CINEMATIC_FRAMES, KICK, LEFT, METER_MAX, PUNCH, RIGHT, SPECIAL, STAND_H, createMatch, step, type Input, type Match } from './sim/sim'

// Replays inputs and collects every event observed tick by tick, as the render loop does.
const watch = (s: Match, n: number, i1: Input, i2: Input) => {
  const out: Fx[] = []
  for (let k = 0; k < n; k++) { const next = step(s, i1, i2); out.push(...observe(s, next)); s = next }
  return { s, out }
}
// One press, then let the move play out.
const tap = (s: Match, i1: Input, i2 = 0) => {
  const a = watch(s, 1, i1, i2), b = watch(a.s, 40, 0, i2)
  return { s: b.s, out: [...a.out, ...b.out] }
}
const duel = () => {
  const s = createMatch()
  s.fighters[0].x = 300
  s.fighters[1].x = 340
  return s
}
// P1's Special Bar is full.
const charged = () => { const s = createMatch(); s.fighters[0].meter = METER_MAX; return s }

describe('observe', () => {
  it('reports nothing while Fighters just walk', () => {
    expect(watch(createMatch(), 30, RIGHT, LEFT).out).toEqual([])
  })

  it('reports the cinematic opening, then the Special Move released, at the caster', () => {
    const { out } = watch(charged(), 1 + CINEMATIC_FRAMES, SPECIAL, 0)
    expect(out.map((e) => e.kind)).toEqual(['cinematic', 'special'])
    expect(out.map((e) => e.fighter)).toEqual([0, 0])
  })

  it('names the attack that landed, once, on the victim', () => {
    for (const [i, source] of [[PUNCH, 'punch'], [KICK, 'kick']] as const) {
      const { out } = tap(duel(), i)
      expect(out).toHaveLength(1)
      expect(out[0]).toMatchObject({ kind: 'hit', source, fighter: 1 })
      expect(out[0]!.x).toBeGreaterThan(300)
      expect(out[0]!.y).toBeLessThan(STAND_H)
    }
  })

  it('reports a Blocked hit as a block', () => {
    const { out } = tap(duel(), PUNCH, BLOCK)
    expect(out.map((e) => e.kind)).toEqual(['block'])
    expect(BLOCKSTUN).toBeGreaterThan(0)
  })

  it('reports a Special Move landing as a special hit', () => {
    const { out } = watch(charged(), 150, SPECIAL, 0)
    expect(out.map((e) => e.kind)).toEqual(['cinematic', 'special', 'hit'])
    expect(out[2]).toMatchObject({ source: 'special', fighter: 1 })
  })

  it('names a projectile as special even while its owner is mid-punch', () => {
    const far = charged(); far.fighters[0].x = 40; far.fighters[1].x = 600
    let s = watch(far, 1 + CINEMATIC_FRAMES, SPECIAL, 0).s
    s = watch(s, 40, 0, 0).s // the throw has recovered
    const { out } = watch(s, 20, PUNCH, 0) // the whiffed punch is still out when the Meteor lands
    expect(out.map((e) => e.kind)).toEqual(['hit'])
    expect(out[0]).toMatchObject({ source: 'special', fighter: 1 })
  })

  it('reports KO along with the hit that caused it', () => {
    const s = duel()
    s.fighters[1].hp = 1
    expect(tap(s, PUNCH).out.map((e) => e.kind)).toEqual(['hit', 'ko'])
  })

  it('stays silent on Round resets', () => {
    const s = duel()
    s.fighters[1].hp = 1
    const { s: koed } = tap(s, PUNCH)
    expect(watch(koed, 200, 0, 0).out).toEqual([])
  })
})
