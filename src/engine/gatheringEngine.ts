import { SPIRIT_FIRES } from '../data/alchemyDepth';
import { BAZAAR_PRODUCT_MAP, TECHNIQUE_SCROLLS_REQUIRED } from '../data/bazaar';
import { TECHNIQUE_TREASURE_RARITIES } from '../data/gacha';
import { HERB_MAP } from '../data/herbs';
import { PILL_MAP } from '../data/pills';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import type { GatheringState } from '../types/market';
import { collectSpiritFire } from './alchemyEngine';
import { grantStarCore } from './constellationEngine';
import { grantCurio, reconcileCurios } from './curioEngine';
import { agedHerbYield, herbRings, tendCave } from './farmEngine';
import { grantTreasure } from './gachaEngine';
import { canDissolveRelic } from './gearDepthEngine';
import { marketSession } from './ghostMarketEngine';
import { suppressionYield } from './towerSuppression';

export interface GatheringAction {
  session: number;
  merchantId: string;
  offerId: string;
}

export interface GatheringOffer {
  id: string;
  kind: 'trade' | 'gift' | 'private';
  give: string;
  need: number;
  owned: number;
  unit: string;
  reward: string;
  note: string;
  receipt?: string;
  disabled?: string;
}

export interface GatheringMerchant {
  id: string;
  name: string;
  title: string;
  line: string;
  favor: number;
  invitation: string;
  offers: GatheringOffer[];
}

const HOSTS = {
  herbalist: {
    title: '北岸采药翁', name: '陆青禾',
    first: '船工起得早，赶不上开城门。匀些青灵草给我？',
    familiar: '还记得那只缺角的碗么？今朝，里头又盛满了。',
    friend: '旧友快坐。你送的草，北岸已养活了三畦。',
    thanks: '天没亮也有药吃了。这盏茶，船工托我敬你。',
  },
  taoist: {
    title: '游方道姑', name: '云岫',
    first: '贫道替夜航人备药。若有独门方，想求几枚闻香。',
    familiar: '上次的丹，江上过了三夜，开瓶还有松香。',
    friend: '我在荒观守了一宿炉火，特地给你留了一样东西。',
    thanks: '这味药的好处，明早过江的人先知道。',
  },
  swordsman: {
    title: '冷面剑客', name: '沈照雪',
    first: '妖毒入鞘，须借塔里的药洗剑。你可有余？',
    familiar: '剑上毒已去。你看，照得见对岸的灯了。',
    friend: '旁人只问我的剑卖不卖。你来，我倒盼你问剑谱。',
    thanks: '我不善言谢。夜归时，替你走前面。',
  },
  smith: {
    title: '炼器老匠', name: '铁九',
    first: '渡船断了半截锚链，缺些器魄。莫动你的心头好。',
    familiar: '昨日那场风，北岸的船一只都没丢！',
    friend: '小友过来，这纸是祖师手描的，只许你揭一角。',
    thanks: '且听这两声锤响，一声谢你，一声报平安。',
  },
} as const;

type Host = keyof typeof HOSTS;
type Lane = GatheringOffer['kind'];
const hosts = Object.keys(HOSTS) as Host[];
const lanes: Lane[] = ['trade', 'gift', 'private'];
const stamp = (host: Host, lane: Lane) => lane === 'trade' ? host : host + ':' + lane;
const FAVOR_GATE = 2;
const EMBERS_PER_FIRE = 3;
const count = (n: number) => Number.isSafeInteger(n) && n >= 0;

// Missing optional data is a pre-gathering save. Damaged data isn't a fresh invitation.
function readLedger(ledger: GatheringState | undefined, session: number): GatheringState | null {
  if (!count(session)) return null;
  if (ledger === undefined) return { session, exchanged: {}, favor: {}, invitations: {}, embers: 0 };
  if (!ledger || !count(ledger.session) || ledger.session > session || !count(ledger.embers) || ledger.embers >= EMBERS_PER_FIRE ||
      ![ledger.exchanged, ledger.favor, ledger.invitations].every(row => row && typeof row === 'object' && !Array.isArray(row))) return null;
  for (const id of hosts) {
    const favor = ledger.favor[id] ?? 0;
    const invitation = ledger.invitations[id];
    if (!count(favor) || (favor >= FAVOR_GATE) !== (invitation !== undefined) ||
        (invitation !== undefined && (!count(invitation) || invitation > ledger.session + 1))) return null;
    for (const lane of lanes) {
      const receipt = ledger.exchanged[stamp(id, lane)];
      if (receipt !== undefined && (typeof receipt !== 'string' || !receipt)) return null;
    }
  }
  return ledger.session === session ? ledger : { ...ledger, session, exchanged: {} };
}

