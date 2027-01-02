import type { Browsing, Move, Place } from './browser'
import type { Activity, AgentEvent, ChainView, Fill, Joined, Live, PlanLimit, ProviderInfo, Settings, TerminalReady, UsageReport, Walk, Way } from './agent-events'
import type { Good, Wallet } from './shop'
import type { FreeSupply } from './supplies'
import type { Heard, Opened, SpeechPack } from './speech'
import type { Update } from './update'
import type { Agent, AgentChanges, Channel, LibraryFile, Memory, Message, Mine, NewAgent, NewChannel, Note, Owner, Peek, Sending, Skill, SkillInside, SkillText, Thread, Town } from './town'

export type Platform = 'linux' | 'win32' | 'darwin' | 'other'

export interface AppInfo {
  name: string
  version: string
  platform: Platform
  electron: string
  chrome: string
  dataRoot: string
}

/** One skill, by who it belongs to and the name of its folder. */
export interface SkillRef { place: Owner; id: string }

/** Every channel the renderer can call, declared once: name -> request and response. */
export interface IpcContract {
  'app:info': { req: void; res: AppInfo }
  'app:openFolder': { req: void; res: void }
  /** Opens a page in the browser of this computer, after the user said yes. */
  'app:openLink': { req: { url: string }; res: void }
  /** Plain sentences about files that could not be read at the start. */
  'app:problems': { req: void; res: string[] }
  /** The renderer's answer to the `app:closing` event, after its last save. */
  'app:readyToClose': { req: void; res: void }

  'update:load': { req: void; res: Update }
  'update:check': { req: void; res: void }
  'update:start': { req: void; res: void }
  'update:restart': { req: void; res: void }

  'speech:load': { req: void; res: SpeechPack }
  'speech:download': { req: void; res: void }
  'speech:start': { req: void; res: Opened }
  'speech:push': { req: { sound: Float32Array }; res: Heard }
  'speech:stop': { req: void; res: string }

  'town:load': { req: void; res: Town | null }
  'town:save': { req: Town; res: void }
  /** The map makes no sense to the renderer: keep the file, but under another name. */
  'town:setAside': { req: void; res: void }
  /** One time only: takes over the town that Phase 2 kept in browser storage. */
  'town:import': { req: unknown; res: 'done' | 'damaged' | 'skipped' }

  'agents:list': { req: void; res: Agent[] }
  'agents:create': { req: NewAgent; res: Agent }
  'agents:update': { req: { id: string; changes: AgentChanges }; res: void }
  /** Moves agents to the trash. Answers with the channels as they are without them. */
  'agents:delete': { req: { ids: string[] }; res: Channel[] }
  'agents:restore': { req: { agents: { id: string; slot: number }[] }; res: { agents: Agent[]; channels: Channel[] } }
  'agents:openFolder': { req: { id: string }; res: void }
  'agents:terminal': { req: void; res: TerminalReady }
  'browser:state': { req: { agent: string }; res: Browsing }
  /** Opens what the user typed: an address, or words to search for. False when it cannot be opened. */
  'browser:visit': { req: { agent: string; text: string; fresh: boolean }; res: boolean }
  'browser:move': { req: { agent: string; how: Move }; res: void }
  'browser:tab': { req: { agent: string; id: number; close: boolean }; res: void }
  'browser:hand': { req: { agent: string; to: 'agent' | 'user' }; res: void }
  /** Where the page of the app left room for the browser. Null when nothing of it is seen. */
  'browser:place': { req: Place | null; res: void }
  /** What one tab shows now, as a picture. */
  'browser:picture': { req: { agent: string; id: number }; res: string }
  'browser:download': { req: { agent: string; id: number; yes: boolean }; res: void }
  'browser:clear': { req: { agent: string }; res: void }
  'agents:pickFolder': { req: void; res: { path: string } | { problem: string } | null }
  'agents:stopCommand': { req: { id: string; command: string }; res: void }

  'me:load': { req: void; res: Mine }
  'me:save': { req: Omit<Mine, 'notes'>; res: void }
  /** The notes in your house. */
  'notes:add': { req: { text: string }; res: Note }
  'notes:update': { req: Note; res: Note }
  'notes:remove': { req: { id: string }; res: void }
  /** Brings back a note removed since the app started. */
  'notes:restore': { req: { id: string }; res: Note }

  /** The photos of agents, as `data:` addresses. */
  'photos:list': { req: void; res: { agent: string; picture: string }[] }
  'photos:save': { req: { agent: string; picture: Uint8Array }; res: string }
  'photos:remove': { req: { agent: string }; res: void }

  'memory:list': { req: { agent: string }; res: Memory[] }
  /** Saves a memory you wrote. It comes back as searchable when there is no room for one more essential one. Passwords and keys are refused. */
  'memory:save': { req: { agent: string; text: string; essential: boolean }; res: Memory | { problem: string } }
  'memory:update': { req: { agent: string } & Memory; res: Memory | { problem: string } }
  'memory:forget': { req: { agent: string; id: string }; res: void }
  'memory:restore': { req: { agent: string; id: string }; res: Memory }

