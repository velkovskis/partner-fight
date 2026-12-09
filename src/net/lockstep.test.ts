import { describe, expect, it } from 'vitest'
import { Lockstep, MAX_DELAY, inputDelay, parseMsg, type Msg } from './lockstep'
import { createMatch, hashState, step, LEFT, PUNCH, RIGHT } from '../sim/sim'

// Fake transport: messages sit in a queue until the test delivers them.
const pair = (delay: number, desync: number[] = []) => {
  const toA: Msg[] = [], toB: Msg[] = []
  const a = new Lockstep(0, delay, { send: (m) => toB.push(m) }, (t) => desync.push(t))
  const b = new Lockstep(1, delay, { send: (m) => toA.push(m) }, (t) => desync.push(t))
  const flush = () => { toA.splice(0).forEach((m) => a.receive(m)); toB.splice(0).forEach((m) => b.receive(m)) }
  return { a, b, flush, toA, toB }
}
const script = (t: number) => [(t >> 2) & 1 ? RIGHT : LEFT | ((t % 7) === 0 ? PUNCH : 0), t % 11 === 0 ? PUNCH : 0]

describe('inputDelay', () => {
  it('is ceil(rtt/2 / 16.67ms) + 1', () => {
    expect(inputDelay(0)).toBe(1)
    expect(inputDelay(33)).toBe(2)
    expect(inputDelay(34)).toBe(3)
    expect(inputDelay(100)).toBe(4)
  })
})

describe('inputDelay bounds', () => {
  it('never exceeds what a joiner accepts', () => expect(inputDelay(5000)).toBe(MAX_DELAY))
})

describe('parseMsg', () => {
  it('accepts well-formed messages', () => {
    for (const m of [{ t: 'input', tick: 3, input: 80 }, { t: 'sum', tick: 60, hash: 4e9 }, { t: 'ping', id: -1 }, { t: 'pong', id: 2 }, { t: 'delay', frames: 4 }])
      expect(parseMsg(m)).toEqual(m)
  })
  it('rejects malformed ones', () => {
    for (const m of [null, 'x', 5, {}, { t: 'input', tick: 1.5, input: 0 }, { t: 'input', tick: -1, input: 0 }, { t: 'input', tick: 1, input: 'a' }, { t: 'input', tick: 1, input: 1e9 },
      { t: 'sum', tick: 60 }, { t: 'ping', id: 'x' }, { t: 'delay', frames: 0 }, { t: 'delay', frames: 1e9 }, { t: 'delay', frames: 2.5 }, { t: 'nope' }])
      expect(parseMsg(m)).toBeNull()
  })
})

describe('Lockstep', () => {
  it('exposes the inputs of the tick it last stepped, per Player', () => {
    const { a, b, flush } = pair(1)
    for (let i = 0; i < 6; i++) { a.advance(() => RIGHT); b.advance(() => LEFT); flush() }
    expect(a.inputs).toEqual([RIGHT, LEFT])
    expect(b.inputs).toEqual([RIGHT, LEFT])
  })

  it('stalls until the remote input arrives, then matches a direct sim fed delayed inputs', () => {
    const delay = 3
    const { a, b, flush } = pair(delay)
    let ref = createMatch()
    const sampledA: number[] = [], sampledB: number[] = []
    for (let i = 0; i < 300; i++) {
      // each device samples only its own keyboard, once per needed tick
      a.advance(() => { const v = script(sampledA.length)[0]!; sampledA.push(v); return v })
      b.advance(() => { const v = script(sampledB.length)[1]!; sampledB.push(v); return v })
      flush()
    }
    expect(a.tick).toBe(b.tick)
    expect(a.tick).toBeGreaterThan(100)
    // input sampled at index s acts on tick s + delay
    for (let t = 0; t < a.tick; t++) ref = step(ref, t < delay ? 0 : script(t - delay)[0]!, t < delay ? 0 : script(t - delay)[1]!)
    expect(hashState(a.match)).toBe(hashState(ref))
    expect(hashState(b.match)).toBe(hashState(ref))
  })

  it('does not advance without the remote input and does not resample while stalled', () => {
    const { a } = pair(2)
    let reads = 0
    const read = () => (reads++, 0)
    expect(a.advance(read)).toBe(true) // ticks 0,1 are pre-filled for both sides
    expect(a.advance(read)).toBe(true)
    expect(a.advance(read)).toBe(false) // tick 2 needs remote input
    const n = reads
    expect(a.advance(read)).toBe(false)
    expect(reads).toBe(n)
  })

  it('reports a desync when checksums differ', () => {
    const desync: number[] = []
    const { a, b, flush } = pair(1, desync)
    for (let i = 0; i < 70; i++) { a.advance(() => 0); b.advance(() => 0); flush() }
    expect(desync).toEqual([])
    // corrupt one side's state
    b.match = { ...b.match, fighters: [{ ...b.match.fighters[0], x: b.match.fighters[0].x + 1 }, b.match.fighters[1]] } as typeof b.match
    for (let i = 0; i < 70; i++) { a.advance(() => 0); b.advance(() => 0); flush() }
    expect(desync.length).toBeGreaterThan(0)
  })
})
