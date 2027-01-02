import { isDeepStrictEqual } from 'node:util'
import { type Good, type More, type Pieces, type Wallet, burnRules, countGoods, decorLimits, goodsOf, isForSale, isFree, isPaving, isScenery, offers } from '../../shared/shop'
import { type FreeSupply, baseOf, packOf, stockOf, streetPack, suppliedNames, tally } from '../../shared/supplies'
import type { Town } from '../../shared/town'
import { type BurnFile, burnFile } from './checks'
import { type Report, readOrSetAside, writeJson } from './files'
import type { StorePaths } from './paths'

const usedIn = ({ decor, roads }: Pick<Town['map'], 'decor' | 'roads'>) => tally([...decor, ...roads].map(([, name]) => name))
const totalOf = (pieces: Pieces): number => Object.values(pieces).reduce((sum, n) => sum + n, 0)

export class Burn {
  private now: BurnFile
  private room: number = decorLimits.shop

  constructor(private paths: StorePaths, report: Report, used: (string | null)[], town: Town | null) {
    const saved = readOrSetAside(paths.burn, burnFile, 'Your Burn', report)
    this.now = saved ?? { burn: burnRules.gift, owned: [], pieces: {}, more: {} }
    if (!saved) this.write(this.now)
    this.keep(used)
    if (town) this.add(goodsOf(town.map))
    this.count(town)
  }

  load(): Wallet {
    const { burn, owned, pieces, more } = this.now
    return { burn, owned: [...owned], pieces: { ...pieces }, more: { ...more } }
  }

  earn(): Wallet {
    this.write({ ...this.now, burn: this.now.burn + burnRules.answer })
    return this.load()
  }

  buy(item: Good): Wallet {
    const { burn, owned, pieces, more } = this.now
    const { price } = offers[item]
    if (isFree(item) || (owned.includes(item) && !isScenery(item) && !isPaving(item))) throw new Error('This is yours already')
    if (burn < price) throw new Error('Not enough Burn')
    this.write({
      burn: burn - price,
      owned: owned.includes(item) ? owned : [...owned, item],
      pieces: isScenery(item) ? { ...pieces, [item]: (pieces[item] ?? 0) + 1 } : pieces,
      more: isPaving(item) ? { ...more, [item]: (more[item] ?? 0) + streetPack } : more
    })
    return this.load()
  }

  more(item: FreeSupply): Wallet {
    const { burn, more } = this.now
    const { pack, price } = packOf(item)
    if (burn < price) throw new Error('Not enough Burn')
    this.write({ ...this.now, burn: burn - price, more: { ...more, [item]: (more[item] ?? 0) + pack } })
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
    for (const [item, used] of usedIn(map)) if (used > stockOf(this.now, item)) throw new Error('Not enough of this was bought')
    if (totalOf(countGoods(map.decor)) > this.room) throw new Error('Too many things from the Shop in the town')
  }

  count(town: Town | null): void {
    const used = countGoods(town?.map.decor ?? [])
    const { owned, pieces } = this.now
    this.room = Math.max(decorLimits.shop, totalOf(used))
    const next = Object.fromEntries(owned.filter(isScenery).map((item) => [item, Math.max(pieces[item] ?? 1, used[item] ?? 0)]))
    const standing = usedIn(town?.map ?? { decor: [], roads: [] })
    const more: More = Object.fromEntries(suppliedNames.flatMap((item) => {
      const had = this.now.more[item] ?? (isPaving(item) && owned.includes(item) ? streetPack : 0)
      const n = Math.max(had, (standing.get(item) ?? 0) - baseOf(item))
      return n > 0 ? [[item, n]] : []
    }))
    if (!isDeepStrictEqual(next, pieces) || !isDeepStrictEqual(more, this.now.more)) this.write({ ...this.now, pieces: next, more })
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
