import {useState} from 'react';
import {SpotlightCoach} from '../swordDeck/SpotlightCoach';
import { DAO_LADDER, DAO_ORDINALS, type DaoTargetTier } from '../../data/daoLadder';
import { SINGULARITIES, SINGULARITY_SEAT_LABELS, SINGULARITY_WEIGHTS } from '../../data/singularities';
import { SYSTEM_LABELS } from '../../data/systems';
import { crossRealmDaoFruits, daoPity, daoTierDetail, daoTierStatus } from '../../engine/daoLadderEngine';
import { practiceStatus } from '../../engine/practice';
import { swordThunderExamOffer } from '../../engine/refiningEngine';
import { singularitySeats } from '../../engine/singularityEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { SingularityId } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { RichRuleText } from '../glossary/RichRuleText';
import { DaoClueRow } from '../modals/DaoClueRow';
import { InkSheet } from '../modals/InkSheet';
import { daoProofRoute } from './sceneRouting';
import { useSceneUi, useViewSelection } from './SceneUi';
import { daoSheetId, daoExamSheetId } from './SingularityEntry';

const wash = { minHeight: 44, border: 0, background: 'none', paddingInline: '.5rem' };
const fold = { cursor: 'pointer', minHeight: 44, paddingBlock: '.68rem', color: '#b5cfc6' };
const jade = { border: 0, color: '#6fd8b4', fontSize: '.86rem', background: '#6fd8b416' };

// Only shorten the visible instruction. Routing always receives the untouched proof.
const plain: Record<string, string> = {
  '贯通三脉与百会小周天': '打通三脉，再冲开百会',
  '黄金窗口亲手压成上品丹': '炉温入金时压出上品丹',
  '亲手换行并生效的行气路线': '切换行气路线，分别用一次',
  '实战体验兵形': '换种兵形入塔实战',
  '本命道兵祭炼至灵宝': '把本命道兵炼到灵宝',
  '主修功法重数（也可锁魂洗出天品）': '练主修功法，或锁魂洗出天品',
  '以主修在实战触发兵形连携': '实战打出主修连招',
  '亲手承雷成铭或取得限定考场凭证': '亲手承雷刻铭，或通过承雷考试',
  '本命完整九雷均亲手护持成铭': '为本命亲手护完九雷',
  '单兵、套装、绝学三路中证成两路': '单兵、套装、绝学任选两路',
  '择定星宫并投入星印': '选一座星宫，在宫里点星印',
  '亲手激活不同五行阵法': '亲手摆出不同阵法',
  '循签将多格奇观落在交汇位并成阵': '按脉签把奇观放在交汇处成阵',
  '裁定分身游历信札': '回一封分身寄来的信',
  '不同来路的鉴真成单': '验真并买下不同来路的奇匣',
};

type Proof = ReturnType<typeof daoTierDetail>['checklist'][number];
const instruction = (proof: Proof) => plain[proof.label] ?? proof.label;
const count = ({ current, required }: Proof) => `${formatNumber(current)} / ${formatNumber(required)}`;

