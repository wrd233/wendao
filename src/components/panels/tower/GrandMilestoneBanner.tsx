import { useEffect } from 'react';
import { Flame, Sparkles, Star, Swords, X } from 'lucide-react';
import { portraitFile } from '../../chronicle/InkAvgBlocking';
import type { GameState } from '../../../types/game';
import { ActionForgeButton } from '../../gameUi';

export interface GrandMilestoneBeatDef {
  id: string;
  stage: number;
  mode: 'toast' | 'modal';
  eyebrow: string;
  title: string;
  speaker?: string;
  portrait?: 'keeper' | 'ferryman-guest' | 'traveler';
  storyLine: string;
  mechanicTitle: string;
  mechanicSummary: string;
  primaryAction: 'continue' | 'star-call' | 'hub-breakthrough';
  primaryLabel: string;
  secondaryLabel?: string;
}

export const GRAND_MILESTONE_BEATS: readonly GrandMilestoneBeatDef[] = [
  {
    id: 'beat_first_tower_win',
    stage: 1,
    mode: 'toast',
    eyebrow: '1-1 首刃见石',
    title: '青林外域 · 连闯已启',
    speaker: '老陈',
    portrait: 'keeper',
    storyLine: '塔底妖影初碎，灵石滚落石阶。别停手——每多破一关，山门挂机灵石就会立刻抬档！',
    mechanicTitle: '无缝连闯 × 挂机抬速',
    mechanicSummary: '无需退场，一口气往前冲；战损过高随时可点右上角「稳妥离塔」。',
    primaryAction: 'continue',
    primaryLabel: '继续连闯',
  },
  {
    id: 'beat_tower_two_shenlv',
    stage: 5,
    mode: 'modal',
    eyebrow: '1-5 首阶节点 · 执律司现身',
    title: '挂机翻倍 · 沈律拦路',
    speaker: '执律使·沈律',
    portrait: 'ferryman-guest',
    storyLine: '「炼气散修能连破五关，塔底石碑都震了半寸。把你怀里那本无字册交出来登记——再往前走，执律司可不会只派杂妖试探！」',
    mechanicTitle: '新机制 · 挂机产速首次翻倍',
    mechanicSummary: '打通 1-5 后挂机灵石跃升至 36/分；前方 1-10 将开启【请星台】与【藏剑阁】，继续推进！',
    primaryAction: 'continue',
    primaryLabel: '无惧执律 · 继续连闯',
  },
  {
    id: 'beat_star_altar_open',
    stage: 10,
    mode: 'modal',
    eyebrow: '1-10 重磅解封 · 星盘裂隙初开',
    title: '请星台开启 · 赠 10 张请星令',
    speaker: '老陈',
    portrait: 'keeper',
    storyLine: '「十关既破，头顶星穹裂开一道金缝——一万年前陨落的古修大能残影正回应你的剑意。单打独斗太慢，拿上这十张请星令，去请星台亲手召出你的首位护道人！」',
    mechanicTitle: '新系统 · 请星台抽卡 & 藏剑阁',
    mechanicSummary: '已为你备好 10 张请星令！首十连必出 1 位随机五转核心大能（抽中自动编入出战席，进塔并肩作战）；同时可去藏剑阁淬锋主兵。',
    primaryAction: 'star-call',
    primaryLabel: '领 10 令直赴请星台（首十连）',
    secondaryLabel: '先领 10 令继续冲关',
  },
  {
    id: 'beat_heart_demon_open',
    stage: 25,
    mode: 'modal',
    eyebrow: '1-25 新机制解封 · 引煞燃魔',
    title: '心魔初启 · 劫煞奖池',
    speaker: '老陈',
    portrait: 'keeper',
    storyLine: '「连斩二十五关，杀伐之气已引动塔内煞脉——心魔缠上剑脊既是凶险，也是肥肉。敢扛高档劫煞，斩出的秘匣与灵石成倍往上翻！」',
    mechanicTitle: '新机制 · 心魔三档（清澄 → 躁动 → 劫煞）',
    mechanicSummary: '连闯积攒心魔值：心魔越高，怪越凶且会刷出劫煞宝怪/魔将，同时心魔奖池与高爆秘匣倍率大涨。见好就收点「稳妥离塔」，败退会损失部分未锁奖池。',
    primaryAction: 'continue',
    primaryLabel: '明了 · 迎战心魔',
  },
  {
    id: 'beat_small_cycle_boss5',
    stage: 50,
    mode: 'modal',
    eyebrow: '1-50 镇域大妖王伏诛',
    title: '青林外域已平 · 筑基在望',
    speaker: '老陈',
    portrait: 'keeper',
    storyLine: '「玄鳞妖蟒伏诛，青林外域彻底打穿！你这一身炼气根基已经压不住了——回仙山渡九雷破入筑基，后崖藏着一块旧历仙窍，五方洞府正等你开阵聚灵。」',
    mechanicTitle: '下境预告 · 渡劫筑基开【五方洞府】',
    mechanicSummary: '筑基解锁 5×5 五行相生洞府与灵田，同时打通第二域「灵雾古林（2-1 ~ 2-50）」与更强装备星阶。',
    primaryAction: 'hub-breakthrough',
    primaryLabel: '归山准备筑基',
    secondaryLabel: '留在塔前',
  },
];

