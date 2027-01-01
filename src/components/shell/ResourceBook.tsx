import { useState } from 'react';
import { BookOpen, Sparkles } from 'lucide-react';
import { HERB_MAP } from '../../data/herbs';
import { getRealmByIndex } from '../../data/realms';
import { readStarGuardians } from '../../engine/starGuardians/engine';
import { readWorldBossState } from '../../engine/worldBossMetaEngine';
import { DEW_SECONDS, MAX_WARP_SECONDS } from '../../engine/progressionEngine';
import type { GameState } from '../../types/game';
import { useWorldStore } from '../../store/worldStore';
import { JadeCard } from '../gameUi/JadePopover';
import { InkDialog } from '../modals/InkDialog';
import {
  BreakthroughBoltIcon,
  CaveIcon,
  CofferChestIcon,
  CuratedStarIcon,
  QiOrbIcon,
  SpiritStoneIcon,
  SwordIcon,
  TimeDewIcon,
} from '../visuals/GameIcons';

export const exact = (v: number) => v.toLocaleString('zh-CN', { maximumSignificantDigits: 17 });
type Row = [id: string, name: string, count: number, source: string, use: string];

function RowGlyph({ id }: { id: string }) {
  if (id === 'timeDew') return <TimeDewIcon size={15} />;
  if (id === 'body' || id === 'spirit') return <QiOrbIcon size={15} />;
  if (id === 'grass' || id === 'ginseng' || id === 'snowbell' || id === 'orchid' || id === 'lotus') return <CaveIcon size={15} />;
  if (id === 'reforge' || id === 'fragments') return <SwordIcon size={15} />;
  if (id === 'daoEssence' || id === 'daoFruits' || id === 'immortalSource' || id === 'faith') return <BreakthroughBoltIcon size={15} />;
  if (id.startsWith('longevity.')) return <CofferChestIcon size={15} />;
  if (id === 'tokens' || id === 'factionTickets' || id === 'starJade' || id === 'starShards' || id === 'starDust' || id === 'talentPoints' || id === 'deduction' || id === 'starCoreShards' || id.startsWith('traces.')) {
    return <CuratedStarIcon size={15} />;
  }
  if (id === 'bossTickets' || id === 'crystals' || id === 'heavenShards') return <Sparkles size={14} aria-hidden="true" />;
  return <SpiritStoneIcon size={15} />;
}

// Read on demand only. Traces and chests are distinct balances even when their names share a prefix.
export function accounts(s: GameState) {
  const m = readStarGuardians(s).materials;
  const boss = readWorldBossState(s);
  const herb = (id: string, key: string): Row =>
    [key, HERB_MAP[id].name, s.herbs[id] ?? 0, '洞府药圃、闯塔', '丹房用药，田间未采的植株另计'];
  return {
    meridian: [
      ['timeDew', '岁月凝露', s.timeDew, '灵气溢出、镇妖碑封赏', '加速修行'],
      ['body', '炼体经验', s.bodyTemperExp, '淬体积累', '累计进境，无需领取'],
    ],
    alchemy: [
      ['spirit', '神识', s.spirit, '吐纳恢复', '手动压炉、渡劫护身'],
      herb('green_spirit_grass', 'grass'), herb('crimson_ginseng', 'ginseng'), herb('snowbell', 'snowbell'),
    ],
    cave: [herb('jade_dew_orchid', 'orchid'), herb('ancient_star_lotus', 'lotus')],
    gear: [['reforge', '洗练石', s.reforgeStones, '仙坊、秘匣', '铭纹殿洗练']],
    market: [['heavenShards', '天机碎片', s.gacha.heavenShards, '旧宝池满星重获', '旧物留存，与请星台碎玉分开']],
    sect: [['faith', '宗门香火', s.sect.faith, '宗门供奉', '宗门事务']],
    prestige: [
      ['daoFruits', '道果', s.daoFruits, '兵解轮回', '渡口传承'],
      ['immortalSource', '仙源', s.immortalSource, '飞升、深渊', '仙源天赋'],
    ],
    laws: [['daoEssence', '道韵', s.daoEssence, '闯塔、洞天核', '领悟法则']],
    clones: [
      ['memoirs', '游记（游历手札）', s.clones.memoirs, '分身游历', '查阅见闻'],
      ['fragments', '古宝碎片（器胚残片）', s.clones.fragments, '分身游历', '巡天道印合铸'],
    ],
    codex: [['starCoreShards', '星核碎片', s.starCoreShards, '论道台', '合炼套装星核']],
    boss: [
      ['bossTickets', '讨伐令', boss.tickets, '随时间恢复', '讨伐或扫荡旧敌'],
      ['crystals', '镇世魂晶', boss.crystals, '讨伐或扫荡', '镇世碑兑换'],
    ],
    talents: [
      ['talentPoints', '悟道点（天赋点）', s.talentPoints, '静悟、闯塔', '点亮星宿'],
      ['starDust', '星辉（星尘）', s.starDust, '问道星盘', '星辉余悟'],
      ['deduction', '推演点', s.deductionPoints, '燃念推演', '换取悟道点'],
    ],
    stars: [
      ['tokens', '请星令（寻仙令）', s.immortalSeekTokens, '请星首礼、闯塔、破境', '普通请星'],
      ['factionTickets', '阵营星帖', m.factionTickets, '闯塔', '阵营请星'],
      ['starJade', '尊者星陨玉', m.starJade, '闯塔', '尊者请星'],
      ['starShards', '天机碎玉', m.starShards, '重复请星', '请星台直换'],
      ['guMortal', '凡阶仙蛊精粹', m.guMortal, '闯塔、闭关', '凡阶养蛊'],
      ['guImmortal', '仙阶仙蛊精粹', m.guImmortal, '闯塔、闭关', '仙阶养蛊'],
      ['guVenerable', '尊阶仙蛊精粹', m.guVenerable, '闯塔、闭关', '尊阶养蛊'],
      ['aperture', '仙窍灵材', m.apertureMat, '闭关', '开仙窍'],
      ['apertureScrolls', '仙窍自选秘卷', m.apertureSelectScrolls, '开窍积累', '自选仙窍'],
      ['sandCyan', '青星砂', m.sandCyan, '闯塔、闭关', '青砂铭刻'],
      ['sandViolet', '紫星砂', m.sandViolet, '闯塔', '紫砂铭刻'],
      ...Object.entries({ court: '天庭', shadow: '魔道', domains: '五域', rogue: '散修' })
        .map(([id, name]): Row => ['traces.' + id, name + '道痕', m.traces[id as keyof typeof m.traces], '请星', '只供本派升转']),
    ],
    chests: Object.entries(s.longevityChests).map(([id, count]): Row =>
      ['longevity.' + id, getRealmByIndex(Number(id)).name + '长生匣（岁华秘匣）', count!, '闯塔、闭关', '按所得境界启匣']),
  } satisfies Record<string, Row[]>;
}

