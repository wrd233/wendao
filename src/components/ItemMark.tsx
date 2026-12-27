import { useEffect, useState, useRef } from 'react';
import { loadItemArt } from '../data/itemArt';
import { getItemIdentity, type ItemKind, ITEM_RESOURCES } from '../engine/itemCatalog';
import { getItemAvailability } from '../engine/itemAvailability';
import { useWorldStore as useGameStore } from '../store/worldStore';
import { CategoryArtworkIcon } from './visuals/GameIcons';

function fallbackArtKind(kind: ItemKind, id: string): 'starCore' | 'curio' | 'spiritFire' | 'blueprint' | 'technique' | 'herb' | 'pill' | 'relic' | 'resource' {
  if (kind === 'star-core' || id.includes('core') || id.includes('star')) return 'starCore';
  if (kind === 'codex' || id.includes('curio') || id.includes('stele')) return 'curio';
  if (kind === 'spirit-fire' || id.includes('fire') || id.includes('flame')) return 'spiritFire';
  if (kind === 'blueprint' || id.includes('blueprint')) return 'blueprint';
  if (kind === 'technique' || id.startsWith('tech_')) return 'technique';
  if (kind === 'herb' || kind === 'seed' || id.startsWith('herb_')) return 'herb';
  if (kind === 'pill' || id.startsWith('pill_')) return 'pill';
  if (kind === 'resource') return 'resource';
  return 'relic';
}

function fallbackArtTone(kind: ItemKind, rarity?: string | null): 'gold' | 'jade' | 'violet' | 'crimson' | 'cyan' {
  if (kind === 'spirit-fire') return 'crimson';
  if (kind === 'star-core') return 'cyan';
  if (kind === 'herb' || kind === 'seed') return 'jade';
  if (rarity === 'mythic' || rarity === 'immortal') return 'gold';
  if (rarity === 'epic') return 'violet';
  if (rarity === 'rare') return 'jade';
  return 'gold';
}

const terms: Record<string, string> = {
  'first-ever-arena-win':'历世首胜', 'arena-standing':'论道排名',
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
const signs = import.meta.glob<string>('../assets/v8-28c/*.svg',{query:'?url&no-inline',import:'default'});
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
  const compact=signs['../assets/v8-28c/'+id+'.svg'];
  const key = typeof compact==='function' && (kind!=='relic' || size<=40) ? 'sign:'+id : (item?.artKey ?? null);
  const [art, setArt] = useState<{artKey:string;url:string}|null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [expanded, expand] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const cancelHold = () => window.clearTimeout(timer.current);
  useEffect(() => cancelHold, []);
  function inspect() {
    cancelHold();
    if (trigger.current?.closest("dialog[open]")) { expand(true); return; }
    if (dialog.current && !dialog.current.open) {
      setOpen(true);
      dialog.current.showModal();
    }
  }
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    if (key)
      void (key.startsWith('sign:') ? compact().then(url=>({artKey:key,url})) : loadItemArt(key, size))
        .then((a) => {
          if (alive) setArt(a);
        })
        .catch(() => {});
    return () => {
      alive = false;
    };
  }, [key, size, compact]);
  const label = name || item?.name || (id === 'arenaPrestige' ? '威望' : id === 'reforgeStones' ? '洗练石' : '物品');
  const mark = art && art.artKey === key ? (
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
      className={`afk-item-fallback ${className ?? ''}`.trim()}
      aria-label={label}
      style={{ display: 'inline-grid', placeItems: 'center', width: size, height: size }}
    >
      <CategoryArtworkIcon
        kind={fallbackArtKind(kind, id)}
        tone={fallbackArtTone(kind, item?.rarity)}
        size={Math.max(18, Math.round(size * 0.92))}
      />
    </span>
  );
  if (!interactive || !item) return mark;
  const use = describe(item.uses);
  const source = describe(item.sources);
  return (
    <>
      <button
        type="button"
        ref={trigger}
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
      {expanded && <span role="region" aria-label={label} data-item-inspect="">
        <strong>{label}</strong>
        <Quantity id={id} kind={kind}/>
        {source && <span>可从{source}获得</span>}
        {use && <span>用于{use}</span>}
        <button type="button" autoFocus onClick={()=>{expand(false);trigger.current?.focus()}}
          onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();e.currentTarget.click()}}}>收起</button>
      </span>}
      <dialog
        ref={dialog}
        className="afk-item-inspect-dialog"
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