// Every quote is composed here, never from an amount, reward or grade supplied by a click.
type Payment =
  | { stock: 'herbs' | 'pills'; id: string; need: number; name?: string }
  | { stock: 'relicEssence' | 'fragments'; need: number }
  | { stock: 'aged'; row: number; col: number; id: string; need: 1 }
  | { stock: 'relic'; id: string; need: 1 };
type Prize = 'gift' | 'ember' | 'coolEmbers' | 'reforge' | 'scroll' | 'seed' | 'core' | 'curio'
  | 'wind_bell_pavilion' | 'sword_corridor' | 'taiji_pool' | 'thunder_hall';
interface Quote {
  id: string;
  lane: Lane;
  payment: Payment;
  prize: Prize;
  note: string;
}

const herb = (id: string, need: number): Payment => ({ stock: 'herbs', id, need });
const pill = (id: string, need: number): Payment => ({ stock: 'pills', id, need });
const thunder = 'tech_thunder_gate';

function guestRelic(state: GameState, id: string) {
  const relic = RELIC_MAP[id];
  return relic?.rarity === 'rare' && !!relic.dropWave && canDissolveRelic(state, id) &&
    state.ownedRelics.indexOf(id) === state.ownedRelics.lastIndexOf(id) &&
    !Object.values(state.equippedBySlot).includes(id) && !state.starterReplicaIds.includes(id) &&
    !state.phantomRelicIds.includes(id) && !state.inheritedRelicIds.includes(id) &&
    state.pendingRelicRoll?.relicId !== id && state.refiningTrial?.relicId !== id &&
    !state.boundSwordSpirits[id] && !state.relicInscriptions[id] && state.relicLockedAffix[id] === undefined &&
    (state.relicStars[id] ?? 1) === 1 && !state.relicRefineLevels[id] && !state.weaponForgeTier[id] &&
    !state.relicSpiritExp[id];
}

