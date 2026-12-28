# Open World — OpenBot as a cozy 3D town

Desktop app (Electron) with the same idea as OpenBot: local AI agents, each with its own
memory, skills and folder, that you can chat with, plus channels where several agents work
together. The difference: everything lives in a **cozy 3D town** you walk around. Each agent
has a house, each channel a meeting circle, and you can *see* what every agent is doing.
Agents physically walk to each other when they talk.

"Open World" is a working title. The final name is still open; until it is decided, use
`openworld` as the package name and `Open World` as the product name, both set **only** in
`package.json` / `electron-builder.yml` so a rename is one change.

## How to work in this repo

- **The work is split into phases.** Each phase has its own file in `docs/phases/`. When the
  user says "Do Phase N", open `docs/phases/phase-N-*.md` and follow it.
- **Grill before you build.** Every phase file starts with a **Grill round**: the decisions
  that phase needs. Before writing code for a phase, invoke the `grilling` skill and ask that
  round exactly as the skill describes (numbered questions, your recommended answer under
  each, worded so "yes" accepts it). Add any extra question you find while reading the
  code. Wait for answers. Then write the answers into **Decisions log** below, and only
  then start building.
  - If the user says "use your recommendations" or "yes to all", take every recommended
    answer, log them, and go.
  - Facts are your job, not the user's: look things up in the repo, `node_modules` and
    docs instead of asking.
- **One phase at a time.** Finish a phase's "Done when" checklist before starting the next.
  Don't build ahead into later phases.
- **Check versions before writing API code.** Electron, electron-vite, electron-builder,
  three.js and the Claude Agent SDK all change fast. Read the installed types in
  `node_modules/<pkg>` (and the package README/docs) before using an API. Don't trust memory.
- **At the end of each phase:** run `npm run typecheck`, `npm run lint`, `npm test`,
  `npm run build`, then update the **Status** table and **Decisions log** below. Report what
  passed, what failed and what you could not test.
- The user commits. Don't commit or push unless asked. Never mention AI or assistants in
  commit messages.

## Status

| Phase | File | State |
|---|---|---|
| 1 | `docs/phases/phase-1-skeleton.md` — Electron skeleton, window, packaging | done |
| 2 | `docs/phases/phase-2-town.md` — move the prototype town into the app | done |
| 3 | `docs/phases/phase-3-local-data.md` — agents, channels, notes saved on disk | done |
| 4 | `docs/phases/phase-4-chat.md` — real answers from Claude | done |
| 5 | `docs/phases/phase-5-agents-together.md` — agent-to-agent messages, channels, walking | done |
| 6 | `docs/phases/phase-6-memory-skills-library.md` — memory, skills, Library real | not started |
| 7 | `docs/phases/phase-7-release.md` — icons, installers, release checks | not started |

## Settled decisions (from the planning rounds)

**Product**
- Cozy and calm, not mission-based. Fun to leave open all day.
- Platforms: **Windows** (`.exe` NSIS installer) and **Linux** (`AppImage` only for now).
  **macOS** (`.dmg`) configured but not built or signed yet. No Android.
- **Fully local, no server of ours.** All agent data (instructions, memory, skills,
  workspace, chats) is saved on the user's machine. Talking to Claude still goes over the
  internet to Anthropic using the user's own Claude Code sign-in; that is the only network
  call the app makes on its own.
- AI goes through the **Claude Agent SDK** (`@anthropic-ai/claude-agent-sdk`), behind a
  **provider adapter** so other services (Codex, local models via Ollama) can be added.

**World**
- **3D with three.js** from day one. Camera high and tilted (a cozy strategy-game view),
  following the player. Bright, readable, harmonious look. All characters, buildings and the
  logo are **original** — match the feel of popular village games, never copy their art.
- The **town starts empty**: only **My house** and the **Library**. No agents, no channels.
- **Create New Agent** (under the **Agents** button, next to **Channels**) asks for a
  **name** (unique) and **instructions**, like OpenBot. Each new agent gets its **own house**
  on the first free lot; the street grows to reach it.
- **Max 100 agents.** Up to 12 channels with up to 12 members each (prototype limits).
- **Deleting an agent deletes its house**, after a confirm, with a 15-second Undo. The lot
  goes back to plain grass. The agent also leaves its channels.
