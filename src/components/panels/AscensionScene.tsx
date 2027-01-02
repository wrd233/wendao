import { TitleBadge } from '../visuals/Badges';
import { useEffect, useState } from 'react';
import { Crown, Gem, Mountain, RotateCcw, Zap } from 'lucide-react';
import { IMMORTAL_RANKS, immortalRankName, rankGateWave } from '../../data/heartDemon';
import { IMMORTAL_TALENTS, IMMORTAL_TALENT_MAP, immortalTalentRank } from '../../data/ascension';
import { IMMORTAL_REALM_INDEX } from '../../data/realms';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { ABYSS_START } from '../../data/abyss';
import { CORE_RETENTION, keepsAscendedSect, UPPER_START_STONES, ascensionReward, canStartAscension, immortalTalentCost, inheritanceLabel,
  validEpochInheritance } from '../../engine/ascensionEngine';
import { skyLegacy } from '../../engine/prestige/skyBeat';
import { breakthroughGates } from '../../engine/tribulationEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { EpochInheritance } from '../../types/longLife';
import { formatNumber } from '../../utils/format';
import { GateProgress } from '../layout/GoalCompass';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { RedDotBadge } from '../gameUi';
import { prepareSky } from '../modals/AscensionModal';
import { Action, JadeControl, OneLine, SilkScroll } from '../system';
import { SkyGate } from './prestige/SkyPainting';
import { relicGlyph } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';
import '../../styles/scenes/prestige.css';

const cosmos = { kind: 'cosmos', tone: 'violet' } as const;
const talentGlyph = { kind: 'sigil', tone: 'gold' } as const;
const START = 'prestige:ascension:start';
const HERITAGE = 'prestige:ascension:inherit';
const TALENTS = 'prestige:ascension:talents';
const RANKS = 'prestige:ascension:ranks';

function SkyConsent({ hasPlan, promise, ready, mirrorCleared, onStart }: {
  hasPlan: boolean; promise: string; ready: boolean; mirrorCleared: boolean; onStart: () => void;
}) {
  const [accepted, accept] = useState(false);
  const { openSheet } = useSceneUi();
  return (
    <div className="wd-prestige-sheet">
      {hasPlan && mirrorCleared && (
        <JadeControl
          kind="toggle"
          label="我愿放下旧世托付"
          hint={`${promise}若飞升成功，兵解时的托付将悉数作罢。`}
          value={accepted}
          onLabel="已确认放下"
          offLabel="尚未确认"
          onDraft={accept}
        />
      )}
      <div className="wd-prestige-row">
        <Action tone="secondary" size="compact" verb="选择纪元传承" onIntent={() => openSheet(HERITAGE)} />
        <Action
          tone="rite"
          size="compact"
          icon={<Zap size={16} aria-hidden="true" />}
          verb={mirrorCleared ? '引九霄仙劫' : '先斩心魔'}
          loss={mirrorCleared ? '飞升不可撤回' : undefined}
          state={!ready || (mirrorCleared && hasPlan && !accepted) ? 'disabled' : 'idle'}
          dataAttrs={{ 'data-guide': 'ascend-start' }}
          onIntent={() => mirrorCleared ? onStart() : openSheet('shell:mirror-duel')}
        />
      </div>
    </div>
  );
}

