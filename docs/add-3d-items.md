# Add your own 3D items

You can add, change and delete the things people buy with Burn. A model is made of simple shapes in
code, so you do not need Blender or any 3D files.

**Working with an AI agent?** Open it in this folder and say:

> Read `src/items/CLAUDE.md` and `docs/add-3d-items.md`, then add a beehive to Decorations.

## What you may change

Only the `.ts` files in `src/items/`:

| You want | Price and name | 3D model |
|---|---|---|
| **Agents**: a new look for an agent, together with its house | `src/items/prices.ts` | `src/items/agent-design.ts` |
| **Main character**: who the user is in the town | `src/items/prices.ts` | `src/items/main-character.ts` |
| **Decorations**: stand in the town | `src/items/prices.ts` | `src/items/decorations.ts` |
| **Streets**: a pattern for the streets, sold under Decorations | `src/items/prices.ts` | `src/items/street-style.ts` |
| **Group style**: the place where the agents of a group meet | `src/items/prices.ts` | `src/items/channel-style.ts` |

Everything else is core code. Please do not change it: the check on GitHub refuses it. If your idea needs
more, [open an issue](https://github.com/minbanyartalahtaw/openworld/issues) first.

## Start

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 26. Press **Fork** on GitHub, then:

```sh
git clone https://github.com/YOUR-NAME/openworld.git
cd openworld
npm install
git switch -c my-item
npm run dev
```

You do not need to connect an AI to make items.

## Add an item

This adds a beehive to Decorations.

**1. Give it a key, a name and a price** in `src/items/prices.ts`. Put it in the right list, between a cheaper
and a more expensive item.

```ts
beehive: { name: 'Beehive', price: 250 },
```

The key (`beehive`) is 2 to 20 small letters. It is kept in the saves of users, so **never change a key later**. A name can change.

**2. Draw the model** in `src/items/decorations.ts`, above the list at the end. If a shape is not in the
`import` line at the top yet, add it there.

```ts
const beehive = (s: Sculpt) => {
  for (const k of [-1, 1]) s.add('wood', c.woodDark, box(0.12, 0.42, 0.5), { p: [k * 0.3, 0, 0] })
  s.add('wood', c.wood, box(0.95, 0.1, 0.75), { p: [0, 0.4, 0] })
  const rings = [[0.4, 0.36], [0.44, 0.4], [0.38, 0.44], [0.26, 0.38]]
  rings.forEach(([top, bottom], i) => s.add('straw', i % 2 ? '#e0a02c' : c.straw, drum(top, bottom, 0.24, 20, 0.08), { p: [0, 0.5 + i * 0.22, 0] }))
  s.add('skin', c.ink, blob(0.2, 0.22, 0.08), { p: [0, 0.72, 0.4] })
  eyes(s, 0.12, 1.06, 0.4, 0.06)
}
```

**3. Add it to the list** at the end of the same file, with the same key.

```ts
beehive: { draw: beehive, fade: 0.6, reach: 1.5, solid: 0.45, size: 0.95 },
```

**4. Look at it.** Open the **Shop**, choose the category and click your item. You can see it before you buy it.
A main character is on the page **Your character**: press the three dots on **Find me**, then **Change character**.

**5. Check it**, see [below](#check-it). The Shop, Layout, settings and the manual of the agents pick the item up by themselves.

### Change or delete an item

- **Change:** edit its model or its line in `prices.ts`.
- **Delete:** remove its line in `prices.ts`, its line in the model list, and its drawing code. Users who had it lose
  it and do not get their Burn back, so ask before you delete an item of somebody else.
- Always keep the first Group style, which is free, and at least two items in Agents, in Main character, in Decorations and in Streets.
- When an agent design is deleted, the agents that wore it get a free look. Who played as a deleted main character is the Explorer again. A deleted street becomes Sand brick.

## How to draw

`s.add(material, color, shape, { p, r, s })` puts one shape in place.

- `p` is the place `[x, y, z]`: **x** is right, **y** is up, **z** is to the front. The ground is `y = 0` and the front looks to **+z**.
- `r` turns it `[x, y, z]` in radians (`Math.PI / 2` is a quarter turn), `s` makes it larger or smaller.
- `s.within({ p, r, s }, () => { … })` moves a group of shapes together.
- Size: an agent is about 2 high. Keep an item under 3 high and within 1.3 of its middle.

**Materials:** `wood` `stone` `plaster` `roof` `straw` `leaf` `cloth` `skin` (smooth, also for fruit and flowers) `metal` `glow` (light at night)

**Colors:** `'#f0503f'`, or a color of the town such as `c.wood`, `c.leaf`, `c.stone`, `c.gold`, `c.ink`. An Agents or Group style
model also gets `color`, which the user chose: `(s: Sculpt, color: string) => …`. The color may never change which shapes there are.

| Shape | What it makes |
|---|---|
| `box(w, h, d)` | a box with round edges, standing on its place |
| `drum(top, bottom, h)` | a cylinder or cone, standing. The first two are the radius |
| `turn([[radius, y], …])` | a vase, bowl or roof: a line spun around |
| `chip(w, h, d)` | a small box around its place |
| `blob(w, h, d)` | a ball or egg around its place |
| `puff(radius, seed)` | a bushy ball of leaves |
| `tube([[x, y, z], …], from, to)` | a bent tube with the thickness at both ends |
| `hoop(radius, thickness)` | a ring that stands. Lay it down with `r: lying` |
| `cut('name', shape, depth)` | a flat shape with a thickness. The name must be new. Shapes: `poly([[x, y], …])`, `starShape(outer, inner)`, `archShape(w, h)`, `flameShape` |

**Ready pieces:** `tree` `pine` `bush` `flowers` `bloom` `rock` `stump` `barrel` `crate` `lamp` `duck` `eyes` `drawEmblem`, and `ring(count, radius, place)` to
put things in a circle. The models that are there already show how to use them.

### The numbers in the lists

| Number | What it does | Usual |
|---|---|---|
| `fade` | how high the soft shade at the foot goes | 0.6 |
| `reach` | how far the model reaches, so it does not vanish at the edge of the screen. Take its height or more | 1.3 to 2.4 |
| `solid` | how much ground nobody can walk on, from the middle. 0 is walk through | 0.3 to 0.8 |
| `size` | how large it is in the town | 0.9 to 1 |
| `still: true` | always faces the front. Leave it out for things that look good from all sides | |
| `posts: [[x, z], …]` | Group style only: places of thin posts nobody can walk through | |

**Agents** is a character and its house, sold as one item. Its line in `prices.ts` also says what it `carries`. The body, face, arms
and legs are drawn for you. You add the clothes and the house:

| Number | What it is |
|---|---|
| `skin`, `hair` | two colors |
| `wide`, `tall` | how wide the body is (0.8 to 1.3), and how high the name stands above the agent (2.2 to 2.8) |
| `roof` | how high the name stands above the house: its height and a little more, at most 5.6 |
| `head` | a hat, hair or helmet. `0, 0, 0` is the middle of the head, its top is at about 0.45, and the face looks to the front: keep it free |
| `body` | clothes. The ground is at 0, the neck at 0.7, the chest is 0.35 to the front |
| `tool` | the thing in its hand. `0, 0, 0` is the hand, up to 1.2 above it and 0.5 below |
| `hold` | how it sits in the hand: `[forward, outward, turn]`. Without it, `[1, 0.42, 0.9]`, good for a sword. Use about 0.7 forward for a long pole. `turn` shows the thin side |
| `house` | 3.5 to 5 high and within 1.8 of its middle, the door in front. |

**Main character** works like Agents, but without a house. It has its own colors, because the user does not choose one:

| Part | What it is |
|---|---|
| `color` | the shirt and the sleeves. The models also get it as `color` |
| `legs`, `boot`, `glove` | more colors. Without `glove` the hands are bare |
| `eyes` | the color of the eyes. Without it they are brown |
| `mouth` | `smile`, `grin` (open, with teeth) or `smirk`. Without it, `smile` |
| `hooded: true` | leaves out the ears, for a hood or helmet |
| `onFace(x, y, out)` | the place for a small thing on the face, such as a freckle, so it does not float |
| `left` | something on the left arm, such as a shield. Leave it out if there is none |
| `hood(s, material, color)`, `hoodEdge(s, material, color)` | a hood or helmet that keeps the face free, and its edge |
| `cape(s, color)` | a cape on the back. The user sees a main character mostly from behind |

**Group style** is a whole meeting place, up to 3.2 high:

```text
0 to 1.7 from the middle     your centerpiece, such as a table or a fire
1.7 to 3.1                   keep free: the agents stand here
3.1 to 3.9                   gates and posts, but keep the way in free (front, 1.6 wide, 1.8 high)
```

**Streets** are flat patterns, painted on a square of 1024 by 1024 that repeats. One street is half of it wide.

| Part | What it is |
|---|---|
| `base` | the color under everything, such as `'#a8623f'` |
| `curb` | `true` for stone edges along the street, `false` for a path in the grass |
| `draw: (g, dice) => …` | paints the pattern. `dice()` gives a number from 0 to 1, the same ones every time |

The left edge must fit the right one, and the top must fit the bottom. These do that for you:

| Helper | What it paints |
|---|---|
| `slabs(g, dice, across, down, gap, round, colors)` | rows of stones or bricks. Use an even number for `down` |
| `spread(g, dice, across, (roll) => …)` | small things all over, turned each way, such as leaves. Draw one around `0, 0`, and use `roll` (0 to 1) for its size and color, not `dice`. A last number from 0 to 1 says how far they stray from an even grid |
| `daub(g, dice, count, colors, small, big)` | soft spots |
| `slab(g, x, y, w, h, gap, round, color)`, `star(g, points, outer, inner)` | one stone, one star |

Look at a new street in the Shop and on a long street in Layout, where a wrong edge shows as a line.

## What should it cost?

Burn is the coin of the town. It is not real money. A user starts with 100 and gets 5 for each finished answer of an agent, so:

> **price ÷ 5 = the answers a user needs for it**

1. **Choose the level** by how special the item is.

| Level | Price | Answers | Items we have |
|---|---|---|---|
| Small: one simple thing | 100 to 150 | 20 to 30 | Sunflowers, Garden gnome, Mailbox |
| Nice: larger, or a few things together | 200 to 300 | 40 to 60 | Fruit crates, Picnic table, Star pine |
| Special: a character, a tree in bloom, a little scene | 400 to 500 | 80 to 100 | Campfire, Snowman, Duck pond |
| Big: a building, or something large | 600 to 800 | 120 to 160 | Wishing well, Windmill |
| Star: the best thing in the Shop | 1000 | 200 | Fountain, Lucky cat |

A decoration is paid for each time: one purchase is one piece in the town. A street is paid for each 200 squares (`streetPack` in `src/shared/supplies.ts`). Agent designs and main characters are bought once and
used as often as wanted, so they cost more. An agent design is a character and a house: 1800 to 3000 (360 to 600 answers). A main character starts at 3000: 3000 to 4500 (600 to 900 answers).

2. **Start at the lowest price of the level and add 50** for each of these, up to the highest price of the level:
   it has a face or an animal · it glows · it is taller than 2 · an agent design or Group style uses the color of the user.
3. **Compare** it with the items next to it in the list. Would you pay that much more for it?

*Beehive: Nice (200) + a face (50) = **250 Burn**, or 50 answers.*

A street costs 150 to 225 when it is simple, 300 to 450 with a pattern, and 600 to 750 when it shines or has many colors.

A Group style is a whole place, so it starts at Special (400). Prices go in steps of 25, from 100 to 1000 for decorations. Ask the owner before
you go above 800 for a decoration. The owner has the last word on prices.

## Check it

```sh
npm run typecheck
npm run lint
npm test
git status --short
```

All must pass, and the last one may show only files in `src/items/`. The tests also check the size, the price, the names and the free
space in a meeting place, and say what is wrong. Then look at the item in the Shop once more, from a normal distance.

## Save it as a commit

Make **one commit for each item**, with its price and model together, so every change is easy to find.

```sh
git add src/items
git commit -m "Add a beehive to Decorations"
```

The message is one plain sentence that says what changes:

| | Message |
|---|---|
| ✓ | `Add a beehive to Decorations` |
| ✓ | `Make the windmill cheaper` |
| ✓ | `Remove the snowman from Decorations` |
| ✗ | `feat: new items`: no labels such as `feat:` or `fix:` |
| ✗ | `Add a beehive, fix the lamp and new prices`: make three commits |
| ✗ | `update`: says nothing |

- Start with a verb: Add, Change, Make, Fix, Remove. No period at the end.
- Do not name an AI in the message, and add no `Co-authored-by` line. Some AI tools add one by themselves, so check with `git log -1`.
- Do the [checks](#check-it) before each commit.

## Send it

```sh
git push -u origin my-item
```

Open a **pull request** on GitHub with a picture of the item. The owner looks at it and decides.

**Only send your own work.** No characters, logos or models from other games or films.
