import { channelStyles } from '../../../../../items/channel-style'
import type { StylePack } from '../types'
import { drawBeside } from './beside'
import { home, library, mansion, pane } from './buildings'
import { decor } from './decor'
import { icons } from './icons'
import { stuff } from './materials'
import { Person, blobShadow, statue } from './people'
import { garden, plaza } from './garden'
import { banner, barrel, crown, curb, drawEmblem, drawTool, lamp, mailbox, post, wall } from './props'
import { besideOf, palette, signals } from './tokens'

export const village: StylePack = {
  palette, signals, stuff, blobShadow, statue, decor, garden, plaza, icons,
  makePerson: (look) => new Person(look),
  house: (s, look) => { home(s, look) },
  besideOf, beside: drawBeside,
  mansion: (s, color) => { mansion(s, color) },
  library: (s) => { library(s) },
  meeting: channelStyles, banner, mailbox, crown, curb, post, wall,
  furniture: { barrel, lamp, pane, emblem: drawEmblem, tool: drawTool }
}
