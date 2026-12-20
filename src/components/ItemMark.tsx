import { useEffect, useState, useRef } from 'react';
import { loadItemArt } from '../data/itemArt';
import { getItemIdentity, type ItemKind, ITEM_RESOURCES } from '../engine/itemCatalog';
import { getItemAvailability } from '../engine/itemAvailability';
import { useWorldStore as useGameStore } from '../store/worldStore';

const terms: Record<string, string> = {
  meditation: '吐纳',
  'cave-production': '洞府',
  pill: '服丹',
  meridian: '开穴',
  breakthrough: '破境',
  cultivation: '修炼',
  quest: '仙途录',
  'alchemy-suppression': '镇炉',
  'technique-deduction': '推演功法',
  tower: '锁妖塔',
  arena: '擂台',
  building: '建造',
  market: '市集',
  'relic-dissolution': '炼化法宝',
  'duplicate-relic': '重复法宝',
  chapter: '章赏',
  upgradeNatalWeapon: '祭炼本命',
  'gathering-payment': '以物易物',
  'tower-boss': '塔主',
  chest: '开匣',
  'treasure-draw': '寻宝',
  'qi-overflow': '灵气溢出',
  'tower-milestone': '登塔里程碑',
  'time-warp': '加速修行',
  'cave-seal': '洞府封印',
  incense: '香火',
  'law-study': '参悟法则',
  'star-idle': '星辰积累',
  'talent-rank': '提升天赋',
  constellation: '星宿',
  'full-star-duplicate': '满星复得',
  'duplicate-codex-pick': '重复图鉴',
  'treasure-exchange': '兑换珍宝',
  'initial-state': '初入山门',
  'tower-drop': '登塔掉落',
  'tower-sweep': '扫荡',
  'curated-pick': '天机择宝',
  synthesis: '合成',
  'farm-harvest': '灵田收成',
  mutation: '变异',
  'buy-on-plant': '播种时购买',
  furnace: '炼丹',
  'furnace-failure': '炼丹失败',
  equipRelicSlot: '佩戴',
  dissolveIdleRelic: '炼化闲置法宝',
  setNatalWeapon: '认主',
  toggleEquipTechnique: '装备功法',
  setMainTechnique: '主修',
  deduceTechniqueMastery: '推演',
  alchemy: '炼丹',
  'farm-plant': '播种',
  setBattlePill: '战备',
  prepareBattleMedicine: '备药',
  consumePill: '服用',
  'codex-synergy': '图鉴共鸣',
  'codex-milestone': '图鉴里程碑',
  placeCaveBuilding: '建造',
  buildingBlueprintMultiplier: '提升建筑',
  unlockTechnique: '研习',
  reforge: '洗练',
  'side-quest': '支线',
  'tower-special-floor': '特殊塔层',
};
function describe(keys: readonly string[]) {
  return [...new Set(keys.map((k) => terms[k.split(':')[0]]).filter(Boolean))].join('、');
}
// Herb silhouettes and pill cuts remain legible at twenty pixels.
const cuts: Record<string, [string, string]> = {
  green_spirit_grass: ['#8ae8b2', 'M12 22Q11 12 2 7Q11 7 12 16Q9 5 15 2Q18 8 14 15Q17 9 23 10Q16 14 12 22Z'],
  corrosive_vine: [
    '#c4a1ed',
    'M3 19L7 13L8 17C21 15 19 3 12 7Q7 11 14 10Q9 17 6 10L2 9L6 7C17 -6 29 14 11 19L10 23L8 20Z',
  ],
  crimson_ginseng: [
    '#f49165',
    'M10 6L4 3L11 3L13 1L15 4L21 5L15 7Q21 14 12 17L16 22L10 19L5 23L8 16Q2 11 10 6Z',
  ],
  qi_gathering_pill: ['#97dca8', 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12ZM6 15Q12 7 18 10Q14 16 6 15Z'],
  spirit_focus_pill: ['#a9ddff', 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12ZM12 5L15 12L12 19L9 12Z'],
  toxic_fiend_pill: ['#d4a4ee', 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12ZM6 8L12 11L18 8L12 18Z'],
  reforgeStones: ['#f5bc89', 'M2 17L6 5L17 2L22 10L16 21L7 22ZM15 4L7 13L12 12L10 20L18 9L13 10Z'],
};
type Props = {
  id: string;
  kind?: ItemKind;
  name?: string;
  size?: number;
  className?: string;
  interactive?: boolean;
};
export function ItemMark({
  id,
  kind = Object.hasOwn(ITEM_RESOURCES, id) ? 'resource' : 'relic',
  className,
  name,
  size = 24,
  interactive = false,
}: Props) {
  const item = getItemIdentity(kind, id);
  const cut = Object.hasOwn(cuts, id) ? cuts[id] : undefined;
  const key = cut ? null : (item?.artKey ?? null);
  const [art, setArt] = useState<Awaited<ReturnType<typeof loadItemArt>>>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const cancelHold = () => window.clearTimeout(timer.current);
  useEffect(() => cancelHold, []);
  function inspect() {
    cancelHold();
    if (dialog.current && !dialog.current.open) {
      setOpen(true);
      dialog.current.showModal();
    }
  }
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    if (key)
      void loadItemArt(key, size)
        .then((a) => {
          if (alive) setArt(a);
        })
        .catch(() => {});
    return () => {
      alive = false;
    };
  }, [key, size]);
  const label = name || item?.name || (id === 'reforgeStones' ? '洗练石' : '物品');
  const mark = cut ? (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={label}
      style={{ verticalAlign: 'middle', display: 'inline-block' }}
    >
      <path
        fill={cut[0]}
        d={cut[1]}
        stroke="#163432"
        strokeWidth="1.4"
        strokeLinejoin="round"
        fillRule="evenodd"
      />
    </svg>
  ) : art && art.artKey === key ? (
    <img
      className={className}
      alt={label}
      src={art.url}
      width={size}
      height={size}
      style={{ display: 'inline-block', verticalAlign: 'middle', objectFit: 'contain' }}
    />
  ) : (
    <span
      className={className}
      aria-label={label}
      style={{ display: 'inline-grid', placeItems: 'center', width: size, height: size }}
    >
      {label[0]}
    </span>
  );
  if (!interactive || !item) return mark;
  const use = describe(item.uses);
  const source = describe(item.sources);
  return (
    <>
      <button
        type="button"
        aria-label={'查看' + label}
        style={{
          background: 'none',
          border: 0,
          padding: 3,
          minHeight: 32,
          minWidth: 32,
          lineHeight: 1,
          touchAction: 'manipulation',
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          inspect();
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse') timer.current = window.setTimeout(inspect, 480);
        }}
        onPointerUp={cancelHold}
        onPointerCancel={cancelHold}
        onPointerLeave={cancelHold}
        onClick={inspect}
      >
        {mark}
      </button>
      <dialog
        ref={dialog}
        style={{
          margin: 'auto',
          background: '#102329',
          color: '#efe3c7',
          maxWidth: 'min(320px,90vw)',
          border: '1px solid #bda47366',
          padding: 22,
          lineHeight: 1.8,
        }}
        onClose={() => setOpen(false)}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {open && (
          <>
            <ItemMark kind={kind} id={id} size={64} /> <strong>{label}</strong>
            <Quantity id={id} kind={kind} />
            {source && <p>可从{source}获得</p>}
            {use && <p>用于{use}</p>}
          </>
        )}
        <button type="button" onClick={() => dialog.current?.close()}>
          收起
        </button>
      </dialog>
    </>
  );
}
function Quantity({ kind, id }: { kind: ItemKind; id: string }) {
  const count = useGameStore((s) => getItemAvailability(s, kind, id)?.quantity);
  return count == null ? null : <p>现有 {count}</p>;
}
