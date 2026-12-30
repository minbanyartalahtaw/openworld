import type { Look } from '../types'

export const palette = {
  grass: '#a5d63f',
  grassDeep: '#8cc436',
  forest: '#5fa630',
  leaf: '#6cc02f',
  pine: '#2f9e57',
  path: '#ecc987',
  wood: '#c9803f',
  woodDark: '#8a4c26',
  stone: '#cfcbc4',
  stoneDark: '#9a97a3',
  plaster: '#fff0cf',
  straw: '#f2c04c',
  gold: '#ffc42b',
  water: '#45c4ee',
  glow: '#ffe07a',
  parchment: '#fff3d9',
  ink: '#3a2114',
  white: '#ffffff'
}

export const signals = { go: '#6cc02f', main: '#ffb21e', info: '#2f9df4', stop: '#f0503f' }

export const player: Look = { id: 'player', kind: 'player', name: 'You', color: '#f7efe0', trait: 'Curious explorer' }

export const agents: Look[] = [
  { id: 'coordinator', kind: 'coordinator', name: 'Project Coordinator', color: '#ffb21e', trait: 'Calm and wise leader' },
  { id: 'frontend', kind: 'frontend', name: 'Frontend Designer', color: '#f0503f', trait: 'Playful, always painting' },
  { id: 'logo', kind: 'logo', name: 'Logo Desginer', color: '#9b5cf0', trait: 'Dreamy, sees shapes everywhere' },
  { id: 'build', kind: 'build', name: 'Build Checker', color: '#2f9df4', trait: 'Strong, checks everything twice' },
  { id: 'research', kind: 'research', name: 'Research', color: '#20b978', trait: 'Curious, never without a book' }
]
