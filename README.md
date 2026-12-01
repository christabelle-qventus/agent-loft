# Agent HQ

A dashboard that mirrors your real Claude Code agents as glowing orbs living in
realistic miniature-diorama rooms. Each orca project is a room; each live
session is an orb whose colour is its agent persona and whose face and motion
show its status. When an agent needs you, its orb floats forward with the
question. It reads your machine; it does not drive it.

## Run it

Two processes: the watch server (scans your machine, pushes live updates) and
the Vite dev server (the UI).

```sh
npm install
npm run serve     # terminal 1: watch server on :8891
npm run dev       # terminal 2: UI on http://localhost:5178
```

Open http://localhost:5178. As your sessions change, orbs move, change
expression, and raise questions live.

### One command (tmux)

`scripts/loft-up.sh` brings the whole thing up in a `loft` tmux session (the
watch server and the UI, each in its own window, skipping anything already
running) and then resumes every agent listed in `scripts/agents.conf`, one tmux
session each. Copy `scripts/agents.conf.example` to `scripts/agents.conf` and
edit it for the machine (the file is gitignored, since paths differ per laptop).

```sh
scripts/loft-up.sh            # servers + all agents
scripts/loft-up.sh --no-agents  # just the dashboard
```

Running each agent inside tmux is also what lets the dashboard deliver your
replies straight into the agent's terminal (see Replies below).

## Screens

- **Building** (home): a card per room with a status badge (Needs you / Lights
  on / Lights low), agent chips, a selected-room panel, and a cross-room Needs
  you list.
- **Room view** (`#/room/<id>`): the room image full width with orbs at their
  spots, question bubbles, room tabs, and answer cards below.
- **Team, Work board, Insights, Trophies, Review**: the rest of the shell.
- **Orb gallery** (`#/orbs`): the cast and all eight statuses.

## Add an agent

Edit `src/config/agents.json` and add `{ "name", "color", "role" }`. That is all;
real sessions are assigned personas by a stable hash, so a new persona enters the
pool automatically. Pin a specific worktree to a persona in
`src/config/roster.js` (`PERSONA_OVERRIDES`).

## Add a room

1. Generate a 4:3 image in the diorama style and drop it in `public/rooms/`.
   Prompt: "A realistic miniature diorama of [concept], built like a handmade
   scale model on a wooden base, cutaway walls, soft warm natural light, real
   materials and soft shadows, empty with no people, no text, 4:3."
2. Add an entry to `src/config/rooms.json` (`id`, `name`, `repo`, `image`,
   `spots`).
3. Map a real project to it in `roster.js` (`ROOM_BY_PROJECT`).

## Tune spots

Spots are percentages of the room image in `rooms.json`. In dev (`npm run dev`),
open a Room view and **drag an orb**: its x/y percentages are logged to the
console and shown in a readout, so you can copy them back into `rooms.json`.

## Usage meter and statusline

The real 5h / 7d quota is only handed to your statusline, so a few lines in
`~/.claude/statusline-command.sh` snapshot it to `~/.claude/loft-status/` and
`~/.claude/usage-snapshot.json`, which the scanner reads. A backup of the
original statusline is at `~/.claude/statusline-command.sh.bak-loft`.

## Replies and moderation

From the Review desk you can answer an agent. The message is saved, synced to
every open tab over SSE, and dropped into that worktree as `LOFT-INBOX.md`
(images go to `.loft-inbox/`). If the agent is running inside a tmux pane in its
worktree, the message is also typed straight into that terminal so the agent
sees it live; otherwise it waits in the inbox for the next session.

Other per-agent controls (stored in `~/.claude/loft-moderation.json`):

- **Disregard**: quiet an agent's "needs you" flag until it acts again.
- **Remove**: hide an agent from the dashboard (the session on disk is kept).
- **Supervisor**: crown one agent as supervisor. It wears a coach whistle, and
  every so often the rest of the room's crew gathers around it for a huddle.

When an agent finishes and needs you, a toast slides into the bottom-left corner
on any screen; click it to open that agent's review desk.

## Tests

```sh
npm test          # scanner unit tests (node:test)
```

## Layout

- `scanner/` — sources, derivations, buildState + CLI, watch server
- `src/config/` — `agents.json`, `rooms.json`, `roster.js`
- `src/lib/orb.js` — the orb SVG generator; `agentView.js` — status + room grouping
- `src/components/Orb.jsx`, `src/screens/` — the UI
- `scripts/` — `loft-up.sh` (start everything), `loft-serve.sh` (keep-alive)
- `docs/superpowers/` — the design spec and plan
