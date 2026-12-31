import { grantFirstProof } from './daoMasteryEngine';
import { BAZAAR_PRODUCT_MAP, bazaarBasePrice, TECHNIQUE_SCROLLS_REQUIRED } from '../data/bazaar';
import { GHOST_LOTS, GHOST_SELLERS, GHOST_BIDDERS, type GhostForm, type GhostQuality } from '../data/ghostMarket';
import { REALMS } from '../data/realms';
import { TECHNIQUE_TREASURE_RARITIES } from '../data/gacha';
import { grantTreasure } from './gachaEngine';
import type { GhostReceipt, GhostDeal, GhostLedger } from '../types/market';
import { grantCurio, reconcileCurios } from './curioEngine';
import { grantStarCore } from './constellationEngine';
import { seededRandom } from '../utils/random';
import type { GameState } from '../types/game';
import type { CurioId } from '../data/curios';
import type { StarCoreId } from '../data/starCores';

export type { GhostReceipt, GhostGrudge, GhostLedger } from '../types/market';
export type { GhostForm, GhostQuality } from '../data/ghostMarket';
export type GhostAction =
  | { kind: 'open'; session: number }
  | { kind: 'buy' | 'inspect' | 'pressure' | 'haggle' | 'bid'; session: number; index: number; round?: number; bid?: number };

export interface GhostClue {
  tone: 'jade' | 'red' | 'grey';
  source: string;
  text: string;
}

export interface GhostLotView {
  index: number;
  form: GhostForm;
  name: string;
  rumor: string;
  seller: string;
  dialogue: string;
  price: number;
  originalPrice: number;
  inspectCost: number;
  inspected: boolean;
  clues: GhostClue[];
  round: number;
  canHaggle: boolean;
  haggleReason: string;
  closed: boolean;
  auction: boolean;
  rivals: {name: string; quote: string; bid: number}[];
  bids: number[];
  pressurePrice: number;
  receipt?: GhostReceipt;
}

export const PRESSURE_DEMON = 12;
const HOUR = 3_600_000;
const MARKET_PERIOD = HOUR * 2;

function validStamp(session: unknown): session is number {
  return typeof session === 'number' && Number.isSafeInteger(session) && session >= 0 &&
    Number.isSafeInteger((session + 1) * MARKET_PERIOD);
}

// 存档解析器保留可选扩展原文。遇到残页不重开，亦不把不可信对象直接交给视图。
function soundLedger(ledger: GhostLedger | undefined): boolean {
  if (ledger === undefined) return true;
  if (!ledger || !validStamp(ledger.session) || !Number.isInteger(ledger.seed) || ledger.seed < 0 || ledger.seed > 0xffffffff ||
      !Number.isInteger(ledger.realm) || !REALMS[ledger.realm] || !Array.isArray(ledger.grudges) ||
      !ledger.deals || typeof ledger.deals !== 'object' || Array.isArray(ledger.deals)) return false;
  if (!ledger.grudges.every(mark => mark && validStamp(mark.session) && mark.session <= ledger.session &&
      [mark.foe, mark.item, mark.text].every(text => typeof text === 'string'))) return false;
  return Object.entries(ledger.deals).every(([key, deal]) => {
    if (!/^[0-3]$/.test(key) || !deal || deal.inspected !== true) return false;
    const { round = 0, closed, receipt } = deal;
    const auction = key === '3';
    if (![0, 1, 2].includes(round) || (auction && round !== 0)) return false;
    if (closed !== undefined) return !receipt && (auction ? closed === 'lost' : closed === 'refused' && round === 2);
    if (receipt === undefined) return true;
    return !!receipt && (auction ? ['bid', 'pressure'].includes(receipt.method) : receipt.method === 'buy') &&
      ['true', 'fake', 'flawed', 'legend'].includes(receipt.quality) && Number.isSafeInteger(receipt.paid) && receipt.paid > 0 &&
      [receipt.name, receipt.reward, receipt.poem, receipt.dialogue].every(text => typeof text === 'string');
  });
}

// 子时为东八区 23:00–01:00，此后每个时辰各一场。两处共用已落档的最晚场次。
export function marketSession(state: GameState, now: number) {
  const { ghost, gathering } = state.bazaar;
  return Math.max(Math.floor((now + HOUR) / MARKET_PERIOD),
    validStamp(ghost?.session) ? ghost.session : 0, validStamp(gathering?.session) ? gathering.session : 0);
}

