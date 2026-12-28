> **Superseded (2026-12-28):** `CLAUDE.md` and `docs/phases/` are now the source of truth. This file is the first draft, kept for history.

# Open World: spec v0.1 (2026-12-27)

A desktop app with the same idea as OpenBot: local AI agents, each with its own memory,
skills and folder, that you can chat with. The difference is that they live in a **3D town
you walk around with WASD**, and you can see what each agent is doing.

Status: draft. The name ("Open World") is a working title until the owner picks one.

## Decisions

| Topic | Decision |
|---|---|
| Platforms | Windows (NSIS `.exe`) and Linux (`AppImage`, `.deb`, `.rpm`) now. macOS (`.dmg`) later, signing not needed yet. No Android. |
| Shell | Electron + Vite + React + TypeScript (strict). Packaged with electron-builder. |
| World renderer | **three.js** (not PixiJS). See "2D vs 3D". |
| Camera v1 | Fixed isometric-style camera that follows the player, so it plays like 2D/2.5D. |
| Controls v1 | WASD only. Mouse click-to-move later. |
| Data | 100% local on the user's machine. No server, no account. |
| AI backend | Claude Code via the Claude Agent SDK, behind a provider adapter so others (Codex, local models) can be added. |
| Styles | Modular "world style packs". Swapping a style never touches agent or game logic. |
| Gamification (XP, achievements, weather…) | Later, not v1. |

## 2D vs 3D

Starting in 2D (PixiJS) and moving to 3D later is close to a rewrite of everything the
player sees: the renderer, the art, the maps, collision and the camera. Only the game
logic and data survive. Since the target is a 3D world, start on **three.js** and keep the
v1 look simple:

- Fixed angled camera and low-poly or flat-shaded boxes: as easy to build as 2D, and it
  already *is* 3D, so going full 3D later only means a free camera and better models.
- Performance in Electron: a small town with ~10–30 agents is light for three.js.
  Rules: reuse geometry and materials (instancing), cap pixel ratio at 2, keep shadows
  off or baked in v1, and **stop rendering when the window is hidden or minimized**.

PixiJS would only win for a pure pixel-art 2D game, which isn't the goal here.

## Architecture

```
Electron main process (Node)          Renderer process (Chromium)
 ├─ agent-runtime/  Claude Agent SDK   ├─ ui/      React panels (chat, agent info)
 ├─ store/          files + SQLite     ├─ world/   three.js scene, WASD, camera
 ├─ providers/      claude, (later…)   ├─ styles/  style packs (models, textures, map)
 └─ ipc/            typed bridge  <──> └─ state/   world state from agent events
```

- **Main process** owns everything with power: files, the AI SDK, keys. The renderer
  only gets a typed IPC bridge (`contextIsolation` on, `nodeIntegration` off).
- **Agent events** (idle, thinking, using tool X, messaging agent Y, done, error) stream
  from main to renderer. The world turns events into animations: "messaging Y" means
  the agent walks to Y's house.
- **World logic is separate from the look.** The world state says "agent A is at the
  desk, working"; the active style pack decides what that looks like.

### Style packs (modular)

A style pack is a folder: `manifest.json`, the town map (JSON), models (glTF) and
textures, plus the mapping from states ("working", "walking", "talking") to animations.
v1 ships one pack ("Basic Town", simple shapes). Adding a style means adding a folder.

## Local data

All under Electron's per-user data folder (`app.getPath("userData")`):

```
agents/<agent-id>/
  profile.json      name, description, model, avatar/house position
  AGENTS.md         the agent's standing instructions
  memory/           its own memories
  skills/           its own skills
  workspace/        its own working folder
db.sqlite           chats, tasks, event log (better-sqlite3)
settings.json
```

**What "offline" means here:** the app and all data are local with no server of ours.
Talking to Claude still goes over the internet to Anthropic using the user's own Claude
Code sign-in or API key. Fully offline AI would need a local-model provider (e.g.
Ollama) later.

API keys are stored with Electron `safeStorage` (OS keychain), never in plain files.

## v1 (smallest thing worth having)

1. App opens to one small town map. You walk with WASD.
2. Each agent has a house and a desk. Agents are shown as simple characters with a
   name tag and a status bubble (idle / thinking / working / error).
3. Create, edit and delete agents (name, description, instructions).
4. Walk up to an agent and press **E** (or click it) to open a panel: chat, current
   task, memory, skills, settings. "Almost everything OpenBot shows" grows here.
5. Chat goes through the Claude Agent SDK, running in the agent's own folder.
6. Agent-to-agent messages: the sender **walks** to the receiver, then the reply walks back.
7. Builds: Windows `.exe`, Linux `AppImage` / `.deb` / `.rpm`.

**Not in v1:** mouse movement, XP/levels/achievements, day/night, weather, sound, town
building, macOS build, other AI providers, routines/schedules.

## Milestones

| # | Milestone | Done when |
|---|---|---|
| M0 | Project skeleton | Electron + Vite + React + TS opens a window, lint and build pass, packages for Linux and Windows. |
| M1 | Walkable town | three.js scene, ground, a few houses, WASD player, following camera, 60 fps, pauses when hidden. |
| M2 | Local agents | Agent folders + SQLite, create/edit/delete from the UI, agents appear at their houses. |
| M3 | Talk to agents | Press E near an agent → chat panel, replies via Claude Agent SDK, status bubbles live. |
| M4 | Agents walk | Agent-to-agent messages animate as walking; memory and skills visible in the panel. |
| M5 | Release builds | AppImage, deb, rpm, Windows installer built and smoke-tested. |

## Open questions

- Final name (Logo Desginer needs it for the logo and app icon).
- Claude sign-in: reuse the user's existing Claude Code login, an API key, or both?
- Is the town map fixed, or do new agents get a new house automatically?