  /** The shared skills for `me`. For an agent its own and those of the shared ones that are on. */
  'skills:list': { req: { owner: Owner }; res: Skill[] }
  'skills:read': { req: SkillRef; res: SkillText }
  /** Makes a skill, or changes one when it has an id. */
  'skills:save': { req: SkillText & { place: Owner; id: string | null }; res: SkillRef }
  /** Turns a skill on or off, for one agent or (with `me`) for everybody. False when 20 are on already. */
  'skills:toggle': { req: SkillRef & { owner: Owner; on: boolean }; res: boolean }
  'skills:remove': { req: SkillRef; res: void }
  'skills:restore': { req: SkillRef; res: void }
  /** Lets you pick a folder and copies it. The copy is off. Null when you picked none, or a sentence about what is wrong with it. */
  'skills:copy': { req: { place: Owner }; res: SkillRef | { problem: string } | null }
  'skills:inspect': { req: SkillRef; res: SkillInside }

  'library:list': { req: void; res: LibraryFile[] }
  /** What a file looks like. Null when the app cannot show this kind of file. */
  'library:read': { req: { id: number }; res: Peek | null }
  /** Lets you pick a place and saves a copy there. The name of the copy, or null when you picked none. */
  'library:download': { req: { id: number }; res: string | null }
  /** Opens the folder that all agents share. */
  'library:openShared': { req: void; res: void }

  'channels:list': { req: void; res: Channel[] }
  'channels:create': { req: NewChannel; res: Channel }
  'channels:update': { req: NewChannel & { id: string }; res: Channel }
  'channels:delete': { req: { id: string }; res: void }
  'channels:restore': { req: { id: string }; res: Channel }
  /** Saves what you wrote in a channel and lets its lead answer. */
  'channel:send': { req: { id: string; text: string; files: Sending[] }; res: Message }

  /** One page of a chat, oldest first, ending just before the message `before` (or at the newest). */
  /** The last thing said in every chat of yours, with only the beginning of its text. */
  'messages:latest': { req: void; res: { id: string; message: Message }[] }
  'messages:list': { req: { thread: Thread; before: number | null }; res: { messages: Message[]; more: boolean } }
  'messages:picture': { req: { id: number }; res: string | null }

  /** Saves what you wrote to an agent and lets it answer. The answer comes as `agent:event`. */
  'chat:send': { req: { id: string; text: string; files: Sending[] }; res: Message }
  /** Tries again to answer what is still unanswered. */
  'chat:retry': { req: { id: string }; res: void }
  /** Ends everything that was started in this chat, by agent or channel id, and what this agent does for others. */
  'chat:stop': { req: { id: string }; res: void }
  'chat:permissionAnswer': { req: { request: string; allow: boolean }; res: void }
  /** The agent forgets the conversation. The messages stay. */
  'chat:fresh': { req: { id: string }; res: void }
  /** What is going on right now, for a page that has just opened. */
  'chat:live': { req: void; res: { agents: [string, Live][]; chains: ChainView[] } }
  /** How full the conversation with an agent is. Null before its first answer. */
  'chat:fill': { req: { id: string }; res: Fill | null }

  /** An agent's last 20 events. */
  'activity:list': { req: { id: string }; res: Activity[] }
  'usage:load': { req: void; res: UsageReport }
  /** What is left of the plans you are signed in with. Empty when no plan says so. */
  'usage:left': { req: void; res: PlanLimit[] }

  'shop:load': { req: void; res: Wallet }
  'shop:buy': { req: { item: Good }; res: Wallet }
  'shop:more': { req: { item: FreeSupply }; res: Wallet }

  'settings:load': { req: void; res: Settings }
  'settings:save': { req: Settings; res: void }

  'providers:list': { req: void; res: ProviderInfo[] }
  /** Connects a provider because the user asked for it. A key only ever goes in; nothing sends it back. */
  'providers:connect': { req: { provider: string; way: Way; key: string | null }; res: Joined }
  'providers:disconnect': { req: { provider: string }; res: void }
  'providers:removeKey': { req: { provider: string }; res: void }
}

export type IpcChannel = keyof IpcContract
export type IpcRequest<C extends IpcChannel> = IpcContract[C]['req']
export type IpcResponse<C extends IpcChannel> = IpcContract[C]['res']

