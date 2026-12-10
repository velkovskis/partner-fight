import { describe, expect, it } from 'vitest'
import { BLOCK, CINEMATIC_FRAMES, DOWN, KICK, KNOCKDOWN_FRAMES, LEFT, METER_MAX, PUNCH, RIGHT, SPECIAL, UP, createMatch, hitbox, step, type Input, type Match } from './sim/sim'
import { SKINS, pose, type Skin } from './skins'

const duel = (gap = 40) => {
  const s = createMatch()
  s.fighters[0].x = 300
  s.fighters[1].x = 300 + gap
  return s
}

describe.each(SKINS.map((skin, n) => [skin, n as 0 | 1] as const))('Skin %#', (skin, n) => {
  // [art, how to start it] for the skin's own Fighter facing the foe, out of range so nothing is hit and the whole swing plays
  const attacks: [keyof Skin, Input[]][] = [
    ['punch', [PUNCH]], ['kick', [KICK]], ['hook', [LEFT | PUNCH]], ['lunge', [RIGHT | PUNCH]], ['uppercut', [DOWN | PUNCH]], ['spinKick', [RIGHT | KICK]], ['jumpKick', [UP, KICK]],
  ]
  const mirror = (i: Input) => (n ? (i & ~(LEFT | RIGHT)) | (i & LEFT ? RIGHT : 0) | (i & RIGHT ? LEFT : 0) : i) // P2 faces left
  it.each(attacks)('shows the reaching frames exactly while the hitbox is live (%s)', (art, presses) => {
    const a = skin[art] as Skin['punch']
    let s: Match = presses.reduce((m, i) => (n ? step(m, 0, mirror(i)) : step(m, i, 0)), duel(300))
    const cols = new Set<number>()
    for (let t = 0; t < 40 && s.fighters[n].attack; t++) {
      const p = pose(skin, s.fighters[n], 0, s)
      expect(p.row).toBe(a.row)
      if (hitbox(s.fighters[n])) { expect(a.active).toContain(p.col); cols.add(p.col) }
      s = step(s, 0, 0)
    }
    expect(cols.size).toBeGreaterThan(0)
  })

  it('falls and gets up after a knockdown', () => {
    const k = duel(300)
    k.fighters[0].down = KNOCKDOWN_FRAMES
    expect(pose(skin, k.fighters[0], 0, k)).toMatchObject({ row: skin.knockdown.row, col: skin.knockdown.frames[0] })
    k.fighters[0].down = 1
    expect(pose(skin, k.fighters[0], 0, k)).toMatchObject({ row: skin.getUp.row, col: skin.getUp.frames.at(-1) })
  })

  it('shows hit, block, KO, crouch and jump poses from sim state', () => {
    let s = duel()
    s = step(s, 0, PUNCH)
    for (let t = 0; t < 12; t++) s = step(s, 0, 0)
    expect(s.fighters[0].stun).toBeGreaterThan(0)
    expect(pose(skin, s.fighters[0], 0, s).row).toBe(skin.hit.row)

    let b = duel()
    b = step(b, 0, PUNCH)
    for (let t = 0; t < 12; t++) b = step(b, BLOCK, 0)
    expect(b.fighters[0].blocked).toBe(true)
    expect(pose(skin, b.fighters[0], BLOCK, b).row).toBe(skin.block.row)

    const back = step(duel(300), LEFT, 0) // walking away from the opponent
    expect(pose(skin, back.fighters[0], LEFT, back).row).toBe(skin.walk.row)
    expect(pose(skin, back.fighters[1], RIGHT, back).row).toBe(skin.walk.row)

    const ko = duel(); ko.fighters[0].hp = 0
    expect(pose(skin, ko.fighters[0], 0, ko).row).toBe(skin.knockdown.row)

    let sp = duel(300); sp.fighters[0].meter = METER_MAX
    sp = step(sp, SPECIAL, 0) // the cinematic shows the charge, then the Special Move's own frames follow
    expect(pose(skin, sp.fighters[0], 0, sp)).toEqual({ row: skin.charge.row, col: skin.charge.frames[0] })
    for (let t = 0; t < CINEMATIC_FRAMES; t++) sp = step(sp, 0, 0)
    expect(pose(skin, sp.fighters[0], 0, sp).row).toBe(skin.special.row)

    const c = step(duel(300), DOWN, 0)
    expect(pose(skin, c.fighters[0], DOWN, c).row).toBe(skin.crouch.row)
    const j = step(duel(300), UP, 0)
    expect(pose(skin, j.fighters[0], UP, j).row).toBe(skin.jump.row)
  })
})
