import { lazy, Suspense, useEffect, useState, type KeyboardEvent } from 'react';
import { Gem, Moon, ScrollText, Sparkles, Sword, Leaf } from 'lucide-react';
import { useInkScene } from '../../audio/useInkScene';
import { HEAVEN_EXCHANGE_COST } from '../../data/gacha';
import { useWorldStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { CommonMarket } from './market/CommonMarket';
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

function Purse() {
  const stones = useWorldStore(s => s.spiritStones);
  const tokens = useWorldStore(s => s.immortalSeekTokens);
  const picks = useWorldStore(s => s.pendingCuratedPick ? 1 + s.queuedCuratedPicks.length : 0);
  const { openSheet } = useSceneUi();
  return <>
    <span className="hall-stones num-tabular" title={`灵石 ${Math.floor(stones)}`}>
      <Gem size={14} aria-hidden />{formatNumber(stones)} 灵石
    </span>
    <span className="hall-tokens num-tabular"><ScrollText size={14} aria-hidden />寻仙令 {formatNumber(tokens)}</span>
    {picks > 0 && <button type="button" className="ink-action hall-picks" onClick={() => openSheet('shell:curated')}>
      <Sparkles size={13} aria-hidden />择宝 ×{picks}
    </button>}
  </>;
}

export function MarketPanel() {
  const { guide, sheet } = useSceneUi();
  const [appraising, setAppraising] = useState(false);
  const [mode, setMode] = useState<MarketMode>('common');
  useInkScene(mode === 'night' ? 'market' : mode === 'gathering' ? 'mist' : null);
  const free = useWorldStore(s => s.bazaar.freeRerolls > 0);
  const ready = useWorldStore(s => s.immortalSeekTokens > 0 || s.gacha.heavenShards >= HEAVEN_EXCHANGE_COST);

  // A quest may navigate directly to a sheet while another part of the market is open.
  useEffect(() => {
    if (guide?.anchor.startsWith('market-')) setAppraising(false);
    if (guide?.anchor === 'market-gacha') setMode('seeking');
    else if (guide?.anchor.startsWith('market-')) setMode('common');
  }, [guide]);
  useEffect(() => {
    if (sheet?.startsWith('market:')) setAppraising(false);
    if (sheet?.startsWith('market:slot:') || sheet === 'market:reserve') setMode('common');
    if (sheet?.startsWith('market:up:') || sheet === 'market:exchange') setMode('seeking');
  }, [sheet]);

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = STOPS.length;
    const target = event.key === 'ArrowRight' ? (index + 1) % count :
      event.key === 'ArrowLeft' ? (index + count - 1) % count :
        event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : null;
    if (target === null) return;
    event.preventDefault();
    event.currentTarget.parentElement?.querySelectorAll('button')[target]?.focus();
    setMode(STOPS[target].id);
  }

  return (
    <SceneFrame variant="market" title="万宝仙坊" status={<Purse />}>
      <div className="market-hall" data-stop={mode}>
        <div className="hall-crossing">
        <div className="hall-stops" role="tablist" aria-label="仙坊切换">
          {STOPS.map(({ id, name, icon: Icon }, index) => (
            <button key={id} role="tab" type="button" id={`market-stop-${id}`} data-market-tab={id}
              aria-controls="market-content" aria-selected={mode === id} tabIndex={mode === id ? 0 : -1}
              aria-label={name} onClick={() => setMode(id)} onKeyDown={event => move(event, index)}>
              <Icon size={16} strokeWidth={1.5} aria-hidden />
              {name}
              {id === 'common' && free && <i title="有免费刷新" />}
              {id === 'seeking' && ready && <i title="可寻宝" />}
            </button>
          ))}
        </div>
        <button type="button" className="hall-ferry" aria-haspopup="dialog" onClick={() => setAppraising(true)}>
          <span aria-hidden>渡</span>掌眼乘局
        </button>
        </div>
        {appraising && <Suspense fallback={<p className="hall-boarding" role="status">青灯引渡…</p>}>
          <AppraisalStage close={() => setAppraising(false)} />
        </Suspense>}
        <div className="hall-body" role="tabpanel" id="market-content" aria-labelledby={`market-stop-${mode}`}>
          <Suspense fallback={<p className="scene-empty" role="status">掌灯迎客…</p>}>
            {mode === 'common' && <CommonMarket />}
            {mode === 'night' && <NightMarket />}
            {mode === 'gathering' && <Gathering />}
            {mode === 'seeking' && <SeekingMarket />}
          </Suspense>
        </div>
      </div>
    </SceneFrame>
  );
}
