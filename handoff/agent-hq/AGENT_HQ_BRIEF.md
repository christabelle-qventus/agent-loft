# Agent HQ | Build Brief (v2: realistic rooms + orb agents)

## What we are building

Agent HQ is a web dashboard where I manage my team of AI agents. Each repo or area of work is its own **room**: a realistic miniature diorama, like a handmade scale model photographed in soft light. My agents live in these rooms as **glowing orbs with cute faces**. When an agent needs a decision from me, its orb floats to the front of the room with my question. I answer, and it drifts back to work.

**Visual reference (design canvas):** https://claude.ai/artifact/Y3rdsuZr85mRfwY343yfgv
The section titled "Final direction | orbs in realistic rooms" is the target. Ignore the older cartoon pages on that canvas.

This folder contains:
- `rooms/`: the ten empty room images (full size, no characters or labels).
- `rooms.json`: each room's name, repo, image and **spots** (where orbs sit).
- `agents.json`: all 14 agents with their colors and roles.
- `orbs/`: reference SVGs for every agent in every status (14 agents × 8 statuses). Rebuild these as one React component; the SVGs show exactly how each one should look.

I work across four ventures: **Qventus** (clinical AI), **CatchQA** (home health compliance SaaS), **Coconut Cottagehouse** (candle brand on Shopify) and **Rescue a Whisper** (my poetry collection and Substack).

---

## Build order

Stop after each milestone and show me screenshots before going on.

1. **Milestone 1: The Building and the Room view, with mock data.** The orb component, room rendering with spots, the question flow and helpers. No backend.
2. **Milestone 2: Team, Work board and Review desk**, using the same mock data.
3. **Milestone 3: Live data** (see "Data sources").
4. **Milestone 4: Insights**, plus extras: trophies, dynamic lighting and the lounge.

---

## Tech stack (suggested)

- Next.js (App Router) + TypeScript
- Tailwind CSS, with design tokens in one theme file
- Framer Motion for orb movement and expressions
- Zustand for state, then SQLite via Prisma when live data arrives
- Orbs are an inline SVG React component, `<Orb agent status size />`, not image files.

If you think a different stack is clearly better, tell me why before you start.

---

## Screens

### 1. The Building (home)
- A left sidebar with Building, Team, Work board, Review, Insights and Trophies.
- A header with "Good evening, Christabelle.", a Live indicator, today's spend and a New task button.
- A grid of room cards, one per room. Each card has:
  - The room image.
  - A status badge: **Needs you** (orange, gently pulsing), **Lights on** (green) or **Lights low** (lavender, with the image slightly dimmed).
  - The room name and repo.
  - Small glowing name chips for the agents in that room.
- Filters: All rooms, Needs you, Lights on and Quiet.
- A right panel showing the selected room larger, what each agent is doing, any question for me, and a **"Walk into this room"** button.
- A "Needs you" list of every waiting question across rooms. Clicking one selects that room.

### 2. Room view (most important)
- The room image full width, edge to edge, with orbs on top of it.
- A frosted card in the top left with the room name and repo.
- Room tabs across the top, plus a Building button to go back.
- **Orbs float at spots** from `rooms.json`, with positions as percentages of the image so they scale with it. When an agent's status changes, its orb drifts smoothly to a spot for that status (about one second, eased).
- Agents with a question show a frosted bubble above the orb, outlined in their color. Working agents show a small pill saying what they are doing.
- Below the room are question cards with answer buttons and a free-text reply. Answering plays the "done" expression, then the orb drifts back to a working spot.

### 3. Team, Work board, Review desk, Insights
Same as the canvas mockups. Swap any cartoon characters for orbs. Review desk details:
- The artifact preview with numbered note pins.
- A "What changed" tab.
- A checklist that starts with "Every word on the page is mine".
- **Approve and publish** and **Send back** buttons.

---

## The orb agents

Every agent is a glowing sphere in its own color, with a soft outer glow, a glossy highlight and a tiny face (dot eyes, blush and a small mouth). All 14 are in `agents.json`:

Wick, Echo, Verse, Ledger, Forge, Atlas, Scout, Scribe, Sol, Sentinel, Pip, Ranger, Pearl, Fetch.

Keep the roster in one config file so I can rename agents, recolor them or add new ones without touching components. **Adding an agent should only mean adding a name, color and role.**

### Statuses (match `orbs/*.svg`)

| Status | Face | Motion and extras |
|---|---|---|
| idle | Soft smile, blinks every few seconds | Slow float |
| working | Focused, eyes down | Steady bob |
| thinking | Eyes look up, small "o" mouth | Thought dots beside the orb |
| running | Determined brows | A ring spins around the orb |
| needs_you | Big sparkly eyes, open smile | Glow pulses brighter, small "!" flag, moves to the front of the room |
| done | Happy closed eyes, big smile | A small hop with twinkling sparkles |
| error | X eyes, wobbly mouth | Flicker and a sweat drop |
| offline | Eyes closed, colors faded | Dozing, with floating "z"s |

Respect `prefers-reduced-motion` by turning off all animation.

