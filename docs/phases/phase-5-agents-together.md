# Phase 5 — Agents talk to each other, channels work, agents walk

**Goal:** an agent can message another agent, and you see it walk over to deliver it and
walk back with the answer. Channels become real team chats: a message to a channel goes to
its members (lead first), members walk to the meeting circle, and their replies appear in
the channel chat.

Prerequisite: Phase 4 done.

## 0. Grill round

1. **How agents message** — Give each agent a custom tool `message_agent(name, text)`
   (an in-process MCP tool from the SDK) that queues a turn for the other agent and returns
   its reply?
   ➡️ Yes. Check the SDK's custom-tool / in-process MCP API in its types first.
2. **Loop guard** — Limit chains: an agent-to-agent conversation stops after 6 hops or
   10 minutes, and an agent can't message itself?
   ➡️ Yes.
3. **Channel replies** — A user message in a channel goes to the **lead** first; the
   lead may hand parts to members with `message_agent`. No lead → every member answers
   once, in turn order.
   ➡️ Yes (close to how OpenBot channels work).
4. **Walking vs speed** — The answer is delivered as soon as it's ready; walking is only
   the animation (it never delays the real work)?
   ➡️ Yes. If an agent is mid-walk when the reply is ready, it finishes the walk quickly.

## 1. Steps

1. `src/main/agents/tools.ts`: `message_agent` (and later tools). Validates target exists,
   applies the loop guard, records an `events` row (`message_sent`, `message_received`).
2. Runner: a turn can be started by the user, by another agent, or by a channel. Store
   who started it in the turn and in `messages` (`author_kind` = agent).
3. Channels: `channel:send` IPC → orchestrator in `src/main/agents/channels.ts`. Every
   member reply is saved as a channel message.
4. Push events: `agent:walk` (from, to, purpose: deliver | return | meeting) and
   `agent:event` as before. The **world** turns them into paths along streets (reuse the
   prototype's walking + crowd spacing).
5. Activity: the agent's board room shows its last 20 events in plain words
   ("Asked Writer for a summary", "Got a reply from Writer").

## 2. Done when

- [ ] Agent A asked to "ask B for X" → A walks to B's house, B works, A walks back, the
      answer shows in your chat with A.
- [ ] Channel with 3 members + lead → message → members walk to the circle, replies
      appear in the channel chat, lead hands work to others.
- [ ] A loop (A asks B asks A …) stops at the guard with a clear note in chat.
- [ ] 100 agents in town, 10 conversations at once → no overlap pile-ups, fps recorded in
      `docs/perf.md`.
- [ ] Unit tests: loop guard, channel routing (lead / no lead), event recording.
- [ ] typecheck, lint, test, build, dist:linux pass.

## 3. Don't

- No memory/skills/Library work (Phase 6).
- Don't let an agent reach another agent's workspace files through messaging — it sends
  text only.
