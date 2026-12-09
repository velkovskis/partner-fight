#!/usr/bin/env bash
# Repeatable deploy: build with production env, sync to the VPS, (re)start the stack. Run from anywhere: deploy/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."
HOST=${DEPLOY_HOST:-deploy@194.163.129.216}
DIR='~/partner-fight' # expanded by the remote shell

VITE_PEER_HOST=fight.tactiq.win VITE_PEER_PORT=443 VITE_PEER_PATH=/peerjs VITE_PEER_SECURE=true \
VITE_ICE_URL=/turn-credentials npm run build

ssh "$HOST" "mkdir -p $DIR/site && cd $DIR && [ -f .env ] || (umask 077; echo TURN_SECRET=\$(openssl rand -hex 32) > .env)"
# --inplace below: single-file bind mounts go stale if the file is replaced by rename.
# Keep the previous config for rollback.
ssh "$HOST" "cd $DIR && cp -p Caddyfile Caddyfile.bak 2>/dev/null; cp -p docker-compose.yml docker-compose.yml.bak 2>/dev/null; true"
rsync -az --delete dist/ "$HOST:$DIR/site/"
rsync -az --inplace deploy/Caddyfile deploy/docker-compose.yml deploy/turn-credentials.mjs "$HOST:$DIR/"
ssh "$HOST" "cd $DIR && docker compose up -d --remove-orphans \
  && docker compose exec -T caddy caddy validate --config /etc/caddy/Caddyfile \
  && docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile"
