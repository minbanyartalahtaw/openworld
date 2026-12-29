# Notes on the Claude Agent SDK

Checked with `@anthropic-ai/claude-agent-sdk` **0.3.358** on 2026-12-28. Check these points again
after every update of the package. Only `src/main/agents/claude/` may import it; ESLint enforces that.

## How it works

- The SDK starts a separate program, the "engine" (`claude`, 312 MB on disk). Its package differs per
  system: `claude-agent-sdk-linux-x64`, `claude-agent-sdk-win32-x64` and so on.
- A program cannot be started from inside `app.asar`, so `electron-builder.yml` unpacks it and
  `program()` points to `app.asar.unpacked`.
- Each message starts the engine once and resumes the agent's conversation (`resume`).
- The engine keeps conversations in `~/.claude/projects/<folder>/` and deletes them after 30 days by
  default. Our database is the truth: when a conversation is gone, a new one gets the newest messages.

## Options we use (`claude/index.ts`)

| Option | Why |
|---|---|
| `cwd` | The agent's own `workspace/` |
| `settingSources: []`, `strictMcpConfig`, `skills: []`, `settings` | Nothing from the user's own Claude Code setup reaches an agent |
| `plugins: [{ type: 'local', path }]` | Our own small plugin that keeps the account's email address out (see below) |
| `settingsDelivery: 'initialize'` | Settings do not show on the command line |
| `tools` | Only Read, Write, Edit, Glob and Grep exist, and Bash when the terminal is on |
| `hooks.PreToolUse` with `onFailure: 'block'` | Our check runs before every tool call. Needed because reads inside `cwd` never reach `canUseTool` |
| `canUseTool` | "Allow once / Deny". Checks the path again after the answer |
| `systemPrompt: { type: 'custom', snapshot: false }` | Changed instructions count from the next message on |
| `includePartialMessages` | Text appears while it is written |
| `verbatimPrompts` | What the user types is never read as a command |
| `model`, `effort`, `maxTurns` | The user's choice; the limit on steps |
| `mcpServers: { town: createSdkMcpServer({ alwaysLoad: true }) }` | Our own tools (`turn.tools`), made with `tool()` and a `zod` shape. The model sees `mcp__town__message_agent` |
| `maxBudgetUsd` | What is left of the chain's money. Counts this call only; the result is then `error_max_budget_usd` |
| `persistSession: false` | Work for a channel or another agent leaves no conversation behind |
| `settings.autoCompactEnabled`, `autoCompactWindow` | Long conversations are summed up at about 100,000 tokens. The engine keeps 33,000 free, so the window is 133,000 |
| `sandbox` | Only in Own folders. `failIfUnavailable` and no unsandboxed commands; reads are a list of what is allowed |
| `spawnClaudeCodeProcess` | Hands the key over through a pipe, so commands do not find it in their environment |
| `abortController` | Stop |
| `env` | No `CLAUDE*` variables except sign-in, no statistics or update checks, 4 retries |

## The email address of the account

- With a Claude sign-in, the engine puts a `# userEmail` block in front of the first message. No setting turns it off.
- A plugin can. `resources/privacy-plugin/` has one hook on `prompt.context` that lets only `currentDate` through,
  so blocks that a later engine adds stay out too. The engine must be able to read it, so it lies outside `app.asar`.
- The `init` message lists the plugins that were taken. `withPrivacy()` stops the turn when ours is missing.
- **The engine writes that block into the saved conversation.** Going on with a conversation from before the
  plugin sends the address again. That is why `talk.version` exists: older conversations are not resumed, and
  the agent gets the newest messages of the chat in a new one.
- Free test: point `ANTHROPIC_BASE_URL` at a small service on this computer and `CLAUDE_CONFIG_DIR` at a folder
  with a made-up account, then look for the address in every request. Do this again after every SDK update.

## Good to know

- `total_cost_usd` is an estimate, and with `resume` it **includes the earlier turns**. We save the last total
  and subtract it (`turn.spent`).
- How full a conversation is comes from the usage in `message_start` and `message_delta`. After summing up, a
  `compact_boundary` message gives the new size (`compact_metadata.post_tokens`).
- Summing up is a paid call: about $0.12 for 121,000 tokens with Haiku in our check.
- `zod` is a devDependency: it is bundled into main.
- `supportedModels()` and `accountInfo()` are free and send no message. The first call from the
  AppImage takes about 1 s, later ones less than 0.1 s.
- The names of models differ between sign-in types, so `title()` makes them the same.
- After Stop, the engine **forgets the answer it was writing**. `prompt.ts` tells it with the next message.
- After an error result, `query()` also throws. `trouble.ts` turns both into plain words.
- Offline shows as `api_retry` messages with `error_status: null`. We stop at the third one instead of waiting longer.
- Checked with the real engine: `/etc/passwd`, `../`, a link to a file outside, and searching in a
  linked folder are all refused. `**` patterns do not follow linked folders.

## The terminal

- A background command lives as long as the engine. After an answer the engine stays open while `background_tasks_changed`
  lists a command, and a new message meanwhile goes on in a copy of the conversation (`forkSession`).
- Closing the engine does not end what a command moved away with `setsid`. `processes.ts` finds it by its mark.
- In the sandbox the engine puts empty read-only files such as `.bashrc` into the current folder. `tidy()` removes them.
  `git add .` fails on them, so agents keep each project in a folder of its own.
- A program outside `/usr` and similar, such as node from nvm, must be in the list of readable folders (`toolsIn()`).

## Adding another service (Codex, Hermes, Pi, …)

1. Make `src/main/agents/<name>/` with a class that implements `AgentProvider` (`provider.ts`).
2. It must call `check` before every file action, `ask` when the check says so, and `started`/`done` around it.
3. It must offer `turn.tools` to the model in its own form, and report `cost` and `fill` steps. Without `cost`
   the money limit cannot work; without `fill` the chat cannot show how much of the conversation is left.
4. Honor `turn.keep` (go on with the conversation, or a one-time turn) and name its cheapest model as `small`.
5. Add it to the list in `src/main/index.ts`, and its package to the ESLint rule.

The chat, queue, permissions, settings and town need no change: models and thinking levels come from the provider.
