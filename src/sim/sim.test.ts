import { describe, expect, it } from 'vitest'
import { ATTACKS, BLOCK, BUFFER_FRAMES, CINEMATIC_FRAMES, HOOK, JUMP_KICK, KNOCKDOWN_FRAMES, LUNGE, METER_MAX, METER_PER_DAMAGE, PROJECTILE_DAMAGE, RUSH, SPECIAL, SPIN_KICK, THROW, UPPERCUT, DOWN, KICK, LEFT, PUNCH, RIGHT, UP, createMatch, hashState, step, type Match, type Side } from './sim'

const run = (s: Match, n: number, i1 = 0, i2 = 0) => {
  for (let k = 0; k < n; k++) s = step(s, i1, i2)
  return s
}
// P1 (left, faces right) and P2 (right, faces left) standing within punch range.
const duel = () => {
  const s = createMatch()
  s.fighters[0].x = 300
  s.fighters[1].x = 340
  return s
}
const hpLost = (s: Match, i1: number, i2: number) => {
  const after = run(s, 30, i1, i2)
  return 100 - after.fighters[1].hp
}
// P1 knocks out P2 and the Round-over pause runs out.
const koP2 = (s: Match) => {
  s.fighters[1].hp = 1
  s.fighters[1].x = s.fighters[0].x + 40
  s = run(s, 30, PUNCH, 0)
  return s
}

describe('determinism', () => {
  it('same inputs from same state give the same hash, and step leaves its input untouched', () => {
    let seed = 12345
    const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 24
    const inputs = Array.from({ length: 900 }, () => [rnd() & 0x3f, rnd() & 0x3f] as const)
    const play = () => inputs.reduce((s, [a, b]) => step(s, a, b), createMatch())
    const start = createMatch()
    const before = hashState(start)
    step(start, PUNCH, KICK)
    expect(hashState(start)).toBe(before)
    expect(hashState(play())).toBe(hashState(play()))
    expect(hashState(run(createMatch(), 5, RIGHT, 0))).not.toBe(hashState(run(createMatch(), 5, LEFT, 0)))
  })
})

describe('movement', () => {
  it('walks, jumps and lands, and fighters keep facing each other', () => {
    let s = run(createMatch(), 10, RIGHT, 0)
    expect(s.fighters[0].x).toBeGreaterThan(createMatch().fighters[0].x)
    s = run(s, 1, UP, 0)
    expect(s.fighters[0].y).toBeGreaterThan(0)
    s = run(s, 60, 0, 0)
    expect(s.fighters[0].y).toBe(0)
    expect(s.fighters[0].facing).toBe(1)
    expect(s.fighters[1].facing).toBe(-1)
  })
})

