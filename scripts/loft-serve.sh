#!/bin/sh
# Keep the Agent HQ watch server alive, independent of any Claude session.
# Auto-restarts if it exits. Stop with: pkill -f scanner/serve.mjs
cd "$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)" || exit 1
while true; do
  node scanner/serve.mjs >> /tmp/loft-serve.log 2>&1
  echo "[loft $(date)] serve exited, restarting in 1s" >> /tmp/loft-serve.log
  sleep 1
done
