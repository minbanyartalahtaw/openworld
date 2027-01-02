import { atOnceLimits, chainLimits } from './agent-events'
import { type Good, burnRules, decorLimits, goodNames, isFree, offers, styleNames } from './shop'
import { packSize, talkKeys } from './speech'
import { freeSupplies, streetPack, supplies } from './supplies'
import { limits } from './town'

export interface Chapter { id: string; title: string; about: string; text: string }

const megabytes = (bytes: number): number => bytes / 1_000_000
const forChannels = styleNames.some((style) => !isFree(style))
const prices = goodNames.filter((good) => !isFree(good)).sort((a, b) => offers[a].price - offers[b].price).map((good: Good) => `| ${offers[good].name} | ${offers[good].price} |`).join('\n')
const packs = freeSupplies.map((item) => supplies[item]).map(({ name, base, pack, price }) => `| ${name} | ${base} | ${pack} | ${price} |`).join('\n')

export const manual: Chapter[] = [
  {
    id: 'start', title: 'Getting started', about: 'What this app is, and the first steps.',
    text: `This app is a small town on your computer. The people who live in it are **AI agents**: helpers with a name, a job and their own house. You talk with them, and they work for you.

## The first steps

1. **Connect an AI.** Agents need one to think. Press **Connect an AI** and choose which one. Nothing is connected until you press **Connect**.
2. **Create an agent.** Open **Agents** and press **Create New Agent**. Give it a name and write in **Instructions** what it should do for you.
3. **Talk with it.** Click the agent or its house in the town, then **Talk**. Write as you would to a person.

## Two ways to see the app

At the top right you can switch between **World** and **Chats**. **World** is the town. **Chats** shows only the chats. Everything is the same in both.

## When you want to know something

Press the **?** button at the bottom left of the town, and click any of your agents. Its chat opens, and you ask it about this app. All of them know the whole app.`
  },
  {
    id: 'moving', title: 'Moving around', about: 'Mouse, keyboard and the buttons on the town screen.',
    text: `| To do this | Use |
|---|---|
| Walk | Right click a place, or \`W\` \`A\` \`S\` \`D\` |
| Choose a house or an agent | Left click |
| Go in | Double click, or \`E\` when you are close |
| Move the map | Hold left click and drag |
| Zoom | Scroll wheel |
| Find yourself | \`Space\`, or **Find me** |
| Close a page or go out of a house | \`Esc\` |

## The buttons on the town screen

- **Bottom right:** **Agents**, **Groups**, **Library**, **Shop** and **Layout**, and beside them **Find me** and **Whole town**. The three dots on **Find me** open **Change character**.
- **Top left:** the number of houses. Click it to see a list of all buildings and jump to one.
- **Top center:** the time of day. Click it to change between **Morning**, **Afternoon**, **Evening** and **Midnight**. In the evening and at midnight, the buttons and windows of the whole app are dark.
- **Top right:** your **Burn** and the switch between **World** and **Chats**. Below them are how many agents are **working**, and **needs you** when an agent waits for your answer. Click that to go to the agent. A green **Update** button shows here when there is a new version of the app.
- **Bottom left:** the gear for **App Settings**, and the **?** button beside it. Press **?**, click any of your agents and ask it about this app.`
  },
  {
    id: 'agents', title: 'Create an agent', about: 'Create an agent, change it, delete it.',
    text: `An agent is an AI helper with a name, instructions and its own house. You can have up to ${limits.agents}.

## Create one

Open **Agents**, then **Create New Agent**. Only the name and the instructions matter at first. You can also choose its AI model, its look, which also gives it its house, and its color.

Good instructions say what the agent does, for whom, and how it should answer. For example: *You help me write letters. Keep them short and friendly. Ask me when something is missing.*

## Change one

Open the chat with the agent, then **Settings**. Changes save themselves. You find there:

- **Name** and **Instructions**
- **Photo:** click the picture at the top to choose a photo, so you find the agent fast in **Chats**. The app shows the middle of it as a square. The small cross brings the usual picture back. In town the agent always keeps its look.
- **Appearance:** its look with its house, and its color
- **Memories**, **Skills**, **Usage** and its files in the Library
- **AI:** the **Model**, and **Thinking** for how long it thinks before it answers
- **Terminal** and **Browser:** what it may use on your computer
- **Rules:** switches such as **Save memories** and **Ask me before messaging other agents**
- **Forget our conversation:** the agent starts fresh. You can still read the old messages, and its files stay.

## Delete one

**Delete** is at the bottom of its Settings. Press **Undo** right after it to bring the agent back.`
  },
  {
    id: 'talking', title: 'Talking with an agent', about: 'Messages, files and photos, Stop, and the questions an agent asks you.',
    text: `Click an agent or its house and press **Talk**, or choose it in **Agents** or in **Chats**. \`Enter\` sends, and \`Shift\` + \`Enter\` starts a new line.

- **Files and photos:** use the paper clip, paste with \`Ctrl\` + \`V\`, or drop them on the chat. Up to ${limits.files} at a time, ${megabytes(limits.file)} MB each and ${megabytes(limits.allFiles)} MB together.
- **Speak instead of typing:** press the microphone and talk. Your words appear in the message box, and grey words can still change. Press the red button when you are done, fix what is wrong and press **Send**. Or hold ${talkKeys} while you speak, let go when you are done, and press \`Enter\` to send. It understands English. The first time you press **Download** for TinyASR, a small speech model from Telegram, about ${packSize}. After that it works without internet. Your voice stays on this computer and is not saved.
- **Stop** ends what the agent is doing. You can also write while it works, and it answers that next.
- **The model** is the small button under the agent's name. Click it to choose another model or how much it thinks.
- **The round meters** at the top show how much is left of your AI plan, when the AI tells the app.

## What an agent is doing

| You see | It means |
|---|---|
| **Resting** | It has nothing to do. It may still walk around the town, and that uses no AI. |
| **Waiting** | It has a task and starts when another agent is done. |
| **Working** | It thinks, writes or uses a tool. |
| **Needs you** | It waits for your answer. |
| **Could not answer** | Something went wrong. Open its chat to see why. |

## When an agent asks you

Before something risky the agent shows a card and waits. **Allow once** lets it do that one thing. **Deny** stops it, and the agent goes on without it. Read what stands on the card first.

## Agents work together

An agent can write to other agents when that helps with your work. The chapter Agents who ask each other tells you more.`
  },
  {
    id: 'channels', title: 'Groups', about: 'Team chats where a group of agents works together.',
    text: `A group is a chat with several agents. In the town it is a round meeting place. Older versions of the app called it a channel.

- **Make one:** open **Groups**, then **New group**. Give it a name, say what it is for, and choose the members, up to ${limits.members}. You can have ${limits.channels} groups.
- **Who answers:** one member is the **Lead**. It reads what you write, answers, and asks the others when that helps. You choose the lead with **Make lead**.
- **Call everyone** brings all members to the meeting place in the town.
- **Files** you attach in a group go to the shared folder, so all agents can open them.

To change or delete a group, open it and press **Settings**. If there is no room for a new one on the map, make room in **Layout**.`
  },
  {
    id: 'teamwork', title: 'Agents who ask each other', about: 'How one agent gets help from another, what it can see, and when this stops.',
    text: `You give the work to one agent. When another one knows more about a part of it, your agent asks that one and puts the answers together for you. You can also say it: *ask Bo for the prices, then write the letter*.

- **Ask in the town or in Chats:** it works the same in both. In a group, the lead asks only the members of that group.
- **What the other agent sees:** only the text that was sent to it, and not your chat. It uses its own instructions, memories and skills.
- **Files:** an agent cannot open the own folder of another one. Files for each other go into the **Shared folder**.
- **Several at once:** your agent can ask more than one. It goes on when all the answers are there.
- **See it happen:** the chat shows who was asked. In the house of an agent, the **Tasks** board shows its work and who it came from.

## When it stops

So that agents never talk to each other without an end, the app stops when

- a request was passed on ${chainLimits.hops} times in a row
- two agents wrote to each other ${chainLimits.pair} times about the same task
- the agents worked for ${chainLimits.minutes} minutes on one message
- the cost reaches **Most one message may cost**. All agents who help with a message count together.

Then your agent finishes with what it has, and the chat says why.

## Stay in control

Turn on **Ask me before messaging other agents** in the **Settings** of an agent, and it waits for your yes each time. **Stop** in the chat ends the whole task, with all the agents who help.`
  },
  {
    id: 'group-memory', title: 'What a group remembers', about: 'How a team chat is kept in mind, and whose memories count there.',
    text: `A group has no list of memories of its own. It knows what was said in its chat, and each member brings what it remembers itself.

| What | Who knows it in the group |
|---|---|
| The name of the group and what it is for | All members |
| The newest messages | Every member who works on your message |
| Older messages | The same members, as a short summary that the app writes |
| The memories of an agent | Only that agent |
| Files you attach in the group | All agents, because they go to the shared folder |

- **The lead** can save a memory when you tell it something that matters later. It keeps it as its own, and the other members do not get it.
- **The other members** can look up what they remember, but they save nothing while they work for the lead.
- **Your own talk** with an agent stays there. The group does not see it.

## When all members should know something

- Write it into what the group is for, in the **Settings** of the group. This is best for short things that are always true.
- Put a file into the **Shared folder** and name it in your message.
- For a way of working, make a skill for everybody. See the chapter Skills.

A summary keeps decisions, names and open questions, but not every word. Say important things again when they are old.`
  },
  {
    id: 'houses', title: 'Houses', about: 'What is inside your house, an agent’s house and the Library building.',
    text: `Double click a building to go in, then click a thing to open it. **Leave** at the bottom right or \`Esc\` takes you out again.

## The house of an agent

- **Memory:** the bookshelf with what it remembers
- **Skills:** the workbench with what it knows how to do
- **Tasks:** the board with its tasks and what it did last
- **Settings:** the desk where you change the agent
- **Routines:** the clock. Work at fixed times will come later and cannot be made yet.

## My house

- **Notes:** your private notes. No agent reads them.
- **Agents** and **Groups:** the same lists as in the town
- **Settings:** the color of your house

## The Library building

The shelves hold **Documents**, **Pictures**, **Tables** and **All files**. The board **By agent** shows the files of one agent.`
  },
  {
    id: 'library', title: 'Library', about: 'All files your agents made, in one place.',
    text: `The **Library** is where you find all the files your agents made, and the files in the shared folder. It is a building in the town, and also a button at the bottom right.

- **Find a file:** type in the search box, choose an agent or **Shared folder**, or choose a kind such as pictures.
- **Look at a file:** press **Open**. Texts, tables and pictures show inside the app.
- **Save a copy:** open the file and press **Download**, then choose where it goes.

## Where the files are

Every agent has its own folder for its work. The **Shared folder** is for files that all agents may use. **Open the shared folder** shows it on your computer, and you can put your own files in it.

You cannot delete files in the Library. Ask the agent who made the file, or delete it in the folder yourself.`
  },
  {
    id: 'memories', title: 'Memories', about: 'What an agent keeps in mind from one talk to the next.',
    text: `An agent remembers things about you and your work, such as how you like your letters. Open its **Settings**, then **Memories**.

- **Essential** memories go along with every message. There is room for ${limits.essential / 1024} KB of them, so keep them few and short.
- **Searchable** memories are looked up when the agent needs them.

You can say *remember that I like short answers*, or press **Add a memory**. You can also edit and remove each one. An agent has at most ${limits.memories}.

Passwords and keys are never saved as memories. To stop an agent from saving anything, turn off **Save memories** in its Settings.`
  },
  {
    id: 'skills', title: 'Skills', about: 'Written steps that teach an agent how to do a kind of work.',
    text: `A skill is a set of steps for a kind of work, such as *how we write an invoice*. The agent opens it when the work fits.

- **Skills of one agent:** open its **Settings**, then **Skills**.
- **Skills for everybody:** open the **Skills** of any agent and press **Change shared skills**. All agents can use these.

## Add a skill

- **Write a skill:** give it a name, say when to use it, and write the steps.
- **Copy a folder in:** for a skill you already have as a folder.
- **Ask the agent:** explain the work once and say *save this as a skill*. The app shows it to you first.

A switch turns each skill on or off for that agent. Up to ${limits.skillsOn} can be on at a time.`
  },
  {
    id: 'terminal', title: 'Terminal', about: 'Letting an agent run commands on your computer, and how far it may go.',
    text: `With the terminal an agent can run commands, for example to write and test programs. You choose this for each agent in its **Settings**, under **Terminal**.

| Choice | What it means |
|---|---|
| **Off** | No commands. The agent can still read and write files in its own folder. |
| **Own folders** | Only its own folder, the shared folder and the folders you add. |
| **Full computer** | Everything on this computer. |

A new agent starts with **Full computer**. If you do not need that, choose **Own folders** or **Off**.

- **Add a folder** lets the agent see one of your folders. **Look only** means it cannot change anything there, and **Can change** means it can.
- **Step limit** is how many steps fit in one answer.

Risky things always ask you first, such as deleting files outside its own folders, installing for the whole computer or using \`sudo\`. While an agent works, its chat says **Working** and what it does right now, with the command it runs. Finished commands stay in a **Terminal** box with **Done** or **Failed**. Click one to see what came out.`
  },
  {
    id: 'coding', title: 'Coding with an agent', about: 'Let an agent write, run and test a program or a website.',
    text: `An agent can write a program, run it, read the errors and repair them. You need no agent of a special kind. Say what you want to have at the end.

## Before you start

1. Open the **Settings** of the agent and look under **Terminal**. Choose **Full computer** to open a website the agent made in your own browser. **Own folders** is safer, and enough for programs that only work with files.
2. To work on a project you already have, press **Add a folder** and choose **Can change**. With **Look only** the agent can read it but not change it.
3. Write lasting wishes in **Instructions**, for example: *Run the tests before you say that it is done.*

## Ask for it

> Make a small web page with a list of my plants. Start it, and tell me the address to open.

- Every new project gets a folder of its own inside the folder of the agent. You find the files in the **Library**.
- One command may take up to 10 minutes. Servers and other long jobs run in the background. They end when you press **Stop** or close the app.
- The chat shows each command in a **Terminal** box. Click it to see what came out.
- Programs the work needs, such as Node or Python, must be on your computer. The agent tells you when one is missing.

## What it asks you first

Deleting files outside its own folders, \`git push\`, publishing, installing for the whole computer and \`sudo\` always wait for your **Allow once**. With **Full computer**, changing a file outside its folders does too. Read the command on the card, and press **Deny** when you are not sure.

## When it takes long

- Give one step at a time, and try the result before the next one.
- A bigger model and more **Thinking** help with hard problems, but use more.
- When the agent stops because of **Step limit** or **Most one message may cost**, write *go on* or raise the limit.
- Ask it to use git in the project, so you can go back to an older state.`
  },
  {
    id: 'browser', title: 'Browser and web search', about: 'Searching the web, the agent’s own web browser, and signing in to websites.',
    text: `Every agent can have its own web browser, apart from yours. It is off at first. Press the globe button in the chat to turn it on, or use the switch under **Browser** in its Settings.

- **Watch:** the globe button in the chat shows the open tabs. Click one to see it large.
- **Help:** **Take over** lets you click and type yourself. **Give back** lets the agent go on.
- **Sign in:** when a website needs your account, the agent asks you. You type your password in the agent's browser yourself. The agent cannot see it and waits until you are done.
- **Your own browsers** such as Chrome, Firefox, Brave, Edge or Safari are never used, and neither are your sign-ins there.

## Searching the web

Agents can also look things up without the browser, and this is always on. It is faster and uses fewer tokens, so they do it first. For the weather, news or prices they always search. The browser stays closed for them until you say *open it in the browser*, want to see a page, or need clicks or a sign-in on a website. It also opens when a page cannot be read any other way. The words of a search and the addresses of the pages go to **Exa**, a search service on the internet.

## Before something is sent

The app asks you before the agent sends, posts, buys or deletes something on a website. **Clear its browser** in its Settings removes all sign-ins and tabs.`
  },
  {
    id: 'shop', title: 'Shop and Burn', about: 'How you earn Burn, and what you can buy with it.',
    text: `**Burn** is the coin of the town. It is only for fun, and has nothing to do with real money or with what your AI costs.

- You start with ${burnRules.gift} Burn.
- Every finished answer of an agent brings ${burnRules.answer} more. There is no limit.

Open the **Shop** with its button at the bottom right, or click your Burn at the top right. It has three parts: **Agents** for new agent designs, **Decorations** for the town, with **Things** and **Streets**, and **Group style** for the meeting places of groups${forChannels ? '' : ', which is still empty'}.

Each part is one list. What you have comes first, also what you have from the start. What you can still buy comes after it, with its price in Burn. For the map, the number in the corner of a picture is how many you have left. A ✓ there means that you have it and can use it as often as you like.

Everything for the map has a number: trees, flowers, lamps, streets and what you buy. The Shop and Layout show how many you have left. Erase one in Layout and you can place it again.

- Simple things and the first six streets: you start with enough for a town with 10 agent houses. For a bigger town you buy more. Click one in the Shop, and the button under its picture buys a pack of more. The second table below shows all of them.
- Decorations from the Shop: one purchase is one piece, and **Buy another** brings one more.
- Streets from the Shop: one purchase is ${streetPack} squares, enough for one street across the whole map. Buy the same one again for ${streetPack} more.
- Agent designs${forChannels ? ', group styles' : ''} and main characters: bought once and then used as often as you like.

**Place in town** takes you to **Layout** to put it somewhere, or to draw with a street you bought. An agent design is a new look together with its house. Choose it under **Appearance** in the Settings of an agent, or when you create one.${forChannels ? ' A meeting place is chosen in the Settings of a group.' : ''}

Your own character is not in the Shop. Press the three dots on **Find me** in the town, then **Change character**. The page **Your character** shows all of them. Click one to see it large, and drag it to turn it around. **Buy** it with Burn once, then press **Use** to change into it, right away. The one you are now says **In use**. The **Explorer** is free, and you can change back at any time.

| Thing | Burn |
|---|---|
${prices}

| On the map | You start with | One pack | Burn for a pack |
|---|---|---|---|
${packs}`
  },
  {
    id: 'layout', title: 'Layout', about: 'Move houses, draw streets and decorate your town.',
    text: `Press **Layout** at the bottom right to change your town. The map saves itself, and **Done** goes back.

- **Names:** hold the mouse over a house to see whose it is, or click it. Free places for new agents say **Empty place**.
- **Move:** drag a house or a group to another place. Click it and press **Turn**, or press \`R\`, to turn it. A street or decoration under a house is removed when you put the house there. Those squares are orange first. **Undo** brings everything back, and pieces from the Shop can be placed again. Another building stays in the way.
- **Streets:** choose a kind of street and draw it. More kinds are in the **Shop**, under **Decorations**. The number on each kind is how many squares you have left. In the **Starter town** a street comes to each new house by itself, as long as you have enough squares of it. In the other towns you draw it. **Use on all streets** changes every street at once, when you have enough squares.
- **Decorate:** everything you have is in one list. Choose one and click where it goes. The number on it is how many you have left. Buy more in the **Shop**.
- **Limits:** the town holds ${decorLimits.shop} decorations from the Shop and ${decorLimits.free} simple ones, so that it stays fast.
- **Erase:** drag over streets or decorations to remove them. Houses and groups go to the tray, and you can place them again. To delete an agent or a group, use its **Settings**.

**Ready layouts** shows six towns that are already made, each with room for 100 houses: **Starter town**, **Round town**, **Four villages**, **Big park**, **Main street** and **Forest**. The streets and decorations come for your first 10 houses. With more agents the town uses what you have bought. Click one and your agents and groups move in. After that you can change everything, and **Undo** brings your old map back.

**Undo** and **Redo** go back and forward. **Place all for me** finds a place for everything in the tray. The button **More** has the rest: **Clear all** makes the map empty, and with **Save to file** and **Open a file** you can keep a map and use it again. The saved file is only for this app: it is not a picture and cannot be printed.

Hold right click to move the view while you work.`
  },
  {
    id: 'messages', title: 'Chats', about: 'The view with only the chats: sections, search, light and dark.',
    text: `Press **Chats** at the top right to see all chats in one list, with the newest first. **World** brings you back to the town.

- **Search** finds an agent or a group.
- **+** makes a new agent, group or section.
- **New Section** makes a heading that keeps the list tidy. Drag a chat into it, and click its name to fold it. Deleting a section never deletes a chat.
- **Top left** you find a button that makes the list small.

The colors of the whole app follow the time of day in your town: light in the **Morning** and **Afternoon**, dark in the **Evening** and at **Midnight**. To change them, go to **World** and click the time of day at the top.`
  },
  {
    id: 'ai', title: 'AI and models', about: 'Connect an AI, and choose which model an agent uses.',
    text: `An AI provider is the service that does the thinking for your agents. Connect one in **App Settings** under **AI Provider**. Point at the ! next to a name to see how it differs from the others.

| Choice | What you need |
|---|---|
| **Claude Code** | Your own Claude plan, already signed in on this computer |
| **Claude API** | A key from Anthropic. You pay for what you use. |
| **OpenCode** | Nothing. It is free, with a daily limit, and some free models may learn from what you write. |
| **OpenCode API** | A key from OpenCode |

**Disconnect** stops using one, and **Remove the key** deletes a saved key.

## Choose a model

A larger model is better at hard work, and a smaller one is faster and uses less. You choose the model for all agents in **App Settings** under **Agents**, and for one agent in the list below that, in its chat or in its Settings. An agent set to **Default** uses the model for all agents. **Thinking** says how long it thinks before it answers. More thinking helps with hard questions, but is slower and uses more.`
  },
  {
    id: 'usage', title: 'Usage and limits', about: 'What your agents use, and how to keep it small.',
    text: `Open **App Settings**, then **Usage and limits**, to see a line with the tokens your agents used on each day. Choose **7 days**, **1 month** or **2 months**, and point at the line to read one day. Tokens are the pieces of text the AI reads and writes. The cost is an estimate, not a bill: the app adds up what every answer costs at API prices, from all your AI providers. With a plan or a free model you do not pay it on top. With an API key you pay the provider.

- **Most one message may cost:** when one message reaches this limit, the agents stop.
- **Agents working at once:** from ${atOnceLimits.least} to ${atOnceLimits.most}. The others wait for their turn. You find it in **App Settings** under **Agents**.

To use less, choose a smaller model, less thinking, or start fresh with **Forget our conversation** in the Settings of the agent. Long talks use more with every message.`
  },
  {
    id: 'settings', title: 'App Settings', about: 'What you can change for the whole app.',
    text: `The gear at the bottom left of the town opens **App Settings**. In **Chats** it is at the top left. They are for the whole app. An agent and a group each have their own Settings.

- **AI Provider:** which AI your agents may use
- **Agents:** the model and thinking for all agents, how many work at once, and a list of your agents where you can change the model of each one
- **Usage and limits:** what was used on each day, and the limit for one message
- **General:** **Time of day when the app opens**, **Text size** and **Picture quality**. **Automatic** fits the picture to the speed of your computer, and **High** always keeps it sharp. If the town is slow, choose **Low**.
- **Data and about:** where your data is, the version of the app, and **Check for updates**

## Update the app

The installed app looks for a new version when it opens. When there is one, a green **Update** button shows at the top right. Click it and the app downloads the new version. If the app was installed with the .deb or .rpm file, the computer then asks for its password. The AppImage needs no password: it replaces its own file, which keeps its name and place. At the end, press **Restart to update**. Nothing is installed without your click, and your town and chats stay.`
  },
  {
    id: 'data', title: 'Your data', about: 'Where everything is saved, what leaves your computer, and how to make a copy.',
    text: `Your agents, chats, files and settings are saved on your computer. **App Settings**, then **Data and about**, shows the folder.

## What leaves your computer

What you write to an agent, and the files it reads for you, go to the AI provider of the model you chose for it. If you let an agent use the web or the terminal, it also reaches the websites it opens. The private notes in your house are not sent to anybody. The installed app also asks GitHub if there is a newer version. It sends nothing about you or your town.

## Make a copy

Close the app and copy the whole folder. To go back to that copy, close the app and put the folder in the same place again.`
  },
  {
    id: 'trouble', title: 'When something goes wrong', about: 'Quick help for the most common problems.',
    text: `| What you see | What to do |
|---|---|
| An agent does not answer | Look if it waits for you: **needs you** at the top right. Then check **AI Provider** in **App Settings**. |
| **No AI is connected** | Press **Connect an AI** and choose one. |
| The limit is reached | Wait until your plan has room again, or choose another model. |
| **Waiting until another agent is done** | Raise **Agents working at once** in **App Settings**. |
| The agent stopped in the middle | Press **Try again**, or write *go on*. |
| The agent mixes things up | Use **Forget our conversation** in its Settings, or improve its instructions. |
| The town is slow | Set **Picture quality** to **Low** in **App Settings** under **General**. |
| The terminal does not work | Its Settings say why, under **Terminal**. |
| An update does not work | Press the **Update** button again. Without internet, wait until you are online and press **Check for updates** in **App Settings** under **Data and about**. The app keeps working with the version you have. |
| A deleted agent should come back | Press **Undo** right after deleting it. |

This is a test version, so some things may still go wrong. Make a copy of your data now and then.`
  }
]

const small = new Set('a about an and app are can do does for how i in is it make me my of on or tell the this to use used what where which who why with you your'.split(' '))
const wordsOf = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

export function findChapters(asked: string): Chapter[] {
  const all = wordsOf(asked)
  const chosen = all.filter((word) => !small.has(word))
  const words = (chosen.length ? chosen : all).map((word) => (word.length > 3 ? word.replace(/s$/, '') : word))
  if (!words.length) return []
  const exact = asked.trim().toLowerCase()
  return manual.map((chapter) => {
    const [title, about, text] = [chapter.title, chapter.about, chapter.text].map(wordsOf)
    const hits = words.map((word) => {
      const times = (list: string[]) => list.filter((one) => one.startsWith(word)).length
      return times(title) * 20 + times(about) * 5 + Math.min(times(text), 5)
    })
    const fits = hits.some(Boolean)
    const points = chapter.id === exact || chapter.title.toLowerCase() === exact ? 1000 : hits.reduce((sum, one) => sum + one, 0)
    return { chapter, points: fits || points === 1000 ? points : 0 }
  }).filter(({ points }) => points).sort((a, b) => b.points - a.points).map(({ chapter }) => chapter)
}