export function pickGrandMilestoneBeatForClear(
  state: Pick<GameState, 'grandTowerScale' | 'reincarnationCount' | 'ascensionCount' | 'storyJournal'>,
  clearedStage: number,
  skippedStages: readonly number[] = [],
): GrandMilestoneBeatDef | null {
  if (state.grandTowerScale !== 600 || state.reincarnationCount > 0 || state.ascensionCount > 0) return null;
  if (state.storyJournal?.skipStoryBeats) return null;
  const seen = new Set<string>(state.storyJournal?.seenBeats ?? []);
  const touched = new Set<number>([clearedStage, ...skippedStages]);
  for (const beat of GRAND_MILESTONE_BEATS) {
    if (touched.has(beat.stage) && !seen.has(beat.id)) {
      return beat;
    }
  }
  return null;
}

interface GrandMilestoneBannerProps {
  beat: GrandMilestoneBeatDef;
  onPrimary: (beat: GrandMilestoneBeatDef) => void;
  onSecondary: (beat: GrandMilestoneBeatDef) => void;
}

export function GrandMilestoneBanner({ beat, onPrimary, onSecondary }: GrandMilestoneBannerProps) {
  useEffect(() => {
    if (beat.mode !== 'toast') return;
    const timer = window.setTimeout(() => onSecondary(beat), 5800);
    return () => window.clearTimeout(timer);
  }, [beat, onSecondary]);

  const avatar = beat.portrait ? portraitFile(beat.portrait) : null;

  if (beat.mode === 'toast') {
    return (
      <aside className="gt-milestone-toast" role="status" data-v12-milestone={beat.id}>
        {avatar && (
          <img
            src={import.meta.env.BASE_URL + avatar}
            alt={beat.speaker ?? ''}
            className="gt-milestone-toast-avatar"
            draggable={false}
          />
        )}
        <div className="gt-milestone-toast-copy">
          <div className="gt-milestone-toast-head">
            <span className="gt-milestone-pill">{beat.eyebrow}</span>
            <strong>{beat.title}</strong>
          </div>
          <p>{beat.storyLine}</p>
        </div>
        <button
          type="button"
          className="gt-milestone-toast-close"
          aria-label="关闭提示"
          onClick={() => onSecondary(beat)}
        >
          <X size={15} aria-hidden="true" />
        </button>
      </aside>
    );
  }

  return (
    <div className="gt-milestone-overlay" role="dialog" aria-modal="true" aria-label={beat.title} data-v12-milestone={beat.id}>
      <section className="gt-milestone-card" data-surface="lacquer">
        <header className="gt-milestone-card-head">
          <span className="gt-milestone-eyebrow">
            {beat.stage === 10 ? <Star size={13} aria-hidden="true" /> : beat.stage === 25 ? <Flame size={13} aria-hidden="true" /> : <Sparkles size={13} aria-hidden="true" />}
            {beat.eyebrow}
          </span>
          <h3>{beat.title}</h3>
        </header>

        <div className="gt-milestone-story">
          {avatar && (
            <img
              src={import.meta.env.BASE_URL + avatar}
              alt={beat.speaker ?? ''}
              className="gt-milestone-avatar"
              draggable={false}
            />
          )}
          <div className="gt-milestone-dialogue">
            {beat.speaker && <strong>{beat.speaker}</strong>}
            <p>{beat.storyLine}</p>
          </div>
        </div>

        <div className="gt-milestone-mech">
          <div className="gt-milestone-mech-head">
            <Swords size={14} aria-hidden="true" />
            <strong>{beat.mechanicTitle}</strong>
          </div>
          <p>{beat.mechanicSummary}</p>
        </div>

        <footer className="gt-milestone-actions">
          {beat.secondaryLabel && (
            <button
              type="button"
              className="ink-action"
              data-v12-milestone-secondary
              onClick={() => onSecondary(beat)}
            >
              {beat.secondaryLabel}
            </button>
          )}
          <ActionForgeButton
            tone="gold"
            data-v12-milestone-primary
            onClick={() => onPrimary(beat)}
          >
            {beat.primaryLabel}
          </ActionForgeButton>
        </footer>
      </section>
    </div>
  );
}
