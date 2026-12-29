# Phase 8 — Agents use the terminal

**Goal:** agents can run terminal commands and really code, the way OpenBot agents do:
install packages, run tests, start a dev server, use git. The user chooses per agent how
far it may reach, and anything hard to undo asks first with an Allow / Deny card.

Prerequisite: Phases 4–6 done. Phase 7 (release) is skipped for now; this phase does not
depend on it.

This phase **replaces** the Phase 4 rule "no shell, no web" (Decisions log, 2026-12-28).
Web pages stay out: the browser is a later phase (Phase 9). Do not add `WebFetch` or
`WebSearch` here.

How OpenBot does it (what this phase copies):
- Agents have **full local computer, file, command and network access**, as the user asked.
- They act on reversible steps without asking, and **confirm first** before anything
  hard to undo or outward-facing: deleting others' data, pushing, publishing, paying,
  sending messages to people.
- Long jobs run detached with a log file and are checked later; they never block a work
  spot.
- Secrets are never printed, logged or put in chat.

What already exists:
- `src/main/agents/claude/index.ts`: `tools` = Read/Write/Edit/Glob/Grep only, `actOf()`
  turns a tool call into an `Act`, and `guards()` (hooks + `canUseTool`) runs our check
  before every call. A tool with no `Act` is refused today.
