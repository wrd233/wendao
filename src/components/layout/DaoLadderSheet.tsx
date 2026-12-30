import { useState } from 'react';
import { SpotlightCoach } from '../swordDeck/SpotlightCoach';
import { DAO_LADDER, DAO_ORDINALS, type DaoTargetTier } from '../../data/daoLadder';
import { DAO_ATTACH_META, daoMasterySummary, effectiveAttachStage, resolveAttachedDao } from '../../data/daoAttachment';
import { SINGULARITIES, SINGULARITY_SEAT_LABELS, SINGULARITY_WEIGHTS } from '../../data/singularities';
import { SYSTEM_LABELS } from '../../data/systems';
import { crossRealmDaoFruits, daoPity, daoTierDetail, daoTierStatus } from '../../engine/daoLadderEngine';
import { practiceStatus } from '../../engine/practice';
import { swordThunderExamOffer } from '../../engine/refiningEngine';
import { singularitySeats } from '../../engine/singularityEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { SingularityId } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { ActionForgeButton, JadePopover, StoryDescCard, StoryRichText } from '../gameUi';
import { DaoEmblemIcon } from '../visuals/GameIcons';
import { RichRuleText } from '../glossary/RichRuleText';
import { DaoClueRow } from '../modals/DaoClueRow';
import { InkSheet } from '../modals/InkSheet';
import { getRealmByIndex } from '../../data/realms';
import { readDaoMasteryView } from './daoMasteryView';
import { daoProofRoute } from './sceneRouting';
import { useSceneUi, useViewSelection } from './SceneUi';
import { daoSheetId, daoExamSheetId } from './SingularityEntry';

