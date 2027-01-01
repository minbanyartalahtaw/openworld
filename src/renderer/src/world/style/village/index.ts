import { channelStyles } from '../../../../../items/channel-style'
import { mainCharacters } from '../../../../../items/main-character'
import { isHero } from '../../../../../shared/shop'
import type { StylePack } from '../types'
import { home, library, mansion } from './buildings'
import { decor } from './decor'
import { roofOf } from './dress'
import { icons } from './icons'
import { stuff } from './materials'
import { Person, blobShadow, statue } from './people'
import { garden, plaza } from './garden'
import { banner, barrel, crown, curb, drawEmblem, drawTool, lamp, mailbox, post, wall } from './props'
import { streets } from './streets'
import { palette, player, signals } from './tokens'
import { pane } from './walls'

export const village: StylePack = {
  palette, signals, stuff, blobShadow, statue, decor, streets, garden, plaza, icons,
  makePerson: (look) => new Person(look),
  player: (hero) => ({ ...player, kind: hero, color: isHero(hero) ? mainCharacters[hero].color : player.color }),
  house: (s, look) => { home(s, look) },
  roofOf,
  mansion: (s, color) => { mansion(s, color) },
  library: (s) => { library(s) },
  meeting: channelStyles, banner, mailbox, crown, curb, post, wall,
  furniture: { barrel, lamp, pane, emblem: drawEmblem, tool: drawTool }
}
