# Phase 9 — A browser for the user and the agents

**Goal:** a computer beside the chat. It shows the browser of that agent: beside the
chat, as tall as the chat, one column with a picture of every open tab. A click on a tab
opens that page over the whole window. The user and the agent both use it.

Prerequisite: Phase 8 done.

## Decisions of the user

- The user and the agent both use the browser.
- Sign-ins stay after closing the app. **Clear its browser** removes them.
- The setting Browser is off for every agent until the user turns it on.
- The browsers of the user (Brave, Firefox, Chrome, Safari, Edge and others) are never
  used, not even in Full computer mode and not even with an Allow. When a site needs an
  account, the agent tells the user, and they sign in themselves in the app's browser.

## What is built

- `src/main/browser/`: one own session per agent (`persist:agent-<id>`), at most 8 tabs,
  sandboxed `WebContentsView`s over the app window. No device rights, no notifications,
  no pages with a broken certificate. The home network is blocked, this computer needs a yes.
- `src/main/agents/browse.ts`: `start_browser`, which unlocks the others for one answer, `open_page`, `read_page`, `press`, `type_text`, `move_page`,
  `use_tab`, `ask_sign_in`. Pages reach the agent as text with numbers, never as orders.
- `src/renderer/src/ui/browser.ts`: the computer. The column shows pictures; in full size main draws the page over the glass.
- `src/main/agents/secrets.ts`, `commands.ts`, `permissions.ts`: real browsers and their
  folders are refused in every mode. On Linux with bubblewrap those folders are also empty
  for everything an agent in Full computer mode starts.

## Not in this phase

Pictures of pages for the agent, files given to a site by the agent, frames inside pages,
passkeys, and a phone or tablet view.

## Checks

- [ ] The computer opens beside the chat in World and in Messages, closes Settings, and a click on a tab opens it full.
- [ ] A second agent is not signed in where the first one is.
- [ ] A button that sends something asks first.
- [ ] An agent in Full computer mode cannot start or read a real browser.
- [ ] Windows and Mac.
