import { app } from 'electron'

/** Set by `electron-vite dev`. A packaged app ignores it, so it can never load a remote page. */
export const devServerUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']
