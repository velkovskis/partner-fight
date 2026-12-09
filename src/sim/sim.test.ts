import { describe, expect, it } from 'vitest'
import { ATTACKS, BLOCK, COOLDOWN_FRAMES, DASH_FRAMES, HOOK, JUMP_KICK, KNOCKDOWN_FRAMES, LUNGE, PROJECTILE_DAMAGE, SPIN_KICK, DOWN, KICK, LEFT, PUNCH, RIGHT, UP, createMatch, hashState, step, type Match } from './sim'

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
    const s = run(duel(), 10, 0, BLOCK | RIGHT | UP | PUNCH) // P2 faces left; right is back
    expect(s.fighters[1]).toMatchObject({ x: 340, y: 0, attack: 0 })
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
  it('Lunge Punch (forward+punch) reaches past the jab and knocks down; a floored Fighter cannot be hit and gets up', () => {
    const far = () => { const s = duel(); s.fighters[1].x = 400; return s }
    expect(tap(far(), PUNCH).fighters[1].hp).toBe(100)
    let s = run(step(far(), RIGHT | PUNCH, 0), 20)
    expect(s.fighters[1]).toMatchObject({ hp: 100 - ATTACKS[LUNGE].damage, stun: 0 })
    expect(s.fighters[1].down).toBeGreaterThan(0)
    s.fighters[0].x = s.fighters[1].x - 40
    s = run(s, 30, PUNCH, 0) // jabs while she is down
    expect(s.fighters[1].hp).toBe(100 - ATTACKS[LUNGE].damage)
    s = run(s, KNOCKDOWN_FRAMES)
    expect(s.fighters[1].down).toBe(0)
  })
  it('a Blocked Lunge Punch does not knock down', () => {
    const s = duel(); s.fighters[1].x = 400
    expect(run(step(s, RIGHT | PUNCH, BLOCK), 20, 0, BLOCK).fighters[1]).toMatchObject({ down: 0, blocked: true })
  })
  it('Hook (back+punch) lands once', () => {
    expect(tap(duel(), LEFT | PUNCH).fighters[1].hp).toBe(100 - ATTACKS[HOOK].damage)
  })
  it('Spin Kick (forward+kick) hits twice', () => {
    expect(tap(duel(), RIGHT | KICK).fighters[1].hp).toBe(100 - 2 * ATTACKS[SPIN_KICK].damage)
  })
  it('Jump Kick hits a crouching Fighter, knocks down, and ends on landing', () => {
    let s = step(duel(), UP, DOWN)
    while (s.fighters[0].y > 0) s = step(s, s.fighters[0].vy < 0 && s.fighters[0].y < 70 ? KICK : 0, DOWN)
    expect(s.fighters[1].hp).toBe(100 - ATTACKS[JUMP_KICK].damage)
    expect(s.fighters[1].down).toBeGreaterThan(0)
    expect(s.fighters[0].attack).toBe(0)
  })
  it('Block+forward dashes forward and does not guard', () => {
    const s = run(step(createMatch(), BLOCK | RIGHT, 0), DASH_FRAMES + 5)
    expect(s.fighters[0].x).toBe(160 + DASH_FRAMES * 6)
    const into = duel(); into.fighters[1].x = 400
    expect(run(step(into, BLOCK | RIGHT, PUNCH), 20, BLOCK).fighters[0]).toMatchObject({ hp: 100 - ATTACKS[PUNCH].damage, blocked: false })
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

describe('special move', () => {
  const withSpecialRange = () => { const s = duel(); s.fighters[1].x = 400; return s }
  const SPECIAL_ = 64
  it("can't fire during Cooldown, can again after it", () => {
    let s = step(createMatch(), SPECIAL_, 0)
    expect(s.projectiles).toHaveLength(1)
    s.projectiles = []
    s = step(s, SPECIAL_, 0)
    expect(s.projectiles).toHaveLength(0)
    s = run(s, COOLDOWN_FRAMES - 2, 0, 0)
    s.projectiles = []
    expect(step(s, SPECIAL_, 0).projectiles).toHaveLength(1)
  })
  it('hit applies damage once and removes the projectile', () => {
    const s = run(withSpecialRange(), 20, SPECIAL_, 0)
    expect(s.projectiles).toHaveLength(0)
    expect(s.fighters[1].hp).toBe(100 - PROJECTILE_DAMAGE)
  })
  it('blocked projectile does reduced damage', () => {
    const s = run(withSpecialRange(), 20, SPECIAL_, BLOCK)
    expect(s.fighters[1].hp).toBe(100 - (PROJECTILE_DAMAGE >> 2))
  })
  it('disappears off-screen', () => {
    const s = createMatch()
    s.fighters[0].x = 40; s.fighters[1].x = 600
    s.fighters[1].y = 200; s.fighters[1].vy = 0 // out of the way
    const after = run(step(s, SPECIAL_, 0), 120)
    expect(after.projectiles).toHaveLength(0)
  })
  it('only hits what it reaches', () => {
    const s = createMatch()
    s.fighters[0].x = 300; s.fighters[1].x = 500
    expect(run(s, 3, 0, SPECIAL_).fighters[0].hp).toBe(100) // still 150px away
  })
})
