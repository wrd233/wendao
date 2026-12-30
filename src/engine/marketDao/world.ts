import { replay } from './archive'
import { marketPort } from './worldPort'
import { describeBook, progress } from './worldRules'

export { marketKey, marketTitles, type MarketAct, type MarketChoice } from './archive'
export type { MarketAction, MarketBook } from './worldRules'

// Historical port remains executable to verify and import V8-18A nights.
export const { readMarketBook, writeMarketBook } = marketPort(replay, describeBook, progress)