describe('combat', () => {
  it('a punch hurts a standing fighter', () => {
    expect(hpLost(duel(), PUNCH, 0)).toBeGreaterThan(0)
  })

  it('Block reduces damage', () => {
    const open = hpLost(duel(), PUNCH, 0)
    const blocked = hpLost(duel(), PUNCH, BLOCK)
    expect(blocked).toBeGreaterThan(0)
    expect(blocked).toBeLessThan(open)
  })

  it('walking away does not Block', () => {
    expect(hpLost(duel(), PUNCH, RIGHT)).toBe(hpLost(duel(), PUNCH, 0)) // P2 faces left; right is away
  })

  it('a Fighter holding Block (and back) stays put', () => {
    const s = run(duel(), 10, 0, BLOCK | RIGHT | UP) // P2 faces left; right is back
    expect(s.fighters[1]).toMatchObject({ x: 340, y: 0, attack: 0 })
  })

  it('holding Punch punches once; a press during recovery is buffered and fires when it ends, an earlier one is dropped', () => {
    expect(run(duel(), 60, PUNCH, 0).fighters[1].hp).toBe(100 - ATTACKS[PUNCH].damage)
    const { startup, active, recovery } = ATTACKS[PUNCH]
    const pressAt = (left: number) => {
      let s = step(duel(), PUNCH, 0)
      while (s.hitstop > 0 || s.fighters[0].attackFrame < startup + active + recovery - left) s = step(s, 0, 0)
      return run(step(s, PUNCH, 0), 40).fighters[1].hp
    }
    expect(pressAt(BUFFER_FRAMES - 2)).toBe(100 - 2 * ATTACKS[PUNCH].damage)
    expect(pressAt(BUFFER_FRAMES + 4)).toBe(100 - ATTACKS[PUNCH].damage)
  })

  it('a hit freezes both Fighters for damage / 2 frames', () => {
    let s = step(duel(), PUNCH, 0)
    while (!s.fighters[1].stun) s = step(s, 0, 0)
    expect(s.hitstop).toBe(ATTACKS[PUNCH].damage >> 1)
    const frozen = run(s, s.hitstop, LEFT, RIGHT)
    expect(frozen.fighters.map((f) => [f.x, f.attackFrame, f.stun])).toEqual(s.fighters.map((f) => [f.x, f.attackFrame, f.stun]))
    expect(step(frozen, 0, 0).fighters[1].stun).toBe(s.fighters[1].stun - 1)
  })

  it('mashing Punch against a cornered Fighter is no infinite: the attacker is pushed out of reach', () => {
    let s = createMatch()
    s.fighters[0].x = 560; s.fighters[1].x = 620
    for (let t = 0; t < 600; t++) s = step(s, t & 1 ? 0 : PUNCH, 0)
    expect(s.phase).toBe('fight')
    expect(s.fighters[1].hp).toBeGreaterThan(50)
    expect(s.fighters[0].x).toBeLessThan(560)
  })

  it('crouching dodges a high attack (punch) but not a kick', () => {
    expect(hpLost(duel(), PUNCH, DOWN)).toBe(0)
    expect(hpLost(duel(), KICK, DOWN)).toBeGreaterThan(0)
  })

  it('one attack lands once', () => {
    const once = hpLost(duel(), PUNCH, 0)
    expect(hpLost(duel(), PUNCH, 0)).toBe(once)
    expect(once).toBeLessThan(20)
  })
})

