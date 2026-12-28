# Phase 3 — Agents, channels and notes saved on disk

**Goal:** everything the user creates is saved in the user's data folder by the main
process, in the layout from `CLAUDE.md` → Local data. The renderer never touches the disk;
it talks to main through typed IPC. Agent folders are real folders the user can open.

Prerequisite: Phase 2 done (the `TownStore` seam exists).

## 0. Grill round

1. **Split of storage** — Agent folders as plain files (`agent.json`, `AGENTS.md`,
   `memory/`, `skills/`, `workspace/`), map/settings as JSON, and chats + channels +
   event log in SQLite (`better-sqlite3`)?
   ➡️ Yes. Files the user or an agent might read stay files; things that grow and get
   queried go in SQLite.
2. **Agent id** — Agent folders named by a stable random id (e.g. `a_` + 10 base32 chars),
   never by name, so renaming never moves folders?
   ➡️ Yes.
3. **Delete** — Deleting an agent moves its folder to `trash/<id>-<timestamp>/` (kept 30
   days, emptied on startup) instead of deleting at once, so the 15 s Undo and accidents
   are safe?
   ➡️ Yes.
4. **Import from the prototype** — Offer a one-time "Import from browser save" that reads
   Phase 2's localStorage snapshot into the new storage on first start, then clears it?
   ➡️ Yes, automatic on first start, with a log line.
5. **Open folder** — Add "Open agent folder" in the agent's Settings room (opens the OS
   file manager via `shell.openPath`)?
   ➡️ Yes.

## 1. Main process modules

```
src/main/store/
  paths.ts        all paths under userData (extend Phase 1's paths.ts)
  agents.ts       list/create/update/delete/restore agents (files)
  town.ts         town.json (layout, time, owner color) — atomic writes
  me.ts           owner's Study notes, skills, tasks
  db.ts           opens openworld.sqlite, runs migrations, WAL mode
  channels.ts     channels + members (SQLite)
  messages.ts     chat messages for agents and channels (SQLite)
  migrations/     numbered .sql files, applied in order, tracked in a table
```

- **Atomic writes** for every JSON/MD file: write `file.tmp`, fsync, rename.
- **Validation:** every IPC payload is checked in main (hand-written guards or `zod` —
  decide in the grill round if you want a dependency). Names: trimmed, 1–40 chars,
  unique case-insensitively. Instructions: up to ~20 kB.
- **Path safety:** main builds every path from ids it generated. Never join a path from
  a renderer string. Reject ids that don't match the id pattern.
- **better-sqlite3** is a native module: add `@electron/rebuild` (or electron-builder's
  `install-app-deps` / `npmRebuild`) so it matches Electron's Node ABI; check it works in
  `npm run dev` **and** in the packaged AppImage. Mark it `asarUnpack`.
- Schema (first migration), adjust after the grill round:
  - `channels(id, name, about, color, lead_agent_id, created_at, updated_at)`
  - `channel_members(channel_id, agent_id, PRIMARY KEY(channel_id, agent_id))`
  - `messages(id, thread_kind 'agent'|'channel', thread_id, author_kind 'user'|'agent',
    author_id, text, created_at)` + index on `(thread_kind, thread_id, created_at)`
  - `events(id, agent_id, kind, data_json, created_at)` — Phase 4–5 activity log.
  - Deleting an agent removes it from `channel_members`; if it was lead, lead = null.

## 2. IPC

Add to `src/shared/ipc.ts` (names are suggestions):
`town:load`, `town:save`, `agents:list`, `agents:create`, `agents:update`,
`agents:delete`, `agents:restore`, `agents:openFolder`, `me:load`, `me:save`,
`channels:list`, `channels:create`, `channels:update`, `channels:delete`,
`messages:list` (paged, newest last), `messages:add`.
Main → renderer push: `agents:changed`, `channels:changed` (via `webContents.send`,
exposed in preload as `on(event, cb)` returning an unsubscribe function).

Renderer: `ipcTownStore` implements `TownStore` + small clients for agents/channels/
messages. Remove `localTownStore` after the import step works.

## 3. Done when

- [ ] Create an agent in the app → `userData/agents/<id>/` exists with `agent.json`,
      `AGENTS.md` (the typed instructions), empty `memory/`, `skills/`, `workspace/`.
- [ ] Rename / recolor / edit instructions → files update; folder name stays.
- [ ] Delete → folder moves to `trash/`; Undo within 15 s brings it back exactly.
- [ ] Channels and chat messages survive restart (SQLite). Chat keeps full history
      (the 200-message limit was a browser limit — page older messages instead).
- [ ] Layout, time of day, owner notes/skills/tasks survive restart.
- [ ] Old browser save imports once on first start.
- [ ] Killing the app mid-save (`kill -9`) never leaves a broken JSON file.
- [ ] Packaged AppImage: SQLite works (native module loads).
- [ ] Unit tests for: id/name validation, atomic write, migrations from empty DB,
      delete→restore round trip (use a temp dir, not real userData).
- [ ] typecheck, lint, test, build, dist:linux pass.

## 4. Don't

- No AI yet. No reading agent `workspace/` for the Library yet (Phase 6).
- Don't expose any "read/write arbitrary path" IPC.
- Don't store secrets anywhere.
