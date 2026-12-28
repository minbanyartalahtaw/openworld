# Phase 6 — Memory, skills and the Library become real

**Goal:** each agent remembers things across conversations (its bookshelf), can use skills
(its star board), and every file agents make shows up in the Library with who made it and
when. The owner's Study notes and shared skills in My house work too.

Prerequisite: Phase 5 done.

## 0. Grill round

1. **Memory format** — One markdown file per memory in `agents/<id>/memory/` with a short
   title line, plus tools `remember(text)`, `recall(query)` and `forget(id)` for the agent?
   ➡️ Yes. Plain files the user can read and edit; simple keyword search first,
   no embeddings in v1.
2. **What goes in the prompt** — Put the agent's 20 most recent/important memories in the
   system prompt, and let it `recall` the rest?
   ➡️ Yes.
3. **Skills** — Skills are folders with a `SKILL.md` (the same format Claude Code uses),
   in `agents/<id>/skills/` (per agent) and `me/skills/` (shared with all agents). Load
   them through the SDK's own skills support if it has one; otherwise list them in the
   prompt and let the agent read them.
   ➡️ Yes — check the SDK types/README for skills support first.
4. **Installing skills** — v1: create a skill by hand in the UI (name + instructions) or
   copy a folder in. No downloading skills from the internet yet?
   ➡️ Yes.
5. **Library source** — The Library lists files in every agent's `workspace/` (watched
   with `fs.watch` / chokidar), newest first, by agent and file type, and opens them with
   the OS default app?
   ➡️ Yes. Samples go away once real files exist.

## 1. Steps

1. `src/main/store/memory.ts` + agent tools `remember` / `recall` / `forget`. Events
   `memory_saved` so the bookshelf glows briefly in town.
2. Bookshelf room: list, search, edit, delete memories (IPC `memory:*`).
3. `src/main/store/skills.ts` + star-board room: list, create, edit, delete, turn on/off
   per agent. Shared skills from My house apply to every agent.
4. `src/main/library.ts`: index of workspace files (path inside workspace, agent id, size,
   type, mtime), kept in SQLite, updated by a file watcher. IPC `library:list`,
   `library:open` (opens via `shell.openPath`, only for indexed files),
   `library:reveal`.
5. Study (My house): owner notes stored in `me/notes/` as markdown.

## 2. Done when

- [ ] Tell an agent "remember I like short answers" → restart → it still knows.
- [ ] Memories visible and editable on the bookshelf; deleting one makes the agent
      forget it.
- [ ] A skill created in the star board changes how the agent works; a shared skill in My
      house applies to all agents.
- [ ] Files an agent writes appear in the Library within a few seconds, with agent and
      date; double click opens them.
- [ ] Library stays fast with 100 agents × 50 files.
- [ ] Unit tests: memory store, recall search, library indexer (temp dirs).
- [ ] typecheck, lint, test, build, dist:linux pass.

## 3. Don't

- No embeddings / vector DB in v1.
- No skill marketplace or downloads.
- `library:open` must only open files that are in the index (never an arbitrary path).
