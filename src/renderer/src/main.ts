import '@fontsource-variable/rubik'
import { formatAppLine } from '../../shared/version'
import { startScene } from './scene'
import './style.css'

function find<T extends HTMLElement>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector)
  if (!(element instanceof type)) throw new Error(`Missing ${selector} in index.html`)
  return element
}

const hud = find('#hud', HTMLDivElement)
const addLine = (text = ''): HTMLElement => {
  const line = document.createElement('div')
  line.textContent = text
  hud.append(line)
  return line
}

/** Returns a function to call once per frame; it shows the frame rate every second. */
function fpsCounter(): () => void {
  const line = addLine()
  let frames = 0
  let since = performance.now()
  return () => {
    frames += 1
    const now = performance.now()
    if (now - since < 1000) return
    line.textContent = `${Math.round((frames * 1000) / (now - since))} fps`
    frames = 0
    since = now
  }
}

async function showAppInfo(): Promise<void> {
  const info = await window.openworld.app.info()
  addLine(formatAppLine(info))
  if (import.meta.env.DEV) addLine(info.dataRoot)
}

startScene(find('#world', HTMLCanvasElement), import.meta.env.DEV ? fpsCounter() : undefined)
showAppInfo().catch((error: unknown) => console.error('Could not read the app info', error))
