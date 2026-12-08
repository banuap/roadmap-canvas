<p align="center"><img src="docs/hero.svg" alt="Roadmap Canvas: from idea to sprint-ready backlog, with your team and an AI teammate on the same board" width="100%"></p>

# Roadmap Canvas

**A product owner workbench.** Run a brainstorm, shape ideas on a shared canvas, turn the winners into Scrum stories that meet your Definition of Ready, and rank them with WSJF or RICE, all on one board, live with your team. An AI teammate helps at every step, and nothing it suggests changes your board until you approve it.

<p align="center"><img src="docs/workflow.svg" alt="Five steps on one board: ideate, cluster and vote, shape, refine, prioritize" width="100%"></p>

## Why it exists

Product owners usually spread this work across a whiteboard tool, a tracker and a spreadsheet, and the links between them get lost. Roadmap Canvas keeps the whole path, from a sticky note to a sprint-ready story, in one place:

| Step | What you do | How the app helps |
|---|---|---|
| **Ideate** | Run a timed brainstorm on a "How might we…" question | Silent mode hides ideas until reveal so nobody anchors on the first one. The AI can seed ideas. |
| **Cluster and vote** | Group ideas and pick the strongest | One-click AI clustering into themes. Private dot voting with a fixed number of dots each. |
| **Shape** | Work the idea out visually | Ask the AI for a brief, an impact/effort matrix, a timeline, an architecture sketch or a process map. Edit it together in real time. |
| **Refine** | Write stories the team can build | Cards become linked stories. The AI drafts "As a… I want… so that…" stories, Given/When/Then criteria and estimates, and splits anything over 8 points. A Definition of Ready checklist shows what's missing. |
| **Prioritize** | Decide what's next | Score with WSJF or RICE, see value vs effort, then apply the ranking to the backlog. |

## AI with guardrails

- **You approve every change.** Story rewrites, splits and epic breakdowns are previewed, and only applied when you click Apply.
- **Private stays private.** Ideas hidden during a silent brainstorm are never sent to the AI or to other people's browsers. The server enforces this.
- **Validated output.** Every AI response is checked and cleaned before anything reaches the board.
- **Your choice of model.** Gemini 3.6 Flash by default, or Claude. API keys stay on the server.

## How it works

```mermaid
flowchart LR
  subgraph Browser["Each teammate's browser"]
    UI["Canvas · Backlog · Prioritize · Brainstorm"]
  end
  subgraph Server["Your computer: node server.mjs"]
    Next["Next.js pages and API<br/>sign-in, boards, AI routes"]
    Hub["Live hub (WebSocket)<br/>items, cursors, votes, sessions"]
    DB[("SQLite<br/>data/roadmap.db")]
  end
  AI["Gemini or Claude API"]
  UI -->|HTTP| Next
  UI <-->|live updates| Hub
  Next --> DB
  Hub --> DB
  Next -->|board plans, stories, ideas, themes| AI
```

Everything runs on one machine: no cloud database and no accounts outside your server. The AI model is the only outside service.

## Screenshots

<!-- Add real screenshots here once you've captured them (see "Capturing screenshots" below):
<p>
  <img src="docs/screenshots/brainstorm.png" alt="Silent brainstorm with dot voting" width="49%">
  <img src="docs/screenshots/backlog.png" alt="Ranked backlog with Definition of Ready" width="49%">
</p>
<p>
  <img src="docs/screenshots/story-editor.png" alt="Story editor with AI-written acceptance criteria" width="49%">
  <img src="docs/screenshots/prioritize.png" alt="WSJF scoring and value vs effort chart" width="49%">
</p>
-->

_Screenshots coming soon._ The images above are illustrations of the workflow.

### Capturing screenshots

1. Start the app and build a demo board with realistic but non-confidential content.
2. Capture four views at about 1440 × 900: a brainstorm in the voting step, the Backlog tab, the story editor with acceptance criteria, and the Prioritize tab.
3. Save them as PNGs in `docs/screenshots/` using the names in the comment above, then remove the `<!--` and `-->` lines around the Screenshots block.

## Requirements

