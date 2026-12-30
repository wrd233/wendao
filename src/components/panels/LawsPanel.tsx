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
import { RichRuleText } from '../glossary/RichRuleText';
import { GlossaryButton } from '../glossary/GlossaryButton';
import { SceneFrame, useSceneUi, useViewSelection } from '../layout/SceneUi';
import { RedDotBadge } from '../gameUi';
import { DaoGate } from '../layout/SingularityEntry';
import { InkSheet } from '../modals/InkSheet';
import { LawSky } from './star/lawsSky';
import { readLaw, type LawReading } from './star/lawsProjection';

function Comparison({ view, brief = false }: { view: LawReading; brief?: boolean }) {
  if (!view.rows.length) return <p>{view.detail}</p>;
  return <div className="law-comparison">
    {!brief && <div className="law-key">
      <span>效果</span>
      <span>{view.woven ? '卸下后' : '现在'}</span>
      <span>{view.woven ? '现在' : '织入后'}</span>
    </div>}
    {view.rows.slice(0, brief ? 1 : undefined).map(row => {
      const direct = brief && (row.off === '无' || row.off === '不回气');
      return <div key={row.title} className="law-pair" data-direct={direct}>
        <span><RichRuleText tone="gain" text={row.title} />
          {row.cost && <RichRuleText tone="cost"> · {row.cost}</RichRuleText>}
        </span>
        {!direct && <span>{row.off}</span>}
        <strong><RichRuleText text={row.on} /></strong>
      </div>;
    })}
  </div>;
}

function status(view: LawReading) {
  if (view.mode === 'sealed') return '合体期解锁';
  if (!view.learned) return '未学习';
  return (view.woven ? '已装槽' : '未装槽') + ' · ' + (view.verified ? '真法(已验证)' : '待触发验证');
}