- `src/main/agents/permissions.ts`: `judge()` is the only judge (own folder + shared,
  skill folders read-only, "ask" before changing a user's file).
- `src/main/agents/runner.ts`: `maxSteps = 40` for every agent; chain money cap
  (`maxBudgetUsd`) from Phase 5.
- Allow once / Deny cards and the Stop button from Phase 4.

## 0. Grill round

Ask these with the `grilling` skill, wait for answers, log them in CLAUDE.md.

1. **Terminal modes per agent** — a setting "Terminal" with three choices:
   - **Off**: as today.
   - **Own folders**: commands run inside Claude's sandbox (bubblewrap on Linux). The
     agent can write only in its workspace and `shared/`, and read only those plus the
     folders the user adds (question 3).
   - **Full computer (like OpenBot)**: no sandbox, the agent can reach everything the
     user can. Risky commands still ask (question 2).
   Recommended: **Full computer** is the default for new agents, to match OpenBot. Existing
   agents start at **Own folders**, so nothing changes behind the user's back. The setting
   shows one plain warning line for Full computer.
2. **What always asks first** (in every mode): `sudo` and other admin commands, deleting
   files outside the agent's own folders or deleting many files at once (`rm -r`),
   `git push`, `git reset --hard`, force pushes, publishing (`npm publish` and similar),
   installing anything system-wide, `curl … | sh`-style piping a download into a shell,
   changing permissions outside its folders, stopping processes it did not start, and
   touching private places (SSH keys, `~/.config`, `~/.claude`, other agents' folders, the
   app's data folder). The card offers **Allow once** and **Deny**. Recommended: yes, and
   no "always allow" button in this phase.
3. **"Folders this agent may see"** — a list per agent, used in Own folders mode. Each
   entry is read-only by default, with a "can change files" tick. Private places from
   question 2 can never be added, even through a parent folder. Recommended: yes.
4. **Where commands start** — always in the agent's `workspace/`. Recommended: yes.
5. **More steps for coding** — the 40-step limit is too low for coding. A per-agent
   "Steps per answer" setting: 40 by default, 100 when the terminal is on, 10–300 allowed.
   The chain money cap still applies. Recommended: yes.
6. **Long jobs** — a command may run at most 10 minutes in the foreground. Dev servers and
   watchers run in the background with their output in a log file inside the workspace.
   Stop, deleting the agent, or quitting the app kills everything the agent started.
   Recommended: yes.
7. **Keys stay out of commands** — the Claude API key (from safeStorage) and other secrets
   in the app's environment must not reach the agent's commands. Recommended: yes; check
   the SDK types for how (`sandbox.credentials`, the env options) before coding, and if a
   mode cannot hide them, say so in the report.
8. **Windows** — Claude's sandbox does not run on Windows. There, **Own folders** is
   unavailable and the choices are Off or Full computer. Claude Code on Windows also needs
   Git for Windows (bash); if it is missing, the setting says so and stays Off.
   Recommended: yes.
9. **What the chat shows** — each command as one folded line ("Ran `npm test`"), with its
   output inside when opened, cut to the last 200 lines. Recommended: yes.
10. **In the town** — while a command runs, the agent sits at the computer in its house
    with a small terminal icon in its bubble. Logic stays in `state/`; `world/` only draws
    it. Recommended: yes.

## 1. Before writing code

- Read the installed SDK types (`node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts`):
  the exact names of the terminal tools (the command tool, reading background output,
  stopping a background command), `sandbox` (`enabled`, `failIfUnavailable`,
  `filesystem.allowRead/denyRead/allowWrite/denyWrite`, `network`, `credentials`),
  `autoAllowBashIfSandboxed`, and what `canUseTool` receives for a command. Do not rely on
  memory; this SDK changes often.
- Check that `bwrap` and `socat` are present (`which bwrap socat`). They are on the
  owner's Linux machine. Inside the AppImage they come from the system, not the app.
- Reuse `guards()`, `judge()`, the Allow cards and the runner. Keep the rule "The town only
  draws".

## 2. Design

- **`src/main/agents/commands.ts`** (new): `risky(command): string | null`, which returns
  the plain reason a command must ask, or null. Plain pattern rules for question 2. It is
  a safety net for honest mistakes, not a sandbox. Unit-test it heavily, including tricky
  forms (`;`, `&&`, `$( )`, quotes, `sudo -E`, `\rm`, absolute paths to `rm`).
- **`actOf()` / `judge()`**: add a `run` act `{ kind: 'run', command }`.
  - Off → refuse with a plain reason.
  - Own folders → allowed when the sandbox is on; `risky()` → ask.
  - Full computer → allowed; `risky()` → ask.
  - Keep refusing file tools outside the reach in Own folders mode. In Full computer mode
    file tools may reach anywhere, but changing a file outside the agent's folders asks.
- **Sandbox options** (Own folders only): `enabled: true`, `failIfUnavailable: true` (no
  sandbox means no commands, never unprotected ones), write = workspace + `shared/`
  (+ ticked folders), read = the same + listed folders, deny-read for the private places.
  Network: allowed, but log the host names only (no content) to the events table.
- **Agent settings** (`agent.json`): `terminal: 'off' | 'own' | 'full'`, `see: {path,
  write}[]`, `steps`. Validate in `src/main/store/checks.ts`. Paths are stored absolute
  and rechecked against the private-places list on every turn.
- **Processes**: track every process an agent starts, by agent id. Kill the whole tree on
  Stop, agent delete and app quit. Use the SDK's own background-command tools if they
  exist; do not build a second job system.
- **Events table**: `command_ran` (agent, start, end, exit code, mode). Never the command
  text's output, and never secrets. Command text is fine in the chat (DB), never in
  `logs/`.
- **IPC**: `agent:update` carries the new settings; `agent:event` gets
  `command_started` / `command_done` for the status and the town.
- **UI** (Frontend Designer's part once the main side exists): the Terminal setting with
  its warning, the folder list with a folder picker, the steps setting, the folded command
  lines in the chat, and the town desk animation.

## 3. Done when

- [x] Off: an agent asked to run `ls` says it cannot use the terminal.
- [x] Own folders: `ls ~/Pictures` is refused by the sandbox; after adding `~/Pictures` to
      "Folders this agent may see" it lists the files but cannot change one.
- [x] Own folders: reading `~/.ssh` is refused even when `~` is in the list.
- [x] Own folders: with `bwrap` hidden from PATH, commands are refused with a plain
      message, never run unprotected.
- [x] Full computer: `ls ~/Pictures` works with no card.
- [x] Every mode: `sudo true`, `rm -rf ~/somewhere`, `git push` and `curl x | sh` show an
      Allow / Deny card; Deny stops it and the agent says so.
- [x] An agent creates a small Node project in its workspace, runs `npm install` and
      `npm test`, and reports the result.
- [x] A dev server started by an agent dies on Stop, on agent delete and on app quit (check
      with `ps`).
- [x] The API key is not visible to an agent's `env` command (or the report says which mode
      cannot hide it).
- [x] Steps per answer and the chain money cap both stop a looping agent.
- [x] `risky()` unit tests pass; all earlier tests pass; `npm run lint`, `npm run build`.
- [x] Real check: about 15 messages on **Haiku** with 1–2 test agents. Everything else uses
      the fake provider.
- [x] The AppImage behaves the same as `npm run dev`.

## 4. Don't

- No `WebFetch`, `WebSearch` or browser (Phase 9).
- No "always allow" for risky commands in this phase.
- Never switch an existing agent to Full computer automatically.
- Never run commands unsandboxed in Own folders mode, even if the sandbox fails.
- Never put command output or secrets in `logs/`.
- Don't loosen Electron security (`contextIsolation`, `sandbox`, `nodeIntegration`).

## 5. Report

Update CLAUDE.md: Status table (add Phase 8), Architecture rules (replace "no shell"
with the three modes), Decisions log (grill answers and the Phase 4 rule change). Then
report in plain words: what works, what was checked on the AppImage, whether keys are hidden
in each mode, what is not checked (Windows, Mac), and how many real messages were used.