- **Node.js 22.13 or newer** (Node 24 works): https://nodejs.org. The app uses Node's built-in SQLite, so you don't need Visual Studio or other build tools.
- A **Gemini API key** from Google AI Studio (https://aistudio.google.com → Get API key), or an Anthropic key if you'd rather use Claude.

## Run it

```bash
npm install
copy .env.example .env.local      # macOS/Linux: cp .env.example .env.local
# open .env.local and paste your GEMINI_API_KEY

npm run build
npm start
```

Open **http://localhost:3000**, create an account, then create a board.

For development with hot reload, use `npm run dev` instead of build + start.

## Product owner workbench

Each board has three tabs:

- **Canvas**: the shared whiteboard. Select a card, sticky or box and choose **Make story** or **Make epic** to add it to the backlog. Linked cards show a badge with type, points and status, and their titles stay in sync.
- **Backlog**: the ranked Scrum backlog (epics, stories, bugs). Drag rows to rank (or Alt+↑/↓). Each story shows how many Definition of Ready checks it passes. Click a row to open the story editor:
  - user story, acceptance criteria (Given/When/Then), points, epic, status, notes
  - **✦ Write story and criteria**, **✦ Split into smaller stories**, **✦ Break into stories** (epics). Suggestions are previewed and only applied when you click Apply.
- **Prioritize**: score items with **WSJF** (business value + time criticality + risk reduction ÷ job size) or **RICE** (reach × impact × confidence ÷ effort), see them on a value vs effort chart, then **Apply this order to the backlog**.

Definition of Ready for a story: written as a user story, at least 2 acceptance criteria, estimated, 8 points or less, linked to an epic.

## Brainstorm mode

Click **✦ Brainstorm** in the left toolbar.

1. **Set up:** write a "How might we…" question and pick a timer and dots per person. Turn on **Silent ideation** to hide each person's ideas from everyone else until reveal (enforced by the server), and **Anonymous** to hide who wrote what.
2. **Ideate:** everyone clicks **+ Add idea**. The facilitator can add time or **✦ Add AI ideas**. Hidden ideas are never sent to the AI.
3. **Reveal & cluster:** **✦ Cluster into themes** groups the stickies and lays them out under theme labels.
4. **Dot vote:** use **+ / −** on stickies. Votes stay private until results.
5. **Results:** ideas ranked by dots. Use **Make epic** or **Make story** to send winners to the backlog. Ending the session keeps the dot totals on the stickies.

Outside a session, the same panel can **cluster all stickies** on the board.

## Troubleshooting install

- **`EPERM: operation not permitted, rmdir …node_modules…`**: Windows locked files while npm was cleaning up, usually antivirus, OneDrive sync or an open editor. Close editors that have the folder open, delete the `node_modules` folder, and run `npm install` again. If the project sits in a OneDrive-synced folder, move it somewhere like `C:\dev\roadmap-canvas-app`.
- **`node:sqlite` not found**: your Node is older than 22.13. Run `node -v`, then install the current LTS from nodejs.org.

## If the AI says the key was rejected

- Copy the whole key into `.env.local` as `GEMINI_API_KEY=...` on one line, with no quotes or spaces, then restart `npm start`.
- Newer AI Studio keys start with `AQ.`. If one returns 401 errors, check that the Generative Language API is enabled for the key's project in Google Cloud, or create a new key in AI Studio.
- The server terminal prints Gemini's exact error message, which helps pin it down.

## Invite your team

When the server starts it prints a **"Your network"** address, such as `http://192.168.1.20:3000`. Teammates on the same network:

1. open that address and create their own account
2. open a board link you send them (the **Share** button copies it)

Anyone signed in who has a board's link joins it as an editor.

If teammates can't connect, allow Node.js through Windows Defender Firewall on private networks (Windows asks the first time you run `npm start`). To keep the app to your computer only, set `HOST=127.0.0.1` in `.env.local`.

## Where your data lives

Everything is saved in `data/roadmap.db` (SQLite). To back up, copy that file while the server is stopped. To start fresh, delete it.

## Settings (`.env.local`)

| Setting | Default | What it does |
|---|---|---|
| `AI_PROVIDER` | `gemini` | `gemini` or `anthropic`. |
| `GEMINI_API_KEY` | none | Gemini key from Google AI Studio. Stays on the server. |
| `GEMINI_MODEL` | `gemini-3.6-flash` | Gemini model used to plan boards. |
| `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` | none / `claude-sonnet-5-5` | Use these instead if `AI_PROVIDER=anthropic`. |
| `AI_REQUESTS_PER_HOUR` | `30` | AI requests each person can make per hour. |
| `PORT` | `3000` | Port to serve on. |
| `HOST` | `0.0.0.0` | `0.0.0.0` = reachable on your network; `127.0.0.1` = this computer only. |
| `DATABASE_PATH` | `./data/roadmap.db` | Where the SQLite file is stored. |
| `COOKIE_SECURE` | `false` | Set to `true` only if you serve the app over https. |

## How it works

```
Browser ──http──▶ Next.js pages & API (auth, boards, /api/generate)
   │                        │
   └──WebSocket /ws──▶ live hub (items, cursors, drags, AI cursor) ──▶ SQLite
                            │
              /api/generate ──▶ Gemini or Claude (returns a board plan)
```

1. You type a prompt (or pick a scenario chip) on a board.
2. `/api/generate` sends the request and a summary of what's already on the board to the AI model, which returns a **board plan**: an ordered list of items (titles, docs, stickies, cards, tables, timelines, matrices, boxes, swimlanes, connectors). The server validates the plan before returning it.
3. Your browser plays the plan. The AI cursor moves to each spot and places one item at a time. Each item is saved over the WebSocket, so teammates see it appear with the same animations.

### Project layout

```
server.mjs                 Node server: Next.js + WebSocket hub
lib/db.mjs                 SQLite schema and queries
lib/auth.mjs               Session cookie helpers
lib/ai/plan.js             AI system prompt, plan format, plan validation
lib/ai/providers.js        Gemini and Claude calls
app/                       Pages: landing, login, boards, board, API routes
components/Showcase.jsx    Animated landing demo
components/board/          Live board: canvas, items, realtime hook, AI playback
lib/showcase/              Landing animation engine and scenes
```

## Notes

- Passwords are hashed with scrypt, and sessions are httpOnly cookies that last 30 days.
- The AI rate limit is kept in memory and resets when the server restarts.
- To host this for a team outside your network, run it on a server behind an https reverse proxy (for example Caddy or nginx) and set `COOKIE_SECURE=true`.
