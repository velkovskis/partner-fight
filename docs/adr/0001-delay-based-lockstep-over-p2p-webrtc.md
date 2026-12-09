# Delay-based lockstep over peer-to-peer WebRTC, VPS only for signaling and TURN fallback

Both browsers run the same deterministic simulation and exchange only inputs over a direct WebRTC data channel; each input is applied a few frames late (input delay) so the remote input has time to arrive. We chose this over rollback netcode because it is roughly a third of the work and the two **Players** accept slight delay over distance for v1, and over a server relay because a direct peer link is the shortest network path. Our own VPS runs signaling and a TURN server, used only when a direct connection fails.

## Considered Options

- **Rollback netcode**: removes felt input delay, but needs state save/restore and resimulation; deferred until after v1. The deterministic simulation required here is also the prerequisite for rollback, so this is an upgrade path, not a rewrite.
- **Authoritative server on the VPS**: every input detours through the VPS, adding latency unless the VPS sits between the Players.
- **PeerJS public signaling server**: free, but a third-party dependency we can't control; our VPS is already paid for.

## Consequences

- The simulation must be deterministic: fixed 60 Hz tick, integer/fixed-point maths, no `Math.random` or wall-clock time inside game logic. Any non-determinism causes a desync.
