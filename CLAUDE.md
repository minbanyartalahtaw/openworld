# Open World — OpenBot as a cozy 3D town

Desktop app (Electron) with the same idea as OpenBot: local AI agents, each with its own
memory, skills and folder, that you can chat with, plus channels where several agents work
together. The difference: everything lives in a **cozy 3D town** you walk around. Each agent
has a house, each channel a meeting circle, and you can *see* what every agent is doing.
Agents physically walk to each other when they talk.

"Open World" is a working title. The final name is still open; until it is decided, use
`openworld` as the package name and `Open World` as the product name, both set **only** in
`package.json` / `electron-builder.yml` so a rename is one change.

## Who may change what

- **Contributors and their agents change only the `.ts` files in `src/items/`**: they add, edit or
  delete Agents, Decorations and Group style items. Everything else is core code, also this
  file, the docs, the tests and the settings of the tools.
- Before you add or change an item, read `src/items/CLAUDE.md` and `docs/add-3d-items.md`. The
  sections below are for the core and do not apply to items: no Grill round, no Decisions log.
- If a task needs a change outside `src/items/`, stop. Tell your user to ask the owner of the project.
- Only the owner's own copy has no such limit: there `git config --get openworld.owner` prints `true`.
  Never set that yourself, and never work around a check that refuses a change.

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
- Don't commit or push unless the user asks. "Save to commit" means commit only, never push.

## How to save commits

- **Many small commits, one topic each**, so every change is easy to find: first the code, then its
  tests and checks, then the docs. Never one big commit for everything.
- **The message is one plain sentence** that says what changes, for somebody who does not code. Start
  with a verb such as Add, Show, Move, Fix, Remove or Explain. No `feat:` or `fix:`, no period at the end.
- **Never mention an AI, a model or an assistant** as the author or helper, and add no `Co-authored-by` line.
- `npm run typecheck`, `npm run lint` and `npm test` pass in every commit, not only in the last one.
- Read `git status` first and add files by name. Leave out files you do not know, and say so.
- Never change commits that are already saved, unless the user asks.
- Afterwards, list the commits in plain words and say that nothing is pushed.

```text
Good   Show the logo while the town opens
Good   Explain how to install the beta in the README
Bad    feat(ui): update logo, fix shop and docs
Bad    changes
```

## Status

| Phase | File | State |
|---|---|---|
| 1 | `docs/phases/phase-1-skeleton.md` — Electron skeleton, window, packaging | done |
| 2 | `docs/phases/phase-2-town.md` — move the prototype town into the app | done |
| 3 | `docs/phases/phase-3-local-data.md` — agents, channels, notes saved on disk | done |
| 4 | `docs/phases/phase-4-chat.md` — real answers from Claude | done |
| 5 | `docs/phases/phase-5-agents-together.md` — agent-to-agent messages, channels, walking | done |
| 6 | `docs/phases/phase-6-memory-skills-library.md` — memory, skills, Library real | done |
| 7 | `docs/phases/phase-7-release.md` — icons, installers, release checks | not started |
| 8 | `docs/phases/phase-8-terminal.md` — agents run commands and code | done on Linux; Windows and Mac not checked |
| 9 | `docs/phases/phase-9-browser.md` — a browser for the user and the agents | built on Linux; Windows and Mac not checked |

## Settled decisions (from the planning rounds)

**Product**
- Cozy and calm, not mission-based. Fun to leave open all day.
- Platforms: **Windows** (`.exe` NSIS installer) and **Linux** (`.deb`, `.rpm` and `AppImage`).
  **macOS** (`.zip`, built on Linux with `npm run dist:mac-on-linux`) has no Apple signature and was
  never tried on a Mac. No Android.
- **Fully local, no server of ours.** All agent data (instructions, memory, skills,
  workspace, chats) is saved on the user's machine. Talking to an AI still goes over the
  internet to its provider (Anthropic or OpenCode), and only after the user connected it in
  the app. The only other network calls are the installed app looking for a newer version on
  GitHub Releases when it opens, and downloading it after a click, and the speech pack from
  Hugging Face, once and after a click, and the web searches of agents, which go to Exa. What you say never leaves the computer.
- AI goes through the **Claude Agent SDK** (`@anthropic-ai/claude-agent-sdk`) or the
  **OpenCode engine** (`@opencode/cli-*`), both behind a **provider adapter** so other services (Codex, local models via Ollama) can be added.

**World**
- **3D with three.js** from day one. Camera high and tilted (a cozy strategy-game view),
  following the player. Bright, readable, harmonious look. All characters, buildings and the
  logo are **original** — match the feel of popular village games, never copy their art.
- The **town starts empty**: only **My house** and the **Library**. No agents, no channels.
- **Create New Agent** (under the **Agents** button, next to **Groups**) asks for a
  **name** (unique) and **instructions**, like OpenBot. Each new agent gets its **own house**
  on the first free lot; the street grows to reach it.
- **Max 100 agents.** Up to 12 channels with up to 12 members each (prototype limits).
- **Deleting an agent deletes its house**, after a confirm, with a 15-second Undo. The lot
  goes back to plain grass. The agent also leaves its channels.
- **Groups** (`channels` in the code) are meeting circles (gate, table, one flag per member, lead flag has a star).
  "Call everyone" makes members walk to the circle.
