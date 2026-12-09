// Tiny endpoint handing out time-limited TURN credentials (coturn `use-auth-secret`, REST-API style).
import { createHmac } from 'node:crypto'
import { createServer } from 'node:http'

export const TTL_S = 3600

/** iceServers list for a client; username is the expiry timestamp coturn checks against its shared secret. */
export const iceServers = (host, secret, nowMs = Date.now()) => {
  const username = `${Math.floor(nowMs / 1000) + TTL_S}:partner-fight`
  const credential = createHmac('sha1', secret).update(username).digest('base64')
  return [
    { urls: `stun:${host}:3478` },
    { urls: [`turn:${host}:3478?transport=udp`, `turn:${host}:3478?transport=tcp`], username, credential },
  ]
}

if (process.argv[1] === import.meta.filename) {
  const { TURN_HOST, TURN_SECRET } = process.env
  if (!TURN_HOST || !TURN_SECRET) throw new Error('TURN_HOST and TURN_SECRET required')
  createServer((_req, res) => {
    res.setHeader('content-type', 'application/json')
    res.setHeader('cache-control', 'no-store')
    res.end(JSON.stringify(iceServers(TURN_HOST, TURN_SECRET)))
  }).listen(8080)
}
