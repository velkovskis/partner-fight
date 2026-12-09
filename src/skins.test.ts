import { describe, expect, it } from 'vitest'
import { BLOCK, DOWN, KICK, LEFT, PUNCH, RIGHT, SPECIAL, UP, createMatch, hitbox, step, type Match } from './sim/sim'
import { SKINS, pose } from './skins'

const duel = (gap = 40) => {
  const s = createMatch()
  s.fighters[0].x = 300
  s.fighters[1].x = 300 + gap
  return s
}

describe.each(SKINS)('Skin %#', (skin) => {
  it.each([[PUNCH, skin.punch], [KICK, skin.kick]] as const)('shows the reaching frames exactly while the hitbox is live (attack %i)', (btn, a) => {
    let s: Match = duel(300) // out of range: nothing is hit, the whole swing plays
    s = step(s, btn, 0)
    const cols = new Set<number>()
    for (let t = 0; t < 40 && s.fighters[0].attack; t++) {
      const p = pose(skin, s.fighters[0], 0, s)
      expect(p.row).toBe(a.row)
      if (hitbox(s.fighters[0])) { expect(a.active).toContain(p.col); cols.add(p.col) }
      s = step(s, 0, 0)
    }
    expect(cols.size).toBeGreaterThan(0)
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

    const sp = step(duel(300), SPECIAL, 0)
    expect(pose(skin, sp.fighters[0], 0, sp)).toEqual({ row: skin.special.row, col: skin.special.frames[0] })

    const c = step(duel(300), DOWN, 0)
    expect(pose(skin, c.fighters[0], DOWN, c).row).toBe(skin.crouch.row)
    const j = step(duel(300), UP, 0)
    expect(pose(skin, j.fighters[0], UP, j).row).toBe(skin.jump.row)
  })
})
