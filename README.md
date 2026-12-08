# Roadmap Canvas

A collaborative whiteboard where your team and an AI teammate build product roadmaps, concept reviews, technical designs and process maps together. The AI's cursor builds each board live, and everyone on the board watches it happen, sees each other's cursors, and can edit, comment, vote and drag.

Runs entirely on your own computer: **Next.js + a WebSocket server + SQLite**. The only outside service is the AI model that plans boards: **Gemini 3.6 Flash** by default, or Claude if you prefer.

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