// Only shorten the visible instruction. Routing always receives the untouched proof.
const plain: Record<string, string> = {
  '贯通三脉与百会小周天': '打通吐纳/剑心/悟道三脉和百会穴',
  '黄金窗口亲手压成上品丹': '炉温进金色窗口时手动压出上品丹',
  '亲手换行并生效的行气路线': '切换 3 条大周天行气路线，各实战生效 1 次',
  '实战体验兵形': '换 2 种不同兵形打过锁妖塔',
  '本命道兵祭炼至灵宝': '把本命武器祭炼到灵宝',
  '主修功法重数（也可锁魂洗出天品）': '主修功法升到 3 重，或锁条洗出 1 条天品词条',
  '以主修在实战触发兵形连携': '在锁妖塔实战打出主修合击',
  '亲手承雷成铭或取得限定考场凭证': '在引雷台手动承雷刻铭，或通过承雷考场',
  '本命完整九雷均亲手护持成铭': '为本命武器亲手护完 9 道天雷',
  '单兵、套装、绝学三路中证成两路': '单兵、套装、绝学三条养剑路线练成任意两条',
  '择定星宫并投入星印': '选一座星宫点亮星印',
  '裁定分身游历信札': '处理 1 封分身游历寄回的信',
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
  const { tier: rawStatusTier, system, ready, familiar, canExam } = daoTierStatus(state, id);
  const mastery = readDaoMasteryView(state, id);
  const tier = state.grandTowerScale === 600 ? mastery.effectiveTier : rawStatusTier;
  const next = Math.min(definition.maxTier, tier + 1) as DaoTargetTier;
  const [preview, setPreview] = useViewSelection<DaoTargetTier | null>(daoSheetId(id), null);
  const selected = preview ?? next;
  const detail = daoTierDetail(state, id, selected);
  const isNext = selected === tier + 1;
  const proven = selected <= tier;
  const provenByNatural = proven && state.grandTowerScale === 600 && selected > mastery.examTier && selected <= mastery.cappedNaturalTier;
  const realmNameNow = getRealmByIndex(state.realmIndex).name;
  const systemMet = state.unlockedSystems.includes(detail.system);
  const pending = detail.checklist.filter(({ met }) => !met);
  const seats = singularitySeats(state);
  const currentAttached = resolveAttachedDao(state);
  const isAttached = currentAttached === id;
  const attachMeta = DAO_ATTACH_META[id];
  const attachStage = effectiveAttachStage(id, Math.max(1, tier));
  const cross = detail.history?.gap ?? detail.terms?.gap;
  const offer = id === 'gear_soul' && selected === 4 && isNext ? swordThunderExamOffer(state) : null;
  const clues = state.daoClues.filter((clue) => clue.dao === id && !clue.purchased);
  const pity = daoPity(state, id);
  const canVisit = (proof: Proof) => proof.jumpSystem && state.unlockedSystems.includes(proof.jumpSystem);
  const focus = pending.find(canVisit) ?? pending[0];
  const progress = proven
    ? '此阶已修成'
    : !isNext
      ? `先修到第 ${next} 阶`
      : !detail.realmMet
        ? `先修到${detail.minRealmName}`
        : !systemMet
          ? `先开启${SYSTEM_LABELS[detail.system]}`
          : familiar
            ? '前世修过，这次可直接升阶'
            : canExam
              ? '只差打赢考官'
              : ready
                ? '条件已齐，可以升阶了'
                : offer
                  ? '先去考场亲手承雷'
                  : focus
                    ? focus.progressLabel ?? instruction(focus)
                    : '查看升阶条件';
  const showCount = isNext && !ready && !canExam && !offer && detail.realmMet && systemMet && focus;
  const chapter = definition.tiers[selected - 1];

  function action() {
    if (selected !== next) {
      return (
        <ActionForgeButton tone="jade" className="dao-advance" onClick={() => setPreview(null)}>
          回到第 {next} 阶
        </ActionForgeButton>
      );
    }
    if (proven) {
      return systemMet ? (
        <ActionForgeButton tone="gold" className="dao-advance" onClick={() => navigateTo(system)}>
          去{SYSTEM_LABELS[system]}
        </ActionForgeButton>
      ) : (
        <ActionForgeButton tone="jade" className="dao-advance" onClick={closeSheet}>
          收起阶碑
        </ActionForgeButton>
      );
    }
    if (offer) {
      return (
        <ActionForgeButton
          tone="gold"
          className="dao-advance"
          affordable={state.spiritStones >= offer.stones && state.spirit >= offer.minSpirit}
          onClick={() => state.beginSwordThunderExam()}
        >
          入场承雷
        </ActionForgeButton>
      );
    }
    if (canExam) {
      return (
        <ActionForgeButton tone="gold" className="dao-advance" onClick={() => openSheet(daoExamSheetId(id))}>
          挑战考官
        </ActionForgeButton>
      );
    }
    if (ready) {
      return (
        <ActionForgeButton
          tone="gold"
          className="dao-advance ui-ready"
          onClick={() => {
            state.advanceDaoTier(id);
            setPreview(null);
          }}
        >
          升到第 {selected} 阶
        </ActionForgeButton>
      );
    }
    const target = detail.realmMet && systemMet && focus && canVisit(focus) ? daoProofRoute(state, id, focus) : null;
    if (!target || !state.unlockedSystems.includes(target.system)) {
      return (
        <ActionForgeButton tone="jade" className="dao-advance" onClick={() => openSheet('shell:gates')}>
          查看破境条件
        </ActionForgeButton>
      );
    }
    return (
      <ActionForgeButton tone="gold" className="dao-advance" onClick={() => followGuide(target)}>
        去{SYSTEM_LABELS[target.system]}
      </ActionForgeButton>
    );
  }

  return (
    <InkSheet id={daoSheetId(id)} title={`${definition.name}阶碑 · ${tier}/${definition.maxTier} 阶`}>
      <div className="dao-ladder-body">
        <div className="ui-tabs dao-stele-rail" role="group" aria-label="大道阶位">
          {definition.tiers.map(([name], index) => {
            const level = (index + 1) as DaoTargetTier;
            const active = level === selected;
            return (
              <button
                key={name}
                type="button"
                className={`dao-stele-node ${level <= tier ? 'is-proven' : level === next ? 'is-current' : 'is-future'}`}
                aria-label={`第 ${level} 阶 · ${DAO_ORDINALS[level]} · ${name}${level <= tier ? '，已修成' : ''}`}
                aria-pressed={active}
                onClick={() => setPreview(level)}
              >
                {level <= tier ? '✓' : ''}
                {level}阶
              </button>
            );
          })}
        </div>

        <section className="dao-scroll-section dao-ladder-hero" aria-labelledby="dao-proof-heading">
          <header>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <DaoEmblemIcon daoId={id} size={38} />
              <h3 id="dao-proof-heading">{detail.title}</h3>
            </div>
            {state.unlockedSystems.includes(system) && (
              <button
                type="button"
                className={`dao-track-pill ${tracked ? 'is-tracked' : ''}`}
                aria-pressed={tracked}
                onClick={() => state.trackDao(tracked ? null : id)}
              >
                {tracked ? '取消追踪' : '仙山追踪'}
              </button>
            )}
          </header>
          <StoryDescCard surface="parchment" className="sb-dao-hero-desc">
            <p className="sb-desc-para num-tabular">
              <StoryRichText
                text={`${progress}${showCount ? `（当前进度 **${count(focus)}**）` : ''}。${chapter[2]}${detail.unlockBenefit ? ` ${proven ? '已开启' : '升阶解锁'} ++${detail.unlockBenefit}++。` : ''}`}
              />
            </p>
          </StoryDescCard>
        </section>

        {isNext && !!cross && detail.terms && (
          <p className="dao-ladder-note">
            越 {cross} 境挑战，积累要求 <RichRuleText tone="number">×{Number(detail.terms.mReq.toFixed(4))}</RichRuleText>，
            目前可发挥 <RichRuleText tone="number">{Math.round(detail.terms.release * 100)}%</RichRuleText>
          </p>
        )}
        {offer && (
          <p className="dao-ladder-note">
            <RichRuleText tone="cost">花 {formatNumber(offer.stones)} 灵石</RichRuleText>，需神识{' '}
            <RichRuleText tone="number">{formatNumber(offer.minSpirit)}</RichRuleText>
          </p>
        )}

        {state.grandTowerScale === 600 && (
          <section className="dao-natural-card" aria-label="日常修行自然积蓄">
            <header className="dao-natural-head">
              <strong>日常修行 · 自然破限</strong>
              <small className="num-tabular">
                {realmNameNow}自然上限 {mastery.realmCap}/{definition.maxTier} 阶（含跨 1 阶）
              </small>
            </header>
            <div className="dao-natural-bar" role="progressbar" aria-label="自然修行经验" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(mastery.progress * 100)}>
              <i style={{ width: `${Math.round(mastery.progress * 100)}%` }} />
            </div>
            <p className="dao-natural-meta num-tabular">
              {mastery.cappedByRealm ? (
                <>
                  已累计修习经验 <strong>{formatNumber(mastery.exp)}</strong>，已触达{realmNameNow}跨阶天花板（{mastery.realmCap} 阶）；溢出经验完整暂存，突破下境立刻释放！
                </>
              ) : mastery.nextThreshold !== null ? (
                <>
                  日常修习经验 <strong>{formatNumber(mastery.exp)} / {formatNumber(mastery.nextThreshold)}</strong>（下重：{DAO_ORDINALS[Math.min(definition.maxTier, mastery.rawNaturalTier + 1)]}）
                </>
              ) : (
                <>日常修习经验已至满阶圆满（{formatNumber(mastery.exp)}）</>
              )}
            </p>
          </section>
        )}

        <section className="dao-proof-card" aria-label={`第 ${selected} 阶条件`}>
          <header className="dao-proof-card-head">
            <strong>
              {provenByNatural
                ? `日常修行已修成 · ${DAO_ORDINALS[selected]}`
                : `${state.grandTowerScale === 600 ? '证道捷径' : '证道条件'} · ${DAO_ORDINALS[selected]}`}
            </strong>
            <small>
              {provenByNatural
                ? '已通过日常实战积累达成，无需补做下方考官证道'
                : <>到{detail.minRealmName}可试{detail.minRealmName !== detail.realmName && ` · 建议${detail.realmName}`}</>}
            </small>
          </header>
          {provenByNatural ? (
            <p className="dao-natural-cleared-note">
              此阶权限与破限上限均已生效；考官证道为高境提前跳阶的可选捷径，已自然修成后不再强制要求补齐。
            </p>
          ) : (
            <ul className="dao-proof-list num-tabular">
              {detail.checklist.map((proof) => (
                <li key={proof.label} data-met={proof.met}>
                  <span>
                    {proof.met ? '✓ ' : ''}
                    <RichRuleText text={instruction(proof)} />
                    {proof.progressLabel && <small>当前按{proof.progressLabel}计算</small>}
                  </span>
                  <RichRuleText tone={proof.met ? 'gain' : 'number'} text={count(proof)} />
                  {!proof.met && canVisit(proof) && (
                    <button
                      type="button"
                      className="dao-proof-go"
                      aria-label={`前往：${instruction(proof)}`}
                      onClick={() => followGuide(daoProofRoute(state, id, proof))}
                    >
                      前往
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="dao-ladder-tools">
          <JadePopover title={`阶位详解 · ${DAO_ORDINALS[selected]}`} trigger="阶位详解与现状">
            <p><RichRuleText text={chapter[2]} /></p>
            <p>
              到{detail.minRealmName}可试
              {detail.minRealmName !== detail.realmName && `，建议等到${detail.realmName}`}。
              {detail.needsExam && (detail.examPassed ? '已打赢考官。' : '最后要打赢考官。')}
              {!!cross && `本世越境已得 ${crossRealmDaoFruits(state)}/4 道果。`}
            </p>
            <p><RichRuleText text={detail.powerBenefit} /></p>
            {state.unlockedSystems.includes(system) && <p><RichRuleText text={practiceStatus(state, id)} /></p>}
          </JadePopover>

          {detail.usesClues && isNext && (
            <JadePopover
              title={`大道线索 · ${clues.length} 条`}
              trigger={`线索 ${clues.length} 条 · ${pity >= 3 ? '下次必得' : `寻踪 ${pity}/3`}`}
            >
              <p>{pity >= 3 ? '下次遇到新线索必得。' : `已找过 ${pity}/3 次，集满 3 次必得新线索。`}</p>
              {clues.length > 0 ? (
                <ul className="sheet-list">
                  {clues.map((clue) => (
                    <DaoClueRow key={clue.source} clue={clue} showPity={false} />
                  ))}
                </ul>
              ) : (
                <p>暂未收得新线索。</p>
              )}
            </JadePopover>
          )}

          {tier >= 1 && (
            <button
              type="button"
              className={isAttached ? 'ink-action' : 'ink-primary'}
              data-dao-set-attach={id}
              onClick={() => state.setAttachedDao(isAttached ? null : id)}
            >
              {isAttached ? `爬塔附身中（点此卸下）` : `设为爬塔附身 · ${attachMeta.stages[attachStage - 1].title}`}
            </button>
          )}

          {tier >= 1 && (
            <JadePopover title={`${definition.name} · 爬塔附身效果`} trigger={`附身效果 · ${attachStage}阶`}>
              <p><strong>当前生效（{attachStage}阶 · {attachMeta.stages[attachStage - 1].title}）</strong>：{attachMeta.stages[attachStage - 1].summary}</p>
              <p>{daoMasterySummary(state, id)}</p>
              <ul className="sheet-list">
                {attachMeta.stages.map((st, idx) => (
                  <li key={st.title}>
                    <strong>{idx + 1}阶【{st.title}】</strong>：{st.summary}
                  </li>
                ))}
              </ul>
            </JadePopover>
          )}

          {tier >= 4 && (
            <JadePopover
              title={`极境主印与副印 · 已装 ${state.activeSingularities.length}/${seats} 枚`}
              trigger={`管理副印 ${state.activeSingularities.length}/${seats}`}
            >
              <p>爬塔前选中的已觉醒大道自动占「主印」首位，其余已觉醒大道可装入副印继续叠加成。</p>
              {seats === 6 && (
                <p>
                  第 6 席尊印发挥 <RichRuleText tone="number">20%</RichRuleText> 副印倍率
                </p>
              )}
              <div className="singularity-seal-grid">
                {state.awakenedSingularities.map((seal) => {
                  const seat = state.activeSingularities.indexOf(seal);
                  return (
                    <button
                      key={seal}
                      type="button"
                      className="ink-action"
                      aria-pressed={seat >= 0}
                      disabled={seat < 0 && state.activeSingularities.length >= seats}
                      onClick={() => state.toggleActiveSingularity(seal)}
                    >
                      {SINGULARITIES[seal].systemName} ·{' '}
                      {seat >= 0
                        ? `卸${SINGULARITY_SEAT_LABELS[seat]}（${Math.round(SINGULARITY_WEIGHTS[seat] * 100)}%）`
                        : '装印'}
                    </button>
                  );
                })}
              </div>
            </JadePopover>
          )}
        </div>

        <div data-coach-scope="" className="ui-bar dao-ladder-bar">
          <ActionForgeButton
            tone="jade"
            aria-pressed={learning}
            onClick={(e) => {
              teach(!learning);
              e.currentTarget.parentElement
                ?.querySelector<HTMLElement>('.dao-advance')
                ?.scrollIntoView({ block: 'nearest' });
            }}
          >
            {learning ? '暂缓' : '指点下一步'}
          </ActionForgeButton>
          {action()}
          {learning && (
            <SpotlightCoach
              passive
              step={id + selected}
              selector=".dao-advance"
              title={definition.name + ' · 第' + selected + '阶'}
              hint={selected !== next ? '先回到当前能修的一阶。' : progress}
            />
          )}
        </div>
      </div>
    </InkSheet>
  );
}