export function AscensionScene({ onReturn, onRebirth }: { onReturn: () => void; onRebirth: () => void }) {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const ascended = state.ascensionCount > 0;
  const immortal = state.realmIndex === IMMORTAL_REALM_INDEX;
  const ready = canStartAscension(state);
  const nextRank = IMMORTAL_RANKS[state.immortalRank];
  const { mayAscend, hasPlan, promise, reserved } = skyLegacy(state);
  const choice = validEpochInheritance(state, state.epochInheritance);
  const core = choice?.kind === 'core' && state.pocketCores.find(c => c.id === choice.id);
  const picked = inheritanceLabel(state, choice);
  const chosenTalent = sheet?.startsWith('prestige:ascension:talent:')
    ? IMMORTAL_TALENT_MAP[sheet.slice('prestige:ascension:talent:'.length)] : undefined;
  const rank = chosenTalent ? immortalTalentRank(state, chosenTalent.id) : 0;
  const price = chosenTalent ? immortalTalentCost(chosenTalent, rank) : 0;

  function choose(next: EpochInheritance) {
    if (next.kind === 'relic' && next.id === reserved) return;
    state.chooseEpochInheritance(choice?.kind === next.kind && choice.id === next.id ? null : next);
  }

  const destination = immortal ? RANKS : mayAscend ? START : TALENTS;
  const challenge = immortal && nextRank && state.abyssBestWave >= rankGateWave(state.immortalRank + 1);
  const status = ascended ? `第 ${formatNumber(state.ascensionCount)} 纪元`
    : state.realmSubStage === 2 ? '大乘圆满' : '大乘';
  const carry = core ? `${picked}随行，过门化作雏形。` : picked ? `带${picked}过天门。` : '云上九雷，可择一物随身。';
  const line = immortal
    ? nextRank ? challenge ? `${nextRank[2]}候你叩关` : `深渊第 ${rankGateWave(state.immortalRank + 1)} 层，见${nextRank[2]}`
      : '五重仙阶，皆已受封。'
    : mayAscend ? ready ? carry : '尚缺几分火候，先看叩关所需。'
      : '山门虽远，仙源仍在。';
  useEffect(() => { void prepareSky(); }, []);

  return (
    <SceneFrame
      variant="ascension"
      title={immortal ? '太初仙门' : mayAscend ? '飞升上界' : '上界纪元'}
      onInfo={() => openSheet(destination)}
      status={<span className="ink-tag ink-tag-gold">{status}</span>}
      tools={
        <>
          <button type="button" className="ink-action" onClick={onReturn}><RotateCcw size={15} aria-hidden="true" />回渡口</button>
          {(mayAscend || immortal) && <button type="button" className="ink-action" onClick={() => openSheet(HERITAGE)}>
            <Gem size={15} aria-hidden="true" />传承
          </button>}
          {ascended && (immortal || mayAscend) && <button type="button" className="ink-action" onClick={() => openSheet(TALENTS)}>
            <Crown size={15} aria-hidden="true" />仙源天赋
          </button>}
          {challenge && <button type="button" className="ink-action" onClick={() => openSheet(RANKS)}>五重仙阶</button>}
          {immortal && <button type="button" className="ink-action" onClick={onRebirth}><Mountain size={15} aria-hidden="true" />重入凡尘</button>}
        </>
      }
    >
      <div className="sky-gate wd-prestige-root" data-ui="v16" data-scene="prestige" data-sky-gate="">
        <div className="sky-aperture"><SkyGate /></div>
        <div className="sky-call">
          <h3>
            <TitleBadge title={immortal ? state.immortalRank === 3 || state.immortalRank === 5 ? 'golden_immortal' : 'true_immortal' : 'tribulation'} />
            {immortal ? immortalRankName(state.immortalRank) : mayAscend ? '九霄仙门' : '上界纪元'}
          </h3>
          <p>{line}</p>
          {ascended && <p className="wd-num">仙源 {formatNumber(state.immortalSource)}</p>}
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <Action
              tone="rite"
              verb={immortal ? challenge ? '挑战下一仙阶' : '查看上界仙阶' : mayAscend ? '叩问仙门 · 准备飞升' : '查看上界天赋'}
              dataAttrs={{ 'data-sky-enter': '' }}
              onIntent={() => openSheet(challenge ? 'shell:rank-duel' : destination)}
            />
            <RedDotBadge show={!!(challenge || (mayAscend && ready))} />
          </div>
        </div>
      </div>

      {sheet === RANKS && (
        <SilkScroll sheetId={RANKS} title="上界五重仙阶" eyebrow={immortalRankName(state.immortalRank)} onClose={closeSheet}>
          <div data-ui="v16" data-scene="prestige" className="wd-prestige-sheet">
            <ul className="wd-prestige-list" data-guide="ascend-ranks">
              {IMMORTAL_RANKS.map(([name, title, keeper], index) => (
                <li key={name}>
                  <div className="wd-prestige-row">
                    <strong><TitleBadge title={name.includes('金仙') ? 'golden_immortal' : 'true_immortal'} size={26} />{name} · {title}</strong>
                    <span className="wd-t1">
                      {state.immortalRank > index ? '已受封' : state.immortalRank === index ? `深渊 ${rankGateWave(index + 1)} 层 · ${keeper}` : '云遮仙山'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            <p className="wd-t2">每一阶皆赐六维道果，法则与仙源随之增强。</p>
            {nextRank && state.abyssBestWave >= rankGateWave(state.immortalRank + 1) && (
              <Action tone="rite" size="compact" verb="叩仙阶" onIntent={() => openSheet('shell:rank-duel')} />
            )}
          </div>
        </SilkScroll>
      )}

      {sheet === START && (
        <SilkScroll sheetId={START} title="飞升上界" eyebrow="九霄飞升仙劫" onClose={closeSheet}>
          <div data-ui="v16" data-scene="prestige" className="wd-prestige-sheet">
            <TitleBadge title="true_immortal" size={44} />
            <OneLine kind="risk" value="雷眼亮时三择其一：神识挡七成、法则挡九成、法宝尽挡。末三雷最重。" />
            <dl className="wd-prestige-metrics wd-num">
              <div><dt>飞升仙源</dt><dd>至少 {formatNumber(ascensionReward(state))}</dd></div>
              <div><dt>纪元传承</dt><dd>{picked ?? '尚未选择'}</dd></div>
            </dl>
            {state.realmSubStage < 2 && <OneLine kind="blocker" value="先回丹田冲关至圆满。" />}
            {!ready && (
              <ul className="wd-prestige-list" aria-label="未达飞升门槛">
                {breakthroughGates(state).filter((gate) => gate.current < gate.required).map((gate) => (
                  <li key={gate.id}><GateProgress gate={gate} /></li>
                ))}
              </ul>
            )}
            <div className="wd-prestige-card">
              <strong className="wd-num">当世通塔 {state.bestTowerWave} 层 · 已悟 {state.learnedLaws.length} 道法则</strong>
              <p className="wd-t2">带得走：仙录、法则、试炼勋章、星核、火种、奇珍{state.sect.name && keepsAscendedSect(state) && '、宗门'}。</p>
              <p className="wd-t2">要重修：阵盘、星印{state.sect.name && !keepsAscendedSect(state) && '、宗门'}与普通物资。未选的洞天核与非初始法宝不随身。</p>
              {core && <p className="wd-t2 wd-num">一代雏形 · 聚灵 {formatNumber(core.qiPerSec)} → {formatNumber(core.qiPerSec * CORE_RETENTION)}/秒</p>}
              <p className="wd-t2 wd-num">成真仙后，携 {formatNumber(UPPER_START_STONES)} 灵石，以仙源悟天赋，挑战深渊第 {ABYSS_START} 层。</p>
            </div>
            <SkyConsent
              key={JSON.stringify(state.lives?.plan)}
              hasPlan={hasPlan}
              promise={promise}
              ready={ready}
              mirrorCleared={state.ascensionMirrorCleared}
              onStart={() => { if (state.beginAscension()) closeSheet(); }}
            />
          </div>
        </SilkScroll>
      )}

      {sheet === HERITAGE && (
        <SilkScroll sheetId={HERITAGE} title="上界纪元传承" eyebrow={`${choice ? 1 : 0}/1 席`} onClose={closeSheet}>
          <div data-ui="v16" data-scene="prestige" className="wd-prestige-sheet">
            <p className="wd-t2">择一件玄品以上淬铭法宝，或将一枚洞天核带作雏形。再点一次可放下。雏形保留 {CORE_RETENTION * 100}% 产出。</p>
            {promise && <OneLine kind="info" value={`${promise}要改主意，请回渡口「留于世间」。`} />}
            <div className="tile-grid">
              {state.ownedRelics.filter((id) => validEpochInheritance(state, { kind: 'relic', id })).map((id) => {
                const item = RELIC_MAP[id];
                const selected = choice?.kind === 'relic' && choice.id === id;
                return (
                  <ItemTile
                    key={id}
                    name={item.name}
                    glyph={relicGlyph(item)}
                    rank={item.rarity}
                    aria-pressed={selected}
                    disabled={reserved === id}
                    badge={reserved === id ? '留赠' : selected ? '随身' : '淬铭'}
                    onClick={() => choose({ kind: 'relic', id })}
                  />
                );
              })}
              {state.pocketCores.map((c) => {
                const selected = choice?.kind === 'core' && choice.id === c.id;
                return (
                  <ItemTile
                    key={`core-${c.id}`}
                    name={`第 ${c.id} 槽洞天核，第 ${c.generation} 代`}
                    short={`洞天 ${c.id}`}
                    glyph={cosmos}
                    rank="epic"
                    aria-pressed={selected}
                    badge={selected ? '随身' : `${c.generation}代`}
                    onClick={() => choose({ kind: 'core', id: c.id })}
                  />
                );
              })}
            </div>
            <p className="wd-t2">{picked ? `此行携带：${picked}` : '未选传承，也可空手叩关。'}</p>
            {mayAscend && <Action tone="battle" size="compact" verb="返回仙门" onIntent={() => openSheet(START)} />}
          </div>
        </SilkScroll>
      )}

      {sheet === TALENTS && (
        <SilkScroll sheetId={TALENTS} title="仙源天赋" eyebrow={`仙源 ${formatNumber(state.immortalSource)}`} onClose={closeSheet}>
          <div data-ui="v16" data-scene="prestige" className="tile-grid">
            {IMMORTAL_TALENTS.map((talent) => {
              const level = immortalTalentRank(state, talent.id);
              return (
                <ItemTile
                  key={talent.id}
                  name={talent.name}
                  glyph={talentGlyph}
                  rank={level ? 'mythic' : 'epic'}
                  badge={`${level}/${talent.maxRank}`}
                  marked={level < talent.maxRank && state.immortalSource >= immortalTalentCost(talent, level) ? 'ready' : undefined}
                  onClick={() => openSheet(`prestige:ascension:talent:${talent.id}`)}
                />
              );
            })}
          </div>
        </SilkScroll>
      )}

      {sheet && chosenTalent && (
        <SilkScroll sheetId={sheet} title={chosenTalent.name} eyebrow={`第 ${rank}/${chosenTalent.maxRank} 阶`} onClose={closeSheet}>
          <div data-ui="v16" data-scene="prestige" className="wd-prestige-sheet">
            <SheetItem glyph={talentGlyph}><p className="wd-t2"><TermText text={chosenTalent.description} /></p></SheetItem>
            <div className="wd-prestige-row">
              <Action
                tone="rite"
                size="compact"
                verb={rank < chosenTalent.maxRank ? `铭刻 · ${price} 仙源` : '天赋圆满'}
                state={!ascended || rank >= chosenTalent.maxRank || price > state.immortalSource ? 'disabled' : 'idle'}
                dataAttrs={{ 'data-guide': `immortal-talent-${chosenTalent.id}` }}
                onIntent={() => {
                  if (state.learnImmortalTalent(chosenTalent.id) && guide?.anchor === `immortal-talent-${chosenTalent.id}`) closeSheet();
                }}
              />
              <Action tone="secondary" size="compact" verb="回天赋图" onIntent={() => openSheet(TALENTS)} />
            </div>
          </div>
        </SilkScroll>
      )}
    </SceneFrame>
  );
}