export const marketEndsAt = (session: number) => (session + 1) * MARKET_PERIOD - HOUR;

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; --i) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function ledgerAt(state: GameState, now: number, previous: GhostLedger | undefined): GhostLedger {
  const session = marketSession(state, now);
  if (previous?.session === session) return previous;
  return {
    session, seed: (Math.imul(session + 1, 0x9e3779b1) ^ Math.imul(state.reincarnationCount, 0x65a7c7ed) ^
      Math.imul(state.ascensionCount, 0x45d9f3b)) >>> 0,
    realm: state.realmIndex, deals: {}, grudges: previous?.grudges ?? [],
  };
}

function dealNight({ seed, realm }: GhostLedger) {
  const random = seededRandom(seed);
  const sellers = shuffled(GHOST_SELLERS, random);
  const premium = random() < .5;
  const grades = shuffled<GhostQuality>(['fake', 'flawed', premium ? 'true' : 'legend'], random);
  return shuffled(GHOST_LOTS, random).slice(0, 4).map((mask, index) => {
    const auction = index === 3;
    const quality = auction ? premium ? 'legend' : 'true' : grades[index];
    const [,, title, regularPoem, regularId] = mask.reading[quality];
    const [identity, product, poem] = auction ? mask.auction[premium ? 'legend' : 'true'] : [title, regularId, regularPoem];
    const normalPriceId = auction ? mask.auction.true[1] : mask.reading.true[4];
    const base = bazaarBasePrice(BAZAAR_PRODUCT_MAP[normalPriceId], realm);
    const ask = auction ? Math.ceil(base * 85 / 100) : Math.ceil(base * (.82 + random() * .16));
    const rivals = auction ? shuffled(GHOST_BIDDERS, random).slice(0, random() < .5 ? 2 : 3)
      .map(rival => ({ ...rival, bid: Math.ceil(ask * (.96 + random() * .29)) }))
      .sort((a, b) => b.bid - a.bid) : [];
    return { index, mask, quality, identity, product, poem, seller: sellers[index], ask, auction,
      rivals, bids: auction ? [ask, Math.ceil(ask * 114 / 100), Math.ceil(ask * 126 / 100)] : [],
      // 同一摊、同一场的第二次让步意愿不因切席、退场或读档改变。
      firm: random() < .42 };
  });
}

type Lot = ReturnType<typeof dealNight>[number];

function expertise(state: GameState, form: GhostForm): string {
  const proof = state.daoEvidence;
  switch (form) {
    case 'sword':
      return (state.daoTiers.gear_soul ?? 0) > 0 || state.tamedSwordSpirits.length || state.swordGrimoire.length || state.swordVaultLevel >= 3 ||
        (proof.weaponForms?.length ?? 0) >= 2 ? '剑道' : '';
    case 'ding': case 'seed':
      return (state.daoTiers.alchemy_sage ?? 0) > 0 || (proof.manualBrews ?? 0) > 0 || state.alchemyBrewCount >= 10 || state.spiritFires.length ||
        Object.keys(state.alchemy.signatures ?? {}).length ? '丹道'
        : form === 'seed' && state.farmMutationRecords.length ? '药圃' : '';
    case 'star': case 'slip': case 'map':
      return state.pocketCores.length || proof.formations?.length || proof.placedWonder || proof.secondaryCycle ||
        (state.daoTiers.cave_world ?? 0) >= 1 ? '阵道' : form === 'star' && state.litConstellations.length ? '星盘' : '';
  }
}

function duplicateStones(state: GameState, product: string) {
  const { category, targetId: id, price } = BAZAAR_PRODUCT_MAP[product];
  if (!(category === 'curio' && state.ownedCurios.includes(id as CurioId)) &&
      !(category === 'star-core' && state.ownedStarCores.includes(id as StarCoreId))) return 0;
  const stone = BAZAAR_PRODUCT_MAP['reforge-stone:superb'];
  return Math.floor(price * stone.amount / stone.price);
}

function appraisal(state: GameState, { mask, quality, identity, auction, product }: Lot): GhostClue[] {
  const craft = expertise(state, mask.form);
  const memory = state.discoveredCodex.includes(mask.codex);
  const tower = state.towerPeakWave >= 25;
  const source = craft || (memory ? '历世仙录' : tower ? '镇妖见闻' : state.realmIndex >= 4 ? '金丹灵识' : '');
  const mastery = memory ? '历世仙录' : craft || (state.realmIndex >= 7 && tower ? '观微' : '');
  const [vein, inscription] = mask.reading[quality];
  const stones = duplicateStones(state, product);
  const treasure = stones ? '旧藏已有，换洗练石 ×' + stones : '「' + identity + '」藏' + BAZAAR_PRODUCT_MAP[product].name + '。';
  const tone = quality === 'flawed' || quality === 'fake' ? 'red' : 'jade';
  return [
    { tone: 'grey', source: '器形', text: mask.surface },
    source ? { tone, source, text: vein } : { tone: 'grey', source: '灵脉', text: '金丹或镇妖二十五层可辨。' },
    mastery ? { tone, source: mastery, text: auction ? treasure : inscription }
      : { tone: 'grey', source: '旧铭', text: '尚不认得，或可翻翻仙录。' },
  ];
}