function openLabel(view: LawReading) {
  switch (view.mode) {
    case 'sealed': return '查看法则';
    case 'short': return '道韵怎么得';
    case 'learn': return '查看学习条件';
    case 'weave': return '装入槽位看变化';
    case 'replace': return '选 1 道替换';
    case 'woven': return view.verified ? '查看真法详情' : '怎么触发验证';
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
      <div><dt>锁妖塔</dt><dd><RichRuleText text="从第 50 层起，每推通 1 层直接掉道韵。" /></dd></div>
      <div><dt>离线扫荡</dt><dd><RichRuleText text="拓印到第 50 层以上，离线挂机扫塔自动给道韵。" /></dd></div>
      <div><dt>洞天封核</dt><dd><RichRuleText text="在洞府封装洞天核立刻送一批道韵，代数越高给得越多。" /></dd></div>
      <div><dt>宗门溢出香火</dt><dd><RichRuleText text="炼虚后香火超过 6000，每多产 550 点自动折算 1 道韵。" /></dd></div>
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
  const missing = Math.ceil((law.cost - state.daoEssence) * 100) / 100;
  const anchor = 'law-weave-' + law.id;
  const witnessing = view.woven && guide?.anchor === anchor && !view.verified;
  const witness = law.id === 'mirror_imprint' ? '闭关时凭塔影多扫一趟塔' :
    law.id === 'sumeru_wheel' ? '闭关收凝露或额外灵材' : LAW_WITNESSES[law.id];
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

  return <SceneFrame variant="laws" title="天道法则" status={<>
    <span className="ink-tag num-tabular">已装 {equipped.length}/{capacity}</span>
    <span className="law-essence">
      <Gem size={14} aria-hidden="true" />道韵 <RichRuleText tone="number">{formatNumber(state.daoEssence)}</RichRuleText>
    </span>
  </>} tools={<>
    {state.talents && <button type="button" className="ink-action" data-law-back onClick={() => navigateTo('talents')}>回问道星盘</button>}
    <button type="button" className="ink-action" onClick={() => openSheet('laws:income')}>
      <Orbit size={15} aria-hidden="true" />获取道韵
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
          <Comparison view={view} brief />
          {echo && <p className="law-reflection" data-law-echo={echo.broken ? 'broken' : 'answered'}>
            <span>{echo.broken ? '破妄星律' : '星兆相应'}</span>{echo.title}
          </p>}
          {(view.mode === 'learn' || view.mode === 'short') && <p className="law-caution">
            <RichRuleText tone="cost">{view.mode === 'short' ? `还差 ${missing} 道韵` : `消耗 ${law.cost} 道韵`}</RichRuleText>
            {!view.free && ' · 满席，学后可替换'}
          </p>}
        </div>
        <button type="button" style={{ position: 'relative' }} data-law-open={law.id} className="afk-btn-gem" onClick={() => open(law)}>
          {openLabel(view)}<span aria-hidden="true"> ›</span>
          <RedDotBadge show={view.mode === 'learn' && view.free} />
        </button>
      </section>
    </div>
    {sheet && openIndex >= 0 && <InkSheet id={sheet} title={view.name} eyebrow={LAW_SCHOOLS[law.school] + ' · ' + status(view)}>
      <div className="law-manual">
        {view.boosted && <p><RichRuleText tone="gain">{view.woven ? '星道加持中' : '织入即得星道加持'}</RichRuleText></p>}
        <Comparison view={view} />
        {view.rows.length > 0 && <p><RichRuleText text={view.detail} /></p>}
        {echo && <p className="law-reflection"><span>{echo.broken ? '破妄星律' : '星兆相应'} · {echo.title}</span>{echo.note}</p>}
        {view.mode !== 'sealed' && <p className="law-attest"><strong>{view.verified ? '真法' : '证成真法'}</strong>
          {view.verified ? view.woven ? '可助大乘与飞升。' : '重新织入后，可助大乘与飞升。' :
            (view.woven ? '' : '织入后，') + witness + '。'}
        </p>}
        {view.verified && daoTier(state, 'talent_sovereign') < 3 && <DaoGate id="talent_sovereign" tier={3} />}
      </div>
      {view.mode === 'learn' && <p>
        <RichRuleText tone="cost">消耗 {law.cost} 道韵</RichRuleText>
        <RichRuleText text={`，余 ${formatNumber(state.daoEssence - law.cost)}。`} />
        {view.free ? '学后自动织入。' : '满席，换下旧法才生效。'}
      </p>}
      <div className="sheet-actions">
        {view.mode === 'replace' ? <div data-guide={anchor} className="law-replace">
          <p>换下哪一道？以后可免费换回。</p>
          {equipped.map(prior => {
            const loss = readLaw(state, prior, now).rows[0];
            return <button type="button" key={prior.id} className="ink-action" data-replace-law={prior.id} onClick={() => act(prior.id)}>
              <strong>替换{lawName(prior.id)}</strong>
              <span>{loss.title}{loss.cost && ' · ' + loss.cost}　{loss.on} → <RichRuleText tone="cost">{loss.off}</RichRuleText></span>
            </button>;
          })}
        </div> : view.mode === 'short' ? <button type="button" data-guide={anchor}
          className="ink-primary" onClick={() => openSheet('laws:income')}>
          还差 {missing} 道韵 · 查看来处
        </button> : view.mode !== 'sealed' && <>
          {witnessing && <button type="button" className="ink-primary" data-guide={anchor} onClick={closeSheet}>记下了</button>}
          <button type="button" className={view.woven ? 'ink-action' : 'ink-primary'}
            data-guide={witnessing ? undefined : anchor} onClick={() => act()}>
            {view.woven ? '卸下法则' : view.learned ? '织入星盘' :
              view.free ? '领悟并织入' : '只领悟'}
          </button>
        </>}
      </div>
      <Footnotes page={law.id} />
    </InkSheet>}
    {sheet === 'laws:income' && <DaoIncome />}
  </SceneFrame>;
}
