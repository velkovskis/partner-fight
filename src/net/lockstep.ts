import { createMatch, hashState, step, type Input, type Match } from '../sim/sim'

export const TICK_MS = 1000 / 60
export const CHECKSUM_EVERY = 60

/** Frames of Input Delay for a measured round-trip time. */
export const inputDelay = (rttMs: number) => Math.ceil(rttMs / 2 / TICK_MS) + 1

export type Msg =
  | { t: 'input'; tick: number; input: Input }
  | { t: 'sum'; tick: number; hash: number }
  | { t: 'ping'; id: number }
  | { t: 'pong'; id: number }
  | { t: 'delay'; frames: number }

export type Transport = { send(m: Msg): void }

/** Delay-based lockstep: the Match advances only once both Players' inputs for a tick are present. */
export class Lockstep {
  match: Match = createMatch()
  tick = 0
  private sampled = 0 // local inputs sampled and sent for ticks < sampled
  private local = new Map<number, Input>()
  private remote = new Map<number, Input>()
  private sums = new Map<number, number>() // own checksums awaiting the peer's
  private peerSums = new Map<number, number>()

  /** side: 0 = left Fighter (opener), 1 = right. */
  constructor(private side: 0 | 1, readonly delay: number, private net: Transport, private onDesync: (tick: number) => void = () => {}) {
    // The first `delay` ticks have no pressed input on either side.
    for (let t = 0; t < delay; t++) { this.local.set(t, 0); this.remote.set(t, 0) }
    this.sampled = delay
  }

  receive(m: Msg) {
    if (m.t === 'input') this.remote.set(m.tick, m.input)
    else if (m.t === 'sum') {
      const mine = this.sums.get(m.tick)
      if (mine === undefined) this.peerSums.set(m.tick, m.hash)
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
    this.match = this.side === 0 ? step(this.match, l, r) : step(this.match, r, l)
    this.tick++
    if (this.tick % CHECKSUM_EVERY === 0) {
      const hash = hashState(this.match)
      this.net.send({ t: 'sum', tick: this.tick, hash })
      const theirs = this.peerSums.get(this.tick)
      if (theirs === undefined) this.sums.set(this.tick, hash)
      else { this.peerSums.delete(this.tick); this.check(this.tick, hash, theirs) }
    }
    return true
  }

  private check(tick: number, mine: number, theirs: number) {
    this.sums.delete(tick)
    if (mine !== theirs) this.onDesync(tick)
  }
}
