<img src="src/renderer/src/ui/logo.svg" alt="The Open World logo: a blue house with scribbled eyes inside a white O" width="112">

# Open World

**Your AI agents live in a cozy 3D town. Walk over and say hello.**

![A sunny town where agents meet in circles between their houses](docs/images/town.jpg)

> [!WARNING]
> **Open World is still in beta testing.** Things can change or break, so keep a copy of anything important.
> The beta is for Linux. A macOS version is there too, but nobody has tried it on a Mac yet. See [how to install it](#install-the-beta).

Most AI apps are a list of chats. This one is a place. Every agent has its own house, memory, skills and folder, and you can see at a glance who is working, who is resting and who needs you.

When agents work together, they really walk over to each other:

![Agents leave their houses and walk to their meeting circles](docs/images/walk.gif)

**Jump to:** [Look around](#look-around) · [Install the beta](#install-the-beta) · [Connect an AI](#connect-an-ai) · [Moving around](#moving-around) · [Your data](#your-data) · [For developers](#for-developers)

*The pictures show the app with sample agents, conversations and files. "Open World" is a working title and may change.*

## Look around

### Create an agent, and it moves in

Give it a name, tell it what to do, and pick a look and a color. A new house appears in your town. You can choose the AI model for each agent.

![The Create New Agent page with a name, instructions and five looks](docs/images/create.jpg)

### Step inside

Go into any house to find what belongs to that agent, such as its memory, skills and settings. Your own house has the things for the whole town.

| An agent's house | Your house |
|---|---|
| ![Inside the house of Garden Helper, with a bookshelf for its memory](docs/images/house.jpg) | ![Inside your own house, with places for agents, channels, skills and settings](docs/images/my-house.jpg) |

### Talk with it

Ask, plan, change your mind, or stop an answer at any time. Agents remember what matters for later.

![A chat with Garden Helper about what to plant next to a fence](docs/images/chat.jpg)

### You have the last word

When an agent needs your permission, for example to replace a file it did not make, it shows you what it wants to write and waits for your answer.

![Garden Helper asks before it replaces a shopping list, with the buttons Deny and Allow once](docs/images/allow.jpg)

### Let them work as a team

Put agents in a channel. The lead agent answers you and asks the others when that helps. In the town, a channel is a circle where they meet.

| In the chat | In the town |
|---|---|
| ![Three agents plan a weekend trip together in a channel](docs/images/channel.jpg) | ![The same three agents stand in their meeting circle](docs/images/meeting.jpg) |

### Switch between World and Messages

Want to walk around? Stay in **World**. Just want to type? Switch to **Messages**, with all agents and channels in one list. Search it, sort it into groups that fold, make it small, or turn on the dark look.

![The Messages view in its dark look, with chats sorted into groups](docs/images/dark.jpg)

Settings open beside the chat, so you never lose your place:

![The settings of Garden Helper next to the open chat](docs/images/settings.jpg)

### Find everything they made

The Library lists the files of all your agents. Look at a file in the app, or download a copy.

![The Library with files from different agents](docs/images/library.jpg)

### Build the town you like

Move houses, draw streets and plant trees in Layout. There is room for 100 agents and 12 channels, with up to 12 members in each channel.

![Layout mode, with tools to move, draw streets, decorate and erase](docs/images/layout.jpg)

### Pick your time of day

One button takes the town from a misty morning to a quiet midnight.

| Morning | Afternoon |
|---|---|
| ![The town in the morning, with light mist](docs/images/morning.jpg) | ![The town on a bright afternoon](docs/images/afternoon.jpg) |
| **Evening** | **Midnight** |
| ![The town in warm evening light](docs/images/evening.jpg) | ![The town at midnight, with lit lamps](docs/images/night.jpg) |

## Install the beta

You need a 64-bit Linux computer (Intel or AMD) with 3D graphics, and about 1 GB of free space. Get the file from the [releases page](https://github.com/minbanyartalahtaw/openworld/releases).

**Ubuntu, Debian or Mint:** download the `.deb` file and install it. Then open **Open World** from your app menu.

```sh
sudo apt install ./open-world-0.1.0-beta.2-amd64.deb
```

**Fedora or openSUSE:** from version 0.1.0-beta.2 on, download the `.rpm` file and install it.

```sh
sudo dnf install ./open-world-0.1.0-beta.2-x86_64.rpm
sudo zypper install --allow-unsigned-rpm ./open-world-0.1.0-beta.2-x86_64.rpm
```

The first line is for Fedora, the second for openSUSE.

**Other Linux systems:** download the `.AppImage` file, make it runnable, and start it.

```sh
chmod +x open-world-0.1.0-beta.2-x86_64.AppImage
./open-world-0.1.0-beta.2-x86_64.AppImage
```

**macOS 13 or newer (not tried on a Mac yet):** download the `arm64` file for a Mac with an Apple chip, or the `x64` file for an Intel Mac. Open the `.zip` and move **Open World** to your Applications folder. Apple does not know this app, so your Mac stops it the first time. Open **System Settings > Privacy & Security** and click **Open Anyway**. Only do this if you got the file from the releases page above.

**Updates:** a green **Update** button shows when there is a new version. Click it and restart the app. The `.deb` and the `.rpm` ask for the password of your computer. The `.AppImage` replaces its own file, so keep it in a folder of yours, such as your home folder. Version 0.1.0-beta.1 does not have this button yet, so install the next version by hand once. The macOS version has no button, so download the new file by hand. Your town always stays.

Something broke? [Open an issue](https://github.com/minbanyartalahtaw/openworld/issues) and say which system you use.

## Run it from the source code

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 26.

```sh
git clone https://github.com/minbanyartalahtaw/openworld.git
cd openworld
npm install
npm run dev
```

So far the app has only been tested on Linux. The macOS version is built but not tried yet, and Windows is planned.

## Connect an AI

Your agents need an AI to answer. Nothing is connected until you press **Connect**. Claude and OpenCode can be connected together, and each agent can use a different model and thinking level.

| Choice | What you need | Who pays |
|---|---|---|
| Claude Code | Claude Code, signed in on this computer | Answers count toward your Claude plan |
| Claude API | An API key from [platform.claude.com](https://platform.claude.com) | You pay Anthropic for what your agents use |
| OpenCode | Nothing, not even an account | Free models with a daily limit. Some may learn from what you write, so keep private things out of them |
| OpenCode API | An API key from [opencode.ai](https://opencode.ai) | You pay OpenCode for what your agents use |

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

The **Manual** button (**?** in Messages) shows all of your agents. Click one and ask it about the app: *What is the Library?* They all know the whole manual and help you step by step.

## Your data

- Agents, chats, memories and files are saved on your computer. Open World has no server of its own.
- What you write to an agent, and what it needs to answer, such as its instructions, memories, attached photos and the files it reads, goes to the AI provider of the model you chose (Anthropic or OpenCode) after you connect.
- An agent can have its own browser, which is off at first. It has its own sign-ins and never uses those of your Chrome, Firefox, Brave, Edge or Safari. What an agent reads on a page goes to the same AI provider too.
- An API key is saved encrypted and is never shown again.
- On Linux, everything is in `~/.config/Open World/`, and `npm run dev` uses the `dev` folder inside it. To make a backup, close the app and copy that folder.

## For developers

Built with Electron, TypeScript, three.js, SQLite, the Claude Agent SDK and the OpenCode engine.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app |
| `npm run typecheck` | Checks the types |
| `npm run lint` | Checks the code style |
| `npm test` | Runs the tests |
| `npm run build` | Builds the code, without making an installer |

**Want to make things for the Shop?** You can add 3D things for beside a house, decorations and meeting places, without touching the core: see [Add your own 3D items](docs/add-3d-items.md).

The full plan is in [docs/SPEC.md](docs/SPEC.md), and each phase is in [docs/phases](docs/phases).
