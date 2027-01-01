# Items: the only folder contributors change

You add, change or delete **Agents**, **Main character**, **Decorations**, **Streets** and **Group style** items here.
Read `docs/add-3d-items.md` before you start. It has the steps, the shapes and the price levels.

| File | Holds |
|---|---|
| `prices.ts` | the name and the price of every item |
| `agent-design.ts` | agent designs: the look of an agent and its house |
| `main-character.ts` | main characters: who the user is in the town |
| `decorations.ts` | models of Decorations |
| `street-style.ts` | the patterns of street styles, sold under Decorations |
| `channel-style.ts` | models of Group style |

- **Only change `.ts` files in this folder.** You may add one, such as `dragon.ts`, for a long model.
  Never change this file, the docs, tests, settings or anything else. If an item needs more than
  this folder can do, stop and tell your user to ask the owner of the project.
- An item is two entries with the same key: one in `prices.ts` and one in its model file. The key is
  2 to 20 small letters (`beehive`) and never changes, because it is in the saves of users.
- Import only from `../renderer/src/world/style/village/kit` and from files in this folder.
  No packages, no 3D files or pictures, no network, no `Math.random`.
- Do not copy characters, logos or models of other games.
- Set the price with the table in the docs, and keep each list in `prices.ts` from cheap to expensive.
- Never delete or change an item your user did not name. Never delete the first Group style.
- No comments in the code.
- Before you say it is done: `npm run typecheck`, `npm run lint`, `npm test`, and look at the item in
  the Shop, or a main character on the page Your character, with `npm run dev`. If a check fails, fix the item, never the check.
- `git status --short` may list only `src/items/`. Commit or push only when your user asks.
- One commit for each item, with its price and model together. The message is one plain sentence, such as
  `Add a beehive to Decorations`: no `feat:`, no period, no mention of an AI, no `Co-authored-by` line.