function quotes(state: GameState, host: Host): Quote[] {
  const rows: Quote[] = [];
  const add = (id: string, payment: Payment, prize: Prize, note: string, lane: Lane = 'trade') =>
    rows.push({ id, payment, prize, note, lane });
  switch (host) {
    case 'herbalist': {
      add('green', herb('green_spirit_grass', 24), 'wind_bell_pavilion', '北岸早船缺药，拿养剑风阁的图纸来换。');
      for (const [row, cells] of state.caveGrid.entries()) {
        for (const [col, cell] of cells.entries()) {
          const farm = cell.farm;
          if (cell.buildingId !== 'herb_plot' || !farm?.herbId || farm.keptSec === undefined || !Number.isFinite(farm.keptSec) || !Number.isFinite(farm.progressSec) ||
              herbRings(farm.keptSec).years < 1000 || !agedHerbYield(farm)) continue;
          add(`aged:${row}:${col}:${farm.herbId}:${farm.plantedAt}`,
            { stock: 'aged', row, col, id: farm.herbId, need: 1 }, 'taiji_pool',
            `第${row + 1}行第${col + 1}列 · 采珍留根，年轮归零，余获归你。`);
        }
      }
      add('warmth', herb('crimson_ginseng', 2), 'gift', '江风冷，赠参给早渡的艄公。', 'gift');
      add('orchid', herb('jade_dew_orchid', 8), 'core', '八枝兰，换一颗他在药炉里养成的星核。', 'private');
      break;
    }
    case 'taoist': {
      add('qi', pill('qi_gathering_pill', 12), 'seed', '北岸药圃新采的参种，埋入灵田便可。');
      // A title describes an existing bottle, never a base recipe or a promise from the kiln.
      for (const id of Object.keys(state.pills).sort()) {
        const item = PILL_MAP[id];
        const base = item?.basePillId;
        if (!base || !state.pills[id] || !/^_(warm|clear)(_(fine|celestial))?$/.test(id.slice(base.length))) continue;
        const signature = state.alchemy.signatures?.[base];
        const name = signature && id.startsWith(base + '_' + signature.note)
          ? item.name.replace(PILL_MAP[base].name, signature.name) : item.name;
        const need = id.endsWith('_celestial') ? 2 : id.endsWith('_fine') ? 4 : 8;
        const fire = !state.spiritFires.includes('nether');
        add('signed:' + id + (fire ? ':ember' : ':stone'), { stock: 'pills', id, need, name },
          fire ? 'ember' : 'coolEmbers', fire ? '只收这一瓶。集齐三片，便能合为幽冥毒火。' : '毒火已得，另赠一石；旧火片每片再换一石。');
      }
      add('ferry', pill('spirit_focus_pill', 2), 'gift', '赠药给风浪里守了一夜的引舟人。', 'gift');
      add('scale', herb('star_purple_lingzhi', 5), 'curio', '铜权称得准一丝一缕，独独称不出人情。', 'private');
      break;
    }
    case 'swordsman': {
      const tower = suppressionYield(15);
      add('patrol', herb(tower.material, 4), 'scroll', '镇守锁妖塔十五层可得。残卷三页合一。');
      for (const id of state.ownedRelics) {
        if (guestRelic(state, id)) add('relic:' + id, { stock: 'relic', id, need: 1 }, 'scroll',
          '交出这件闲置真品，只留图鉴，不再随身。');
      }
      add('wash', herb('snowbell', 2), 'gift', '渡口有剑伤，急需霜铃熬汤。', 'gift');
      add('lotus', herb('ancient_star_lotus', 40), 'sword_corridor', '要种满一池莲，祭那年守渡的故人。', 'private');
      break;
    }
    case 'smith':
      add('essence', { stock: 'relicEssence', need: 180 }, 'reforge', '只取器魄，不用拆你手里的法宝。');
      add('pieces', { stock: 'fragments', need: 3 }, 'reforge', '只收游历得来的古宝碎片，不动师门所赠。');
      add('anchor', { stock: 'relicEssence', need: 35 }, 'gift', '替渡船续上最后一环。', 'gift');
      add('thunder', herb('thunder_fungus', 110), 'thunder_hall', '借一筐雷芝的火，重开祖师的炉。', 'private');
  }
  return rows;
}

function terms(state: GameState, p: Payment) {
  switch (p.stock) {
    case 'herbs': return { give: HERB_MAP[p.id].name, owned: state.herbs[p.id] ?? 0, unit: '株' };
    case 'pills': return { give: p.name ?? PILL_MAP[p.id].name, owned: state.pills[p.id] ?? 0, unit: '枚' };
    case 'aged': return { give: '千年' + HERB_MAP[p.id].name, owned: 1, unit: '株' };
    case 'relic': return { give: RELIC_MAP[p.id].name, owned: 1, unit: '件' };
    case 'fragments': return { give: '古宝碎片', owned: state.clones.fragments, unit: '枚' };
    case 'relicEssence': return { give: '器魄', owned: Math.floor(state.relicEssence), unit: '缕' };
  }
}

function reward(prize: Prize, book: GatheringState, state: GameState) {
  switch (prize) {
    case 'gift': return '只赠不取';
    case 'ember': return book.embers + 1 === EMBERS_PER_FIRE ? '三片合火 · ' + SPIRIT_FIRES.nether.name : '幽冥毒火残片 ×1';
    case 'coolEmbers': return '极品洗练石 ×' + (book.embers + 1);
    case 'reforge': return '极品洗练石 ×1';
    case 'core': return BAZAAR_PRODUCT_MAP['star-core:alchemy_core'].name;
    case 'curio': return BAZAAR_PRODUCT_MAP['curio:merchant_weights'].name;
    case 'scroll': return BAZAAR_PRODUCT_MAP['scroll:' + thunder].name +
      ((state.bazaar.scrolls[thunder] ?? 0) === TECHNIQUE_SCROLLS_REQUIRED - 1 ? ' · 今可合卷' : ' ×1');
    case 'seed': return BAZAAR_PRODUCT_MAP['seed:crimson_ginseng'].name + ' ×3';
    default: return BAZAAR_PRODUCT_MAP['blueprint:' + prize].name + ' ×1';
  }
}