function lotView(state: GameState, lot: Lot, deal: GhostDeal, { session, grudges }: GhostLedger): GhostLotView {
  const { index, mask, seller, auction, ask, rivals, bids } = lot;
  const { round = 0, inspected = false, receipt } = deal;
  const clues = inspected ? appraisal(state, lot) : [];
  const leverage = clues.some(clue => clue.tone !== 'grey');
  const closed = !!receipt || !!deal.closed;
  const price = Math.ceil(ask * (round === 2 ? 70 : round === 1 ? 85 : 100) / 100);
  const dialogue = receipt ? receipt.dialogue
    : deal.closed === 'lost' ? rivals[0].name + '落槌。没拍下，不收你的灵石。'
      : deal.closed === 'refused' ? seller.refuse
        : round === 2 ? seller.last
          : round === 1 ? seller.yield + (lot.firm ? '〔卷起摊布〕' : '〔添了杯茶〕')
            : auction ? '各写一价，封好。落槌才揭。' : seller.hello;
  const haggleReason = closed || auction || !inspected ? '' : !leverage ? '还未看透，难以还价。'
    : round === 2 ? '已是最后一口价。' : round === 1 ? '再压价，摊主或会收摊。' : '';
  return {
    index, form: mask.form, name: mask.name, rumor: mask.rumor, seller: seller.name,
    dialogue, price, originalPrice: ask, inspectCost: 0, inspected, clues, round, closed,
    canHaggle: !closed && !auction && leverage && round < 2, haggleReason, auction, bids,
    rivals: rivals.map(({ name, quote, again, bid }) => ({
      name, quote: grudges.some(mark => mark.foe === name && mark.session < session) ? again : quote,
      bid: closed ? bid : 0,
    })),
    pressurePrice: Math.ceil(ask / 2), receipt,
  };
}

function hasPressure(state: GameState) {
  return state.realmIndex >= 6 || (state.towerPeakWave >= 60 && state.spirit >= 2500);
}

export function ghostView(state: GameState, now: number) {
  const corrupt = !soundLedger(state.bazaar.ghost);
  const ledger = ledgerAt(state, now, corrupt ? undefined : state.bazaar.ghost);
  const { session, seed, grudges } = ledger;
  return {
    session, seed, corrupt, endsAt: marketEndsAt(session), opened: state.bazaar.ghost?.session === session, grudges,
    lots: dealNight(ledger).map(lot => {
      const view = lotView(state, lot, ledger.deals[lot.index] ?? {}, ledger);
      return corrupt ? { ...view, closed: true, dialogue: '旧簿残破，暂不交易。' } : view;
    }),
    canPressure: hasPressure(state), pressureReason: hasPressure(state) ? '' : '须化神，或镇妖六十层且有二千五百神识。',
  };
}

/** 直接写回原有物品栏；图鉴的“见过”和今生已持有是两件事。 */
function grant(state: GameState, lot: Lot): { patch: Partial<GameState>; reward: string } | null {
  const { category, name, targetId: id } = BAZAAR_PRODUCT_MAP[lot.product];
  const { bazaar } = state;
  // 独份旧物已在囊中时，照黑市一匣两石的比价折成材料，绝不空扣。
  const pieces = duplicateStones(state, lot.product);
  if (pieces) return { patch: { reforgeStones: state.reforgeStones + pieces }, reward: name + '已有 · 换洗练石 ×' + pieces };
  const count = lot.quality === 'flawed' && category === 'seed' && id === 'crimson_ginseng' ? 2 : 1;
  const reward = name + ' ×' + count;
  switch (category) {
    case 'seed': case 'blueprint': {
      const field = category === 'seed' ? 'seeds' : 'blueprints';
      const record = bazaar[field];
      return { patch: { bazaar: { ...bazaar, [field]: { ...record, [id]: (record[id] ?? 0) + count } } },
        reward: lot.quality === 'fake' ? '摊主赔礼 · ' + reward : reward };
    }
    case 'pill':
      return { patch: { pills: { ...state.pills, [id]: (state.pills[id] ?? 0) + count } }, reward };
    case 'scroll': {
      const total = (bazaar.scrolls[id] ?? 0) + count;
      const assembled = total >= TECHNIQUE_SCROLLS_REQUIRED;
      const scrolls = { ...bazaar.scrolls, [id]: total % TECHNIQUE_SCROLLS_REQUIRED };
      const book = assembled ? grantTreasure(state, { kind: 'technique', itemId: id, rarity: TECHNIQUE_TREASURE_RARITIES[id] }) : null;
      return { patch: { bazaar: { ...bazaar, scrolls }, ...book?.nextState },
        reward: reward + (assembled ? ' · 已合卷' : '') };
    }
    case 'curio':
      return { patch: grantCurio(state, id as CurioId), reward };
    case 'star-core': {
      const ownedStarCores = grantStarCore(state, id as StarCoreId);
      return { patch: { ownedStarCores, ...reconcileCurios({ ...state, ownedStarCores }) }, reward };
    }
    default: return null;
  }
}