- **Channels** are meeting circles (gate, table, one flag per member, lead flag has a star).
  "Call everyone" makes members walk to the circle.
- **My house** rooms: **Study** (your private notes), Skills, Tasks, Agents & Channels board,
  Settings. **Library** building: every file agents make, with who made it and when.
- Agent house rooms: bookshelf = memory, gear = settings, board = tasks, star = skills,
  clock = routines.
- **Time of day**: one button at the top middle cycles Morning → Afternoon → Evening →
  Midnight. Midnight has no clouds, mist or smoke. Layout mode always uses daylight.
- **Layout mode** (was "Design"): move/rotate buildings (R), streets with materials,
  decorations, erase, **Clear all** (everything to a tray; agents and chats are kept),
  **Place all for me**, Undo/Redo, **First map**. Done only closes when every building
  has a place.
- **Controls**: WASD walks (view follows). **Right click** = walk your character there.
  **Left drag** = move the map. **Single left click** marks a house/channel (gold ring,
  "Double click to go in"); **double click** goes in. Space / "Find me" re-centers on you.
- **Chat is the most important UI.** A big window, almost full height. Enter sends,
  Shift+Enter = new line, typing box grows to ~3 lines. Agents and channels use the same chat.
- The visual style is a **swappable style pack**. World logic never depends on it.