function canReceive(state: GameState, book: GatheringState, prize: Prize) {
  const room = (n: number, amount = 1) => count(n) && count(n + amount);
  switch (prize) {
    case 'scroll': {
      const current = state.bazaar.scrolls[thunder] ?? 0;
      return count(current) && current < TECHNIQUE_SCROLLS_REQUIRED;
    }
    case 'seed': return room(state.bazaar.seeds.crimson_ginseng ?? 0, 3);
    case 'reforge': return room(state.reforgeStones);
    case 'coolEmbers': return room(state.reforgeStones, book.embers + 1);
    case 'gift': case 'ember': case 'core': case 'curio': return true;
    default: return room(state.bazaar.blueprints[prize] ?? 0);
  }
}

function viewOffer(state: GameState, book: GatheringState, q: Quote): GatheringOffer {
  const { payment, prize } = q;
  const { give, unit, owned } = terms(state, payment);
  const reserve = state.alchemy.reserve ?? 0;
  const disabled = !count(owned) || !canReceive(state, book, prize) ? '请先清点行囊'
    : prize === 'core' && state.ownedStarCores.includes('alchemy_core') ? '此星核已入囊'
    : prize === 'curio' && state.ownedCurios.includes('merchant_weights') ? '此珍已入藏'
    : owned < payment.need ? `还差 ${payment.need - owned} ${unit}`
    : payment.stock === 'herbs' && owned - payment.need < reserve ? `丹房须留 ${reserve} 株`
    : undefined;
  return { id: q.id, kind: q.lane, give, need: payment.need, owned, unit, reward: reward(prize, book, state), note: q.note, disabled };
}

export function gatheringView(state: GameState, now: number) {
  const session = marketSession(state, now);
  const ledger = readLedger(state.bazaar.gathering, session);
  const book: GatheringState = ledger ?? { session, exchanged: {}, favor: {}, invitations: {}, embers: 0 };
  const merchants = hosts.map((id): GatheringMerchant => {
    const host = HOSTS[id];
    const favor = book.favor[id] ?? 0;
    const invited = (book.invitations[id] ?? Infinity) <= session;
    const choices = quotes(state, id);
    const offers: GatheringOffer[] = [];
    for (const lane of lanes) {
      if (lane === 'private' && !invited) continue;
      const receipt = book.exchanged[stamp(id, lane)];
      if (receipt) {
        offers.push({ id: 'done:' + lane, kind: lane, receipt, give: '此约已成', need: 0, unit: '', owned: 0,
          reward: receipt, note: host.thanks, disabled: '此约已成' });
        continue;
      }
      for (const q of choices) {
        if (q.lane !== lane) continue;
        const offer = viewOffer(state, book, q);
        if (!ledger || !state.unlockedSystems.includes('market')) offer.disabled = ledger ? '尚未开市' : '茶帖有损，暂不换物';
        offers.push(offer);
      }
      // Show the route even before the first exceptional harvest or inscribed bottle.
      // A hint has no Quote and therefore can never be submitted as a real trade.
      if (lane === 'trade' && id === 'herbalist' && !choices.some(q => q.payment.stock === 'aged')) {
        offers.push({ id: 'grow', kind: lane, give: '千年珍株', need: 1, owned: 0, unit: '株',
          reward: reward('taiji_pool', book, state), note: '在灵田留养满千年，连同本茬来换，根仍归你。', disabled: '待田中珍株满千年' });
      }
      if (lane === 'trade' && id === 'taoist' && !choices.some(q => q.id.startsWith('signed:'))) {
        offers.push({ id: 'inscribe', kind: lane, give: '题名丹', need: 8, owned: 0, unit: '枚',
          reward: reward(state.spiritFires.includes('nether') ? 'coolEmbers' : 'ember', book, state),
          note: '丹房改方题名后再炼。上品取四枚，仙品只取两枚。', disabled: '待题名丹出炉' });
      }
    }
    return {
      id, name: host.name, title: host.title, offers, favor,
      line: invited ? host.friend : favor ? host.familiar : host.first,
      invitation: invited ? '应约而来 · 私藏已备' : favor >= FAVOR_GATE ? '下次赴约，另有私藏' : '青眼满二，下场见私藏',
    };
  });
  return { session, embers: book.embers, merchants };
}

