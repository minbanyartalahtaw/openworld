# Phase 1 — Electron skeleton, window, packaging

**Goal:** an empty but correctly built Electron app. It opens one window that shows a tiny
three.js scene (proves WebGL works inside Electron), talks to the main process over one
typed IPC call, and packages into Linux installers. No town, no agents, no AI yet.

Everything later phases build on is set up here: folder layout, security, typed IPC,
TypeScript, lint, tests, packaging. Get it right once.

Read `CLAUDE.md` first (Architecture rules and Stack).

---

## 0. Grill round (do this before any code)

Invoke the `grilling` skill and ask these as one round. Add questions if reading the repo
raises more. Log the answers in `CLAUDE.md` → Decisions log.

1. **App name and id** — Keep the working title for now: product name `Open World`,
   package name `openworld`, app id `com.openworld.app`? (Rename later is one change in
   `package.json` + `electron-builder.yml`.)
   ➡️ Yes, keep the working title until the logo and name are final.
2. **UI framework** — The prototype in `/home/dumark/workspace/electron/openworld-prototypes/village-style/` is plain TypeScript + DOM + CSS
   (about 5,800 lines, no React). Keep plain TypeScript for the renderer instead of adding
   React?
   ➡️ Yes, plain TypeScript. Porting 800 lines of `ui.ts` to React buys nothing now and
   costs a phase. React can be added later for heavy panels if needed.
3. **Tooling** — Use `electron-vite` (main/preload/renderer in one Vite config) +
   `electron-builder` for installers, with npm?
   ➡️ Yes. electron-vite matches the prototype's Vite setup; electron-builder makes
   AppImage/deb/rpm/NSIS/dmg from one config.
4. **Windows installer** — This Linux machine has no `wine`, so it cannot build the
   Windows `.exe` itself. Configure the Windows target now and build it later on a
   Windows PC or a GitHub Actions Windows runner (Phase 7)?
   ➡️ Yes. Configure now, build in Phase 7.
5. **`.rpm` builds** — This machine has no `rpmbuild`. Install it with
   `sudo apt install rpm` (the user runs it), or skip `.rpm` until Phase 7?
   ➡️ Install it now so all three Linux formats are tested from the start. If the user
   prefers not to, build AppImage + deb only and leave rpm configured.
6. **Git** — The folder isn't a git repo yet. Run `git init` with a `.gitignore` now (no
   commit — the user commits)?
   ➡️ Yes.

---

## 1. Target folder layout

The app lives at the **root** of `openworld/`. The prototypes are outside the repo
(`../openworld-prototypes/`); read them, never edit them.

```
openworld/
  CLAUDE.md  AGENTS.md
  package.json  package-lock.json
  electron.vite.config.ts
  electron-builder.yml
  tsconfig.json              # references only
  tsconfig.node.json         # main + preload + shared + config files
  tsconfig.web.json          # renderer + shared
  eslint.config.js
  vitest.config.ts
  .gitignore  .editorconfig  .nvmrc (optional, current Node major)
  build/                     # installer resources (icons later, Phase 7)
    icon.png                 # placeholder 512x512, replaced in Phase 7
  resources/                 # files shipped next to the app (empty for now, keep .gitkeep)
  src/
    main/
      index.ts               # app lifecycle, single-instance lock, create window
      window.ts              # BrowserWindow factory with all security options
      security.ts            # CSP header, block navigation / window.open / permissions
      ipc.ts                 # registers handlers for every channel in shared/ipc.ts
      paths.ts               # userData sub-paths (just the root dirs for now)
    preload/
      index.ts               # contextBridge.exposeInMainWorld('openworld', api)
    shared/
      ipc.ts                 # channel names + request/response types (single source)
      version.ts             # tiny pure helper used by a unit test (see §6)
    renderer/
      index.html             # with CSP meta tag
      src/
        main.ts              # boots the scene + reads app info over IPC
        scene.ts             # tiny three.js scene with a render loop that pauses
        style.css
        env.d.ts             # declares window.openworld types
  docs/ (exists)
```

---

## 2. Step by step

### 2.1 Repo basics
1. `git init` (if approved). Create `.gitignore` with at least:
   `node_modules/`, `out/`, `release/`, `dist/`, `*.log`, `.DS_Store`, `.env*`,
   `coverage/`.
2. `.editorconfig`: 2 spaces, LF, UTF-8, final newline.
3. Create `AGENTS.md` containing one line: `See CLAUDE.md.` (for other coding tools).

### 2.2 Install
Check current versions with `npm view <pkg> version` first. At the time of writing:
electron 45.x, electron-vite 6.x, electron-builder 26.x, vite 8.x, typescript 7.x,
three 0.188.x.

- dependencies: `three`
- devDependencies: `electron`, `electron-vite`, `electron-builder`, `vite`,
  `typescript`, `@types/node`, `@types/three`, `eslint`, `@eslint/js`,
  `typescript-eslint`, `globals`, `vitest`
- Do **not** add `better-sqlite3` or the Agent SDK yet (Phase 3 and 4).
- Read `node_modules/electron-vite` README/types to confirm the config shape for this
  version before writing `electron.vite.config.ts`.

