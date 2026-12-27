import { VictoryStamp } from '../gameUi/VictoryStamp';
import { TitleBadge } from '../visuals/Badges';
import { getRealmByIndex, REALMS } from '../../data/realms';
import { evaluateGameCave } from '../../engine/caveGrid';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { spiritGuardCost } from '../../engine/tribulationEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { ActionForgeButton, StatDeltaRow } from '../gameUi';
import { battlePower } from '../../engine/arenaRules';
import { useSceneUi } from '../layout/SceneUi';
import { LightningRitual } from './LightningRitual';
import { InkDialog } from './InkDialog';

export function TribulationModal() {
  const state = useGameStore();
  const { navigateTo } = useSceneUi();
  const talents = state.unlockedTalents;
  const trial = state.tribulation;
  const result = state.tribulationResult;
  const spirit = state.spirit;
  const coreGrade = state.goldenCoreGrade;
  const guardTribulation = state.guardTribulation;
  const dismiss = state.dismissTribulationResult;
  if (!trial && !result) return null;
  const realm = REALMS[(trial ?? result)!.targetRealmIndex];

  if (result) {
    const cave = evaluateGameCave(state);
    const currStats = computeDerivedStats(state, cave);
    const prevIdx = Math.max(0, result.targetRealmIndex - 1);
    const prevRealm = getRealmByIndex(prevIdx);
    const prevStats = computeDerivedStats({ ...state, realmIndex: prevIdx }, cave);
    const canVisitGear = state.unlockedSystems.includes('gear');
    const edictTitle =
      realm.id === 'foundation_1'
        ? '道基已立 · 筑基敕封'
        : realm.id === 'golden_core_1'
          ? `凝成 ${coreGrade} 品金丹 · 大道敕封`
          : `${realm.name} · 新境敕封`;

    return (
      <InkDialog
        eyebrow="九霄渡劫"
        title={result.success ? `破云 · ${realm.name}` : '雷劫未渡'}
        onClose={dismiss}
      >
        <div className={`ui-ceremony ${result.success ? 'is-victory' : 'is-retreat'}`}>
          <header className="ui-ceremony-head">
            <TitleBadge title="tribulation" size={40} />
            <VictoryStamp active={result.success} retreat={!result.success}>
              {result.success ? '成境' : '未渡'}
            </VictoryStamp>
            <div className="ui-ceremony-title">
              <span className="ui-ceremony-realm">{realm.name}</span>
              <small>{result.success ? `${realm.stageLabel} · 天劫已过，实力骤升` : '护体气血耗尽 · 暂退调息'}</small>
            </div>
          </header>

          {result.success ? (
            <>
              <div className="ui-ceremony-deltas">
                <StatDeltaRow
                  rows={[
                    {
                      label: '总战力',
                      before: Math.round(battlePower(prevStats)),
                      after: Math.round(battlePower(currStats)),
                      format: formatNumber,
                    },
                    {
                      label: '飞剑伤害',
                      before: Math.round(prevStats.swordDamage),
                      after: Math.round(currStats.swordDamage),
                      format: formatNumber,
                    },
                    {
                      label: '气海上限',
                      before: prevRealm.qiCap,
                      after: realm.qiCap,
                      format: formatNumber,
                    },
                  ]}
                />
              </div>

              <section className="ui-edict-card" aria-label="新境敕封">
                <header>
                  <span>{edictTitle}</span>
                  <strong className="num-tabular">渡劫底蕴 +{result.foundationGain}</strong>
                </header>
                <p>{realm.tribulation?.unlockHint ?? realm.description}</p>
                {realm.id === 'foundation_1' && (
                  <p className="ui-edict-sub">兵形二阶演化已启：流莹丝剑与玄铁重刀可于筑基展露二阶招式。</p>
                )}
                {realm.id === 'golden_core_1' && (
                  <p className="ui-edict-sub">金丹既成，器灵温养与流派共鸣全面苏醒。</p>
                )}
              </section>

              <div className="ui-bar">
                <ActionForgeButton tone="gold" onClick={dismiss}>
                  收功出关
                </ActionForgeButton>
              </div>
            </>
          ) : (
            <>
              <section className="ui-edict-card is-retreat" aria-label="渡劫复盘">
                <header>
                  <span>雷劫复盘</span>
                  <strong>损失一成破境灵气</strong>
                </header>
                <p>护体气血耗尽，未能硬抗九霄天雷。回满神识后，留意朱砂亮起的瞬间护持化雷，或先祭炼兵刃与冲开经脉再渡。</p>
              </section>

              <div className="ui-bar">
                {canVisitGear && (
                  <ActionForgeButton
                    tone="jade"
                    onClick={() => {
                      dismiss();
                      navigateTo('gear');
                    }}
                  >
                    去藏剑阁补强
                  </ActionForgeButton>
                )}
                <ActionForgeButton tone="gold" onClick={dismiss}>
                  调息回元
                </ActionForgeButton>
              </div>
            </>
          )}
        </div>
      </InkDialog>
    );
  }

  if (!trial) return null;
  return (
    <LightningRitual
      eyebrow="九霄渡劫"
      title={`引雷 · ${realm.name}`}
      trial={trial}
      spirit={spirit}
      maxHp={100}
      spiritCost={spiritGuardCost(trial.targetRealmIndex, { unlockedTalents: talents })}
      onGuard={guardTribulation}
      hint="朱砂亮起时可护持。化去天雷可积攒渡劫底蕴。"
    />
  );
}