describe('command moves', () => {
  const tap = (s: Match, i1: number, i2 = 0, n = 40) => run(step(s, i1, i2), n, 0, i2)
  it('Lunge Punch (forward+punch) reaches past the jab and only staggers', () => {
    const far = () => { const s = duel(); s.fighters[1].x = 400; return s }
    expect(tap(far(), PUNCH).fighters[1].hp).toBe(100)
    const s = run(step(far(), RIGHT | PUNCH, 0), 12)
    expect(s.fighters[1]).toMatchObject({ hp: 100 - ATTACKS[LUNGE].damage, down: 0 })
    expect(s.fighters[1].stun).toBeGreaterThan(0)
  })
  it('a floored Fighter cannot be hit and gets up', () => {
    let s = tap(duel(), DOWN | PUNCH, 0, 40) // Uppercut, launched and landed
    s.fighters[0].x = s.fighters[1].x - 40
    s = run(s, 15, PUNCH, 0) // jabs while she is down
    expect(s.fighters[1].hp).toBe(100 - ATTACKS[UPPERCUT].damage)
    s = run(s, KNOCKDOWN_FRAMES)
    expect(s.fighters[1].down).toBe(0)
  })
  it('a Blocked Uppercut does not knock down', () => {
    expect(run(step(duel(), DOWN | PUNCH, BLOCK), 20, 0, BLOCK).fighters[1]).toMatchObject({ down: 0, blocked: true })
  })
  it('Hook (back+punch) lands once', () => {
    expect(tap(duel(), LEFT | PUNCH).fighters[1].hp).toBe(100 - ATTACKS[HOOK].damage)
  })
  it('Uppercut (down+punch) steps in and launches, the target falls into the knockdown; also hits a jumping Fighter; a crouching kick does nothing', () => {
    const far = duel(); far.fighters[1].x = 360 // beyond its reach standing still
    let s = step(far, DOWN | PUNCH, 0)
    while (!s.fighters[1].down) s = step(s, 0, 0)
    expect(s.fighters[0].x).toBeGreaterThan(300)
    expect(s.fighters[1].hp).toBe(100 - ATTACKS[UPPERCUT].damage)
    s = run(s, s.hitstop + 8)
    expect(s.fighters[1].y).toBeGreaterThan(40)
    s = run(s, 25)
    expect(s.fighters[1]).toMatchObject({ y: 0, vy: 0 })
    expect(s.fighters[1].down).toBeGreaterThan(0)
    const air = run(step(duel(), 0, UP), 4) // she is rising
    expect(tap(air, DOWN | PUNCH, 0, 10).fighters[1].hp).toBe(100 - ATTACKS[UPPERCUT].damage)
    expect(tap(duel(), DOWN | KICK).fighters[1].hp).toBe(100)
  })
  it('Spin Kick (forward+kick) hits twice for Noche; Stefan just kicks', () => {
    expect(tap(duel(), 0, LEFT | KICK).fighters[0].hp).toBe(100 - 2 * ATTACKS[SPIN_KICK].damage)
    expect(tap(duel(), RIGHT | KICK).fighters[1].hp).toBe(100 - ATTACKS[KICK].damage)
  })
  it('Jump Kick hits a crouching Fighter, knocks down, and ends on landing', () => {
    let s = step(duel(), UP, DOWN)
    while (s.fighters[0].y > 0) s = step(s, s.fighters[0].vy < 0 && s.fighters[0].y < 70 ? KICK : 0, DOWN)
    expect(s.fighters[1].hp).toBe(100 - ATTACKS[JUMP_KICK].damage)
    expect(s.fighters[1].down).toBeGreaterThan(0)
    expect(s.fighters[0].attack).toBe(0)
  })
  it('Block+forward guards and does not move', () => {
    const s = run(step(duel(), BLOCK | RIGHT, PUNCH), 6, BLOCK | RIGHT)
    expect(s.fighters[0]).toMatchObject({ x: 300 - 4, blocked: true })
  })
  it('Throw (Block+punch) beats Block and knocks down, but whiffs out of reach and against a jump', () => {
    const tap = (s: Match, i2: number) => run(step(s, BLOCK | PUNCH, i2), 30, BLOCK, i2 & UP ? 0 : i2)
    expect(tap(duel(), BLOCK).fighters[1]).toMatchObject({ hp: 100 - ATTACKS[THROW].damage, blocked: false })
    expect(tap(duel(), BLOCK).fighters[1].down).toBeGreaterThan(0)
    const far = duel(); far.fighters[1].x = 370
    expect(tap(far, BLOCK).fighters[1].hp).toBe(100)
    expect(tap(duel(), UP).fighters[1].hp).toBe(100)
  })
})

describe('Match structure', () => {
  it('KO ends the Round and the next Round starts fresh', () => {
    let s = koP2(duel())
    expect(s.phase).toBe('roundOver')
    expect(s.wins).toEqual([1, 0])
    expect(s.fighters[1].hp).toBe(0)
    s = run(s, 300)
    expect(s.phase).toBe('fight')
    expect(s.round).toBe(2)
    expect(s.fighters[0].hp).toBe(100)
    expect(s.fighters[1].hp).toBe(100)
  })

  it('a Round never times out', () => {
    expect(run(createMatch(), 60 * 60 * 5).phase).toBe('fight')
  })

  it('two Round wins end the Match; both Players pressing punch start a rematch', () => {
    let s = koP2(duel())
    s = run(s, 300)
    s = koP2(Object.assign(s, { fighters: duel().fighters }))
    expect(s.phase).toBe('matchOver')
    expect(s.wins).toEqual([2, 0])
    expect(run(s, 200, PUNCH, 0).phase).toBe('matchOver')
    s = run(s, 200, PUNCH, PUNCH)
    expect(s.phase).toBe('fight')
    expect(s.wins).toEqual([0, 0])
    expect(s.round).toBe(1)
  })

  it('a double KO replays the Round without awarding a win', () => {
    const s = duel()
    s.fighters[0].hp = 1
    s.fighters[1].hp = 1
    const after = run(s, 30, PUNCH, PUNCH)
    expect(after.wins).toEqual([0, 0])
    expect(after.phase).toBe('roundOver')
  })
})

