# The Loft

A cozy, live dashboard that mirrors your real Claude Code agents, worktrees,
memories, and usage as characters in illustrated studio "rooms".

- **project / repo → a room** (`catchqa`, `agent-loft`, …)
- **worktree → a desk**, **live session → an agent character**
- **branch → shirt color + style** (same branch always looks the same)
- **memories → books on the Library Wall**, **git diff → "What changed"**
- **statusline → a real 5h / 7d usage-left meter**

It reads local files only. It mirrors orca; it never drives it (all action
buttons are display-only).

## Run it

Two processes: the watch server (scans your machine, pushes live updates) and
the Vite dev server (the UI).

```sh
npm install
npm run serve     # terminal 1 — watch server on :8891
npm run dev       # terminal 2 — UI on http://localhost:5178
```

Open http://localhost:5178. As your sessions change, characters appear, move,
and raise thought bubbles live.

## Screens

- **The Loft** — the room, characters, thought bubbles, in-line queue, usage meter
- **Team** — a card per agent with branch, model, tokens, cost
- **Work board** — Queued / In progress / Needs you / Done
- **Insights** — activity heatmap, spend-by-agent, today's timeline
- **Review desk** (`#/review/<sessionId>`) — what an agent built, with the real git diff
- **The Library Wall** (`#/library`) — memories as books, colored by knowledge type

## Usage meter

The real 5h / 7d quota is only handed to your statusline live, so a two-line
addition to `~/.claude/statusline-command.sh` snapshots it to
`~/.claude/usage-snapshot.json`, which the scanner reads. Without it, the meter
falls back to a token-based spend estimate. A backup of the original statusline
is at `~/.claude/statusline-command.sh.bak-loft`.

## Tests

```sh
npm test          # scanner unit tests (node:test)
```

## Layout

- `scanner/` — `sources.mjs` (readers), `derive.mjs` (pure transforms),
  `scan.mjs` (buildState + CLI), `serve.mjs` (watch + SSE)
- `src/` — React UI: `screens/`, `components/`, `lib/`, `styles/`
- `docs/superpowers/` — the design spec and implementation plan
