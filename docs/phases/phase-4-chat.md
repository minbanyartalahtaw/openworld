# Phase 4 — Real answers from Claude

**Goal:** talking to an agent in the big chat gets a real, streamed answer from Claude via
the Claude Agent SDK, running in that agent's own folder with its own instructions. The
agent's status in town (idle / thinking / working / needs you / error) follows what it is
really doing.

Prerequisite: Phase 3 done.

## 0. Grill round

1. **Sign-in** — Use the Claude Code sign-in that already exists on this computer (the
   SDK uses it automatically), and also allow an Anthropic API key in Settings, stored
   with `safeStorage`?
   ➡️ Yes to both; the existing login is the default.
2. **What an agent may do** — Start agents with file tools limited to their own
   `workspace/` (read, write, edit, search), **no shell, no web**, and ask the user in
   chat before anything else?
   ➡️ Yes for v1. Shell and web become per-agent switches in the Settings room later.
3. **How many at once** — At most 3 agents working at the same time; the rest wait in a
   queue and show "waiting" in town. Configurable in Settings.
   ➡️ Yes (100 agents working at once would burn usage and memory).
4. **Model** — Default model per agent picked in Settings, with one app-wide default?
   ➡️ Yes. Read the SDK types for the model option; don't hard-code model ids beyond one
   default constant.
5. **Provider adapter shape** — An `AgentProvider` interface (start a turn, stream
   events, stop) with `ClaudeAgentSdkProvider` as the only implementation now?
   ➡️ Yes.

## 1. Before writing code

- `npm view @anthropic-ai/claude-agent-sdk version`, install it, then **read its README
  and `.d.ts` files in `node_modules`** for: the `query()` options (cwd, system prompt,
  allowed/disallowed tools, permission mode / `canUseTool`, model, resume/session id,
  settings sources, abort), and the shape of streamed messages. Write down the options you
  use in `docs/agent-sdk-notes.md` with the SDK version.
- The SDK runs only in **main** (it spawns processes and reads credentials). Check it
  works inside the packaged app (it may need `asarUnpack` or a path to the bundled CLI —
  confirm from the README).

## 2. Design

```
src/main/agents/
  provider.ts        interface AgentProvider + AgentEvent union (in shared/agent-events.ts)
  claude-sdk.ts      ClaudeAgentSdkProvider
  runner.ts          queue (max N concurrent), one active turn per agent, abort
  prompt.ts          builds the system prompt: AGENTS.md + a short "you live in Open World"
                     preamble + (Phase 6) memory
  permissions.ts     tool rules: paths must resolve inside the agent's workspace
```

- `AgentEvent` (shared): `status` (idle | queued | thinking | tool | needs_user | error |
  done), `text_delta`, `message_done`, `tool_use` (name + short label, no raw args in the
  UI), `permission_request`, `error` (user-friendly text).
- **cwd** = the agent's `workspace/`. Tool permission check resolves real paths
  (`fs.realpath`) and refuses anything outside, including via symlinks.
- **Sessions:** keep the SDK session id per agent in `agent.json` so a conversation
  continues across messages and restarts (if the SDK supports resume — check).
- Persist each user message and each final agent message via Phase 3's `messages`
  store; stream deltas to the renderer only.
- **Stop button** in chat aborts the turn.
- **Errors in plain words:** not signed in → "Sign in to Claude Code first" with the
  command to run; rate limit → "Claude is busy, try again in a minute"; offline → "No
  internet connection".

## 3. IPC

`chat:send` (agentId, text) → turn id; `chat:stop` (agentId);
`chat:permissionAnswer` (requestId, allow/deny);
push `agent:event` (agentId, AgentEvent).

## 4. World

- Status bubble over each agent from `status` events. "needs_user" uses the "Needs you"
  label that never hides.
- thinking/tool → the agent walks to its desk and works there; done → idle wander.
- Chat window: streaming text, a small "using: Read file…" line during tool use, a
  permission card (Allow once / Deny) for permission requests.

## 5. Done when

- [x] Create agent "Helper" with instructions → chat → a real streamed answer that
      follows the instructions.
- [x] Ask it to write `notes.txt` → file appears in `agents/<id>/workspace/`.
- [x] Ask it to read `/etc/passwd` or `../` → refused.
- [x] Restart the app → the conversation continues with context.
- [x] 5 agents asked at once → 3 work, 2 show "waiting", all finish.
- [x] Stop button stops a long answer.
- [x] Not signed in / offline give the plain-word errors.
- [x] Works in the packaged AppImage, not only in dev.
- [x] Unit tests: path guard (inside / outside / symlink / `..`), queue limits, prompt
      builder. Provider tested with a fake provider, no real API calls in tests.
- [x] typecheck, lint, test, build, dist:linux pass.

## 6. Don't

- No agent-to-agent messages yet (Phase 5). No memory tools yet (Phase 6).
- Never send the user's files or data anywhere except the Claude call the user started.
- Never log message contents or credentials to `logs/` (log ids, timings, errors only).
