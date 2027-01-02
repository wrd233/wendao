import { lazy, Suspense, useEffect, useState, type KeyboardEvent } from 'react';
import { Moon, ScrollText, Sword, Leaf } from 'lucide-react';
import { CuratedStarIcon, SpiritStoneIcon } from '../visuals/GameIcons';
import { useShallow } from 'zustand/react/shallow';
import { SAVE_KEY } from '../../saveKey';
import { marketDisclosure } from '../../engine/craftDisclosure';
import { useInkScene } from '../../audio/useInkScene';
import { HEAVEN_EXCHANGE_COST } from '../../data/gacha';
import { useWorldStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { Action } from '../system';
import { CommonMarket } from './market/CommonMarket';
import '../../styles/scenes/market.css';
import './market/marketHall.css';

const AppraisalStage = lazy(() => import('./market/AppraisalStage'));
const NightMarket = lazy(() => import('./market/NightMarket'));
const Gathering = lazy(() => import('./market/Gathering'));
const SeekingMarket = lazy(() => import('./market/SeekingMarket'));

function MarketEaves({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 8Q5 9 9 4H15Q19 9 22 8L20 11H4ZM5 12V20M19 12V20M3 20H21M10 20V15H14V20" />
      <path d="M12 2V4M7 7H17" />
    </svg>
  );
}

const STOPS = [
  { id: 'common', name: '仙坊常市', icon: MarketEaves },
  { id: 'night', name: '夜渡鬼市', icon: Moon },
  { id: 'gathering', name: '雅集换宝', icon: Leaf },
  { id: 'seeking', name: '问剑寻宝', icon: Sword },
] as const;
type MarketMode = typeof STOPS[number]['id'];

function Purse({ seeking }: { seeking: boolean }) {
  const stones = useWorldStore(s => s.spiritStones);
  const tokens = useWorldStore(s => s.immortalSeekTokens);
  const picks = useWorldStore(s => s.pendingCuratedPick ? 1 + s.queuedCuratedPicks.length : 0);
  const { openSheet } = useSceneUi();
  return <>
    <span className="hall-stones num-tabular" data-hud-target="stones" aria-label={`灵石 ${formatNumber(stones)}`} title={`灵石 ${Math.floor(stones)}`}>
      <SpiritStoneIcon size={15} />{formatNumber(stones)}
    </span>
    {seeking && tokens > 0 && <span className="hall-tokens num-tabular"><ScrollText size={14} aria-hidden />寻仙令 {formatNumber(tokens)}</span>}
    {picks > 0 && <button type="button" className="ink-action hall-picks" onClick={() => openSheet('shell:curated')}>
      <CuratedStarIcon size={15} />择宝 ×{picks}
    </button>}
  </>;
}

export function MarketPanel() {
  const epoch = useWorldStore(s => s.saveEpoch);
  return <MarketHall key={epoch} />;
}

function MarketHall() {
  const { guide, sheet } = useSceneUi();
  const [appraising, setAppraising] = useState(false);
  const [mode, setMode] = useState<MarketMode>('common');
  useInkScene(mode === 'night' ? 'market' : mode === 'gathering' ? 'mist' : null);
  const free = useWorldStore(s => s.bazaar.freeRerolls > 0);
  const ready = useWorldStore(s => s.immortalSeekTokens > 0 || s.gacha.heavenShards >= HEAVEN_EXCHANGE_COST);
  const [played, remember] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem('wendao:market-book:v1');
      if (!raw) return;
      void import('../../engine/marketDao/archive').then(({ openPage, identity }) => {
        const s = useWorldStore.getState();
        const owner = identity(s, localStorage.getItem(SAVE_KEY + ':beforeReplace'));
        remember(openPage(s, owner, raw).nights > 0);
      }).catch(() => remember(false));
    } catch { return; }
  }, []);
  const gates = useWorldStore(useShallow(s => marketDisclosure(s, { history: played, tab: mode, guide: guide?.anchor, sheet })));
  // 方案 A：原「问剑寻宝」已退役并由星道「请星台」全面接管，仙坊专注常市、鬼市与雅集
  const stops = STOPS.filter(({ id }) => id === 'common' || (id !== 'seeking' && gates[id]));

  // Route changes are arrivals, not a permanent lock: the guide can stay up
  // while we switch tabs or finish a draw with the very last token.
  useEffect(() => {
    if (!guide?.anchor.startsWith('market-')) return;
    setAppraising(false);
    setMode(guide.anchor === 'market-gacha' ? 'seeking'
      : guide.anchor === 'market-night' ? 'night'
      : guide.anchor === 'market-gathering' ? 'gathering' : 'common');
  }, [guide]);
  useEffect(() => {
    if (!sheet?.startsWith('market:')) return;
    setAppraising(false);
    if (sheet.startsWith('market:slot:') || sheet === 'market:reserve') setMode('common');
    else if (sheet.startsWith('market:up:') || sheet === 'market:exchange') setMode('seeking');
    else if (sheet === 'market:night') setMode('night');
    else if (sheet === 'market:gathering') setMode('gathering');
    else if (sheet === 'market:wish') setMode(previous => previous === 'seeking' ? previous : 'common');
  }, [sheet]);

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = stops.length;
    const target = event.key === 'ArrowRight' ? (index + 1) % count :
      event.key === 'ArrowLeft' ? (index + count - 1) % count :
        event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : null;
    if (target === null) return;
    event.preventDefault();
    event.currentTarget.parentElement?.querySelectorAll('button')[target]?.focus();
    setMode(stops[target].id);
  }

  return (
    <SceneFrame variant="market" title="万宝仙坊" status={<Purse seeking={gates.seeking} />}>
      <div className="wd-market-root" data-ui="v16" data-scene="market" data-stop={mode}>
        <div className="wd-market-backdrop" aria-hidden="true">
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcSet="/art/scene-market-p.webp" />
            <img src="/art/scene-market.webp" alt="" className="wd-market-backdrop-art" draggable={false} />
          </picture>
          <div className="wd-market-backdrop-veil" />
        </div>
        <div className="market-hall" data-stop={mode}>
          <div className="hall-crossing">
            <div className="hall-stops" role="tablist" aria-label="仙坊切换">
              {stops.map(({ id, name, icon: Icon }, index) => (
                <button key={id} role="tab" type="button" id={`market-stop-${id}`} data-market-tab={id}
                  data-guide={id === 'night' ? 'market-night' : id === 'gathering' ? 'market-gathering' : undefined}
                  aria-controls="market-content" aria-selected={mode === id} tabIndex={mode === id ? 0 : -1}
                  aria-label={name} onClick={() => setMode(id)} onKeyDown={event => move(event, index)}>
                  <Icon size={16} strokeWidth={1.5} aria-hidden />
                  {name}
                  {id === 'common' && free && <i title="有免费刷新" />}
                  {id === 'seeking' && ready && <i title="可寻宝" />}
                </button>
              ))}
            </div>
            {gates.appraisal && (
              <Action
                tone="rite"
                size="compact"
                verb="掌眼乘局"
                className="wd-market-appraisal-btn"
                dataAttrs={{ 'data-guide': 'market-appraisal' }}
                onIntent={() => setAppraising(true)}
              />
            )}
          </div>
          {appraising && <Suspense fallback={<p className="hall-boarding" role="status">青灯引渡…</p>}>
            <AppraisalStage close={() => setAppraising(false)} />
          </Suspense>}
          <div className="hall-body" role="tabpanel" id="market-content" aria-labelledby={`market-stop-${mode}`} data-local-scroll>
            <Suspense fallback={<p className="scene-empty" role="status">掌灯迎客…</p>}>
              {mode === 'common' && <CommonMarket />}
              {mode === 'night' && <NightMarket />}
              {mode === 'gathering' && <Gathering />}
              {mode === 'seeking' && <SeekingMarket />}
            </Suspense>
          </div>
        </div>
      </div>
    </SceneFrame>
  );
}