### 2.3 package.json
- `"name": "openworld"`, `"productName": "Open World"`, `"version": "0.1.0"`,
  `"private": true`, `"main": "./out/main/index.js"`, `"type": "module"` only if
  electron-vite and Electron's ESM support for this version agree — check the docs; if in
  doubt, keep the main process output as electron-vite's default.
- `"description"` and `"author"` (electron-builder needs them for deb/rpm). Author:
  ask the user or use `"Open World"` as a placeholder.
- Scripts:
  ```
  dev          electron-vite dev
  build        electron-vite build
  preview      electron-vite preview
  typecheck    tsc --noEmit -p tsconfig.node.json && tsc --noEmit -p tsconfig.web.json
  lint         eslint .
  test         vitest run
  dist:linux   npm run build && electron-builder --linux
  dist:win     npm run build && electron-builder --win
  dist:mac     npm run build && electron-builder --mac
  ```

### 2.4 TypeScript
- `strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`,
  `noImplicitOverride`, `exactOptionalPropertyTypes` (drop it only if it fights three.js
  types — log the reason).
- `tsconfig.node.json`: `src/main`, `src/preload`, `src/shared`, root config files.
  `lib: ["ES2023"]`, `types: ["node"]`. No DOM.
- `tsconfig.web.json`: `src/renderer/src`, `src/shared`. `lib: ["ES2023", "DOM",
  "DOM.Iterable"]`. No Node types.
- `src/shared` must compile under both (no Node, no DOM imports there).
- Exclude `out`, `release`.

### 2.5 Main process
`src/main/index.ts`
- `app.requestSingleInstanceLock()`; if it fails, `app.quit()`. On `second-instance`,
  restore and focus the existing window.
- On `ready`: apply security (§2.6), register IPC (§2.7), create the window.
- `window-all-closed`: quit, except on macOS (`process.platform === 'darwin'`).
- `activate` (macOS): recreate the window if none.
- Set `app.setName` from package.json productName (default behaviour is fine — just make
  sure userData ends up at `~/.config/Open World` on Linux; log it in dev).

`src/main/window.ts` — `createMainWindow()`:
- 1280×800 default, min 960×640, `show: false` then show on `ready-to-show` (no white
  flash), `backgroundColor` matching the sky color of the prototype's morning
  (read it from `/home/dumark/workspace/electron/openworld-prototypes/village-style/src/time.ts`).
- `webPreferences`: `preload` path from electron-vite's output, `contextIsolation: true`,
  `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, `spellcheck: false`,
  `backgroundThrottling: true`.
- Dev: load `process.env['ELECTRON_RENDERER_URL']` (electron-vite's dev server).
  Prod: `loadFile` of the built `index.html`. Confirm the env var name in electron-vite's
  docs for the installed version.
- Remember window size/position in a tiny JSON in userData (`window-state.json`);
  ignore invalid/off-screen values. (Small, but it's the first real use of `paths.ts`.)
- `autoHideMenuBar: true`; remove the default menu in production
  (`Menu.setApplicationMenu(null)`), keep it in dev for DevTools.

`src/main/security.ts`
- Content-Security-Policy via `session.defaultSession.webRequest.onHeadersReceived`
  **and** a `<meta>` tag in `index.html` (the meta covers `file://` in production):
  `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self';
  object-src 'none'; base-uri 'none'; frame-ancestors 'none'`.
  In dev, Vite's HMR needs `ws://localhost:*` in `connect-src` and may need
  `'unsafe-eval'` — add those **only** when `!app.isPackaged`.
- `app.on('web-contents-created')`: block `will-navigate` to anything that isn't the app
  itself; `setWindowOpenHandler(() => ({ action: 'deny' }))`; deny all permission requests
  (`session.setPermissionRequestHandler` → `false`) — nothing needs camera, mic, etc.
- No `remote` module, no `webviewTag`.

`src/main/paths.ts`
- `dataRoot()` = `app.getPath('userData')`. Functions for `logsDir()`, and create the
  directories lazily with `fs.mkdirSync(..., { recursive: true })`. Only `logs/` and the
  window-state file are used in Phase 1; Phase 3 adds the rest from CLAUDE.md.

