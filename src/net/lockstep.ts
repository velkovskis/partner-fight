import { createMatch, hashState, step, type Input, type Match, type Side } from '../sim/sim'

export const TICK_MS = 1000 / 60
export const CHECKSUM_EVERY = 60

export const MAX_DELAY = 15

/** Frames of Input Delay for a measured round-trip time, capped at what the other Player accepts. */
export const inputDelay = (rttMs: number) => Math.min(MAX_DELAY, Math.ceil(rttMs / 2 / TICK_MS) + 1)

export type Msg =
  | { t: 'input'; tick: number; input: Input }
  | { t: 'sum'; tick: number; hash: number }
  | { t: 'ping'; id: number }
  | { t: 'pong'; id: number }
  | { t: 'delay'; frames: number }

const nat = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0

/** A message from the other device is untrusted: only well-formed ones come out, anything else is null. */
export const parseMsg = (d: unknown): Msg | null => {
  const m = d as Record<string, unknown> | null
  if (typeof m !== 'object' || m === null) return null
  switch (m.t) {
    case 'input': return nat(m.tick) && nat(m.input) && m.input < 128 ? { t: 'input', tick: m.tick, input: m.input } : null
    case 'sum': return nat(m.tick) && nat(m.hash) && m.hash < 2 ** 32 ? { t: 'sum', tick: m.tick, hash: m.hash } : null
    case 'ping': case 'pong': return Number.isSafeInteger(m.id) ? { t: m.t, id: m.id as number } : null
    case 'delay': return nat(m.frames) && m.frames >= 1 && m.frames <= MAX_DELAY ? { t: 'delay', frames: m.frames } : null
    default: return null
  }
}

export type Transport = { send(m: Msg): void }

/** Delay-based lockstep: the Match advances only once both Players' inputs for a tick are present. */
export class Lockstep {
  match: Match = createMatch()
  tick = 0
  inputs: [Input, Input] = [0, 0] // both Players' inputs on the last stepped tick
  private sampled = 0 // local inputs sampled and sent for ticks < sampled
  private local = new Map<number, Input>()
  private remote = new Map<number, Input>()
  private sums = new Map<number, number>() // own checksums awaiting the other Player's
  private remoteSums = new Map<number, number>()

  /** side: 0 = left Fighter (opener), 1 = right. */
  constructor(private side: Side, readonly delay: number, private net: Transport, private onDesync: (tick: number) => void = () => {}) {
    // The first `delay` ticks have no pressed input on either side.
    for (let t = 0; t < delay; t++) { this.local.set(t, 0); this.remote.set(t, 0) }
    this.sampled = delay
  }

  receive(m: Msg) {
    if (m.t === 'input') this.remote.set(m.tick, m.input)
    else if (m.t === 'sum') {
      const mine = this.sums.get(m.tick)
      if (mine === undefined) this.remoteSums.set(m.tick, m.hash)
      else this.check(m.tick, mine, m.hash)
    }
  }

  /** Try to run one tick; `read` samples this device's keyboard (only called when a new tick's input is needed). */
  advance(read: () => Input): boolean {
    for (; this.sampled <= this.tick + this.delay; this.sampled++) {
      const input = read()
      this.local.set(this.sampled, input)
      this.net.send({ t: 'input', tick: this.sampled, input })
    }
    const r = this.remote.get(this.tick), l = this.local.get(this.tick)
    if (r === undefined || l === undefined) return false
    this.remote.delete(this.tick); this.local.delete(this.tick)
    this.inputs = this.side === 0 ? [l, r] : [r, l]
    this.match = step(this.match, ...this.inputs)
    this.tick++
    if (this.tick % CHECKSUM_EVERY === 0) {
      const hash = hashState(this.match)
      this.net.send({ t: 'sum', tick: this.tick, hash })
      const theirs = this.remoteSums.get(this.tick)
      if (theirs === undefined) this.sums.set(this.tick, hash)
      else { this.remoteSums.delete(this.tick); this.check(this.tick, hash, theirs) }
    }
    return true
  }

  private check(tick: number, mine: number, theirs: number) {
    this.sums.delete(tick)
    if (mine !== theirs) this.onDesync(tick)
  }
}
