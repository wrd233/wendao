import { useState } from 'react';
import { InkDialog } from '../modals/InkDialog';
import { Crown, RotateCcw, Sparkles } from 'lucide-react';
import { daoUpgradeCost, DAO_UPGRADES, DESTINY_MAP } from '../../data/destinies';
import { PRACTICE_TRIALS, PRACTICE_TRIAL_MAP } from '../../data/trials';
import { REALMS } from '../../data/realms';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { canReincarnate, prestigeBreakdown } from '../../engine/prestigeEngine';
import { activePracticeTrial, inheritanceSlots, practiceTrialProgress } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';

const DESTINY_INTENTS: Readonly<Record<string, string>> = {
  destiny_toxic_body: '引丹毒增强战力',
  destiny_sword_fetus: '多御飞剑，多引暴击',
  destiny_five_elements: '洞府聚灵，灵草长得快',
  destiny_treasure_hunter: '入塔更容易得宝',
  destiny_thunder_body: '以雷淬宝，强化神通',
  destiny_pill_master: '开炉更快，压炉多收丹',
  destiny_sect_ancestor: '法相更强，分身快归',
  destiny_year_walker: '闭关更久，多凝岁露',
};

export function PrestigePanel() {
  const state = useGameStore();
  const [confirm, setConfirm] = useState(false);
  const [selectedTrial, setSelectedTrial] = useState<string | null>(null);
  const currentTrial = activePracticeTrial(state);
  const progress = practiceTrialProgress(state);
  const carryLimit = inheritanceSlots(state);
  const available = canReincarnate(state);
  const prestige = prestigeBreakdown(state);
  const previewFruits = prestige.fruits;
  const currentDestiny = state.activeDestinyId ? DESTINY_MAP[state.activeDestinyId] : null;

  return (
    <div className="space-y-5">
      {state.pendingDestinyChoices.length > 0 ? (
        <section className="ink-panel rounded-xl p-6 border-[#e5b95c] space-y-4" data-guide="destiny-choice">
          <div className="text-center">
            <h2 className="text-xl font-bold text-[#e5b95c] flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5" /> 第 {state.reincarnationCount + 1} 世 · 择先天命格
            </h2>
            <p className="ink-intent">择一道命格开启新一世。</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {state.pendingDestinyChoices.map((did) => {
              const d = DESTINY_MAP[did];
              if (!d) return null;
              return (
                <article key={d.id} className="panel-rail space-y-2">
                  <button type="button" onClick={() => state.chooseDestiny(d.id)}
                    className="run-choice w-full">
                    <strong>{d.name}</strong>
                    <small className="ink-tag ink-tag-violet">{ARCHETYPE_LABEL[d.archetype]}</small>
                    <span>{DESTINY_INTENTS[d.id]}</span>
                  </button>
                  <details className="folded-detail"><summary>命格效果</summary><p>{d.description}</p></details>
                </article>
              );
            })}
          </div>
        </section>
      ) : <>
        <section className="ink-panel rounded-xl p-4 sm:p-5 space-y-4">
          <div className="panel-heading">
            <div>
              <h2 className="text-lg font-semibold text-[#e5b95c] flex items-center gap-2">
                <RotateCcw className="w-5 h-5" /> 兵解重修 · 轮回转生
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                已历轮回 {state.reincarnationCount} 次 · 当前道果 {state.daoFruits} 枚
              </p>
            </div>
            {currentDestiny && (
              <span className="px-2.5 py-1 rounded bg-[#c084fc]/15 border border-[#c084fc]/50 text-[#e9d5ff] text-xs">
                本世命格：{currentDestiny.name}
              </span>
            )}
          </div>

          <div className="ink-tags">
            <span className="ink-tag ink-tag-violet"><RotateCcw size={14} aria-hidden="true" /> 散修为，重开一世</span>
            <span className="ink-tag ink-tag-gold">{previewFruits > 0 ? `道果 +${previewFruits}` : '元婴解锁'}</span>
          </div>
          <details className="folded-detail">
            <summary>轮回结算规则</summary>
            <p>跨世保留仙录、道果、天道试炼奖励，以及选中传承法宝的器灵和天劫词条。</p>
            <p>当世境界、洞府与普通资源重新起步，并重新抽取先天命格。</p>
            {available && <p className="num-tabular">境界 {prestige.realmScore} · 塔层 {Math.round(prestige.towerScore)} · 本世图鉴 {prestige.codexScore} · 灵脉 {prestige.veinScore} · 淬铭 {prestige.inscriptionScore}，合计再乘金丹 ×{prestige.coreMult.toFixed(1)}。</p>}
          </details>

          {/* 护道传承法宝选择 */}
          <div className="space-y-2">
            <div className="text-xs text-[var(--ink-muted)]">护道传承 {state.inheritedRelicIds.length} / {carryLimit}</div>
            <div className="flex flex-wrap gap-2">
              {state.ownedRelics.map((rid) => {
                const r = RELIC_MAP[rid];
                if (!r) return null;
                const active = state.inheritedRelicIds.includes(rid);
                return (
                  <button
                    key={rid}
                    onClick={() => state.toggleInheritedRelic(rid)}
                    aria-pressed={active}
                    disabled={!active && state.inheritedRelicIds.length >= carryLimit}
                    className={`px-3 py-1.5 rounded border text-xs cursor-pointer ${
                      active
                        ? 'border-[#e5b95c] bg-[#e5b95c]/20 text-[#f8de92]'
                        : 'border-white/15 bg-black/25 text-[#c7c0b0]'
                    }`}
                  >
                    {r.name}
                  </button>
                );
              })}
            </div>
          </div>

          <details className="folded-detail">
            <summary><Sparkles size={16} aria-hidden="true" /> 下一世天道试炼 <span className="longlife-count">{state.trials.completed.length} / {PRACTICE_TRIALS.length}</span>{selectedTrial && ` · 已选 ${PRACTICE_TRIAL_MAP[selectedTrial].name}`}</summary>
            {currentTrial && progress && (
              <div className="longlife-option">
                <div>
                  <p className="text-sm text-[#f1d49b]">本世 · {currentTrial.name}</p>
                  <p>{currentTrial.ruleText}</p>
                  <p>{currentTrial.goalText} · {'tower' in currentTrial.target ? `${progress.progress} / ${progress.target} 层` : REALMS[state.realmIndex].name}</p>
                </div>
                {state.trials.completed.includes(currentTrial.id) && <span className="text-[#ace3cc]">永久奖励已生效</span>}
              </div>
            )}
            <fieldset className="space-y-2" disabled={!available}>
              <legend className="text-xs text-[#c1b69d] mb-2">选择下一世的修行规则</legend>
              <label className="flex gap-2 items-center text-sm text-[#eae3d2]">
                <input type="radio" name="practice-trial" checked={selectedTrial === null} onChange={() => setSelectedTrial(null)} /> 常规轮回
              </label>
              <div className="grid gap-2 md:grid-cols-3">
                {PRACTICE_TRIALS.map((trial) => <label className="longlife-option block" key={trial.id}>
                  <span className="flex gap-2 items-center text-sm text-[#f1d49b]">
                    <input type="radio" name="practice-trial" checked={selectedTrial === trial.id} onChange={() => setSelectedTrial(trial.id)} />
                    《{trial.name}》
                  </span>
                  <p>{trial.ruleText}</p><p>目标 · {trial.goalText}</p><p className="text-[#ade3cb]">{trial.rewardText}</p>
                  {state.trials.completed.includes(trial.id) && <p className="text-[#ade3cb]">✓ 已刻入历世道果碑</p>}
                </label>)}
              </div>
            </fieldset>
          </details>

          <button
            onClick={() => setConfirm(true)}
            disabled={!available}
            data-guide="prestige-rebirth"
            className="w-full py-3 rounded-lg bg-gradient-to-r from-[#7e22ce] via-[#a855f7] to-[#7e22ce] text-white font-semibold tracking-widest hover:brightness-110 disabled:opacity-40 cursor-pointer"
          >
            散去修为 · 兵解重修
          </button>
        </section>

        {/* 右侧：永久历世道果天赋树 */}
        <details className="folded-detail">
          <summary><Crown size={16} aria-hidden="true" /> 历世道果树 · {state.daoFruits} 枚可用</summary>
          <div className="space-y-2.5">
            {DAO_UPGRADES.map((u) => {
              const lv = state.daoUpgrades[u.id] ?? 0;
              const cost = daoUpgradeCost(u, lv);
              const maxed = lv >= u.maxLevel;
              return (
                <div
                  key={u.id}
                  className="p-3 rounded-lg border border-white/10 bg-black/25 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#eae3d2]">
                      {u.name}{' '}
                      <span className="text-[#4fd1c5] num-tabular">
                        Lv.{lv}/{u.maxLevel}
                      </span>
                    </div>
                    <details className="mt-1"><summary className="cursor-pointer ink-caption">道果效果</summary><p>{u.description}</p></details>
                  </div>
                  <button
                    disabled={maxed || state.daoFruits < cost}
                    onClick={() => state.buyDaoUpgrade(u.id)}
                    className="px-3 py-1.5 rounded border border-[#e5b95c]/50 bg-[#e5b95c]/15 text-[#f7de93] disabled:opacity-40 whitespace-nowrap cursor-pointer"
                  >
                    {maxed ? '已圆满' : `${cost} 道果`}
                  </button>
                </div>
              );
            })}
          </div>
        </details>
      </>}
      {confirm && (
        <InkDialog eyebrow="轮回" title="确认兵解重修" onClose={() => setConfirm(false)}>
          <div className="ink-dialog-body space-y-3">
            <p>散去本世修为，结算 {previewFruits} 枚道果后，选择新的先天命格。</p>
            <p className="text-[#e5b95c] text-sm">护道传承 · {state.inheritedRelicIds.map((id) => RELIC_MAP[id].name).join('、') || '未选法宝'}</p>
            <p className="text-sm text-[#c1b69d]">下一世 · {selectedTrial ? PRACTICE_TRIAL_MAP[selectedTrial].name : '常规轮回'}</p>
            <div className="flex gap-2">
              <button className="ink-action" onClick={() => setConfirm(false)}>继续修行</button>
              <button className="ink-primary" onClick={() => { setConfirm(false); state.performReincarnation(selectedTrial); }}>确认兵解</button>
            </div>
          </div>
        </InkDialog>
      )}
    </div>
  );
}
