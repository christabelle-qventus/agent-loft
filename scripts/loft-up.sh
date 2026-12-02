#!/usr/bin/env bash
# Bring up Agent HQ (scanner + web UI in a 'loft' tmux session) and resume
# each agent in scripts/agents.conf. Usage: scripts/loft-up.sh [--no-agents]
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

port_busy() { lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1; }

tmux has-session -t loft 2>/dev/null || tmux new-session -d -s loft -n hq -c "$ROOT"

if port_busy 8891; then
  echo "scanner: already listening on :8891"
else
  tmux new-window -t loft -n scanner -c "$ROOT" "$ROOT/scripts/loft-serve.sh"
  echo "scanner: started on :8891 (tmux loft:scanner)"
fi

if port_busy 5178; then
  echo "web: already listening on :5178"
else
  tmux new-window -t loft -n web -c "$ROOT" 'npm run dev'
  echo "web: started on http://localhost:5178 (tmux loft:web)"
fi

if [[ "${1:-}" != "--no-agents" ]]; then
  CONF="$ROOT/scripts/agents.conf"
  if [[ ! -f "$CONF" ]]; then
    echo "agents: no $CONF, copy agents.conf.example and edit"
  else
    while read -r name dir _; do
      [[ -z "$name" || "$name" == \#* ]] && continue
      dir="${dir/#\~/$HOME}"
      if [[ ! -d "$dir" ]]; then
        echo "agent $name: skipped, $dir does not exist here"
      elif tmux has-session -t "$name" 2>/dev/null; then
        echo "agent $name: already running"
      else
        # Resume the latest conversation for that directory; fresh machines
        # have none, so fall back to a new one.
        # Typed into an interactive shell so claude is the pane's foreground
        # command, which is how the watch server finds it for live delivery.
        tmux new-session -d -s "$name" -c "$dir"
        tmux send-keys -t "$name" 'claude --continue || claude' Enter
        echo "agent $name: resumed in $dir"
      fi
    done < "$CONF"
  fi
fi

echo
echo "open   http://localhost:5178"
echo "list   tmux ls"
echo "attach tmux attach -t <name>   (detach with ctrl-b d)"
