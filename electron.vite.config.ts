import { defineConfig } from 'electron-vite'

// Entries and output folders are electron-vite's defaults:
// src/{main,preload}/index.ts and src/renderer/index.html -> out/{main,preload,renderer}
export default defineConfig({
  main: {},
  preload: {},
  renderer: {}
})