/** Everything main can tell the renderer on its own: name -> payload. */
export interface IpcEvents {
  /** The window is about to close: save, then answer with `app:readyToClose`. */
  'app:closing': void
  /** An agent did something. */
  'agent:event': { id: string; event: AgentEvent }
  /** Main added a message to a chat: an answer, a note, or something agents wrote to each other. */
  'message:added': { thread: Thread; message: Message }
  'chain:event': ChainView
  'chat:filled': { id: string; fill: Fill }
  'agent:walk': Walk
  /** An agent changed its own instructions, after you allowed it. */
  'agent:instructions': { id: string; instructions: string }
  /** An agent changed something on its bookshelf. */
  'memory:changed': { agent: string }
  /** An agent wrote a skill. */
  'skills:changed': { owner: string }
  /** Files came, changed or went. */
  'library:changed': void
  'burn:changed': Wallet
  'browser:changed': Browsing
  'update:changed': Update
  'speech:changed': SpeechPack
}
export type IpcEvent = keyof IpcEvents

type Call<C extends IpcChannel> = IpcRequest<C> extends void
  ? () => Promise<IpcResponse<C>>
  : (request: IpcRequest<C>) => Promise<IpcResponse<C>>

/** What the preload puts on `window.openworld`. */
export interface OpenWorldApi {
  app: { info: Call<'app:info'>; openFolder: Call<'app:openFolder'>; openLink: Call<'app:openLink'>; problems: Call<'app:problems'>; readyToClose: Call<'app:readyToClose'> }
  update: { load: Call<'update:load'>; check: Call<'update:check'>; start: Call<'update:start'>; restart: Call<'update:restart'> }
  speech: { load: Call<'speech:load'>; download: Call<'speech:download'>; start: Call<'speech:start'>; push: Call<'speech:push'>; stop: Call<'speech:stop'> }
  town: { load: Call<'town:load'>; save: Call<'town:save'>; setAside: Call<'town:setAside'>; import: Call<'town:import'> }
  agents: {
    list: Call<'agents:list'>
    create: Call<'agents:create'>
    update: Call<'agents:update'>
    delete: Call<'agents:delete'>
    restore: Call<'agents:restore'>
    openFolder: Call<'agents:openFolder'>
    terminal: Call<'agents:terminal'>
    pickFolder: Call<'agents:pickFolder'>
    stopCommand: Call<'agents:stopCommand'>
  }
  browser: {
    state: Call<'browser:state'>
    visit: Call<'browser:visit'>
    move: Call<'browser:move'>
    tab: Call<'browser:tab'>
    hand: Call<'browser:hand'>
    place: Call<'browser:place'>
    picture: Call<'browser:picture'>
    download: Call<'browser:download'>
    clear: Call<'browser:clear'>
  }
  me: { load: Call<'me:load'>; save: Call<'me:save'> }
  notes: { add: Call<'notes:add'>; update: Call<'notes:update'>; remove: Call<'notes:remove'>; restore: Call<'notes:restore'> }
  memory: {
    list: Call<'memory:list'>
    save: Call<'memory:save'>
    update: Call<'memory:update'>
    forget: Call<'memory:forget'>
    restore: Call<'memory:restore'>
  }
  skills: {
    list: Call<'skills:list'>
    read: Call<'skills:read'>
    save: Call<'skills:save'>
    toggle: Call<'skills:toggle'>
    remove: Call<'skills:remove'>
    restore: Call<'skills:restore'>
    copy: Call<'skills:copy'>
    inspect: Call<'skills:inspect'>
  }
  library: {
    list: Call<'library:list'>
    read: Call<'library:read'>
    download: Call<'library:download'>
    openShared: Call<'library:openShared'>
  }
  channels: {
    list: Call<'channels:list'>
    create: Call<'channels:create'>
    update: Call<'channels:update'>
    delete: Call<'channels:delete'>
    restore: Call<'channels:restore'>
    send: Call<'channel:send'>
  }
  photos: { list: Call<'photos:list'>; save: Call<'photos:save'>; remove: Call<'photos:remove'> }
  messages: { latest: Call<'messages:latest'>; list: Call<'messages:list'>; picture: Call<'messages:picture'> }
  chat: {
    send: Call<'chat:send'>
    retry: Call<'chat:retry'>
    stop: Call<'chat:stop'>
    permissionAnswer: Call<'chat:permissionAnswer'>
    fresh: Call<'chat:fresh'>
    live: Call<'chat:live'>
    fill: Call<'chat:fill'>
  }
  activity: { list: Call<'activity:list'> }
  usage: { load: Call<'usage:load'>; left: Call<'usage:left'> }
  shop: { load: Call<'shop:load'>; buy: Call<'shop:buy'>; more: Call<'shop:more'> }
  settings: { load: Call<'settings:load'>; save: Call<'settings:save'> }
  providers: { list: Call<'providers:list'>; connect: Call<'providers:connect'>; disconnect: Call<'providers:disconnect'>; removeKey: Call<'providers:removeKey'> }
  /** Listens to main. Returns a function that stops listening. */
  on: <E extends IpcEvent>(event: E, listener: (payload: IpcEvents[E]) => void) => () => void
}