/** 价、货、对手和根底全由当前存档复算；过场旧按钮、重复点击或未赢的暗拍均不会扣款。 */
export function resolveGhost(state: GameState, action: GhostAction, now: number): Partial<GameState> | null {
  if (!state.unlockedSystems.includes('market') || !Number.isSafeInteger(now) || now < 0 ||
      !soundLedger(state.bazaar.ghost)) return null;
  const ledger = ledgerAt(state, now, state.bazaar.ghost);
  if (!validStamp(action.session) || action.session !== ledger.session) return null;
  const opened = state.bazaar.ghost?.session === action.session;
  if (action.kind === 'open') return opened ? null : { bazaar: { ...state.bazaar, ghost: ledger } };
  if (!opened || !Number.isInteger(action.index)) return null;
  const lot = dealNight(ledger)[action.index];
  if (!lot) return null;
  const deal = ledger.deals[action.index] ?? {};
  const view = lotView(state, lot, deal, ledger);
  if (view.closed) return null;

  const record = (change: GhostDeal, patch: Partial<GameState> = {}, grudges = ledger.grudges) => ({
    ...patch, bazaar: { ...(patch.bazaar ?? state.bazaar), ghost: { ...ledger, grudges,
      deals: { ...ledger.deals, [lot.index]: { ...deal, ...change } } } },
  });
  if (action.kind === 'inspect') return deal.inspected ? null : record({ inspected: true });
  if (!deal.inspected) return null;
  if (action.kind === 'haggle') {
    if (!view.canHaggle || action.round !== view.round) return null;
    return record({ round: view.round + 1, ...(view.round === 1 && lot.firm ? { closed: 'refused' } : {}) });
  }

  const { kind, bid } = action;
  const { spiritStones, marketTurnover } = state;
  if (!Number.isFinite(spiritStones) || !Number.isFinite(marketTurnover)) return null;
  let paid: number;
  if (kind === 'buy' && !lot.auction) paid = view.price;
  else if (kind === 'bid' && lot.auction && bid !== undefined && lot.bids.includes(bid)) {
    if (spiritStones < bid) return null;
    if (bid <= lot.rivals[0].bid) return record({ closed: 'lost' });
    paid = bid;
  } else if (kind === 'pressure' && lot.auction && hasPressure(state) && Number.isFinite(state.heartDemon)) paid = view.pressurePrice;
  else return null;
  if (!Number.isSafeInteger(paid) || paid <= 0 || spiritStones < paid || spiritStones - paid === spiritStones) return null;
  const gift = grant(state, lot);
  if (!gift) return null;
  const rival = lot.rivals[0];
  const dialogue = kind === 'pressure' ? rival.grudge : kind === 'bid' ? '一槌定音，渡头的灯归你提。'
    : lot.quality === 'fake' ? '瞧走眼啦。送包参种，回去种点真的。'
      : lot.quality === 'legend' ? '且慢！那夹层……唉，落袋不悔。' : '钱货两清，雾里慢行。';
  const receipt: GhostReceipt = { quality: lot.quality, name: lot.identity, poem: lot.poem,
    reward: gift.reward, paid, method: kind, dialogue };
  const grudges = kind === 'pressure' ? [...ledger.grudges, {
    session: ledger.session, foe: rival.name, item: lot.identity, text: dialogue,
  }].slice(-32) : ledger.grudges;
  const proof = state.grandTowerScale === 600 && lot.quality !== 'legend'
    ? grantFirstProof(state, 'market_tycoon', [lot.quality]) : {};
  return record({ receipt }, { ...gift.patch, ...proof, spiritStones: spiritStones - paid,
    marketTurnover: marketTurnover + paid, ...(kind === 'pressure' ? { heartDemon: state.heartDemon + PRESSURE_DEMON } : {}) }, grudges);
}