**Parked (don't build until asked):** bell (things waiting for you), routine clock,
mailbox (connected apps), safe (saved logins), rain/snow, XP/levels/achievements, sound,
mouse click-to-walk polish, macOS signing.

## Stack

- **Electron** (latest stable; 45.x at the time of writing) + **electron-vite** for dev and
  bundling (main / preload / renderer), **electron-builder** for installers.
- **TypeScript strict** everywhere. No `any` in committed code.
- **Renderer UI: plain TypeScript + DOM + CSS**, the same as the prototype (no React) —
  unless the Phase 1 grill round decides otherwise.
- **three.js** (0.188.x, same as the prototype) for the town.
- **`node:sqlite`** (built into Electron's Node, no package) for channels, messages and the
  event log. Plain files for agent folders. Only `src/main/store/` touches either.
- **Vitest** for unit tests. **ESLint 10** (flat config) + typescript-eslint.
- Node and npm as installed on the dev machine (Node 26, npm 11). Package manager: **npm**.

## Architecture rules

```
src/
  main/       Electron main process (Node). Owns files, database, AI SDK, windows.
  preload/    The only bridge. Exposes a small typed API on window.openworld.
  renderer/   The game and its UI. Browser code only, no Node.
    world/    three.js town (from the prototype)
    ui/       panels, chat, buttons
  shared/     Types and IPC channel names used by all three. No runtime Node or DOM code.
```

- **Security (never relax these):** `contextIsolation: true`, `nodeIntegration: false`,
  `sandbox: true`, a strict Content-Security-Policy, no remote URLs loaded in the app
  window, block `will-navigate` and `window.open`, single-instance lock. The renderer
  never gets `fs`, `child_process` or API keys.
- **IPC is typed and narrow.** Every channel is declared once in `src/shared/ipc.ts`
  with its request and response types. Main validates every payload it receives (the
  renderer is treated as untrusted). No generic "run this" or "read any path" channels.
- **World logic is separate from the look.** World state says "agent A is at its desk,
  working"; the style pack decides what that looks like.
- **Performance:** stop rendering when the window is hidden or minimized; render on demand
  when nothing moves; cap pixel ratio at 2; reuse geometry and materials (instancing,
  merging). Target 60 fps with 100 agents on the dev laptop.
- Storage goes through **one storage module per kind of data** in main (Phase 3). Nothing
  else touches the disk or the database.
- **The town only draws.** A second, chat-style view (sidebar + chat, like OpenBot) is
  planned, using the same main side and IPC. So in the renderer:
  - Agent, channel, chat and status logic lives in `state/` (and `shared/`), never in
    `world/`. Status labels ("thinking", "needs you") belong there too.
  - `state/` must not import from `world/`. Town-only data (house spots, looks, layout)
    stays in its own module, apart from the agent and channel lists.
  - `ui/` panels used by both views (chat, agent settings) must not import from `world/`.
  - New features add logic to main or `state/` first; `world/` only shows it.
  - ESLint blocks `world/` imports in `state/` and in `ui/` `agents`, `chat`, `html` and `mind`.
    `state/town.ts` reaches the map only through `Land`, which `world/homes.ts` fills in. Still
    open: `ui/icons.ts` draws the portraits with the 3D style pack.

## Local data (Phase 3+)

Everything lives under Electron's `app.getPath('userData')`
(Linux `~/.config/<productName>`, Windows `%APPDATA%\<productName>`):

```
agents/<agent-id>/
  agent.json        name, look, color, house slot, created/updated, rules, tasks, skill lines
  AGENTS.md         the agent's instructions (what the user typed on create)
  memory/           the agent's own memories, one .md file each
  skills/           the agent's own skills (SKILL.md folders)
  workspace/        the agent's working folder; files here show in the Library
me/                 the owner's notes/ (one .md file each) and me.json (skills, tasks)
trash/              deleted agent folders, kept 30 days
town.json           map layout, time of day, owner house color
openworld.sqlite    channels, chats, messages, event log
settings.json       app settings (no secrets)
keys.json           API keys, locked with safeStorage
logs/
```

Secrets, if any are ever stored, use Electron `safeStorage`. Never in plain files.

## Reference material (outside this repo)

The prototypes were moved **out of the project** on 2026-12-28 to
`/home/dumark/workspace/electron/openworld-prototypes/`. Nothing in this repo depends on them.

- `/home/dumark/workspace/electron/openworld-prototypes/village-style/` — **the prototype** (Vite + three.js + plain TS). Its `README.md` lists which file
  does what. This is the UI reference for Phase 2. **Read-only**: don't edit it, don't import
  from it; copy code into `src/` and adapt it. Built version: `/home/dumark/workspace/electron/openworld-prototypes/village-style/dist/index.html`.
- `.../openworld-prototypes/style-preview/`, `theme-preview/` — older visual experiments.
  Ignore unless asked.
- `docs/SPEC.md` — the first spec (2026-12-27). Superseded by this file where they differ.

## Commands (after Phase 1)

```bash
npm run dev          # start the app with hot reload
npm run typecheck    # tsc for main, preload, renderer
npm run lint         # eslint
npm test             # vitest
npm run build        # bundle main/preload/renderer into out/
npm run dist:linux   # AppImage into release/
npm run dist:win     # Windows NSIS installer into release/
```

## Decisions log

Add one line per decision as phases are grilled: date, phase, decision.

- 2026-12-27 — planning — three.js 3D from the start; fixed tilted camera for v1.
- 2026-12-27 — planning — Claude Agent SDK behind a provider adapter; all data local.
- 2026-12-28 — planning — town starts empty (My house + Library); max 100 agents.
- 2026-12-28 — planning — the user writes the core in Claude Code, phase by phase.
- 2026-12-28 — planning — prototypes moved out of the repo to `../openworld-prototypes/`; the repo holds only the real app.
- 2026-12-28 — phase 1 — working title kept: `Open World` / `openworld` / `com.openworld.app`.
- 2026-12-28 — phase 1 — renderer UI is plain TypeScript + DOM + CSS, no React.
- 2026-12-28 — phase 1 — electron-vite + electron-builder + npm.
- 2026-12-28 — phase 1 — Linux ships as **AppImage only** for now; no deb, no rpm (replaces the earlier format list).
- 2026-12-28 — phase 1 — Windows NSIS target configured now, built in Phase 7.
- 2026-12-28 — phase 1 — `git init` done by the build; the user makes all commits.
- 2026-12-28 — phase 1 — TypeScript 6.0.x, because typescript-eslint 8.77 does not support 7 yet; move to 7 when it does.
- 2026-12-28 — phase 1 — ESLint stays on 9.x. Package author is the placeholder `Open World`.
- 2026-12-28 — phase 1 — three.js and fonts are devDependencies: Vite bundles them, so the installer does not ship a second copy. Only packages main needs at run time go in `dependencies`.
- 2026-12-28 — phase 1 — `@types/node` follows Electron's Node (24), not the dev machine's (26).
- 2026-12-28 — phase 1 — one strict CSP for dev and production; `frame-ancestors` only in the header, because browsers reject it in a meta tag.
- 2026-12-28 — phase 2 — prototype code is moved nearly as it is into `world/`, `ui/` and `state/`; cleanup comes later.
- 2026-12-28 — phase 2 — all saving goes through one `TownStore`; it uses localStorage until Phase 3.
- 2026-12-28 — phase 2 — Library samples and sample agent lines stay, marked "Sample", until Phase 4.
- 2026-12-28 — phase 2 — the prototype is frozen; UI changes happen only in `src/renderer`.
- 2026-12-28 — phase 2 — one thin `StylePack` ("Village"); world code never imports a pack directly.
- 2026-12-28 — phase 2 — frame pace: up to 60 fps while you or agents move, about 20 fps when only smoke, clouds and the like move, nothing while hidden. This replaces the "near-zero GPU" goal with "low, measured and written down".
- 2026-12-28 — phase 2 — the prototype's style guide pages (Characters, Buildings, Colors, …) are left out of the app.
- 2026-12-28 — phase 2 — ESLint 10 (replaces the Phase 1 choice of 9, which is no longer supported).
- 2026-12-28 — phase 2 — plain town data types live in `src/shared/town.ts`; `Saver` waits 500 ms after the last change and also saves when the window hides or closes.
- 2026-12-28 — phase 2 — `world/style/shapes.ts` is a neutral geometry toolkit any pack can use; packs live in `world/style/<name>/`.
- 2026-12-28 — phase 3 — SQLite is the built-in `node:sqlite`, not `better-sqlite3`; all database code stays in `src/main/store/`.
- 2026-12-28 — phase 3 — agent ids are random (`a_` + 10 characters) and made by main; channel ids are `c-…`, because saved maps already use that form.
- 2026-12-28 — phase 3 — deleted agents go to `trash/` for 30 days; their chats, and deleted channels with their messages, are kept 30 days too. No restore button beyond the 15 s Undo.
- 2026-12-28 — phase 3 — the browser save is imported once, automatically, and cleared only after the new files are read back correctly.
- 2026-12-28 — phase 3 — `npm run dev` keeps its own data in `dev/` inside the data folder; the installed app never sees it.
- 2026-12-28 — phase 3 — damaged files are renamed to `<name>.broken-<date>`, the user is told, and the rest of the town opens.
- 2026-12-28 — phase 3 — memories and notes are one Markdown file each; tasks, rules and skill lines are JSON. Hand edits are picked up at the next start.
- 2026-12-28 — phase 3 — agent names stay at 24 characters, instructions go up to 20,000; hand-written checks (`src/main/store/checks.ts`), no `zod`.
- 2026-12-28 — phase 3 — when a channel's lead is deleted, the first member left becomes lead (as in Phase 2), not nobody.
- 2026-12-28 — phase 3 — main writes files synchronously, so two changes can never mix; writes are small.
- 2026-12-28 — phase 3 — the window closes only after the page has saved (`app:closing` → `app:readyToClose`, 3 s at most).
- 2026-12-28 — phase 3 — `agents:changed` / `channels:changed` are not built yet, because nothing in main changes them on its own before Phase 5; `on(event, cb)` is ready for them.
- 2026-12-28 — phase 4 — **never locked to Claude**: chat, queue, permissions and town use only our own types (`AgentProvider`, `AgentEvent`). Codex, Hermes, Pi and others come later as new providers. Only `src/main/agents/claude/` may import the Claude SDK; ESLint enforces it. Each agent saves its own service, model and thinking level.
- 2026-12-28 — phase 4 — you choose the model **and the thinking level**, for the whole town and per agent. The choices come from the provider, not from a list in our code. Default: Claude Sonnet 5.6, medium.
- 2026-12-28 — phase 4 — sign-in: the Claude sign-in already on this computer, or an API key in Settings (encrypted with `safeStorage`). The app never shows or handles a Claude.ai login. Before the app is given to others (Phase 7), the API key becomes the normal way and Anthropic's rules are checked again.
- 2026-12-28 — phase 4 — the Claude engine (about 326 MB, separate program) ships inside the app.
- 2026-12-28 — phase 4 — agents only list, search, read, write and edit files in their own `workspace/`; no shell, no web. Our own check runs before every tool call. "Allow once / Deny" appears when an agent wants to change a file it did not make.
- 2026-12-28 — phase 4 — agents ignore the user's own Claude Code settings, hooks, skills, connected tools and `CLAUDE.md`.
- 2026-12-28 — phase 4 — 3 agents work at once (1 to 10 in Settings), the rest wait; at most 40 steps per message.
- 2026-12-28 — phase 4 — one long conversation per agent. Our database is the truth; the engine's own copy lives in `~/.claude` and may disappear after 30 days, then the newest messages are given to a new conversation. "Start fresh" forgets the conversation but keeps the chat history.
- 2026-12-28 — phase 4 — messages sent while an agent works wait their turn. Stop and closing the app keep the text so far, marked as stopped.
- 2026-12-28 — phase 4 — sample agent lines and Library samples are removed; the Library is real in Phase 6, channels answer from Phase 5.
- 2026-12-28 — phase 4 — tests use a fake provider. Real test messages (about 40 at most, Haiku where possible) use test agents in a separate folder.
- 2026-12-28 — planning — a chat-style view (like OpenBot) comes later on the same backend; the 3D town only draws, logic stays out of `world/` (see Architecture rules).
- 2026-12-28 — phase 4 — after Stop or a broken answer, the next message tells the agent how far its answer got, because the engine forgets an answer that was cut off.
- 2026-12-28 — phase 4 — `Look` holds only id, kind, name, color and trait; skin, hair, width and tool belong to the style pack.
- 2026-12-28 — phase 5 — `message_agent` is our own tool (`src/main/agents/tools.ts`); a provider only turns it into its own form. Sending ends in "Sent": no agent ever waits inside a tool, the reply wakes it with a new turn.
- 2026-12-28 — phase 5 — an agent that asked several others is woken **once**, when all replies are in or the 10 minutes are over.
- 2026-12-28 — phase 5 — chain limits: 4 hops, 10 minutes (the clock stops while a permission card is open), no message to itself, none straight back, 2 replies per pair, and an estimated cost of $1.00 (0.10 to 20 in Settings).
- 2026-12-28 — phase 5 — channels: only the lead answers; members work when the lead hands them something. Agents in a channel can only message its members.
- 2026-12-28 — phase 5 — channel prompt: a summary of older messages plus everything after it (at least the newest 20), so no message falls between the two.
- 2026-12-28 — phase 5 — **one conversation per agent**, the chat with you. It never restarts; the engine compacts it at about 100,000 tokens. The chat shows how much is left and where it was summed up. "Start fresh" left the chat; "Forget our conversation" is in the agent's settings.
- 2026-12-28 — phase 5 — work for channels and other agents stays out of that conversation: each such turn is new and gets only the text it needs.
- 2026-12-28 — phase 5 — usage log: model, tokens, time and estimated cost of every answer, in the database. Shown under each answer, per agent in Details, and for today and this month in Settings.
- 2026-12-28 — phase 5 — while others work for an agent its chat says "Waiting for …"; Stop there ends the whole chain.
- 2026-12-28 — phase 5 — a permission card shows in the agent's own chat and where you started the work; answering one closes both.
- 2026-12-28 — phase 5 — the switch "Ask me before sending" is now "Ask me before messaging other agents" and is off for everybody at first.
- 2026-12-28 — phase 5 — inside a channel, requests and replies show in the channel itself; only messages sent outside a channel go to the two agents' own thread, which you can read in the agent's board room.
- 2026-12-28 — phase 5 — an agent that was asked something is not offered the asker as someone to message, because its answer goes back by itself.
- 2026-12-28 — phase 5 — `OPENWORLD_REHEARSAL=1` with an unpackaged build swaps Claude for a free stand-in (`src/main/agents/rehearsal.ts`), for tests by hand and speed checks. The installed app ignores it.
- 2026-12-28 — phase 5 — walkers ignore each other when they plan a way; only one that got stuck plans again around everybody who is standing still.