export function DaoLadderSheet({ id }: { id: SingularityId }) {
  const state = useGameStore();
  const [learning, teach] = useState(false);
  const tracked = state.tracking === 'dao' && state.trackedDaoId === id;
  const definition = DAO_LADDER[id];
  const { followGuide, openSheet, navigateTo, closeSheet } = useSceneUi();
  const { tier, system, ready, familiar, canExam } = daoTierStatus(state, id);
  const next = Math.min(definition.maxTier, tier + 1) as DaoTargetTier;
  const [preview, setPreview] = useViewSelection<DaoTargetTier | null>(daoSheetId(id), null);
  const selected = preview ?? next;
  const detail = daoTierDetail(state, id, selected);
  const isNext = selected === tier + 1;
  const proven = selected <= tier;
  const systemMet = state.unlockedSystems.includes(detail.system);
  const pending = detail.checklist.filter(({ met }) => !met);
  const seats = singularitySeats(state);
  const cross = detail.history?.gap ?? detail.terms?.gap;
  const offer = id === 'gear_soul' && selected === 4 && isNext ? swordThunderExamOffer(state) : null;
  const clues = state.daoClues.filter((clue) => clue.dao === id && !clue.purchased);
  const pity = daoPity(state, id);
  const canVisit = (proof: Proof) => proof.jumpSystem && state.unlockedSystems.includes(proof.jumpSystem);
  const focus = pending.find(canVisit) ?? pending[0];
  const progress = proven ? '此阶已修成' : !isNext ? `先修到第 ${next} 阶`
    : !detail.realmMet ? `先修到${detail.minRealmName}` : !systemMet ? `先开启${SYSTEM_LABELS[detail.system]}`
    : familiar ? '前世修过，这次可直接升阶' : canExam ? '只差打赢考官' : ready ? '条件已齐，可以升阶了'
    : offer ? '先去考场亲手承雷' : focus ? focus.progressLabel ?? instruction(focus) : '查看升阶条件';
  const showCount = isNext && !ready && !canExam && !offer && detail.realmMet && systemMet && focus;
  const primary = 'ink-primary dao-advance';
  const chapter = definition.tiers[selected - 1];

  function action() {
    if (selected !== next) return <button className={primary} onClick={() => setPreview(null)}>
      回到第 {next} 阶
    </button>;
    if (proven) return systemMet
      ? <button type="button" className={primary} onClick={() => navigateTo(system)}>去{SYSTEM_LABELS[system]}</button>
      : <button type="button" className={primary} onClick={closeSheet}>收起阶碑</button>;
    if (offer) return <button type="button" className={primary}
      disabled={state.spiritStones < offer.stones || state.spirit < offer.minSpirit}
      onClick={() => state.beginSwordThunderExam()}>入场承雷</button>;
    if (canExam) return <button type="button" className={primary}
      onClick={() => openSheet(daoExamSheetId(id))}>挑战考官</button>;
    if (ready) return <button type="button" className={primary}
      onClick={() => { state.advanceDaoTier(id); setPreview(null); }}>升到第 {selected} 阶</button>;
    const target = detail.realmMet && systemMet && focus && canVisit(focus) ? daoProofRoute(state, id, focus) : null;
    if (!target || !state.unlockedSystems.includes(target.system)) {
      return <button type="button" className={primary} onClick={() => openSheet('shell:gates')}>查看破境条件</button>;
    }
    return <button type="button" className={primary} onClick={() => followGuide(target)}>去{SYSTEM_LABELS[target.system]}</button>;
  }

  return (
    <InkSheet id={daoSheetId(id)} title={`${definition.name}阶碑 · ${tier}/${definition.maxTier} 阶`}>
      <div role="group" aria-label="大道阶位" style={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {definition.tiers.map(([name], index) => {
          const level = (index + 1) as DaoTargetTier;
          const active = level === selected;
          return (
            <button key={name} type="button"
              className={`dao-stele-node ${level <= tier ? 'is-proven' : level === next ? 'is-current' : 'is-future'}`}
              style={{ ...wash, flex: '1 0 44px', padding: 0, fontSize: '.84rem', opacity: 1,
                color: active ? '#f0c475' : level <= tier ? '#84ceb5' : '#c2bab0',
                background: active ? 'linear-gradient(transparent,#e5b95c24)' : 'none',
                boxShadow: active ? 'inset 0 -2px #e5b95cb0' : 'none' }}
              aria-label={`第 ${level} 阶 · ${DAO_ORDINALS[level]} · ${name}${level <= tier ? '，已修成' : ''}`}
              aria-pressed={active} onClick={() => setPreview(level)}>
              {level <= tier ? '✓' : ''}{level}阶
            </button>
          );
        })}
      </div>
      <section className="dao-scroll-section" aria-labelledby="dao-proof-heading"
        style={{ border: 0, background: 'none', padding: 0 }}>
        <header style={{ alignItems: 'center' }}>
          <h3 id="dao-proof-heading" style={{ fontFamily: 'var(--font-display)', fontSize: '1.12rem' }}>{detail.title}</h3>
          {state.unlockedSystems.includes(system) && <button type="button" className="ink-action"
            style={{ ...wash, color: tracked ? '#6fd8b4' : '#d4ccc0' }} aria-pressed={tracked}
            onClick={() => state.trackDao(tracked ? null : id)}>{tracked ? '取消追踪' : '仙山追踪'}</button>}
        </header>
        <p className="num-tabular" style={{ margin: '.35rem 0 .9rem', fontSize: '1rem', lineHeight: 1.7 }}>
          <RichRuleText text={progress} />
          {showCount && <>　<RichRuleText tone="number" text={count(focus)} /></>}
        </p>
        <div className="ink-tags" aria-label={proven ? '已经开启' : '升阶后开启'} style={{ gap: '.45rem' }}>
          <span style={{ color: '#c2bab0', fontSize: '.82rem' }}>{proven ? '已开启' : '升阶后'}</span>
          {detail.unlockBenefit?.split('、').map((reward) => <span className="ink-tag" style={jade} key={reward}>
            <RichRuleText text={reward} />
          </span>)}
        </div>
      </section>
      {isNext && !!cross && detail.terms && <p>
        越 {cross} 境挑战，积累要求 <RichRuleText tone="number">×{Number(detail.terms.mReq.toFixed(4))}</RichRuleText>，
        目前可发挥 <RichRuleText tone="number">{Math.round(detail.terms.release * 100)}%</RichRuleText>
      </p>}
      {offer && <p><RichRuleText tone="cost">花 {formatNumber(offer.stones)} 灵石</RichRuleText>，
        需神识 <RichRuleText tone="number">{formatNumber(offer.minSpirit)}</RichRuleText></p>}
      <div data-coach-scope="" style={{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}}>
        <button type="button" style={wash} className="ink-action" aria-pressed={learning}
          onClick={e=>{
            teach(!learning);
            e.currentTarget.parentElement?.querySelector<HTMLElement>('.dao-advance')?.scrollIntoView({block:'nearest'});
          }}>{learning?'暂缓':'指点下一步'}</button>
        {action()}
        {learning&&<SpotlightCoach passive step={id+selected} selector=".dao-advance"
          title={definition.name+' · 第'+selected+'阶'} hint={selected!==next?'先回到当前能修的一阶。':progress}/>}
      </div>
      {detail.usesClues && isNext && (
        <details className="dao-clue-meter" key={`clues:${selected}`}>
          <summary style={fold}>线索 {clues.length} 条 · {pity >= 3 ? '下次遇到新线索必得' : `已找过 ${pity}/3 次`}</summary>
          {clues.length > 0 && <ul className="sheet-list">
            {clues.map((clue) => <DaoClueRow key={clue.source} clue={clue} showPity={false} />)}
          </ul>}
        </details>
      )}
      <details key={selected} className="practice-note">
        <summary style={fold}>全部条件与好处 · {DAO_ORDINALS[selected]}</summary>
        <p><RichRuleText text={chapter[2]} /></p>
        <small>到{detail.minRealmName}可试{detail.minRealmName !== detail.realmName && `，建议等到${detail.realmName}`}。
          {detail.needsExam && (detail.examPassed ? '已打赢考官。' : '最后要打赢考官。')}
          {!!cross && `本世越境已得 ${crossRealmDaoFruits(state)}/4 道果。`}
        </small>
        <ul className="dao-proof-list num-tabular">
          {detail.checklist.map((proof) => (
            <li key={proof.label} style={{ border: 0, color: proof.met ? '#6fd8b4' : 'inherit' }}>
              <span>{proof.met ? '✓ ' : ''}<RichRuleText text={instruction(proof)} />
                {proof.progressLabel && <small>当前按{proof.progressLabel}计算</small>}</span>
              <RichRuleText tone={proof.met ? 'gain' : 'number'} text={count(proof)} />
              {!proof.met && canVisit(proof) &&
                <button type="button" className="ink-action" style={wash}
                  aria-label={`前往：${instruction(proof)}`}
                  onClick={() => followGuide(daoProofRoute(state, id, proof))}>前往</button>}
            </li>
          ))}
        </ul>
        <p><RichRuleText text={detail.powerBenefit} /></p>
        {state.unlockedSystems.includes(system) && <p><RichRuleText text={practiceStatus(state, id)} /></p>}
      </details>
      {tier >= 4 && (
        <details className="practice-note">
          <summary style={fold}>换极境印 · 已装 {state.activeSingularities.length}/{seats} 枚</summary>
          {seats === 6 && <p>尊印能发挥 <RichRuleText tone="number">20%</RichRuleText> 效果</p>}
          <div className="singularity-seal-grid">
            {state.awakenedSingularities.map((seal) => {
              const seat = state.activeSingularities.indexOf(seal);
              return (
                <button key={seal} type="button" className="ink-action" aria-pressed={seat >= 0}
                  style={{ ...wash, color: seat >= 0 ? '#6fd8b4' : undefined }}
                  disabled={seat < 0 && state.activeSingularities.length >= seats}
                  onClick={() => state.toggleActiveSingularity(seal)}>
                  {SINGULARITIES[seal].systemName} · {seat >= 0 ?
                    `卸${SINGULARITY_SEAT_LABELS[seat]}（${Math.round(SINGULARITY_WEIGHTS[seat] * 100)}%）` : '装印'}
                </button>
              );
            })}
          </div>
        </details>
      )}
    </InkSheet>
  );
}
