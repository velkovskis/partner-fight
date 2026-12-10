import Peer, { type DataConnection } from 'peerjs'
import { Lockstep, inputDelay, parseMsg, type Msg } from './lockstep'
import type { Side } from '../sim/sim'

const env = import.meta.env
// Signaling comes from Vite build-time env; defaults target `npm run peer` on localhost.
const peerOptions = () => ({
  host: env.VITE_PEER_HOST || location.hostname,
  port: Number(env.VITE_PEER_PORT || (env.VITE_PEER_HOST ? (env.VITE_PEER_SECURE === 'false' ? 80 : 443) : 9000)),
  path: env.VITE_PEER_PATH || '/peerjs',
  secure: env.VITE_PEER_HOST ? env.VITE_PEER_SECURE !== 'false' : false,
})

// Time-limited TURN credentials from VITE_ICE_URL, else public STUN.
const iceServers = async (): Promise<RTCIceServer[]> => {
  if (env.VITE_ICE_URL) try {
    const res = await fetch(env.VITE_ICE_URL)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } catch (e) { console.warn('TURN credentials unavailable, falling back to STUN (a direct connection may still work):', e) }
  return [{ urls: 'stun:stun.l.google.com:19302' }]
}

const PINGS = 5, HEARTBEAT_MS = 1000, DEAD_MS = 5000

export type Connection = {
  onShareLink?: (url: string) => void
  onStart?: (lockstep: Lockstep, side: Side) => void
  onLost?: () => void
  onRx?: () => void // after each game message, so a throttled hidden tab can advance without rAF
  close(): void
}

/** Opener (no room in URL) hosts and plays on the left; opening the share link joins on the right. */
export const openConnection = (room: string | null, onDesync: (tick: number) => void): Connection => {
  let peer: Peer | undefined, closed = false
  let lockstep: Lockstep | undefined, attached = false
  let lost = false, lastRx = performance.now(), timer: ReturnType<typeof setInterval> | undefined
  const connection: Connection = {
    close: () => { closed = true; lost = true; clearInterval(timer); peer?.destroy() }, // a deliberate close reports no loss
  }
  const lose = () => { if (lost) return; lost = true; connection.close(); connection.onLost?.() }
  const attach = (conn: DataConnection, side: Side) => {
    const send = (m: Msg) => conn.send(m)
    const rtts: number[] = []
    let pingAt = 0, pings = 0
    const ping = () => { pingAt = performance.now(); send({ t: 'ping', id: pings++ }) }
    conn.on('open', () => {
      lastRx = performance.now()
      timer = setInterval(() => { if (performance.now() - lastRx > DEAD_MS) lose(); else if (lockstep) send({ t: 'ping', id: -1 }) }, HEARTBEAT_MS)
      if (side === 0) ping()
    })
    conn.on('data', (d) => {
      lastRx = performance.now()
      const m = parseMsg(d)
      if (!m) return lose() // a malformed message is a broken or hostile device
      if (m.t === 'ping') send({ t: 'pong', id: m.id })
      else if (m.t === 'pong' && side === 0 && m.id >= 0 && !lockstep) {
        rtts.push(performance.now() - pingAt)
        if (rtts.length < PINGS) return ping()
        const frames = inputDelay(rtts.sort((a, b) => a - b)[PINGS >> 1]!) // median RTT
        send({ t: 'delay', frames })
        lockstep = new Lockstep(0, frames, { send }, onDesync)
        connection.onStart?.(lockstep, 0)
      } else if (m.t === 'delay' && side === 1 && !lockstep) {
        lockstep = new Lockstep(1, m.frames, { send }, onDesync)
        connection.onStart?.(lockstep, 1)
      } else { lockstep?.receive(m); connection.onRx?.() }
    })
    conn.on('close', lose)
    conn.on('error', lose)
  }
  void iceServers().then((servers) => {
    if (closed) return
    const p = peer = new Peer({ ...peerOptions(), config: { iceServers: servers } })
    p.on('error', () => { if (!lockstep) lose() }) // a signaling error can precede 'disconnected'; a live Match ends only when its data connection does
    p.on('disconnected', () => { if (!lockstep) lose() }) // after start the data channel carries on without signaling
    p.on('open', (id) => {
      if (room) attach(p.connect(room, { reliable: true }), 1)
      else {
        connection.onShareLink?.(`${location.origin}${location.pathname}?room=${id}`)
        p.on('connection', (conn) => { if (attached) conn.close(); else { attached = true; attach(conn, 0) } }) // one partner only
      }
    })
  })
  return connection
}