### 2.6 Typed IPC (the pattern every later phase reuses)
`src/shared/ipc.ts`
```ts
// One entry per channel: name -> { req, res }
export interface IpcContract {
  'app:info': { req: void; res: AppInfo }
}
export interface AppInfo {
  name: string; version: string; platform: NodeJS.Platform | string
  electron: string; chrome: string; dataRoot: string
}
export type IpcChannel = keyof IpcContract
```
(Write it so `shared/` doesn't depend on Node types — use a string union for platform.)

`src/main/ipc.ts`
- A small typed helper `handle<C extends IpcChannel>(channel, fn)` wrapping
  `ipcMain.handle`. Every handler checks `event.senderFrame` belongs to our window/URL
  before answering (reject anything else).
- Register `app:info` returning the values from `app.getName()`, `app.getVersion()`,
  `process.platform`, `process.versions.electron`, `process.versions.chrome`, `dataRoot()`.

`src/preload/index.ts`
- `contextBridge.exposeInMainWorld('openworld', { app: { info: () =>
  ipcRenderer.invoke('app:info') } })`. Typed via `IpcContract`.
- Expose functions only, never `ipcRenderer` itself.

`src/renderer/src/env.d.ts`
- `declare global { interface Window { openworld: OpenWorldApi } }` with the type
  derived from the same contract.

### 2.7 Renderer
`index.html`: CSP meta, `<canvas id="world">`, a small `<div id="hud">`.

`scene.ts` — the smallest scene that proves the pipeline:
- `WebGLRenderer({ canvas, antialias: true })`, `setPixelRatio(Math.min(devicePixelRatio, 2))`.
- Tilted camera like the prototype (copy the camera angle/height numbers from
  `/home/dumark/workspace/electron/openworld-prototypes/village-style/src/game.ts` so later phases start from the same view).
- A grass plane, one low-poly house shape (a box + a pyramid roof is enough), hemisphere +
  directional light, using colors from `/home/dumark/workspace/electron/openworld-prototypes/village-style/src/tokens.ts`.
- The house slowly turns, so motion is visible.
- **Render loop that pauses**: use `renderer.setAnimationLoop`; on
  `document.visibilitychange` → hidden, call `setAnimationLoop(null)`; resume on visible.
  Handle window resize (`ResizeObserver` on the canvas parent).
- Dispose geometry/materials on `beforeunload` (good habit for later phases).

`main.ts`
- Start the scene. Call `window.openworld.app.info()` and show in the HUD:
  `Open World 0.1.0 · Electron 45.x · linux` and the data folder path (dev only).
- Small FPS counter in the HUD (dev only, `import.meta.env.DEV`).

`style.css`: full-window canvas, no scrollbars, HUD in a corner using the prototype's UI
font stack. Fonts: if you reuse the prototype's fonts, install the same
`@fontsource` packages (bundled locally — no Google Fonts URLs; CSP blocks them anyway).

### 2.8 Lint and tests
- `eslint.config.js` (flat): `@eslint/js` recommended + `typescript-eslint`
  recommended (type-aware if it stays fast), `globals.node` for main/preload,
  `globals.browser` for renderer. Ignore `out/`, `release/`.
  Rule: `@typescript-eslint/no-explicit-any: error`.
- `vitest.config.ts`: environment `node`, include `src/**/*.test.ts`.
- `src/shared/version.ts`: e.g. `formatAppLine(info: AppInfo): string` used by the HUD.
  `src/shared/version.test.ts` tests it. (It proves the test setup works; real tests come
  with real logic.)

### 2.9 Packaging — `electron-builder.yml`
```yaml
appId: com.openworld.app
productName: Open World
directories:
  output: release
  buildResources: build
files:
  - out/**
  - package.json
  - "!**/*.map"
asar: true
linux:
  target: [AppImage, deb, rpm]
  category: Game
  icon: build/icon.png
  maintainer: <from package.json author>
win:
  target: [nsis]
nsis:
  oneClick: false
  allowToChangeInstallationDirectory: true
mac:
  target: [dmg]
  category: public.app-category.games
publish: null
```
- Make sure `docs/` is **not** in the package.
- Placeholder `build/icon.png` 512×512 (any simple shape) — Logo Desginer's icon replaces it
  in Phase 7.
- `npm run dist:linux` → check `release/` has the AppImage, the .deb and (if rpm is
  installed) the .rpm.

---

## 3. Done when

- [ ] Grill round answered and logged in `CLAUDE.md`.
- [ ] `npm run dev` opens the window with the turning house, no white flash, HUD shows
      name/version/Electron/platform from IPC.
- [ ] Minimizing the window stops rendering (FPS counter / CPU drops), restoring resumes.
- [ ] Window size and position are remembered after restart.
- [ ] DevTools console has **no** CSP or security warnings in a production build
      (`npm run preview` or the packaged app).
- [ ] `window.open('https://example.com')` and navigating away are blocked (try it in
      DevTools).
- [ ] In DevTools, `window.require`, `window.process` are `undefined`;
      `window.openworld` has only `app.info`.
- [ ] Second launch focuses the first window instead of opening a new one.
- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` all pass.
- [ ] `npm run dist:linux` produces AppImage + deb (+ rpm if installed); the AppImage
      starts on this machine and shows the scene.
- [ ] The prototypes in `../openworld-prototypes/` are untouched.
- [ ] `CLAUDE.md` Status table: Phase 1 = done; Commands section matches the real scripts.

## 4. Don't

- Don't port the prototype town yet (Phase 2).
- Don't add SQLite, the Agent SDK, agent folders or any AI code (Phase 3–4).
- Don't loosen security options to make something work — find the right way, or stop and
  ask.
- Don't load anything from the internet in the app window (fonts, CDNs, analytics).
- Don't commit.

## 5. Report back

A short list: what works, the exact commands run and their results, sizes of the built
installers, anything skipped (e.g. rpm, Windows) and why, and any decision you had to
make that wasn't in the grill round.