### Spots and capacity
- Each room has spots for `working`, `needs_you` and `idle`, plus `helpers`.
- Assign each agent to a free spot that matches its status. If none is free, use the nearest free spot of any type.
- **Helpers:** short-lived sub-agents appear as tiny orbs in their parent's color, using the helper spots. They disappear when their task ends.
- **Overflow:** show up to about 6 to 8 orbs per room. Beyond that, show a "+N more" chip that opens a list.
- Questions from every room also appear in one "Needs you" list on the Building screen.

---

## Rooms

| # | Room | Repo or area |
|---|---|---|
| 01 | The Foundry | Agent HQ backend |
| 02 | The Zen Loft | Personal Command Center |
| 03 | The Neon District | Agent orchestration |
| 04 | The Greenhouse | Research |
| 05 | The Penthouse | CatchQA operations |
| 06 | The Retro Club | Side projects and Etsy |
| 07 | The Creative Studio | Coconut Cottagehouse |
| 08 | The Laboratory | Qventus clinical AI |
| 09 | The Library | CatchQA knowledge base |
| 10 | The Coastal Loft | Rescue a Whisper and Substack |

The spot positions in `rooms.json` were placed by eye. Build a small **dev-only spot editor**: in dev mode, drag an orb and it logs its x and y percentages, so spots can be fine-tuned quickly.

### Adding a new room later
1. Generate an image in the same style. The prompt template is below.
2. Add it to `rooms/` and add an entry to `rooms.json`.
3. Place its spots with the spot editor.

**Room image prompt template:**
> A realistic miniature diorama of [ROOM CONCEPT], built like a handmade scale model on a wooden base, cutaway walls, soft warm natural light, real materials and soft shadows, modern and aesthetic, empty with no people, animals or figurines, no text or labels, 4:3.

---

## Visual design system

- **UI colors:** warm white `#F4F1EC`, panel white `#FFFFFF`, sidebar `#FBF9F6`, borders `#E4DED5`, ink `#1F1D1B`, muted `#7A736B`, accent green `#2F5D46`.
- **Fonts:** Fraunces for headings, Inter for UI text.
- **Shape and feel:**
  - Rounded cards (20 to 24px corners).
  - Pill buttons and chips.
  - Frosted-glass overlays on top of room images (white at about 88% opacity with a background blur).
  - Soft shadows.
- **Accessibility:**
  - Real buttons and links.
  - At least 4.5:1 contrast for text.
  - At least 44px touch targets.
  - Alt text on room images.
  - Every orb labeled with the agent's name and status for screen readers.
- **Copy:** plain, clear and warm. **Never use em dashes** in UI copy.

---

## Rules for the agents themselves

- **Verse and any writing agent never rewrite my poems or my lines.** They may choose between my lines and must keep my exact wording.
- Ask before sending messages, publishing or taking any action on my behalf.

---

## Data model (mock data first)

```ts
type Status = 'idle'|'working'|'thinking'|'running'|'needs_you'|'done'|'error'|'offline';
interface Agent { id: string; name: string; color: string; role: string; roomId: string; status: Status; currentTask?: string; parentId?: string /* set for helpers */; }
interface Room { id: string; name: string; repo: string; image: string; spots: { working: Pt[]; needs_you: Pt[]; idle: Pt[]; helpers: Pt[] }; }
interface Pt { x: number; y: number } // percent of image
interface Question { id: string; agentId: string; roomId: string; text: string; context?: string; options: string[]; createdAt: string; answer?: string; answeredAt?: string; }
interface Task { id: string; agentId: string; roomId: string; title: string; column: 'queued'|'in_progress'|'needs_you'|'done'; updatedAt: string; }
interface ReviewItem { id: string; agentId: string; title: string; kind: 'page'|'doc'|'dashboard'|'whiteboard'; url?: string; version: number; notes: {n:number;x:number;y:number;text:string}[]; changes: {kind:'added'|'changed'|'removed';text:string}[]; decision?: 'approved'|'sent_back'; }
```

---

## Data sources (Milestone 3)

- Run a small local server (a Next.js API route is fine) that receives agent events and stores them.
- For Claude Code agents, use **hooks** to POST events (session start and stop, tool use, notifications) to that server, and map them to the statuses above. Check the current hooks documentation at https://docs.claude.com before building this.
- A notification asking for my input or permission becomes a `Question`, and that agent's status becomes `needs_you`.
- Sub-agents become helpers with `parentId` set.
- My answer from the dashboard must reach the agent. Propose the simplest reliable way to do this. Ask me before building anything that sends messages or runs actions on my behalf.
- Secrets go in `.env` and are never committed.

---

## Done means

- The Building and all ten Room views work end to end with mock data.
- Orbs move between spots when their status changes, and show the right face and animation for all eight statuses.
- Questions appear, I answer, and the orb plays "done" and drifts back.
- Helpers appear and disappear, and overflow shows a "+N more" chip.
- Every screen works at phone width, and reduced motion is respected.
- No em dashes anywhere in the UI.
- A README explains how to run the project, add an agent, add a room and tune spots.
