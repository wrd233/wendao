import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Gem, Orbit } from 'lucide-react';
import { LAWS, LAW_SCHOOLS, LAW_WITNESSES, type LawConfig } from '../../data/laws';
import { lawName } from '../../data/starDao/laws';
import { daoTier } from '../../engine/daoLadderEngine';
import { activeLaws, lawSlots, nextWeavableLaw } from '../../engine/lawEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { TIME_DEW_CAP } from '../../engine/progressionEngine';
import { readStars, starResonance } from '../../engine/starDao';
import { useWorldStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { GlossaryButton } from '../glossary/GlossaryButton';
import { SceneFrame, useSceneUi, useViewSelection } from '../layout/SceneUi';
import { DaoGate } from '../layout/SingularityEntry';
import { InkSheet } from '../modals/InkSheet';
import { LawSky } from './star/lawsSky';
import { readLaw, type LawReading } from './star/lawsProjection';

function Comparison({ view, brief = false }: { view: LawReading; brief?: boolean }) {
  if (!view.rows.length) return <p>{view.detail}</p>;
  return <div className="law-comparison">
    <div className="law-key">
      <span>{view.woven ? '此法在位' : '试读此法'}</span>
      <span>{view.woven ? '若卸下' : '未织入'}</span>
      <span>{view.woven ? '此刻' : '若织入'}</span>
    </div>
    {view.rows.slice(0, brief ? 1 : undefined).map(row => <div key={row.title} className="law-pair">
      <span>{row.title}</span><span>{row.off}</span><strong>{row.on}</strong>
    </div>)}
  </div>;
}

function status(view: LawReading) {
  if (view.mode === 'sealed') return '尚待合体';
  if (!view.learned) return '尚未领悟';
  return (view.woven ? '已织入' : '未织入') + ' · ' + (view.verified ? '真法' : '初悟');
}

function openLabel(view: LawReading, cost: number) {
  switch (view.mode) {
    case 'sealed': return '读法意';
    case 'short': return '查来路 · 需 ' + cost + ' 道韵';
    case 'learn': return '参悟此法 · ' + cost + ' 道韵';
    case 'weave': return '查看织法';
    case 'replace': return '选一道换下';
    case 'woven': return view.verified ? '细看真法' : '如何印证';
  }
}

// 旧图鉴可点的字集中在页脚，不把一行正文切成若干个窄小触点。
const references = {
  reverse_venom: [['pillToxicity', '丹毒'], ['softCap', '渐缓']],
  double_pupil: [['bladeHit', '剑伤'], ['voidSword', '虚空剑影']],
  sumeru_wheel: [['timeDew', '岁月凝露']],
  mirror_imprint: [['imprint', '拓印'], ['stones', '灵石'], ['daoEssence', '道韵']],
  income: [['imprint', '拓印'], ['daoEssence', '道韵'], ['pocketCosmos', '掌中洞天']],
} as const;

function Footnotes({ page }: { page: string }) {
  if (!Object.hasOwn(references, page)) return null;
  return <div className="law-footnotes">
    <span>解字</span>
    {references[page as keyof typeof references].map(([id, term]) =>
      <GlossaryButton key={id} id={id} term={term} className="law-term" />)}
  </div>;
}

function DaoIncome() {
  const { navigateTo } = useSceneUi();
  const amount = useWorldStore(s => s.daoEssence);
  return <InkSheet id="laws:income" title="道韵来处" eyebrow={'已蓄 ' + formatNumber(amount)}>
    <dl className="law-sources">
      <div><dt>锁妖塔</dt><dd>自第 50 层起，每过一层便有道韵。</dd></div>
      <div><dt>闭关拓印</dt><dd>拓印到第 50 层，满效闭关时扫塔也能得道韵。</dd></div>
      <div><dt>掌中洞天</dt><dd>每封一座掌中洞天便得道韵，升代之后所得更多。</dd></div>
      <div><dt>宗门香火</dt><dd>炼虚以后，香火过六千，每再添五百五十点，可炼一缕道韵。</dd></div>
    </dl>
    <div className="sheet-actions">
      <button type="button" className="ink-primary" data-guide="law-essence" onClick={() => navigateTo('combat')}>前往锁妖塔</button>
      <button type="button" className="ink-action" onClick={() => navigateTo('cave')}>回洞府</button>
    </div>
    <Footnotes page="income" />
  </InkSheet>;
}

export function LawsPanel() {
  const { sheet, guide, openSheet, closeSheet, navigateTo } = useSceneUi();
  const state = useWorldStore(useShallow(s => ({
    daoEssence: s.daoEssence, learnedLaws: s.learnedLaws, equippedLaws: s.equippedLaws,
    realmIndex: s.realmIndex, immortalRank: s.immortalRank, immortalTalents: s.immortalTalents,
    daoTiers: s.daoTiers, awakenedSingularities: s.awakenedSingularities, daoEvidence: s.daoEvidence,
    daoUpgrades: s.daoUpgrades, activeDestinyId: s.activeDestinyId, earnedSchoolSeals: s.earnedSchoolSeals,
    activeSchoolId: s.activeSchoolId, towerPeakWave: s.towerPeakWave, towerRewardWave: s.towerRewardWave,
    bestTowerWave: s.bestTowerWave, abyssBestWave: s.abyssBestWave, imprintedSweepWave: s.imprintedSweepWave,
    sweepSerial: s.sweepSerial, talents: s.unlockedSystems.includes('talents'),
    changeLaw: s.changeLaw, comprehendLaw: s.comprehendLaw,
  })));
  // 星笺与所携法宝在本页不会改换。只在入场时读一次，蓄露与游历则随时辰更新。
  const [{ echoes, starChain }] = useState(() => {
    const entry = useWorldStore.getState();
    const book = readStars(entry);
    return {
      echoes: LAWS.map(law => starResonance(book, law.id)),
      starChain: !!computeDerivedStats(entry).gear?.starChain,
    };
  });
  const now = useWorldStore(useShallow(s => ({
    dewFull: s.timeDew >= TIME_DEW_CAP, trips: s.clones.trips, starChain,
  })));
  const equipped = activeLaws(state);
  const capacity = lawSlots(state);
  const next = nextWeavableLaw(state);
  const openIndex = LAWS.findIndex(law => sheet === 'laws:seal:' + law.id);
  const first = LAWS.findIndex((law, i) => echoes[i] && equipped.includes(law));
  const [focus, select] = useViewSelection('laws:focus', first >= 0 ? first :
    echoes.some(Boolean) ? echoes.findIndex(Boolean) : Math.max(0, LAWS.indexOf(equipped[0] ?? next)));
  const selected = openIndex >= 0 ? openIndex : focus;
  const law = LAWS[selected];
  const view = readLaw(state, law, now);
  const echo = echoes[selected];
  const offer = view.free && (view.mode === 'learn' || view.mode === 'weave') ? law : next;
  const anchor = 'law-weave-' + law.id;
  const witnessing = view.woven && guide?.anchor === anchor && !view.verified;
  const witness = law.id === 'mirror_imprint' ? '闭关时循拓印多扫一趟塔' : LAW_WITNESSES[law.id];
  useEffect(() => { if (selected !== focus) select(selected); }, [selected, focus, select]);

  function open(law?: LawConfig) {
    if (law) openSheet(`laws:seal:${law.id}`);
    else openSheet('laws:income');
  }

  function act(replace?: string) {
    const changed = view.learned ? state.changeLaw(law.id, replace) : state.comprehendLaw(law.id);
    // Full seats: learning and choosing a replacement are two separate actions.
    if (changed && (view.learned || view.free)) closeSheet();
  }

  return <SceneFrame variant="laws" title="法则星穹" status={<span className="ink-tag ink-tag-gold">
    <Gem size={14} aria-hidden="true" />道韵 {formatNumber(state.daoEssence)}
  </span>} tools={<>
    {state.talents && <button type="button" className="ink-action" data-law-back onClick={() => navigateTo('talents')}>回问道星盘</button>}
    <button type="button" className="ink-action" onClick={() => openSheet('laws:income')}>
      <Orbit size={15} aria-hidden="true" />道韵来处
    </button>
  </>}>
    <div className="law-stage">
      <LawSky selected={selected} onSelect={select} onOpen={open} capacity={capacity} equipped={equipped} next={offer}
        learned={state.learnedLaws} verified={state.daoEvidence.verifiedLaws}
        echoed={LAWS.filter((_, i) => echoes[i]).map(item => item.id)} />
      <section className="law-reading" aria-label="法则解签" data-law-view={law.id} data-mode={view.mode}>
        <div className="law-leaf" key={law.id} data-local-scroll aria-live="polite" aria-atomic="true">
          <p className="law-into"><span>{view.system}</span><span>{status(view)}</span></p>
          <h3>{view.name}</h3>
          <p className="law-verse">{view.line}</p>
          <Comparison view={view} brief />
          {echo && <p className="law-reflection" data-law-echo={echo.broken ? 'broken' : 'answered'}>
            <span>{echo.broken ? '破妄星律' : '星兆相应'}</span>{echo.title}
          </p>}
          {!view.free && !view.learned && capacity > 0 && <p className="law-caution">诸席已满，可先领悟，另择一道换下。</p>}
        </div>
        <button type="button" data-law-open={law.id} className="ink-primary" onClick={() => open(law)}>
          {openLabel(view, law.cost)}<span aria-hidden="true">　›</span>
        </button>
      </section>
    </div>
    {sheet && openIndex >= 0 && <InkSheet id={sheet} title={view.name} eyebrow={LAW_SCHOOLS[law.school] + ' · ' + status(view)}>
      <div className="law-manual">
        <p className="law-into"><span>{view.system}</span>{view.boosted && <span>融星证法 · {view.woven ? '共振中' : '织入即共振'}</span>}</p>
        <Comparison view={view} />
        {view.rows.length > 0 && <p>{view.detail}</p>}
        {echo && <p className="law-reflection"><span>{echo.broken ? '破妄星律' : '星兆相应'} · {echo.title}</span>{echo.note}</p>}
        {view.mode !== 'sealed' && <p className="law-attest"><strong>{view.verified ? '真法' : '亲证'}</strong>
          {view.verified ? view.woven ? '此法在位，可助大乘与飞升。' : '亲证已留。重新织入后，可助大乘与飞升。' :
            (view.woven ? '' : '织入后，') + witness + '，便能证成真法。'}
        </p>}
        {view.verified && daoTier(state, 'talent_sovereign') < 3 && <DaoGate id="talent_sovereign" tier={3} />}
      </div>
      {view.mode === 'learn' && <p>领悟后余 {formatNumber(state.daoEssence - law.cost)} 道韵。{view.free
        ? '此法即入空席。' : '诸席已满，先领悟，另择一道换下才生效。'}</p>}
      <div className="sheet-actions">
        {view.mode === 'replace' ? <div data-guide={anchor} className="law-replace">
          <p>换下哪一道？旧法依然记得，无须再耗道韵。</p>
          {equipped.map(prior => {
            const loss = readLaw(state, prior, now).rows[0];
            return <button type="button" key={prior.id} className="ink-action" data-replace-law={prior.id} onClick={() => act(prior.id)}>
              <strong>替换{lawName(prior.id)}</strong>
              <span>{loss.title}　{loss.on} → {loss.off}</span>
            </button>;
          })}
        </div> : view.mode === 'short' ? <button type="button" data-guide={anchor}
          className="ink-primary" onClick={() => openSheet('laws:income')}>
          尚缺 {Math.ceil((law.cost - state.daoEssence) * 100) / 100} 道韵 · 查看来处
        </button> : view.mode !== 'sealed' && <>
          {witnessing && <button type="button" className="ink-primary" data-guide={anchor} onClick={closeSheet}>记下了</button>}
          <button type="button" className={view.woven ? 'ink-action' : 'ink-primary'}
            data-guide={witnessing ? undefined : anchor} onClick={() => act()}>
            {view.woven ? '卸下法则' : view.learned ? '织入星盘' :
              (view.free ? '领悟并织入' : '只领悟') + ' · ' + law.cost + ' 道韵'}
          </button>
        </>}
      </div>
      <Footnotes page={law.id} />
    </InkSheet>}
    {sheet === 'laws:income' && <DaoIncome />}
  </SceneFrame>;
}