type Section = keyof ReturnType<typeof accounts>;
export function ResourceBook({ section }: { section?: Section }) {
  const state = useWorldStore();
  const [expanded, expand] = useState<string>();
  const [query, search] = useState('');
  const book = accounts(state);
  const rows = section ? book[section] : Object.values(book).flat().filter(([, name]) => name.includes(query.trim()));
  return <div className="resource-book">
    {!section && <input type="search" aria-label="按原名查灵资" placeholder="按原名查灵资" value={query} onChange={e => search(e.target.value)} />}
    {rows.map(([id, name, count, source, usage]) => <div key={id} data-account={id} className="rb-row">
      <button type="button" aria-expanded={expanded === id} onClick={() => expand(expanded === id ? undefined : id)}>
        <span className="rb-name"><RowGlyph id={id} /><span>{name}</span></span>
        <b className="num-tabular">{exact(count)}</b>
      </button>
      {expanded === id && <p className="rb-meta"><span>来源：{source}</span><span>用途：{usage}</span></p>}
    </div>)}
    {!rows.length && <p className="rb-empty">没有找到这件灵资。</p>}
  </div>;
}

export function SceneResources({ section, label = '灵资明细', compact = false }: { section?: Section; label?: string; compact?: boolean }) {
  const [open, show] = useState(false);
  return <>
    <button
      className={compact ? 'fd-util-pill resource-trigger' : 'ink-action resource-trigger'}
      type="button"
      onClick={e => {
        e.currentTarget.focus({ preventScroll: true }); show(true);
      }}
    >
      {compact && <BookOpen size={12} aria-hidden="true" />}
      <span>{label}</span>
    </button>
    {open && <JadeCard title={label} onClose={() => show(false)}><ResourceBook section={section} /></JadeCard>}
  </>;
}

export function DewPreview({ compact = false }: { compact?: boolean }) {
  const [open, show] = useState(false);
  const dew = useWorldStore(s => s.timeDew);
  const seconds = useWorldStore(s => s.timeWarpRemainingSec);
  if (!open && dew < 1 && seconds <= 0) return null;
  const label = seconds > 0 ? `凝露 ${Math.ceil(seconds)}秒` : compact ? `凝露 ×${Math.floor(dew)}` : '用凝露加速';
  return <>
    <button
      type="button"
      className={compact ? 'fd-util-pill is-dew resource-trigger' : 'ink-action resource-trigger'}
      onClick={() => show(true)}
      aria-label="用凝露加速"
    >
      <TimeDewIcon size={13} />
      <span>{label}</span>
    </button>
    {open && <InkDialog title="岁月凝露" onClose={() => show(false)}>
      <div className="resource-book">
        <p>持有 {exact(dew)} 滴 · 剩余加速 {Math.ceil(seconds)} 秒</p>
        <p>每滴续 {DEW_SECONDS / 60} 分钟，最多同时积存 {MAX_WARP_SECONDS / 60} 分钟。</p>
        <button type="button" className="ink-primary" disabled={dew < 1 || seconds + DEW_SECONDS > MAX_WARP_SECONDS}
          onClick={() => { useWorldStore.getState().useTimeDewWarp(); show(false); }}>用一滴</button>
      </div>
    </InkDialog>}
  </>;
}
