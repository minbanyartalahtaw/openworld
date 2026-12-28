# Phase 5 — Agents talk to each other, channels work, agents walk

**Goal:** an agent can message another agent, and you see it walk over to deliver it and
walk back with the answer. Channels become real team chats: a message to a channel goes to
its **lead**, the lead hands parts to members, members walk to the meeting circle, and
their replies appear in the channel chat. All of it must stay cheap: no agent waits while
holding a work spot, no member answers unless asked, and every chain has a hard limit.

Prerequisite: Phase 4 done.

Why it is shaped like this: it follows how OpenBot passes work between agents (send, end
the turn, be woken by the reply; only the lead or an assigned member works; old channel
history goes in as a summary). The first plan had an agent wait inside its tool for the
reply while holding one of the work spots, which freezes the app when all spots wait on
each other, and had every member answer when a channel has no lead. Both are gone.

## 0. Grill round

Ask these with the `grilling` skill, wait for answers, log them in CLAUDE.md.

1. **Messages are a tool the app owns** — `message_agent(to, text)` is defined once in our
   own code (`src/main/agents/tools.ts`, our own types). Each provider only turns it into
   its own form (for Claude: an in-process MCP server). The app delivers the message, so a
   future Codex agent and a Claude agent can message each other.
   ➡️ Yes. No Claude SDK types outside `src/main/agents/claude/` (the ESLint rule stays).
2. **Send, finish, be woken** — `message_agent` returns at once with "Sent to B. Their
   reply will come to you as a new message." A's turn ends normally and frees its spot. B
   gets a turn when a spot is free. When B finishes, its answer is delivered to A as a new
   message ("Reply from B: …"), which starts a new turn for A. Nobody ever waits inside a
   tool.
   ➡️ Yes. This is what keeps 3 spots from all waiting on each other.
3. **What B sees** — only A's text, marked as from A, plus the chain note ("from A,
   started by you in your chat with A"). Never A's chat history, memory or files. The tool
   description tells A to write a message that stands alone.
   ➡️ Yes.
4. **Loop guard** — per chain (everything that started from one user message): at most
   **4 hops**, at most **10 minutes**, an agent can't message itself, and **never hand
   work straight back** to the agent that just sent it (B's reply to A is automatic; B
   may not call `message_agent` on A in the same chain). At most **2 replies** go back and
   forth between the same two agents in one chain.
   ➡️ Yes. When a limit hits, the chain stops and a plain note appears in the chat
   ("Stopped: agents passed this around too many times").
5. **Money cap per chain** — a chain stops when its estimated cost passes a limit
   (default **$1.00**, set in Settings, 0.10 to 20). Claude's SDK has `maxBudgetUsd` per
   call; we also add up the cost of each finished turn in the chain. On a subscription
   this is an estimate, but it still stops a runaway chain.
   ➡️ Yes. Check `maxBudgetUsd` and the result message's `total_cost_usd` in the SDK types
   first. The provider reports cost on a new `Step` (`{ type: 'cost', usd }`), so the
   runner never reads SDK types.
6. **A channel always has a lead** — creating a channel without a lead makes the first
   member lead (Phase 3 already does this on delete). A user message in a channel goes to
   the **lead only**. The lead answers in the channel and may use `message_agent` to hand
   parts to members. Members work only when handed something; their replies are posted in
   the channel and also delivered to the lead.
   ➡️ Yes. No "every member answers" mode.
7. **Channel history** — the lead (and a member handed work) gets a **short summary** of
   older channel messages plus the **last 20** messages, not the whole history. The
   summary is made by the provider's cheapest model (e.g. Haiku) only when 40 new messages
   have piled up since the last summary, and is saved in the database.
   ➡️ Yes. Until a channel has 40 messages there is no summary, only the last 20.
8. **Walking vs speed** — the answer is delivered as soon as it is ready; walking is only
   the animation and never delays real work. If an agent is mid-walk when the reply is
   ready, it finishes the walk quickly.
   ➡️ Yes.

## 1. Before writing code

- Read the installed SDK types (`node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts`)
  for: `createSdkMcpServer` and `tool()`, the top-level `mcpServers` option (an SDK server
  inside an agent definition is deprecated), `maxBudgetUsd`, and the result message's
  `total_cost_usd`. Add what you use to `docs/agent-sdk-notes.md` with the SDK version.
- Read `src/main/agents/runner.ts`, `slots.ts`, `prompt.ts` and `provider.ts` first. The
  queue, the work spots, the 40-step limit and "messages sent while an agent works wait
  their turn" already exist. Reuse them; don't build a second queue.
- Keep the Architecture rule "the town only draws": chain, channel and status logic live
  in main and `state/`, never in `world/`.

## 2. Design

