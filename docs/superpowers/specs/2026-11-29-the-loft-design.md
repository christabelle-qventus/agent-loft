# The Loft — design

A cozy, live dashboard that mirrors the user's real Claude Code agents,
worktrees, and usage as characters in illustrated studio "rooms". Inspired by
the "Agent HQ | The Loft" mockup, but driven entirely by real local data.

## Goal

Make the running state of the user's agent fleet legible and warm: each project
is a room, each live session is a character at a worktree desk, branch decides
the shirt, and a usage meter shows how much quota is left. No faked data.

## Core metaphor → data mapping

| UI concept | Real source |
|---|---|
| Room | an orca project / repo (`catchqa`, `agent-loft`, ...) |
| Desk | a git worktree under `orca/workspaces/<project>/<worktree>` |
| Agent character | a recent Claude Code session (one `*.jsonl`) |
| Shirt color + style | deterministic hash of `gitBranch` (same branch → same shirt) |
| "Working now / at desk / gone home" | recency of the session log's last event |
| "Has a question for you" | heuristic: newest log line is an assistant turn, recent, no user reply after |
| Cost / activity stats | `message.usage` tokens summed × per-model price |
| Usage meter | live `rate_limits` (5h / 7d) captured from the statusline |

Validated against real data: 6 rooms, catchqa alone has 53 sessions across 24
branches (15 active in the last 6h). Grouping by `cwd` under
`orca/workspaces/<project>/<worktree>` works; projects outside orca fall back to
the repo basename.

## Architecture

Three units, each independently testable, talking through `state.json`:

1. **Scanner** (`scanner/scan.mjs`) — pure function of the filesystem.
   - Walks `~/.claude/projects/*/*.jsonl`, parses each session for `cwd`,
     `gitBranch`, `model`, `message.usage`, timestamps, last-event type.
   - Cross-references `git worktree list` per orca project so empty/new
     worktrees show as vacant desks (a desk exists before any session does).
   - Emits a single `state.json`: `{ generatedAt, usage, rooms: [{ project,
     desks: [{ worktree, branch, sessions: [{ id, branch, model, shirt,
     status, lastActiveAt, tokens, costUsd, waiting }] }] }], totals }`.
   - Deterministic: same inputs → same output (no clocks baked into derived
     fields except `generatedAt`). Unit-tested against fixture jsonl files.

2. **Watch server** (`scanner/serve.mjs`) — thin liveness layer.
   - Watches the jsonl dirs + the usage snapshot for changes (debounced),
     re-runs the scanner, serves `state.json` over HTTP and pushes an SSE
     "updated" event so the UI refreshes without polling.
   - **Usage snapshot:** append ~2 lines to `~/.claude/statusline-command.sh`
     that tee the incoming `rate_limits` JSON (5h/7d `used_percentage`,
     `resets_at`) to `~/.claude/usage-snapshot.json` on every render. The
     scanner reads that file for the real quota meter. Edit shown and confirmed
     before applying; it only adds a write, changes no existing output.
   - Caveat recorded in UI: extra usage is currently `out_of_credits`; the meter
     reflects plan limits, and only updates when some session redraws its line.

3. **Loft UI** (`src/`) — Vite + React, five screens, all from `state.json`.
   A global nav carries all five tabs on every screen; the **Review** tab shows a
   live count badge = number of `waiting` sessions.
   - **The Loft:** room switcher; the illustrated scene (windows, plants, wood
     floor, "You" desk) with characters placed at their desks, shirts colored by
     branch, a thought bubble on any session flagged `waiting`. **Clicking a
     thought bubble opens that session's Review desk.** Right rail: the focused
     question with answer affordances (display-only v1), the "IN LINE" queue of
     waiting sessions, the usage meter. Stat tiles: working now / needs you /
     done today / spend.
   - **Team:** card per session/agent with avatar+plant, status chip, branch,
     model, this-week tokens, first-pass %, cost, derived tags. Venture filter
     chips = projects.
   - **Work board:** sessions bucketed Queued / In progress / Needs you / Done
     from status + git state.
   - **Insights:** activity heatmap (day×hour from timestamps), spend-by-agent
     bars, today's timeline of session-active windows and where each paused.
   - **The Library Wall** (memory & skills): a secondary page (reached from an
     agent/Team or a Library affordance; header is just "Back to the Loft", no
     tab bar). A wood bookshelf where every book is a **memory** an agent learned
     or a **skill** it uses; spine color = owning agent/branch. Clicking a book
     pulls it to a **Pulled from the shelf** panel: title (memory `name` / skill
     name), description, Kept by (agent/project), Written (frontmatter or file
     mtime), Used in (`[N tasks]`, bracketed placeholder), Type (Memory / Skill /
     Reference). Sources: `~/.claude/projects/*/memory/*.md` + `MEMORY.md`
     frontmatter for memories; available skills for skills.
   - **Review desk:** a loft strip up top shows the waiting agent at your desk
     holding a framed page, thought bubble asking you to look. Below, the thing
     they built in a browser frame: a published `claude.ai/artifact/...` link if
     the session logged one, else the worktree's diff. A **What changed** tab
     maps to `git diff` vs the branch's base (added / changed / removed), and
     "version N of N" = distinct work sessions on the branch. Numbered pins over
     the preview tie to the agent's notes (drawn from the session's final
     assistant summary; labeled when inferred). Right rail: the agent's notes,
     a local **Before it goes live** checklist (saved to disk, your data), a
     **Notes for <agent>** box, and **Approve and publish / Send back** buttons
     (display-only v1, each shows a result banner). Footer: **Also waiting for
     review** = the other `waiting` sessions, click to switch desks.

## Aesthetic

Cream `#faf9f5`, Fraunces serif headings, system sans body, earthy branch
palette (forest green, terracotta, navy, purple, olive, slate...), `[bracketed]`
placeholders where a number is an estimate, soft rounded cards, sprout logo.
Branch→shirt is a fixed hash into that palette so a branch always looks the same.

## Status heuristics (stated, not hidden)

- `working` last event < ~10 min · `at desk` < ~6 h · `gone home` older (faded/hidden).
- `waiting` (has a question): newest line is an assistant message, session recent,
  no following user line. Approximate; labeled as a guess, never as certainty.
- `costUsd` is estimated from token counts × public model prices; shown bracketed.

## Non-goals (v1)

- Launching, stopping, or replying to real agents. The Loft *mirrors* orca; it
  does not drive it. Answer buttons, and Review's Approve/Send back, are
  display-only until a later phase.
- Perfect "waiting" detection. Heuristic only.
- Any network calls off-machine. Reads local files only.

## Build order

Scanner (+ fixtures/tests) → prove real `state.json` → watch server + usage
snapshot hook → UI shell + Loft → Team → Work board → Insights → Review desk
(thought-bubble → Review wiring lands with the Loft and Review screens) →
Library Wall (memory & skills scan + bookshelf).