describe('Special Move', () => {
  // `n`'s Special Bar is full and the Fighters stand `gap` apart.
  const charged = (n: Side, gap = 100) => { const s = duel(); s.fighters[1].x = 300 + gap; s.fighters[n].meter = METER_MAX; return s }
  // `n` presses the button and the cinematic plays out.
  const cast = (s: Match, n: Side) => run(step(s, n ? 0 : SPECIAL, n ? SPECIAL : 0), CINEMATIC_FRAMES)

  it('the Special Bar fills by landing hits and by taking them, and buys nothing until it is full', () => {
    const s = run(duel(), 30, PUNCH | SPECIAL, 0)
    const dealt = 100 - s.fighters[1].hp
    expect(dealt).toBeGreaterThan(0)
    expect(s.fighters.map((f) => f.meter)).toEqual([METER_PER_DAMAGE * dealt, METER_PER_DAMAGE * dealt])
    expect(s.phase).toBe('fight')
  })
  it('a full bar buys one Special Move: the cinematic freezes the fight, then the move is released', () => {
    let s = step(charged(0), SPECIAL, 0)
    expect(s).toMatchObject({ phase: 'cinematic', caster: 0 })
    expect(s.fighters[0].meter).toBe(0)
    const frozen = run(s, CINEMATIC_FRAMES - 1, LEFT, PUNCH)
    expect(frozen.phase).toBe('cinematic')
    expect(frozen.fighters).toEqual(s.fighters)
    s = step(frozen, 0, 0)
    expect(s.phase).toBe('fight')
    expect(s.projectiles).toHaveLength(1)
    expect(run(s, 60, SPECIAL, 0).phase).toBe('fight') // the bar is spent
  })
  it('one cinematic at a time: the other Fighter keeps a full bar', () => {
    const s = charged(0); s.fighters[1].meter = METER_MAX
    const after = step(s, SPECIAL, SPECIAL)
    expect(after.caster).toBe(0)
    expect(after.fighters[1].meter).toBe(METER_MAX)
  })
  it("Stefan's Meteor knocks down, hurts less through a Block, and fills only the bar of the Fighter it hits", () => {
    const hit = run(cast(charged(0), 0), 20)
    expect(hit.projectiles).toHaveLength(0)
    expect(hit.fighters[1].hp).toBe(100 - PROJECTILE_DAMAGE)
    expect(hit.fighters[1].down).toBeGreaterThan(0)
    expect(hit.fighters.map((f) => f.meter)).toEqual([0, METER_PER_DAMAGE * PROJECTILE_DAMAGE])
    expect(run(cast(charged(0), 0), 20, 0, BLOCK).fighters[1]).toMatchObject({ hp: 100 - (PROJECTILE_DAMAGE >> 2), down: 0 })
  })
  it('a Meteor that is jumped over leaves the stage', () => {
    const s = charged(0); s.fighters[1].y = 200 // in the air above its path
    const after = run(cast(s, 0), 120)
    expect(after.projectiles).toHaveLength(0)
    expect(after.fighters[1].hp).toBe(100)
  })
  it("Noche's Frost Rush charges across the stage, knocks down and stops where it lands", () => {
    let s = cast(charged(1, 300), 1)
    for (let t = 0; t < 40 && !s.fighters[0].down; t++) s = step(s, 0, 0)
    expect(s.fighters[0].down).toBeGreaterThan(0)
    expect(s.fighters[0].hp).toBe(100 - ATTACKS[RUSH].damage)
    expect(s.fighters[1].meter).toBe(0)
    expect(run(s, 10).fighters[1].x).toBe(s.fighters[1].x)
  })
})
