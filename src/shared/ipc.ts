import type { AgentEvent, Live, ProviderInfo, Settings } from './agent-events'
import type { Agent, AgentChanges, Channel, Message, Mine, NewAgent, NewChannel, Note, Thread, Town } from './town'

export type Platform = 'linux' | 'win32' | 'darwin' | 'other'

export interface AppInfo {
  name: string
  version: string
  platform: Platform
  electron: string
  chrome: string
  dataRoot: string
}

/** Whose notes: your Study, or an agent's memories (by agent id). */
export type NoteOwner = 'me' | (string & {})

/** Every channel the renderer can call, declared once: name -> request and response. */
export interface IpcContract {
  'app:info': { req: void; res: AppInfo }
  /** Plain sentences about files that could not be read at the start. */
  'app:problems': { req: void; res: string[] }
  /** The renderer's answer to the `app:closing` event, after its last save. */
  'app:readyToClose': { req: void; res: void }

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

  'me:load': { req: void; res: Mine }
  'me:save': { req: Omit<Mine, 'notes'>; res: void }
  'notes:add': { req: { owner: NoteOwner; text: string }; res: Note }
  'notes:remove': { req: { owner: NoteOwner; id: string }; res: void }
  /** Brings back a note removed since the app started. */
  'notes:restore': { req: { owner: NoteOwner; id: string }; res: Note }

  'channels:list': { req: void; res: Channel[] }
  'channels:create': { req: NewChannel; res: Channel }
  'channels:update': { req: NewChannel & { id: string }; res: Channel }
  'channels:delete': { req: { id: string }; res: void }
  'channels:restore': { req: { id: string }; res: Channel }

  /** One page of a chat, oldest first, ending just before the message `before` (or at the newest). */
  'messages:list': { req: { thread: Thread; before: number | null }; res: { messages: Message[]; more: boolean } }
  /** Adds something you wrote in a channel. An agent gets its messages through `chat:send`. */
  'messages:add': { req: { id: string; text: string }; res: Message }

  /** Saves what you wrote to an agent and lets it answer. The answer comes as `agent:event`. */
  'chat:send': { req: { id: string; text: string }; res: { message: Message; turn: number } }
  /** Tries again to answer what is still unanswered. */
  'chat:retry': { req: { id: string }; res: void }
  'chat:stop': { req: { id: string }; res: void }
  'chat:permissionAnswer': { req: { request: string; allow: boolean }; res: void }
  /** The agent forgets the conversation. The messages stay. */
  'chat:fresh': { req: { id: string }; res: void }
  /** What every busy agent is doing, for a page that has just opened. */
  'chat:live': { req: void; res: [string, Live][] }

  'settings:load': { req: void; res: Settings }
  'settings:save': { req: Settings; res: void }

  'providers:list': { req: void; res: ProviderInfo[] }
  /** Keeps an API key, or forgets it. A key only ever goes in; nothing sends it back. */
  'providers:key': { req: { provider: string; key: string | null }; res: void }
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
}
export type IpcEvent = keyof IpcEvents

type Call<C extends IpcChannel> = IpcRequest<C> extends void
  ? () => Promise<IpcResponse<C>>
  : (request: IpcRequest<C>) => Promise<IpcResponse<C>>

/** What the preload puts on `window.openworld`. */
export interface OpenWorldApi {
  app: { info: Call<'app:info'>; problems: Call<'app:problems'>; readyToClose: Call<'app:readyToClose'> }
  town: { load: Call<'town:load'>; save: Call<'town:save'>; setAside: Call<'town:setAside'>; import: Call<'town:import'> }
  agents: {
    list: Call<'agents:list'>
    create: Call<'agents:create'>
    update: Call<'agents:update'>
    delete: Call<'agents:delete'>
    restore: Call<'agents:restore'>
    openFolder: Call<'agents:openFolder'>
  }
  me: { load: Call<'me:load'>; save: Call<'me:save'> }
  notes: { add: Call<'notes:add'>; remove: Call<'notes:remove'>; restore: Call<'notes:restore'> }
  channels: {
    list: Call<'channels:list'>
    create: Call<'channels:create'>
    update: Call<'channels:update'>
    delete: Call<'channels:delete'>
    restore: Call<'channels:restore'>
  }
  messages: { list: Call<'messages:list'>; add: Call<'messages:add'> }
  chat: {
    send: Call<'chat:send'>
    retry: Call<'chat:retry'>
    stop: Call<'chat:stop'>
    permissionAnswer: Call<'chat:permissionAnswer'>
    fresh: Call<'chat:fresh'>
    live: Call<'chat:live'>
  }
  settings: { load: Call<'settings:load'>; save: Call<'settings:save'> }
  providers: { list: Call<'providers:list'>; key: Call<'providers:key'> }
  /** Listens to main. Returns a function that stops listening. */
  on: <E extends IpcEvent>(event: E, listener: (payload: IpcEvents[E]) => void) => () => void
}
