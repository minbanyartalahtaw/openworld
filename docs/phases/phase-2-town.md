# Phase 2 — Move the prototype town into the app

**Goal:** the app shows the real town from the prototype: My house, Library, walking,
Layout mode, time of day, Create New Agent, channels, big chat. Same look and controls as
`/home/dumark/workspace/electron/openworld-prototypes/village-style/dist/index.html`. Data is still sample/browser-only, but every read/write
already goes through one **storage interface** so Phase 3 can swap it for disk without
touching the game.

Prerequisite: Phase 1 done.

## 0. Grill round

1. **Port style** — Copy `/home/dumark/workspace/electron/openworld-prototypes/village-style/src/*` into `src/renderer/src/`, split into
   `world/` (three.js) and `ui/` (DOM), keeping file contents as close to the prototype as
   possible in this phase (move first, clean up later)?
   ➡️ Yes. A faithful move makes bugs easy to compare against the prototype.
2. **Storage seam** — Replace the two direct `localStorage` uses (`plan.ts`, `town.ts`,
   both via a `shelf` key) with a `TownStore` interface whose Phase 2 implementation still
   uses `localStorage`?
   ➡️ Yes. Phase 3 then only writes a new implementation.
3. **Sample content** — Keep the prototype's "Show samples" in the Library and sample
   agent lines in chat, clearly marked "Sample", until Phase 4 gives real answers?
   ➡️ Yes.
4. **Freeze the prototype** — From now on, UI changes happen in `src/renderer`, not in
   `/home/dumark/workspace/electron/openworld-prototypes/village-style/`. Tell Frontend Designer the app is the new place to work?
   ➡️ Yes (the coordinator passes this on).
5. **Style pack seam** — Move colors, materials and building shapes behind a
   `StylePack` object (one default pack, "Village") in this phase, or later?
   ➡️ In this phase, but only as a thin wrapper around `tokens.ts`, `materials.ts`,
   `buildings.ts`, `people.ts`, `props.ts`. No second pack yet.

## 1. Map of prototype files → app

Read `/home/dumark/workspace/electron/openworld-prototypes/village-style/README.md` first; it lists what each file does.

| Prototype | App | Notes |
|---|---|---|
| `main.ts` | `renderer/src/main.ts` | merge with Phase 1's boot (keep HUD dev-only) |
| `game.ts`, `walk.ts`, `many.ts`, `stages.ts` | `world/` | camera, input, walking, crowds |
| `village.ts`, `plan.ts`, `design.ts` | `world/` | map, streets, layout tools |
| `time.ts` | `world/time.ts` | time of day |
| `shapes.ts`, `buildings.ts`, `people.ts`, `props.ts`, `materials.ts`, `tokens.ts` | `world/style/village/` | the default style pack |
| `rooms.ts` | `world/rooms.ts` | building interiors |
| `town.ts`, `files.ts` | `renderer/src/state/` | town state (agents, channels, notes) |
| `ui.ts`, `planner.ts`, `icons.ts`, `style.css` | `ui/` | split `ui.ts` (800 lines) by panel: agents, channels, chat, library, house rooms, layout, time button |

Fonts: install the same `@fontsource` packages as the prototype.

## 2. Steps

1. Copy files per the table. Fix imports. Get `npm run typecheck` green with the
   stricter Phase 1 tsconfig (the prototype was strict too, but check
   `exactOptionalPropertyTypes`).
2. Create `renderer/src/state/store.ts`:
   ```ts
   export interface TownStore {
     load(): Promise<TownSnapshot | null>
     save(snapshot: TownSnapshot): Promise<void>
   }
   ```
   `TownSnapshot` = everything the prototype persists today (plan, residents, channels,
   mine, library flag, clock). Put the type in `src/shared/town.ts` (Phase 3 needs it in
   main). Implementation `localTownStore` = current `localStorage` logic. Debounce saves
   (e.g. 500 ms) instead of saving on every change.
3. Make `load()` async-safe: the town renders after load resolves (show a short
   "Opening town…" state, not a blank screen).
4. Style pack: `world/style/types.ts` with a `StylePack` interface (colors, materials,
   `makeHouse(look)`, `makePerson(look)`, props). `village` pack implements it.
   World code asks the pack, never imports `village/*` directly.
5. Performance pass (measure first, in the Electron window):
   - Render on demand: stop the loop when nothing moves and no input for ~1 s; wake on
     input, agent movement, time change.
   - Keep Phase 1's pause-when-hidden.
   - Merge static geometry (streets, fences, trees) per chunk; instanced meshes for
     repeated props.
   - Shadows: one directional shadow map, sized for the view, updated only when the
     camera moves.
6. Add a dev-only "100 agents" button (the prototype has presets) to test load.

## 3. Done when

- [ ] Side by side with `/home/dumark/workspace/electron/openworld-prototypes/village-style/dist/index.html`, the app looks and behaves the
      same: start (empty town, My house, Library), WASD, right-click walk, left-drag map,
      Find me / Space, single click marks, double click enters, house rooms, Create New
      Agent, delete + 15 s Undo, channels + Call everyone, big chat (Enter/Shift+Enter),
      Library with samples, Layout mode (Clear all, tray, R, Place all, Undo, First map),
      time button (4 times, Midnight clear).
- [ ] Data survives an app restart (still via localStorage inside Electron).
- [ ] No direct `localStorage` use outside `localTownStore`.
- [ ] World code imports no style pack file directly.
- [ ] With 100 agents in the packaged Linux app: record fps (idle, walking, Midnight) and
      memory (Task Manager / `process.getProcessMemoryInfo`) in `docs/perf.md`. Target
      ≥ 50 fps idle at 1080p on this laptop; if lower, list the worst offenders.
- [ ] Idle town with nothing moving uses near-zero GPU (render on demand works).
- [ ] typecheck, lint, test, build pass. Add unit tests for pure logic you touched
      (e.g. free-lot finder, name uniqueness, plan serialization round-trip).

## 4. Don't

- No disk storage, no IPC beyond `app:info` (Phase 3).
- No AI (Phase 4). Agents still don't answer.
- Don't redesign UI while porting. Note ideas in `docs/ideas.md` instead.
- Don't edit `/home/dumark/workspace/electron/openworld-prototypes/village-style/`.
