import { createHmac } from 'node:crypto'
import { expect, test } from 'vitest'
// @ts-expect-error plain .mjs run by node on the VPS
import { iceServers, TTL_S } from './turn-credentials.mjs'

test('TURN credential expires in an hour and is the HMAC-SHA1 of its username under the shared secret', () => {
  const [, turn] = iceServers('h', 's3cret', 1_000_000)
  expect(turn.username).toBe(`${1000 + TTL_S}:partner-fight`)
  expect(turn.credential).toBe(createHmac('sha1', 's3cret').update(turn.username).digest('base64'))
})
