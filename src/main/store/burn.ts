import { isDeepStrictEqual } from 'node:util'
import { type Good, type Pieces, type Wallet, burnRules, countGoods, decorLimits, goodsOf, isForSale, isFree, isScenery, offers, sceneryNames } from '../../shared/shop'
import type { Town } from '../../shared/town'
import { type BurnFile, burnFile } from './checks'
import { type Report, readOrSetAside, writeJson } from './files'
import type { StorePaths } from './paths'

const totalOf = (pieces: Pieces): number => Object.values(pieces).reduce((sum, n) => sum + n, 0)

export class Burn {
  private now: BurnFile
  private room: number = decorLimits.shop

  constructor(private paths: StorePaths, report: Report, used: (string | null)[], town: Town | null) {
    const saved = readOrSetAside(paths.burn, burnFile, 'Your Burn', report)
    this.now = saved ?? { burn: burnRules.gift, owned: [], pieces: {} }
    if (!saved) this.write(this.now)
    this.keep(used)
    if (town) this.add(goodsOf(town.map))
    this.count(town)
  }

  load(): Wallet {
    const { burn, owned, pieces } = this.now
    return { burn, owned: [...owned], pieces: { ...pieces } }
  }

  earn(): Wallet {
    this.write({ ...this.now, burn: this.now.burn + burnRules.answer })
    return this.load()
  }

  buy(item: Good): Wallet {
    const { burn, owned, pieces } = this.now
    const { price } = offers[item]
    if (isFree(item) || (owned.includes(item) && !isScenery(item))) throw new Error('This is yours already')
    if (burn < price) throw new Error('Not enough Burn')
    this.write({
      burn: burn - price,
      owned: owned.includes(item) ? owned : [...owned, item],
      pieces: isScenery(item) ? { ...pieces, [item]: (pieces[item] ?? 0) + 1 } : pieces
    })
    return this.load()
  }

  keep(used: (string | null)[]): void {
    this.add([...new Set(used)].filter(isForSale))
  }

  check(item: string | null | undefined): void {
    if (isForSale(item)) this.mine(item)
  }

  checkTown({ map }: Town): void {
    for (const item of goodsOf(map)) this.mine(item)
    const used = countGoods(map.decor)
    for (const item of sceneryNames) if ((used[item] ?? 0) > (this.now.pieces[item] ?? 0)) throw new Error('Not enough of this was bought')
    if (totalOf(used) > this.room) throw new Error('Too many things from the Shop in the town')
  }

  private count(town: Town | null): void {
    const used = countGoods(town?.map.decor ?? [])
    const { owned, pieces } = this.now
    this.room = Math.max(decorLimits.shop, totalOf(used))
    const next = Object.fromEntries(owned.filter(isScenery).map((item) => [item, Math.max(pieces[item] ?? 1, used[item] ?? 0)]))
    if (!isDeepStrictEqual(next, pieces)) this.write({ ...this.now, pieces: next })
  }

  private mine(item: Good): void {
    if (!this.now.owned.includes(item)) throw new Error('This was not bought yet')
  }

  private add(used: Good[]): void {
    const { owned } = this.now
    const fresh = used.filter((item) => !owned.includes(item))
    if (fresh.length) this.write({ ...this.now, owned: [...owned, ...fresh] })
  }

  private write(next: BurnFile): void {
    writeJson(this.paths.burn, { version: 1, ...next })
    this.now = next
  }
}