```
src/main/agents/
  tools.ts       message_agent: our own definition, input checks, calls the guard
  chains.ts      Chain: id, started by, hops, pairs, started at, cost so far; the guard
  channels.ts    channel orchestrator: route to lead, post replies, build channel prompt
  summary.ts     channel summary: when to make one, the cheap call, saving it
  provider.ts    + Turn.tools (our tool list), Step { type: 'cost' }
  claude/        turns Turn.tools into an in-process MCP server; reports cost
```

- **Who started a turn:** `user` (a chat), `agent` (a message from another agent) or
  `channel` (a channel message). Store it in the turn and in `messages` (`author_kind`,
  plus `from_agent_id` for agent messages and `chain_id`).
- **Delivery = a new message in a thread.** "From A: …" goes into a pair thread
  `{ kind: 'pair', a, b }`, so your own chat with B stays clean. B's answer goes back to A
  as "Reply from B: …" in the same pair thread, then A's answer to you lands in your chat
  with A. You can read pair threads from the agent's board room.
- **Queue:** delivered messages use the existing runner queue and spots. A turn waiting
  for a spot shows "waiting" in town as now.
- **Guard in one place:** `chains.ts` decides every send (hops, time, self, straight back,
  pair replies, cost). `tools.ts` returns the refusal text to the model, so the agent can
  tell you why.
- **Cost:** each finished turn adds its cost to its chain. Passing the cap cancels the
  chain's queued turns and posts the note. A running turn gets `maxBudgetUsd` = what is
  left of the chain's budget.
- **Events table** (new migration): `events (id, at, agent_id, kind, other_agent_id,
  chain_id, channel_id)`, kinds `message_sent`, `message_received`, `chain_stopped`.
  No message text in events.
- **Channel prompt:** "You lead channel X with members …" + summary (if any) + last 20
  messages + the new message. A member handed work gets the same without the lead line,
  plus the lead's request.
- **Summary:** one cheap call with no tools, at most 1,500 characters, saved in
  `channel_summaries (channel_id, up_to_message_id, text, at)`. If it fails, carry on
  without it; never block a reply on it.

## 3. IPC

- `channel:send` (channelId, text) → turn id. Main checks the channel exists and has
  members.
- Push `agent:walk` (from, to, purpose: `deliver` | `return` | `meeting`).
- Push `agent:event` as before, plus `chain_stopped` (chainId, reason) so the chat shows
  the note.
- Settings gain `chainBudgetUsd` (0.10 to 20, default 1.00), checked in
  `src/main/store/checks.ts`.

## 4. World

- `agent:walk` → paths along streets (reuse the prototype's walking and crowd spacing).
  Deliver: A walks to B's house. Return: A walks home with the reply. Meeting: members
  handed work walk to the circle.
- Activity: the agent's board room shows its last 20 events in plain words ("Asked
  Writer for a summary", "Got a reply from Writer", "Stopped: too many hand-offs").
- The world only reads events; it never decides who talks to whom.

## 5. Done when

- [x] Agent A asked to "ask B for X" → A's turn ends and frees its spot → A walks to B's
      house, B works, A gets "Reply from B", the answer shows in your chat with A.
- [x] Work spots set to 1, A asks B → still finishes (proves nothing waits while holding
      a spot).
- [x] Channel with 3 members and a lead → message → only the lead answers first, it hands
      work to members, they walk to the circle, their replies appear in the channel.
- [x] Channel created without a lead → the first member is lead.
- [x] A → B → A: B can't hand back to A; a 5th hop is refused; the chat shows the note.
- [x] A chain over its money cap stops, with the note.
- [x] Channel with 60 messages → the prompt has a summary plus the last 20, not all 60.
- [x] 100 agents in town, 10 conversations at once **with the fake provider** → no
      pile-ups, fps recorded in `docs/perf.md`.
- [x] Unit tests (fake provider only): guard (hops, time, self, straight back, pair
      replies, cost), channel routing (lead only, no-lead fallback), delivery as a new
      turn, events recorded, summary trigger at 40, channel prompt size.
- [x] Real check: at most about 20 real messages, **Haiku**, 2 or 3 test agents in the
      Phase 4 test folder.
- [x] typecheck, lint, test, build, dist:linux pass.

## 6. Don't

- No memory, skills or Library work (Phase 6). No Codex provider yet (only keep the door
  open: the tool is ours).
- Never let a tool call wait for another agent's answer.
- Never send a channel's full history, or another agent's chat, files or memory.
- Don't let an agent reach another agent's workspace through messaging: text only.
- No message text in `logs/` or in the events table.

## 7. Report

At the end, tell the user in plain words: what works, the numbers from the 100-agent
test, how many real messages the check used, and anything left open. Update the Status
table and the Decisions log in CLAUDE.md.
