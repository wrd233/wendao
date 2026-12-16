import { memo } from 'react';
import { ArrowRight, ChevronRight, Waves } from 'lucide-react';
import type { GameState } from '../../../types/game';
import { lifeLabel, yearLabel } from '../../../engine/chronicle/chronology';
import { worldYear } from '../../../engine/chronicle/livesClock';
import { ferryRealm } from '../../../engine/prestige/ferry';
import { IMMORTAL_REALM_INDEX } from '../../../data/realms';
import { DESTINY_MAP } from '../../../data/destinies';
import { useSceneUi } from '../../layout/SceneUi';

interface FerryProps {
  state: GameState;
  tier: 1 | 2 | 3;
  available: boolean;
  fruits: number;
  readyRealm?: string;
  onSail: (mode: 'review' | 'quick') => void;
  onSky: () => void;
}

// The letter, the willow and the uncut rope share one bank. Nothing in
// this layer moves the world clock, chooses a reward or consumes a draw.
const Landing = memo(function Landing() {
  return <div className="ferry-landing" aria-hidden="true">
    <div className="ferry-bank">
      <img src="/art/exploration/ferry-p.webp" alt="" draggable={false} />
      <div className="ferry-lamp" />
    </div>
    <div className="ferry-silk" />
    <svg className="ferry-maple" viewBox="0 0 168 252" fill="none">
      <defs>
        <g id="ferry-leaf">
          <path d="M-14-1l5-1-1-5 7 4L-3-8 0-7 2-14 5-6 9-8 8 0 15-3 12 4 6 6 10 11 1 8-9 12-5 6Z" fill="currentColor" />
          <path d="M1 16Q-2 9 2-10M0 5L-8 0M1 4L8 1" stroke="#f1c583" strokeOpacity=".54" strokeWidth=".8" />
        </g>
      </defs>
      <use href="#ferry-leaf" x="71" y="72" color="#b96937" />
      <use href="#ferry-leaf" transform="translate(109 186) rotate(59) scale(.56)" color="#a25c34" />
      <use href="#ferry-leaf" transform="translate(46 25) rotate(-45) scale(.49)" color="#d9a458" />
    </svg>
  </div>;
});

export function FerryStage({ state, tier, available, fruits, readyRealm, onSail, onSky }: FerryProps) {
  const { openSheet } = useSceneUi();
  const returned = state.reincarnationCount > 0;
  const immortal = state.realmIndex === IMMORTAL_REALM_INDEX;
  const realm = ferryRealm(state);
  const newStart = returned && state.realmIndex < 5;
  const openTree = () => openSheet('prestige:upgrades');
  const destiny = state.activeDestinyId && DESTINY_MAP[state.activeDestinyId];
  const showSky = tier === 3 || state.ascensionCount > 0;
  const skyLabel = !immortal && tier < 3 ? '上界旧游' : '九霄仙门';
  const mark = immortal ? '返凡' : returned ? '故游' : '初至';
  const passage = immortal ? '仙源仍在。要再看一回人间么？'
    : returned ? '道果树上，旧路还认得你。'
    : '不急，船还系在岸上。';
  return <section className="ferry-stage" data-ferry-tier={tier} data-local-scroll="" aria-label="秋江渡口">
    <Landing />
    <div className="ferry-river">
      <div className="ferry-speech">
        <p className="ferry-year">
          {lifeLabel(state.reincarnationCount + 1)}<i />天地{yearLabel(worldYear(state))}<i />{realm}
        </p>
        <h3>{immortal ? '云尽见江' : returned ? '渡口重逢' : '秋江待渡'}<em>{mark}</em></h3>
        <div className="ferry-keeper">
          <b>守卷人</b>
          <p>{passage}
            {!immortal && <span>{returned ? '至于未了的因果，去秘境里寻。' : '临行前，再回头看一眼吧。'}</span>}
          </p>
        </div>
        <div className="ferry-crossing">
          {newStart
            ? <button type="button" className="ferry-board" data-ferry-upgrades="" onClick={openTree}>
              <span>参悟道果树</span><small>{state.daoFruits} 枚道果</small><ArrowRight size={17} />
            </button>
            : <button type="button" className="ferry-board" data-ferry-sail="" data-guide="prestige-rebirth"
              disabled={!available} onClick={() => onSail('review')}>
              <span>回望本世 · {immortal ? '重入凡尘' : '启程兵解'}</span><ArrowRight size={18} />
            </button>}
          {returned && available && <button type="button" className="ferry-skip" data-ferry-quick=""
            onClick={() => onSail('quick')}>熟路直渡<ChevronRight size={15} /></button>}
        </div>
        {!available
          ? <p className="ferry-moor">{state.realmIndex < 5 ? '修至元婴，便可再渡。' : '待眼前一劫落定，再登舟。'}</p>
          : <button type="button" className="ferry-look" data-guide="rebirth-preview" onClick={() => openSheet('prestige:preview')}>
            <Waves size={17} aria-hidden="true" />轮回推演镜<i />此行可得 <b>{fruits}</b> 道果<ChevronRight size={13} />
          </button>}
      </div>
      {(tier > 1 || showSky) && <nav className="ferry-jetty" aria-label="渡口旧迹">
        {!newStart && <button type="button" data-ferry-upgrades="" onClick={openTree}>道果树<small>{state.daoFruits} 枚道果</small></button>}
        <button type="button" data-ferry-karma="" onClick={() => openSheet('prestige:karma')}>
          因果秘境殿<small>{readyRealm ?? (state.clearedKarmaRealms.length ? '已破 ' + state.clearedKarmaRealms.length + ' 座' : '初探去处')}</small>
        </button>
        <button type="button" data-ferry-more="" onClick={() => openSheet('prestige:rules')}>
          渡口拾遗<small>{destiny ? destiny.name : '行囊与旧卷'}</small>
        </button>
        {showSky && <button type="button" data-ferry-sky="" onClick={onSky}>{skyLabel}<small>{immortal ? '上界' : tier === 3 ? '渡劫飞升' : '仙源天赋'}</small></button>}
      </nav>}
    </div>
  </section>;
}

export function FerryGuideTrigger({ revisit, open }: { revisit: boolean; open: () => void }) {
  return <button type="button" data-ferry-coach="" className="ferry-coach" onClick={open}>
    <svg width="21" height="18" viewBox="0 0 24 20" fill="none" stroke="currentColor" strokeLinecap="round"
      strokeLinejoin="round" strokeWidth="1.2" aria-hidden="true">
      <path d="M2 12q10 2 20-2l-4.5 5H6Zm5-.5Q13 8 13 2l4 8.5M13 2v10M4 18q4-1 8-.5t8-.5" />
    </svg>
    {revisit ? '重温问津' : '轮回问津'}<small>60 秒</small>
  </button>;
}
