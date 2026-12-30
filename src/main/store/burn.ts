import { type Good, type Wallet, burnRules, goodsIn, isForSale, isFree, offers } from '../../shared/shop'
import type { Town } from '../../shared/town'
import { type BurnFile, burnFile } from './checks'
import { type Report, readOrSetAside, writeJson } from './files'
import type { StorePaths } from './paths'

export class Burn {
  private now: BurnFile

  constructor(private paths: StorePaths, report: Report, used: (string | null)[], town: Town | null) {
    const saved = readOrSetAside(paths.burn, burnFile, 'Your Burn', report)
    this.now = saved ?? { burn: burnRules.gift, owned: [] }
    if (!saved) this.write(this.now)
    this.keep(used)
    this.add(goodsIn(town?.map.decor ?? []))
  }

  load(): Wallet {
    const { burn, owned } = this.now
    return { burn, owned: [...owned] }
  }

  earn(): Wallet {
    this.write({ ...this.now, burn: this.now.burn + burnRules.answer })
    return this.load()
  }

  buy(item: Good): Wallet {
    const { burn, owned } = this.now
    const { price } = offers[item]
    if (owned.includes(item) || isFree(item)) throw new Error('This is yours already')
    if (burn < price) throw new Error('Not enough Burn')
    this.write({ ...this.now, burn: burn - price, owned: [...owned, item] })
    return this.load()
  }

  keep(used: (string | null)[]): void {
    this.add([...new Set(used)].filter(isForSale))
  }

  check(item: string | null | undefined): void {
    if (isForSale(item)) this.mine(item)
  }

  checkTown({ map }: Town): void {
    for (const item of goodsIn(map.decor)) this.mine(item)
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