- **My house** rooms: **Notes** (your private notes), Agents & Groups board,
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
  window (websites live only in the agents' own views, `src/main/browser/`, with stricter rules), block `will-navigate` and `window.open`, single-instance lock. The renderer
  never gets `fs`, `child_process` or API keys.
- **IPC is typed and narrow.** Every channel is declared once in `src/shared/ipc.ts`
  with its request and response types. Main validates every payload it receives (the
  renderer is treated as untrusted). No generic "run this" or "read any path" channels.
- **The terminal has three modes per agent** (`terminal` in `agent.json`): `off` (no commands), `own`
  (Claude's sandbox, or with OpenCode our own closed space with bubblewrap and socat, Linux only: only its own folder, `shared/` and the folders the user added) and `full` (no sandbox).
  `judge()` in `permissions.ts` checks every command and file call first, and `risky()` in `commands.ts` decides
  what asks with Allow once / Deny. Without a working sandbox, `own` means no commands, never unprotected ones.
  The only web tools are the light search (`web.ts`) and those of the agent's own browser (`browse.ts`). Everything an agent starts carries its mark (`processes.ts`) and ends with Stop, delete or quit.
- **World logic is separate from the look.** World state says "agent A is at its desk,
  working"; the style pack decides what that looks like.
- **Performance:** stop rendering when the window is hidden or minimized; render on demand
  when nothing moves; cap pixel ratio at 2; reuse geometry and materials (instancing,
  merging). Target 60 fps with 100 agents on the dev laptop.
- Storage goes through **one storage module per kind of data** in main (Phase 3). Nothing
  else touches the disk or the database.
- **The town only draws.** A second, chat-style view (sidebar + chat, like OpenBot) is
  built (“Messages”), using the same main side and IPC. So in the renderer:
  - Agent, channel, chat and status logic lives in `state/` (and `shared/`), never in
    `world/`. Status labels ("thinking", "needs you") belong there too.
  - `state/` must not import from `world/`. Town-only data (house spots, looks, layout)
    stays in its own module, apart from the agent and channel lists.
  - `ui/` panels used by both views (chat, agent settings) must not import from `world/`.
  - New features add logic to main or `state/` first; `world/` only shows it.
  - ESLint blocks `world/` imports in `state/` and in `ui/` `agents`, `chat`, `html`, `mind`, `settings` and `shelf`.
    `state/town.ts` reaches the map only through `Land`, which `world/homes.ts` fills in. Still
    open: `ui/icons.ts` draws the portraits with the 3D style pack.

## Local data (Phase 3+)

Everything lives under Electron's `app.getPath('userData')`
(Linux `~/.config/<productName>`, Windows `%APPDATA%\<productName>`):

```
agents/<agent-id>/
  agent.json        name, look, color, house slot, created/updated, rules, tasks, skills turned off, terminal, browser on or off
  AGENTS.md         the agent's instructions (what the user typed on create)
  memory/           the agent's own memories, one .md file each
  skills/           the agent's own skills (SKILL.md folders)
  workspace/        the agent's working folder; files here show in the Library
  opencode/         what the OpenCode engine keeps for this agent, such as its conversations
me/                 the owner's notes/ (one .md file each), skills/ all agents share, me.json (tasks, skills turned off, main character)
shared/             files for all agents; they show in the Library too
trash/              deleted agent folders, kept 30 days
town.json           map layout, time of day, owner house color
openworld.sqlite    channels, chats, messages, event log
settings.json       app settings (no secrets)
burn.json           Burn, what was bought, how many pieces of each decoration, and the extra simple things and street squares (`more`)
keys.json           API keys, locked with safeStorage
Partitions/agent-<id>/  what the browser of an agent keeps: cookies and sign-ins. Never shown to an agent
connections.json    which AI the user connected (no secrets)
opencode/           what the OpenCode engine keeps for the app itself, such as the list of models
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
npm run dist:linux   # .deb, .rpm and AppImage into release/ (needs the system package `rpm`)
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
- 2026-12-28 — phase 4 — sign-in (since 2026-12-29 only after the user presses Connect): the Claude sign-in already on this computer, or an API key in Settings (encrypted with `safeStorage`). The app never shows or handles a Claude.ai login. Before the app is given to others (Phase 7), the API key becomes the normal way and Anthropic's rules are checked again.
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
- 2026-12-28 — phase 6 — two kinds of memory: essential ones go with every message (4 KB per agent), searchable ones are only found with a search. When the 4 KB are full, a new one becomes searchable and the bookshelf says so. At most 256 per agent, 2,000 characters each; longer ones from before are kept.
- 2026-12-28 — phase 6 — memory, skill and Library tools are our own, next to `message_agent`. Search is by words (split with `Intl.Segmenter`, so Burmese works too), 10 results at most, no embeddings.
- 2026-12-28 — phase 6 — "always / never" rules go into the agent's instructions, after an Allow/Deny card.
- 2026-12-28 — phase 6 — **private details**: the app puts the user's email address in no instructions and no messages. A memory that looks like it holds an email address or phone number needs an Allow/Deny card. Passwords and keys are refused, even with Allow; they belong only in `safeStorage`.
- 2026-12-28 — phase 6 — work that another agent asked for can use memories but not save memories, skills or rules. After reading a file in the same turn, saving a memory needs an Allow. Both are enforced in code, not only in the prompt.
- 2026-12-28 — phase 6 — the chat shows a line for every memory saved, changed or forgotten. Forgotten ones stay in the trash for 30 days, and the agent is told with the next message not to use them. "Forget our conversation" keeps memories.
- 2026-12-28 — phase 6 — the switch "Remember our talks" becomes "Save memories": off means nothing new is saved, but what is there is still used.
- 2026-12-28 — phase 6 — skills are folders with a `SKILL.md`, in the agent's `skills/` or shared in `me/skills/`; only names and descriptions are in the prompt, `use_skill` loads the rest. At most 20 on per agent, shared ones included. Shared skills are on for everybody and can be turned off per agent. Old skill lines are converted once.
- 2026-12-28 — phase 6 — a copied skill folder starts off, and shows what is inside with warnings first. Agents change only their own skills, after an Allow. No downloads.
- 2026-12-28 — phase 6 — one `shared/` folder for all agents. They may change each other's files there, but are asked before changing one the user put there or edited.
- 2026-12-28 — phase 6 — the Library indexes all `workspace/` folders and `shared/`. (Its folders and opening files with other programs were removed on 2026-12-29.) No Delete button. Files of a deleted agent leave the Library and come back with Undo.
- 2026-12-28 — phase 6 — the Claude engine tells the model the account's email address, and no setting stops it. A small plugin of our own (`resources/privacy-plugin/`) lets only the date through. If the engine does not take it, nothing is answered.
- 2026-12-28 — phase 6 — conversations from before Phase 6 hold that address in the engine's own copy, so they are not continued: each agent starts a new conversation once and gets the newest messages of its chat.
- 2026-12-28 — phase 6 — PINs count as passwords; card numbers count as private details, like phone numbers.
- 2026-12-28 — phase 6 — reading a file, or words of other agents, makes a turn "mixed": then saving or forgetting a memory needs an Allow, and the card says why.
- 2026-12-28 — phase 6 — when the computer has no file watcher left, the Library looks by itself every 4 seconds.
- 2026-12-28 — phase 6 — Undo keeps the bookshelf, star board or Study open and shows what came back.
- 2026-12-28 — phase 6 — usage is three big numbers (answers, tokens, estimated cost). For one agent, **Usage** in its Settings opens a page. For the town, today and this month are under Usage and limits in the Settings window.
- 2026-12-28 — phase 6 — an agent page has three buttons: Edit, Go in and Talk. Channels, usage and files are quiet rows in one list; Delete is on the Edit page.
- 2026-12-28 — phase 6 — in the Agents list the buttons are Show and Talk; a click on the face or name opens the details.
- 2026-12-28 — phase 6 — the line with model, tokens, money and time under each answer is gone; it is still saved, and See usage adds it up. An agent's Details have a Memories row that opens the same page as its bookshelf.
- 2026-12-28 — ui polish — a **?** button bottom left opens "How to move around"; the hint lines and the "runs on this computer" text are gone from the town.
- 2026-12-28 — ui polish — an empty town shows a small welcome card with Create New Agent; empty lists say what the thing is and have one button.
- 2026-12-28 — ui polish — changes in a form are not lost by accident: the first ✕ or Escape only says "Not saved yet", the second closes. A click beside the window does nothing then. Cancel closes at once.
- 2026-12-28 — ui polish — buttons that finish a page stay visible at its bottom while the page scrolls; search boxes only show when a list is long enough to need them.
- 2026-12-28 — ui polish — an agent is edited on one page only (Edit). Settings inside its house show the instructions and rules and have a button to that page. After saving you are back where you came from.
- 2026-12-28 — ui polish — Delete of a channel is on its Edit page, like Delete of an agent.
- 2026-12-28 — ui polish — lists, the chosen card and the chat show a live status with a colored dot: green works, yellow waits or needs you, red is stuck, blue walks or talks.
- 2026-12-28 — ui polish — a new chat starts with the agent's face, its instructions and two starter questions; longer chats have a line for every day.
- 2026-12-28 — ui polish — messages show in the title bar while a window is open, so they never cover text or buttons; in the town they stay under the time button.
- 2026-12-28 — ui polish — "working" and "needs you" top right only show when there is something to show. The dock hides while the card of a chosen house or agent is open, unless the window is very wide.
- 2026-12-28 — ui polish — everything about an agent is on one page, Settings: name, instructions, AI, look, color, rules, memories, usage, files, folder and Delete. The page and every button to it are called Settings, not Details or Edit. There is no Go in button. The Agents list, the chat, the town card and the settings desk in its house all open this page. This replaces the earlier lines about an Edit page.
- 2026-12-28 — ui polish — the bottom of Settings shows Delete and Talk. After a change it shows Undo changes and Save, and leaving asks once first. Switches under Rules work at once.
- 2026-12-28 — ui polish — a channel has the same kind of Settings page, with Delete and Open chat at the bottom.
- 2026-12-28 — ui polish — the Agents list always has a search box, and a click anywhere on a row opens the chat. Rows have no buttons: Settings is in the top bar of the chat.
- 2026-12-28 — ui polish — the Channels list always has a search box too. Its rows work the same, and Settings is in the top bar of a channel chat too, next to the members button.
- 2026-12-28 — ui polish — app settings are one window, opened with the gear bottom left in the town, before the **?** button (changed 2026-12-31), and in houses (not in Layout mode): AI Provider, Agents, Usage and limits, General, Data and about. It replaces the AI settings page. Settings in My house keeps only the color and Layout.
- 2026-12-28 — ui polish — the gear has a still red dot only when the list of AI providers is loaded and none is ready.
- 2026-12-28 — ui polish — text size (Normal, Large 1.15, Larger 1.3) is the page zoom, set by main, so every px size, label and click scales together.
- 2026-12-28 — ui polish — picture quality: Automatic follows the speed of the computer, Low is a fixed 60% of the sharpest picture, High is always the sharpest.
- 2026-12-28 — ui polish — the time of day when the app opens is a setting. "Same as last time" is the default.
- 2026-12-28 — ui polish — a new field in `settings.json` gets its default when it is missing, so old files keep the user's choices. `app:openFolder` has no payload: main decides the path.
- 2026-12-28 — ui polish — every dropdown is a normal `<select class="field">` drawn in the game look by CSS only (`appearance: base-select`). Do not build a separate list.
- 2026-12-28 — ui polish — a row in the Buildings list has only Show. It moves the map there and opens the card of the building; you go in from that card, with a double click or with E.
- 2026-12-28 — ui polish — the context window in an agent's chat is a small circle that fills with the percent used: green, yellow from 70%, red from 90%. Hover or keyboard focus shows the sentence about it. It replaces the "Context: n% left" chip.
- 2026-12-28 — ui polish — an agent's chat has no status line. Under the name is one button with the model it uses. It opens a small box with the models and a line to slide for the thinking level, and saves at once for that agent only. The box is a native popover, so it is not one of the `select` dropdowns. Going back to the default is only in the agent's Settings. There the first choice reads "Default (Medium)", with the model or level that is the default right now.
- 2026-12-29 — agents — every answer is told the name of the model that writes it, in the system prompt. A conversation keeps a note about the model it started with, so after a switch the agent named the old model, although the new one already answered.
- 2026-12-29 — ui polish — the side list in Settings has only names, no pictures.
- 2026-12-29 — agents — no AI is used, looked up or started until the user presses Connect. A provider has ways to connect: Claude Code (the sign-in on this computer) and Claude API (a key). Only one way per provider is used at a time. Main keeps the choice in `connections.json`, and the renderer can change it only with connect and disconnect.
- 2026-12-29 — agents — a missing or lost key never falls back to the Claude Code sign-in. A key saved before this counts as connected. Disconnect keeps the key but does not use it; "Remove the key" deletes it.
- 2026-12-29 — agents — an API key is checked for free with the list of models before it is saved. A refused key is not saved. Without internet it is saved, and the user is told that it could not be checked.
- 2026-12-29 — ui polish — the "Connect an AI" page opens by itself at the start while nothing is connected. Models and thinking levels show only after an AI is connected, everywhere in the app.
- 2026-12-29 — ui polish — the Library has no folders of its own any more: no folder list, no label on a file, and no tool for agents to sort files. The old `folder` column stays in the database, unused. The shared folder is something else and stays.
- 2026-12-29 — ui polish — a file in the Library has one button, Open. It shows the file inside the app: the beginning of a text or table, or a picture. Download there saves a copy where the user chooses, and the copy is never executable. The app does not start other programs for files.
- 2026-12-29 — ui polish — `npm run dev` shows no extra panel any more (frame rate, version line and "Fill to 100 agents" are gone). The version is in Settings.
- 2026-12-29 — messages view — the switch World | Messages is in the top right corner in both views, with the Burn left of it in the World; the gear in Messages is top left, before the list button (changed 2026-12-31). The time of day stays top center. Messages is the chat-style view: one list of agents and channels, the newest chat first, and the open chat beside it. It uses the same chat window, pages and state as the town. While it is open, the town is not drawn. The view used last is saved in `settings.json`.
- 2026-12-29 — messages view — pages such as Settings open beside the list there, and closing one goes back to the chat. A new agent or channel opens its chat. "Call everyone" switches to the World, because you see it there.
- 2026-12-29 — messages view — the number of new answers is only counted while the app runs. It is on each chat and on the switch.
- 2026-12-29 — messages view — the list has no buttons at the bottom. The + in the search box makes a new agent or channel. The button top left shrinks the list to pictures only, with the number of new answers on the picture; the search box is hidden then.
- 2026-12-29 — messages view — light or dark is for the whole app, the World too, and has no button (changed 2026-12-31): everything is dark while the time of day is Evening or Midnight, and light otherwise. The size of the list is saved in `settings.json` (`list`). Colors that change in the dark are names at the top of `style.css`: `--ink` is text, `--line` is outlines, `--card` is a white box. Use those names, not `#fff`.
- 2026-12-29 — messages view — chats can be put in groups, which fold like folders. They are saved in `settings.json` (`groups`): the name, the ids of agents and channels in it, and whether it is folded. A chat is in one group at most; the others are under Unassigned. The town does not know groups. Deleting a group never deletes a chat.
- 2026-12-29 — icons — an agent is the robot head (`agent`), a channel is the purple # sign (`channel`), a group of chats is the three people (`group`), and the speech bubble (`chat`) is only for messages.
- 2026-12-29 — messages view — a chat is drawn in `#talk` and a page (settings, memories, a new agent) in `#panel`, which slides in at the right while the chat stays open and in use. `state.chat` is the open chat, `state.showing` the page. The first page has no Back button; choosing another chat takes open settings along. Up to 1240 px wide the page covers a part of the chat instead. In town a chat is still a page in `#panel`.
- 2026-12-29 — phase 8 — replaces the phase 4 rule "no shell". Each agent has a Terminal setting: Off, Own folders or Full computer. New agents start at Full computer, existing ones at Own folders. An agent is never moved to Full computer by itself. Web tools stay out until phase 9.
- 2026-12-29 — phase 8 — these always ask, in every mode: sudo, deleting folders or files outside its own folders, git push, hard resets, publishing, installing for the whole computer, piping a download into a shell, changing rights, stopping processes it did not start, and private places. There is no "always allow". In Own folders, private places are refused instead of asked.
- 2026-12-29 — phase 8 — "Folders this agent may see" is a list per agent for Own folders: only to look at, unless "Can change files" is ticked. Private places can never be added and stay hidden when a folder above them is in the list.
- 2026-12-29 — phase 8 — commands start in the agent's `workspace/`. Most steps in one answer: 40, or 100 with the terminal on; 10 to 300 allowed. The money limit still counts.
- 2026-12-29 — phase 8 — a command runs 10 minutes at most. Servers run in the background and end with Stop, when the agent is deleted, or when the app closes.
- 2026-12-29 — phase 8 — the API key goes to the engine through a pipe and is taken out of the environment of commands, in both modes. In Full computer the file of the Claude sign-in (`~/.claude`) is only protected by the question, not hidden.
- 2026-12-29 — phase 8 — on Linux the sandbox needs `bwrap` and `socat` from the system. On this Ubuntu it only starts with `allowAllUnixSockets: true`. To make up for that, a command can read only the listed folders and the system's programs, not the home folder, and the addresses of the key and desktop services are taken out.
- 2026-12-29 — phase 8 — in Own folders on Linux each command has its own network, so a server can only be reached from the same command. Showing it in a browser needs Full computer.
- 2026-12-29 — phase 8 — Windows has no sandbox: only Off and Full computer, and Full computer needs Git for Windows.
- 2026-12-29 — phase 8 — the chat shows each command as one folded line with the last 200 lines of its output. The events table keeps times, exit code, mode and host names, never the command or its output. Host names come from the command text only.
- 2026-12-29 — phase 8 — in the town, the status of an agent shows a small `>_` while it runs a command. In a channel it stays at its seat, because walking home for every short command looked restless.
- 2026-12-29 — phase 8 — a skill that an agent installs in its workspace (`.agents/skills` or `.claude/skills`, for example with `npx skills add`) is shown to the user at the end of the answer, and after an Allow it moves to the agent's own `skills/` with all its files, turned on. It replaces one of the same name; the old one is kept 30 days. After a Deny it stays where it is, and is not asked about again until the app restarts.
- 2026-12-29 — phase 8 — agents do and save all work in their own folder, in Full computer too, unless the user names another place. Installing packages, `git clone`, `git init` and installing skills outside the own folders ask first, like other changes there.
- 2026-12-29 — phase 8 — the sandbox of Own folders keeps `.claude/skills` closed for commands, also in the agent's own folder. So an agent removes a skill with `remove_skill`: the app takes away its own saved skill and a copy left in its workspace. Never shared skills, those of other agents or `~/.claude`. Removed skills are kept 30 days.
- 2026-12-29 — phase 8 — an agent treats its own folder as its only home. Its instructions name `.claude` only in Own folders, as one of the empty placeholders of the sandbox to leave out. Skills an installer put in `.claude/skills` of its workspace move to `.agents/skills` there before and after each answer. `~/.claude` stays a private place: closed in Own folders, an Allow in Full computer.
- 2026-12-29 — phase 8 — the settings of an agent have a Skills row next to Memories, with how many are on, shared ones included.
- 2026-12-29 — ui polish — Settings of an agent or channel save themselves, a moment after each change and when the page or app closes. There is no Save or Undo changes, and no "Not saved yet" there. A name that is empty or taken, or empty instructions, keep the old value and a line under the field says why. This replaces the earlier lines about Save in Settings. New agents, new channels, groups and notes keep their buttons.
- 2026-12-29 — ui polish — Channels are the last list in an agent's Settings, with Delete under them. In a channel's Settings Delete is last too. The buttons scroll with the page.
- 2026-12-29 — ui polish — in an agent's Settings, Look and color is the first row of the list, above Memories. It shows the color, and a click opens the choices in place. Create New Agent shows them open.
- 2026-12-29 — ui polish — a long name never pushes a button away. The title of a page takes at most two lines and then ends with …, and hovering shows all of it. A question such as Delete shows the whole name. In a narrow page the buttons of a memory or skill go under its text.
- 2026-12-29 — ui polish — the page behind the gear is called App Settings. It opens over everything, in World and in Messages, so nobody takes it for the settings of an agent. The settings of an agent or channel stay beside the chat. Closing goes back to where you were. Since 2026-12-30 it is one large window in the middle (at most 1160 by 920) with the town or the chat dimmed behind it, and a click beside it closes it. It opens and closes at once, without a movement (2026-12-31); the settings of an agent still slide in.
- 2026-12-29 — ui polish — Look and color is now called Appearance. In an agent's Settings the row shows the look and the color, and opens its own page with Back, like Memories. The page shows the agent and its house, the five looks with what each carries, and the name of the color. It saves itself. This replaces the line about opening in place. Create New Agent still shows the choices.
- 2026-12-29 — town — the item beside an agent's house can be swapped on its Appearance page and in Create New Agent: the five tools, Lamp, Barrel, Campfire or Nothing. `beside` in `agent.json` is `null` while the item goes with the look, so houses from before look the same. What the agent carries still goes with its look. This is the first step before the Burn coin, house levels and mods, in that order.
- 2026-12-29 — town — Burn is the town's coin, with a flame as its picture. The user has one wallet in `burn.json`; only main changes it. It starts with 50, and a finished answer brings 5, with no limit. It has nothing to do with tokens or money, so it is never shown beside the usage. Prices are in `src/items/prices.ts`, the amounts in `src/shared/shop.ts`.
- 2026-12-29 — town — things are bought only in the Shop (a tile in the town, the flame counter, and a row on the Appearance page; since 2026-12-30 no button in Messages). The things in the `goods` list cost Burn; the five tools and Nothing are free. A thing is bought once and is for every agent. The Appearance page and Create New Agent show only what is free or owned, and main refuses anything else. What already stood beside a house counts as bought.
- 2026-12-29 — town — the Shop has 11 things for beside the house: Barrel, Flower cart, Mailbox, Fruit crates, Lamp, Star pine, Cat bench, Campfire, Snowman, Wishing well and Fountain. A new one needs two entries: its name and price in `src/items/prices.ts`, and its model and size in `src/items/beside-house.ts`. Everything else follows from those. A key is saved in `agent.json` and `burn.json`, so it never changes.
- 2026-12-29 — town — the Shop has four categories (since 2026-12-31): Agents, Beside the house, Decorations and Channel style, and opens on Agents. All 11 things beside a house are in Beside the house. Decorations shows what the user has for the town (the 10 free ones of Layout and the bought ones) and 10 to buy with Burn. A bought one can be placed in Layout as often as wanted. Layout shows only what the user has, and main refuses a map with one that was not bought. Channel style is empty until the user decides what to sell there. The Burn counter with its "!" is in the title bar of the Shop.
- 2026-12-31 — town — when the Shop is narrow (a small window) its title stays on one line without the picture, and each category has its picture above its name. The Shop follows its own width, not the width of the window
- 2026-12-31 — town — the preview of the Shop stays in place while the things scroll. The Shop is the same large window as App Settings, in World and in Messages (`whole()` in `shell.ts`), with the preview on the left, larger cards on the right and the categories always on top; in a narrow Shop the preview stays at the top. Below 560px of height it scrolls away, because it would fill the page
- 2026-12-29 — chat — files and photos can be attached to a message in a chat with an agent and in a channel (button, Ctrl+V, or drop): 10 files, 20 MB each, 50 MB together. The original goes to `attachments/` in the agent's own folder, or in the shared folder for a channel. A small WebP copy of a photo, made in the window, is kept in the database; the chat and the agent see that one. A photo is sent to the service once, with the message it came with.
- 2026-12-29 — town — a bought thing of Beside the house can also be placed anywhere with Layout, as often as wanted. On the map its name starts with `beside-`, because some names (`pine`) are already free decorations. Lamp and Barrel have no second one, because Layout has them for free.
- 2026-12-29 — chat — messages of agents and of the user are shown with Markdown: text styles, headings, quotes, lists, checklists, tables, code with colors, and links. The app has its own small reader (`ui/markdown.ts`, colors in `ui/paint.ts`) and no package for it. Everything goes through `safe`, HTML in a message is shown as text, and pictures from the internet become links. The database keeps the text as it was written. A link shows its full address first and opens only after a yes, only `http` and `https`, checked again in main.
- 2026-12-29 — town — a street leaves the town through the wall only where it reaches the wall with at most 4 cells. A wider stretch runs along the wall and the wall stays closed there.
- 2026-12-29 — browser — every agent can have a browser of its own (`browser` in `agent.json`, off at first), used by the agent and the user. It is a computer beside the chat, in the place of Settings, with a picture of every open tab in one column; a click on a tab opens that page over the whole window. Sign-ins stay until “Clear its browser” or until the agent is deleted. Its icon is a globe, the earth with web lines (2026-12-31).
- 2026-12-29 — browser — **the real browsers of the user are never used**: starting them, opening links in them and reading their folders or sign-ins is refused in every terminal mode, without an Allow card. On Linux with bubblewrap those folders are also empty in Full computer mode.
- 2026-12-29 — browser — for an account the agent asks with a card (`ask_sign_in`), and the user signs in by themselves while the agent can see and press nothing. The app refuses to type into sign-in and card fields.
- 2026-12-29 — browser — a button that may send, post, buy or delete, Enter in such a form, and pages of this computer ask first. Home network addresses are blocked. Downloads wait outside the agent's folder until the user says yes.
- 2026-12-29 — town — the town wall is closed on all four sides. A street that reaches the wall ends there, and nothing is paved outside. This replaces the rule about 4 cells.
- 2026-12-30 — agents — **OpenCode is the second provider** (`src/main/agents/opencode/`): "OpenCode" (free models, no account) and "OpenCode API" (a key). Claude and OpenCode can be connected together, and each agent keeps its own model and thinking. The engine ships with the app as optional packages pinned to one version, outside the asar archive.
- 2026-12-30 — agents — the user's own OpenCode sign-ins, settings and data are never read or used. The engine keeps its data in our own `opencode/` folders (one per agent, beside `workspace/`), and the key never goes into the command line.
- 2026-12-30 — agents — with OpenCode the app runs every command itself, with the same checks and Allow cards as with Claude. Own folder commands work on Linux only; on other systems they are refused, never run unprotected.
- 2026-12-30 — agents — the free OpenCode models make no channel summaries. Models and thinking levels come from the engine, not from a list in our code.
- 2026-12-30 — ui polish — an agent's chat shows what is left of the plan of the AI that agent uses, as small round meters beside its Browser button (`ui/left.ts`), at most four. They change with the agent's model. A channel has none, because its agents can use different AIs. How full the context window is stands in the agent's settings. The numbers come from the provider (`left` in `AgentProvider`). A key, or a provider that gives no numbers, has no meters; we never guess one.
- 2026-12-30 — logo — the logo is a blue house with scribbled white eyes inside a white O on yellow, by Logo Desginer. The vector file is `src/renderer/src/ui/logo.svg`, shown while the town opens and in the README. `build/icon.ico`, `build/icon.icns` and `build/icons/` are for the installers, and `resources/icon.png` is the Linux window icon. Sizes up to 48 px use a simpler drawing with thicker lines, so never make them by shrinking the big one.
- 2026-12-30 — phase 7 — Linux ships as **.deb and AppImage** (replaces "AppImage only"). The .deb is the main one, because it sets up the Chromium sandbox on Ubuntu 24.04 and newer. The first beta is `0.1.0-beta.1`.
- 2026-12-30 — phase 7 — an installed app never runs without the Chromium sandbox: it shows a message and closes when it is started with `--no-sandbox`, which the AppImage starter adds by itself on systems that block user namespaces.
- 2026-12-30 — phase 7 — the installed app offers "Claude Code" (the user's Claude plan) too, by the user's decision. Anthropic's rules for the Agent SDK do not allow this in apps for others without its approval, so settle it before a public release.
- 2026-12-30 — manual — the manual of the app is one list of chapters in `src/shared/manual.ts`, and only agents read it, with `read_manual`. People do not get chapters: the **?** button (Manual), only in the World (changed 2026-12-31), says that any agent can help and shows them all, and a click opens the normal chat, without a help mode. Without an agent the page says that one is needed and how to create it. When a page, button or limit changes, change its chapter in the same work: a test compares the bold button names with the app.
- 2026-12-30 — items — everything the Shop sells is in `src/items/`, the only folder contributors and their agents change. `prices.ts` has names and prices, and the other files the models, which use only the toolkit `village/kit.ts`. ESLint, the tests and `.github/workflows/items-only.yml` hold the border. How to make an item and set its price: `docs/add-3d-items.md`.
- 2026-12-30 — items — an item may be deleted. When saved files are read, an item the app does not know is dropped and the rest stays. A key is never renamed, and the Burn spent on a deleted item is not given back.
- 2026-12-30 — items — a channel has a `style`, its meeting place. The first one (Garden gate) is free and stays; a bought one is chosen in the Settings of the channel. While there is only the free one, the Shop says "Nothing here yet" and channels show no choice.
- 2026-12-30 — phase 7 — the installed `.deb` updates itself from GitHub Releases, by the user's decision. This replaces the "no auto-update" answer of phase 7. It looks once when it opens and only shows a button; downloading, the password and the restart each need the user. `electron-updater` looks, downloads and checks the file; `src/main/update/install.ts` installs it with `pkexec apt-get`, because the package's own installer freezes the window during the password. The AppImage and development runs never look. No token is in the app, and local builds never upload (`--publish never`).
- 2026-12-30 — phase 7 — Linux also ships as **.rpm**, and the `.rpm` and the AppImage update themselves like the `.deb`, by the user's decision (replaces "the AppImage never looks"). `src/main/update/install.ts` installs the `.rpm` with `pkexec` and zypper, dnf or yum. It swaps the AppImage in one step for the new file, under the same name and without a password, and the restart opens that file. rpm runs the old package's remove script after an update, so ours (`build/rpm-after-remove.sh`) only cleans up when the app is really removed. The packages are not signed: `electron-updater` checks the checksum before anything is installed.
- 2026-12-30 — phase 7 — **macOS** is a `.zip` for Apple silicon and one for Intel, made on Linux by `build/mac-on-linux.sh`, because a `.dmg` can only be made on a Mac. The app has only an ad-hoc signature, without which Apple silicon starts nothing, so a Mac warns at the first start. The engines keep the signatures of their makers. It does not update itself: that needs a paid Apple Developer account.
- 2026-12-31 — town — the Shop sells **agent designs** under Agents: a look and its house, bought together as one item (Gardener, Baker, Astronaut). The five first looks are free (`freeKinds`). A bought design is chosen under Appearance or in Create New Agent, for as many agents as wanted. The model is in `src/items/agent-design.ts`. When a design is deleted from the app, its agents get the first free look and the Burn does not come back.
- 2026-12-31 — town — **"Beside the house" is gone**, by the user's decision: nothing can be chosen to stand beside an agent's house any more, and `beside` in an old `agent.json` is ignored. This replaces the decisions about it of 2026-12-29. The five free houses keep the big tool that belongs to their look. The Shop has three categories: Agents, Decorations and Channel style. The things sold there before are Decorations now and stay bought, without Lamp and Barrel, which Layout has for free. On a saved map nine of them keep their old names that start with `beside-` (`placeOf` in `src/shared/shop.ts`), because `pine` is also a free decoration. New ones use their key.
- 2026-12-31 — town — the Shop sells **street styles** under Decorations, beside the things, by the user's decision. The six first streets are free (`freeStreets`). A bought one shows up in Layout under Streets, and main refuses a map with a street that was not bought. The patterns are in `src/items/street-style.ts`. When a style is deleted from the app, its streets become Sand brick.
- 2026-12-31 — town — every category of the Shop has two parts, **Purchased** and **Unpurchased**, that fold with a click on their heading, by the user's decision. What is free counts as purchased. Purchased starts folded, unless everything is purchased, and opens after a purchase, so the new thing is seen. There is no explaining text under the preview: the preview fills the height of the window, and only the button for a purchased thing stands below it
- 2026-12-31 — phase 8 — **Speech To Text** in agent and channel chats, by the user's decision, with TinyASR from Telegram (Apache-2.0) and its live words. The engine and the pause finder (Silero VAD, MIT) are in `resources/speech/`. The English pack is downloaded after a click from a fixed revision, and its size and checksum are checked (`src/main/speech/pack.ts`). The engine runs in a worker thread that exists only while the user speaks. The sound is never saved. Speaking never sends a message by itself. **Ctrl + D** held down records in the open chat and letting go stops it, by the user's decision; `Enter` right after that sends as soon as the last words are there. The agent gets only the text, and its system prompt says so, so it does not answer that it cannot hear. The window before the download has three short lines and a card that names **TinyASR by Telegram**, no paragraphs.
- 2026-12-31 — security — the app's own page may use the **microphone**, only sound, only in its main frame and only between `speech:start` and `speech:stop` (`src/main/speech/allowed.ts`). Main ends it after 20 seconds without sound data. Camera, location and all others stay blocked, and the pages in the browser of an agent get nothing.
- 2026-12-31 — phase 9 — agents look things up with a light **web search**, by the user's decision, because a browser costs many more tokens. `search_web` and `read_web_page` (`src/main/agents/web.ts`) are our own tools, so they work the same with every provider. They ask Exa's hosted service without a key, which has a free limit that Exa does not publish. Exa reads the pages, so nothing is fetched from the user's network. They are always on, the browser stays off at first, and the system prompt keeps it for what the user wants opened or shown, clicks, sign-ins and pages that cannot be read otherwise.
- 2026-12-31 — phase 9 — search and browser are **two separate sets of tools**, by the user's decision, because agents still opened the browser for the weather. The browser tools are locked in every turn until `start_browser` is called with a reason and the exact words of the newest message that ask for it, which the app checks. The only other way in is a failed `search_web` or `read_web_page` in the same turn. An earlier wish or a page that is still open does not count.
- 2026-12-31 — ui polish — App Settings > Agents and General show only the boxes and their names, by the user's decision, because it had too much text. General is one card with a list on the right of each name. What thinking costs and what the picture qualities do is said in the Manual, and what a model is good at in the model list of a chat.
- 2026-12-31 — ui polish — **Usage and limits** is one line graph with the tokens of each day, for **7 days**, **1 month** (30 days) or **2 months** (60 days), by the user's decision. It replaces the numbers for today and this month. The total of the chosen time is above it, one day is read by pointing or with the arrow keys, and the explanations are in the Manual (`ui/graph.ts`). At the bottom, a short **How we calculate the cost** says that it is an estimate, and who pays: nothing extra with a plan or a free model, the provider with an API key.
- 2026-12-31 — ui polish — **AI Provider** shows one short line for each provider, by the user's decision. Pointing at the **!** next to the name tells what you need, what you pay and which models it has, in the same rows for every provider (`WayInfo`). The warning about private things with the free models stays visible.
- 2026-12-31 — ui polish — messages of agents have no bubble, by the user's decision: plain text in one column of at most 860 pixels, with more space, and light tables. Only the user's messages have a bubble. While an agent works, the chat says **Working** with what it does now, up to three things it did before (`deeds` in `Live`, never saved) and the running command in full. Commands that ran one after another share one **Terminal** box with **Done** or **Failed**; of more than five, the last four are shown and the others are folded.
- 2026-12-31 — layout — **Ready layouts** in the Layout mode shows six finished towns with a picture (`world/layouts.ts`, `ui/layouts.ts`), each with 100 houses and room for 12 channels, by the user's wish. It replaces the **Starter map** button; that map is now the first of the six. The other five have all their streets from the start (`own`), and use only free streets and decorations. Choosing one swaps the whole map, so everything can be edited after it and **Undo** brings the old map back.
- 2027-01-01 — ui polish — an agent can have a photo of the user's choice (at the top of its Settings), by the user's wish, because the drawn faces look too much alike in Messages. It replaces the face wherever the app shows who an agent is; the town, the house and the page Appearance keep the look. The photo is cut to a square of 256 pixels, saved in the database (`photos`) and never sent to an AI. Channels have no photo, also by the user's decision. In Settings it is one picture in the center without text, by the user's wish: a click chooses a photo and a small cross removes it. House number and state are no longer on that page.
- 2027-01-01 — names — the user sees **Chats** (was Messages), **Groups** (was Channels) and **Sections** (was groups of the chat list), by the user's wish, because these words are simpler. The code, the database, `settings.json` and older lines here keep `messages`, `channel` and `groups`. A group has the icon of three robots (`channel`), chosen by the user from six pictures, a section has a folder (`section`), and Walk there has the player. The agents learn the old name only from the Manual.
- 2027-01-01 — ui polish — a click on an agent and a click on its house show the same two buttons in the World: **Talk** and **Go in**, by the user's wish, because there were too many. The house shows its design and the agent its photo or face. A group has **Talk** and **Call all**. Settings is in the chat, Delete is in Settings, and walking there is a right click.
- 2027-01-01 — ui polish — an agent has five statuses, by the user's wish: **Resting** (beige), **Waiting** (yellow), **Working** (green), **Needs you** (purple) and **Could not answer** (red). On the way and Talking are gone, because free agents only stroll around and the words looked like AI work. The town moves them as before.
- 2027-01-01 — town — **one purchase of a decoration is one piece**, by the user's wish, because unlimited use was too cheap and can make the town slow. This replaces "as often as wanted" of 2026-12-29 for decorations. `pieces` in `burn.json` counts them; erasing gives the piece back. Agent designs and streets are still bought once and used everywhere, at three times the old price (900 to 1500, and 150 to 750). What stood in a town before the change is counted as owned.
- 2027-01-01 — town — the town holds 300 decorations from the Shop and 1,500 free ones (`decorLimits`), measured in `docs/perf.md`. Main refuses a map with more from the Shop; the free limit is only in Layout, because the town plants lamps and flowers by itself when agents move in. A town that had more before the change keeps them.
- 2027-01-01 — town — My house has no Tasks and no Skills any more, and **Study** is called **Notes**, by the user's wish. Shared skills are changed from the skills page of any agent, with **Change shared skills**. The owner's old tasks stay in `me.json`, but nothing shows them. Agent houses keep their Tasks and Skills.
- 2027-01-01 — ui polish — in Layout, a decoration from the Shop shows the number of pieces left as a badge in its top right corner, by the user's wish, instead of a line like "None left". 0 is shown too, in a calm color. The words stay on hover and for screen readers.
- 2027-01-01 — ui polish — the line under the message box says only "Press Ctrl + D to talk", by the user's wish. Enter, Shift + Enter and who answers in a group are in the Manual. The notes while an agent works, while the microphone is on and for an empty group stay.
- 2027-01-01 — ui polish — inside a house, **Leave** is in the bottom right corner, in line with the gear and **?**, by the user's wish. Next to an open browser window it moves to the left of it.
- 2027-01-01 — shop — six main characters are sold on a page of their own, **Your character**, and not in the Shop, by the user's wish. Three dots on **Find me** open **Change character**, which leads there. They are Forest ranger, Ninja, Inventor, Pirate captain, Knight and Fox kid, bought once, 1000 to 1400 Burn (the user wants them to start at 1000). The Explorer stays free. The choice is saved as `hero` in `me.json`, the main process refuses one that was not bought, and one that is gone from the app becomes the Explorer. Models are in `src/items/main-character.ts`.
- 2027-01-01 — town — in Layout, a house or group may be put on streets and decorations, by the user's wish: what is under it is removed (`buildAt`), in the same Undo step, and bought pieces count as left again. The squares are orange before. Only other buildings and the edge stop it (`landing`). Places the app finds by itself still keep off the streets (`fits`).
- 2027-01-01 — ui polish — Layout shows whose house it is under the mouse, on a click and while you move it. **Delete agent** and **Delete group** are gone from Layout, by the user's wish: they are only in Settings.
- 2027-01-01 — ui polish — chats never scroll sideways, by the user's wish: code, terminal output and tables wrap to the width. Copy still gives the original lines.
- 2027-01-02 — town — **everything on the map has a number**, by the user's wish, so that nobody can fill the town without end and Burn is a quiet goal. The 10 simple decorations and the 6 first streets start with a base amount and are bought in packs (`src/shared/supplies.ts`). The base covers every Ready layout with 100 houses and all groups; a test checks it. One purchase of a street style is 200 squares and it can be bought again. This replaces "bought once and used everywhere" for streets. `more` in `burn.json` counts the packs by the name on the map, because `pine` is also the key of the Star pine. Main refuses a map that uses more than there is, and the town lays no street, lamp or flower of its own beyond that. A town that had more before the change keeps it.
- 2027-01-02 — shop — every category of the Shop is **one list** without headings, by the user's wish: what the user has comes first, then what is for sale with its price. This replaces Purchased and Unpurchased of 2026-12-31. The number left is a badge in the corner of the picture, the same as in Layout; agent designs and group styles, which have no number, show ✓.
- 2027-01-02 — town — the start amounts cover **a town with 10 agent houses and 2 groups**, by the user's wish, rounded up to the next ten. This replaces the base for 100 houses. A test works the numbers out again from all six layouts, so `supplies.ts` has to follow when a layout changes. `layoutFor` cuts a Ready layout down to the streets and decorations of the houses in use, at least the first 10, and never beyond the stock; `layouts[...].make()` is still the whole town with 100 houses. The starter town has trees only near its first 10 houses. `grow` lays only the street it joins: without enough squares the house stays without a street, the app says so, and buying a pack brings it. A starter town saved with the old trees loses `auto`, so it keeps them.
- 2027-01-02 — layout — Decorate shows **everything the user has in one list**, by the user's wish, without the tabs Simple and From the Shop. The help is one short line for each tool, the status says only Saved or what is wrong, and Save to file, Open a file and Clear all are behind More.
- 2027-01-02 — shop — Your character shows **one large character that turns when dragged**, by the user's wish for more detail, with one button for it, and small tiles to choose from beside it. The large one is drawn live by the same renderer as the small pictures.
- 2027-01-02 — style — mouths, brows, cheeks and eyes are **laid on the curve of the face** (`village/face.ts`), by the user's wish after a mouth stood out from the side. Main characters also have colored eyes, fingers and their own mouth; agents keep simple eyes.
- 2027-01-02 — style — items are **held tilted and turned in the fist** (`hold` in `village/dress.ts`), by the user's wish, not upright with the flat side to the front. Small pictures start from the same resting arms.
- 2027-01-02 — shop — **prices are two to three times higher**, by the user's wish, because everything was too cheap for a quiet goal: main characters 3000 to 4200, agent designs 1800 to 3000, decorations 100 to 1000. The Ninja costs the most and the Pirate captain comes second. Shop streets and packs keep their price, because they are paid for again and again. The start gift is 100 Burn, and an answer still brings 5. This replaces the prices of 2026-12-29 and 2027-01-01. What was bought before stays.
