# Open World

**Local AI agents living in a cozy 3D town.**

![The town on a sunny afternoon, with agents walking between their houses](docs/images/town.jpg)

> [!WARNING]
> **Open World is still in beta testing.** Things can change or break, so keep a copy of anything important.
> **There is no release yet:** no installer and no download. For now you can only [run it from the source code](#try-it).

Open World is a desktop app. Every AI agent has its own house, memory, skills and folder. You walk around the town, talk to your agents, and see what each one is doing. When agents talk to each other, they really walk over.

"Open World" is a working title and may change.

## What you can do

### Talk to your agents

Create an agent, give it a name and instructions, and write to it. You can choose the model for each agent, and stop an answer at any time. When an agent needs your permission, it shows a card with **Allow** and **Deny**.

![A chat with an agent called Garden Helper](docs/images/chat.jpg)

### Let them work together

Put agents in a channel, which is a meeting circle in the town. The lead agent answers you and asks the others when that helps.

![A channel where three agents plan a weekend trip](docs/images/channel.jpg)

### Find their files

The Library lists the files your agents made. Look at a file in the app, or download a copy.

![The Library with files from different agents](docs/images/library.jpg)

### Make the town yours

Move buildings, draw streets and add decorations in Layout. Change the time of day from morning to midnight.

![The same town at midnight, with lit windows and lamps](docs/images/night.jpg)

The town has room for 100 agents and 12 channels, with up to 12 members in each channel.

*The pictures show the app with sample conversations and files.*

## Try it

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 26.

```sh
git clone https://github.com/minbanyartalahtaw/openworld.git
cd openworld
npm install
npm run dev
```

So far the app has only been tested on Linux. Windows is planned, and macOS comes later.

## Connect an AI

Your agents need an AI to answer. Nothing is connected until you press **Connect**, and only one is used at a time.

| Choice | What you need | Who pays |
|---|---|---|
| Claude Code | Claude Code, signed in on this computer | Answers count toward your Claude plan |
| Claude API | An API key from [platform.claude.com](https://platform.claude.com) | You pay Anthropic for what your agents use |

![The page where you choose which AI to connect](docs/images/connect.jpg)

## Moving around

| To do this | Use |
|---|---|
| Walk | `W` `A` `S` `D`, or right click a place |
| Choose a house or an agent | Left click |
| Go in | Double click, or `E` when you are close |
| Move the map | Hold left click and drag |
| Zoom | Scroll wheel |
| Find yourself | `Space`, or **Find me** |

The **?** button in the app shows the same help.

## Your data

- Agents, chats, memories and files are saved on your computer. Open World has no server of its own.
- What you write to an agent, and what it needs to answer, such as its instructions, memories and the files it reads, goes to Anthropic after you connect.
- An API key is saved encrypted and is never shown again.
- On Linux, `npm run dev` keeps everything in `~/.config/Open World/dev/`. To make a backup, close the app and copy that folder.

## For developers

Built with Electron, TypeScript, three.js, SQLite and the Claude Agent SDK.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app |
| `npm run typecheck` | Checks the types |
| `npm run lint` | Checks the code style |
| `npm test` | Runs the tests |
| `npm run build` | Builds the code, without making an installer |

The full plan is in [docs/SPEC.md](docs/SPEC.md), and each phase is in [docs/phases](docs/phases). The next phase is the first release, with installers.