function pay(state: GameState, p: Payment): Partial<GameState> | null {
  switch (p.stock) {
    case 'herbs': return { herbs: { ...state.herbs, [p.id]: state.herbs[p.id] - p.need } };
    case 'pills': return { pills: { ...state.pills, [p.id]: state.pills[p.id] - p.need } };
    case 'fragments': return { clones: { ...state.clones, fragments: state.clones.fragments - p.need } };
    case 'relicEssence': return { relicEssence: state.relicEssence - p.need };
    case 'relic': return { ownedRelics: state.ownedRelics.filter(id => id !== p.id) };
    case 'aged': {
      // Consume a real harvest at the named plot. Preserve its root, extra yields and codex;
      // no stack of ordinary herbs can stand in for the plant or claim a second harvest.
      const picked = tendCave(state, { type: 'pluck', row: p.row, col: p.col });
      if (!picked?.herbs || !(picked.herbs[p.id] > (state.herbs[p.id] ?? 0)) ||
          Object.values(picked.herbs).some(amount => !count(amount))) return null;
      return { ...picked, herbs: { ...picked.herbs, [p.id]: picked.herbs[p.id] - 1 } };
    }
  }
}

function grant(state: GameState, book: GatheringState, prize: Prize): Partial<GameState> {
  const bazaar = state.bazaar;
  switch (prize) {
    case 'gift': return {};
    case 'ember': return book.embers + 1 === EMBERS_PER_FIRE ? collectSpiritFire(state, 'nether') : {};
    case 'coolEmbers': return { reforgeStones: state.reforgeStones + book.embers + 1 };
    case 'reforge': return { reforgeStones: state.reforgeStones + 1 };
    case 'core': {
      const ownedStarCores = grantStarCore(state, 'alchemy_core');
      return { ownedStarCores, ...reconcileCurios({ ...state, ownedStarCores }) };
    }
    case 'curio': return grantCurio(state, 'merchant_weights');
    case 'scroll': {
      const total = (bazaar.scrolls[thunder] ?? 0) + 1;
      const scrolls = { ...bazaar.scrolls, [thunder]: total % TECHNIQUE_SCROLLS_REQUIRED };
      const technique = total < TECHNIQUE_SCROLLS_REQUIRED ? {} :
        grantTreasure(state, { kind: 'technique', itemId: thunder, rarity: TECHNIQUE_TREASURE_RARITIES[thunder] }).nextState;
      return { ...technique, bazaar: { ...bazaar, scrolls } };
    }
    case 'seed': return { bazaar: { ...bazaar, seeds: { ...bazaar.seeds, crimson_ginseng: (bazaar.seeds.crimson_ginseng ?? 0) + 3 } } };
    default: return { bazaar: { ...bazaar, blueprints: { ...bazaar.blueprints, [prize]: (bazaar.blueprints[prize] ?? 0) + 1 } } };
  }
}

export function resolveGathering(state: GameState, action: GatheringAction, now: number): Partial<GameState> | null {
  if (!state.unlockedSystems.includes('market') || !count(now)) return null;
  const session = marketSession(state, now);
  if (action.session !== session) return null;
  const book = readLedger(state.bazaar.gathering, session);
  const host = hosts.find(id => id === action.merchantId);
  if (!book || !host) return null;
  const q = quotes(state, host).find(row => row.id === action.offerId);
  if (!q || (q.lane === 'private' && (book.invitations[host] ?? Infinity) > session)) return null;
  const slot = stamp(host, q.lane);
  if (book.exchanged[slot]) return null;
  const offer = viewOffer(state, book, q);
  if (offer.disabled) return null;
  const debit = pay(state, q.payment);
  if (!debit) return null;
  const credit = grant({ ...state, ...debit }, book, q.prize);
  const receipt = `${offer.give} ${offer.need} ${offer.unit} → ${offer.reward}`;
  const favor = (book.favor[host] ?? 0) + (q.lane === 'gift' ? 2 : 1);
  if (!count(favor)) return null;
  const invitations = { ...book.invitations };
  if (favor >= FAVOR_GATE) invitations[host] ??= session + 1;
  const gathering: GatheringState = {
    session, invitations, favor: { ...book.favor, [host]: favor },
    exchanged: { ...book.exchanged, [slot]: receipt },
    embers: q.prize === 'ember' ? (book.embers + 1) % EMBERS_PER_FIRE : q.prize === 'coolEmbers' ? 0 : book.embers,
  };
  return { ...debit, ...credit, bazaar: { ...(credit.bazaar ?? state.bazaar), gathering } };
}
