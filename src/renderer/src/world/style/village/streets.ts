import { streetStyles } from '../../../../../items/street-style'
import type { FreeStreet, Street } from '../../../../../shared/town'
import { type Pavement, daub, slabs } from '../paint'

const free: Record<FreeStreet, Pavement> = {
  sand: { base: '#d9b277', curb: true, draw: (g, dice) => slabs(g, dice, 6, 10, 5, 20, ['#f3d59b', '#f0cf92', '#f6dba8', '#eecb8d']) },
  cobble: { base: '#8f8c98', curb: true, draw: (g, dice) => slabs(g, dice, 8, 8, 6, 52, ['#cdc9c6', '#bfbcc0', '#d8d4cf', '#b5b3bb']) },
  brick: { base: '#a65238', curb: true, draw: (g, dice) => slabs(g, dice, 6, 12, 5, 9, ['#e0805a', '#d9744f', '#e88d66', '#cf6a49']) },
  plank: { base: '#7a4526', curb: false, draw: (g, dice) => slabs(g, dice, 2, 8, 4, 10, ['#cf8a4a', '#c57e40', '#d99758', '#bd7739']) },
  slab: { base: '#b9b4bd', curb: true, draw: (g, dice) => slabs(g, dice, 4, 4, 6, 16, ['#f4efe6', '#ebe5dc', '#fbf7ef', '#e6e0db'], false) },
  dirt: { base: '#c08d55', tile: 8, curb: false, draw: (g, dice) => {
    daub(g, dice, 170, ['rgba(222,176,118,.5)', 'rgba(150,100,55,.3)', 'rgba(205,154,96,.5)'], 14, 60)
    daub(g, dice, 60, ['#d9bb91', '#a77a4c', '#e4cda9'], 5, 11)
  } }
}
export const streets: Record<Street, Pavement> = { ...free, ...streetStyles }
