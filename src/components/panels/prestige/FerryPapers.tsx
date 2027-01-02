import { RELIC_MAP } from '../../../data/relicsAndTechniques';
import { readLifetime, resolveOriginal, inHand } from '../../../engine/natalCraft/lifetime/core';
import { nameOf, mark } from '../../relic/reading';
import { ChevronRight } from 'lucide-react';
import { daoUpgradeCost, DAO_UPGRADE_MAP, DESTINY_MAP } from '../../../data/destinies';
import { yearLabel } from '../../../engine/chronicle/chronology';
import { INTERVAL_YEARS, worldYear } from '../../../engine/chronicle/livesClock';
import { fruitProspects, orchardEffect } from '../../../engine/prestige/course';
import { ferryBenefits } from '../../../engine/prestige/ferry';
import { packedInheritance, prestigeBreakdown } from '../../../engine/prestigeEngine';
import type { GameState } from '../../../types/game';
import { useSceneUi } from '../../layout/SceneUi';
import { Action, JadeControl, SilkScroll } from '../../system';

export function FerryMirror({ state, available, onSail }: {
  state: GameState;
  available: boolean;
  onSail: () => void;
}) {
  const { closeSheet, navigateTo, memory } = useSceneUi();
  const book = readLifetime(state);
  const { fruits, crossRealmFruits } = prestigeBreakdown(state);
  const bag = packedInheritance(state);
  const count = bag.inheritedCurios.length + bag.inheritedRelicIds.length +
    bag.inheritedStarCores.length + Number(!!bag.inheritedSpiritFire);
  return (
    <SilkScroll sheetId="prestige:preview" title="轮回推演镜" eyebrow="镜中所见，尚未发生" onClose={closeSheet}>
      <div data-ui="v16" data-scene="prestige" className="ferry-preview wd-prestige-sheet" data-guide="rebirth-preview" tabIndex={-1}>
        {available ? (
          <>
            <p className="wd-t2">若此刻渡江，将在天地{yearLabel(worldYear(state) + INTERVAL_YEARS)}再入人间。</p>
            <p className="ferry-earn wd-num">本世可得 <b>+{fruits}</b> 道果<span>届时共有 {state.daoFruits + fruits} 枚</span></p>
            {crossRealmFruits > 0 && <small className="wd-t1">其中有 {crossRealmFruits} 枚，来自越境实证。</small>}
          </>
        ) : (
          <p className="wd-t2">此刻尚不能登舟，可先看一看旧路。</p>
        )}
        <p className="wd-t2">来世从炼气起。历世器谱与《长生录》仍在，{count ? '已挑好 ' + count + ' 件随身物。' : '行囊尚空。'}</p>
        <JadeControl
          kind="disclosure"
          label="随身与暂别"
          summary="按印记查看"
          dataAttrs={{ 'data-carry-book': '' }}
        >
          <div className="wd-prestige-sheet">
            <p className="wd-t2">随身器物先成虚影。其余留在此世，重获同名器也不会继承旧印。临行赠物另按托付交予弟子。</p>
            {book.items.filter(inHand).map((o) => {
              const carried = bag.inheritedRelicIds.some((id) => (book.carry?.[id] ?? resolveOriginal(book, id)?.id) === o.id);
              return (
                <Action
                  key={o.id}
                  tone="secondary"
                  size="compact"
                  verb={`${carried ? '随身' : '不随身'} · ${nameOf({ ...o, fullName: RELIC_MAP[o.species]?.name ?? '佚名' })} · ${mark(o)}`}
                  state={!state.unlockedSystems.includes('gear') ? 'disabled' : 'idle'}
                  onIntent={() => {
                    memory.current.set('exact-original', o.id);
                    navigateTo('gear');
                  }}
                />
              );
            })}
          </div>
        </JadeControl>
        <h3 className="wd-t3">若先走一条熟路</h3>
        {fruitProspects(state, fruits).map((p) => (
          <div key={p.id} className="ferry-option wd-prestige-card">
            <div className="wd-prestige-row">
              <strong>{p.name}</strong>
              <em className="wd-t1 wd-num">{p.paid ? '已悟' : p.need > 0 ? '尚缺 ' + p.need + ' 枚' : '可用 ' + p.cost + ' 枚参悟'}</em>
            </div>
            <p className="wd-t2">{ferryBenefits[p.id]}</p>
          </div>
        ))}
        <small className="wd-t1">各路分开推演。择命若用了道果，留下的便少些。</small>
        <div className="wd-prestige-row">
          <Action tone="secondary" size="compact" verb="再留一程" onIntent={closeSheet} />
          {available && <Action tone="rite" size="compact" verb="看看临行托付" onIntent={onSail} />}
        </div>
      </div>
    </SilkScroll>
  );
}

export function OrchardNote({ state, id }: { state: GameState; id: string }) {
  const effect = orchardEffect(state, id);
  return (
    <div className="ferry-orchard-note">
      <p>{ferryBenefits[id]}</p>
      {effect && (
        <p className="wd-num">
          {effect.label} · 此境所添 <b>{effect.current}</b>
          {effect.next !== null && <> → <b>{effect.next}</b></>}
        </p>
      )}
    </div>
  );
}

const branches = [
  ['重走熟路', ['dao_auto_meridian', 'dao_qi_mult', 'dao_cave_blueprint']],
  ['登塔与闭关', ['dao_sword_mult', 'dao_spirit_cap', 'dao_offline_extend']],
  ['山门与行囊', ['dao_clone_slot', 'dao_sect_resonance', 'dao_core_pouch', 'dao_curio_pouch']],
] as const;

export function Orchard({ state }: { state: GameState }) {
  const { openSheet, closeSheet } = useSceneUi();
  return (
    <SilkScroll sheetId="prestige:upgrades" title="历世道果树" eyebrow={'尚有 ' + state.daoFruits + ' 枚道果'} onClose={closeSheet}>
      <div data-ui="v16" data-scene="prestige" className="wd-prestige-sheet">
        {branches.map(([name, ids]) => (
          <section key={name} className="ferry-branch wd-prestige-card">
            <h3 className="wd-t3">{name}</h3>
            {ids.map((id) => {
              const item = DAO_UPGRADE_MAP[id];
              const lv = state.daoUpgrades[id] ?? 0;
              const cost = daoUpgradeCost(item, lv);
              const maxed = lv >= item.maxLevel;
              return (
                <button
                  type="button"
                  key={id}
                  data-ferry-fruit={id}
                  data-ripe={!maxed && cost <= state.daoFruits}
                  onClick={() => openSheet(`prestige:upgrade:${id}`)}
                >
                  <span>{item.name}{lv > 0 && !maxed && <small> · 已悟 {lv} 阶</small>}</span>
                  <em>{maxed ? '已圆满' : cost <= state.daoFruits ? cost + ' 枚可悟' : '还缺 ' + (cost - state.daoFruits) + ' 枚'}</em>
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              );
            })}
          </section>
        ))}
      </div>
    </SilkScroll>
  );
}

export function FerryRules({ state, tier, available }: { state: GameState; tier: number; available: boolean }) {
  const { openSheet, closeSheet } = useSceneUi();
  const p = prestigeBreakdown(state);
  const destiny = state.activeDestinyId && DESTINY_MAP[state.activeDestinyId];
  const marks = [
    ['境界', p.realmScore], ['亲历塔层', p.towerScore], ['本世新见', p.codexScore], ['初破灵脉', p.veinScore],
    ['器上淬铭', p.inscriptionScore], ['地脉', p.leylineScore], ['剑匣', p.vaultScore], ['炼体', p.temperScore],
  ] as const;
  return (
    <SilkScroll sheetId="prestige:rules" title="渡口拾遗" eyebrow="行囊、道果与旧卷" onClose={closeSheet}>
      <div data-ui="v16" data-scene="prestige" className="ferry-preview wd-prestige-sheet">
        <p className="wd-t2">兵解后，境界、灵石与洞府要从头修起；道果、器谱、试炼勋章和《长生录》不散。带走的法宝先化作虚影，随修为渐次醒来。</p>
        {available && (
          <JadeControl kind="disclosure" label={`本世的 ${p.fruits} 枚道果从何而来？`}>
            <div className="wd-prestige-sheet">
              <p className="wd-t2">境界与历练先计成分，再看金丹与历世劫数，取整后另添越境嘉奖。</p>
              <dl className="wd-prestige-metrics wd-num">
                {marks.filter(([, value]) => value > 0).map(([name, value]) => (
                  <div key={name}><dt>{name}</dt><dd>{+value.toFixed(2)} 分</dd></div>
                ))}
                <div><dt>金丹</dt><dd>×{+p.coreMult.toFixed(3)}</dd></div>
                <div><dt>历世劫数</dt><dd>×{+p.calamityMult.toFixed(2)}</dd></div>
                {p.crossRealmFruits > 0 && <div><dt>越境嘉奖</dt><dd>另添 {p.crossRealmFruits} 枚</dd></div>}
              </dl>
            </div>
          </JadeControl>
        )}
        <div className="ferry-pages">
          {available && <Action tone="secondary" size="compact" verb="轮回推演镜" onIntent={() => openSheet('prestige:preview')} />}
          <Action tone="secondary" size="compact" verb="轮回行囊" onIntent={() => openSheet('prestige:inherit')} />
          <Action tone="secondary" size="compact" verb="天道试炼" onIntent={() => openSheet('prestige:trials')} />
          {tier > 1 && <Action tone="secondary" size="compact" verb="历世长卷" onIntent={() => openSheet('prestige:chronicle')} />}
          {destiny && <Action tone="secondary" size="compact" verb={`命格 · ${destiny.name}`} onIntent={() => openSheet(`prestige:destiny:${destiny.id}`)} />}
          {state.realmIndex >= 2 && (state.sectLegacyPending || state.sectSteles.length > 0) && (
            <Action tone="secondary" size="compact" verb="祖庭遗泽" onIntent={() => openSheet('prestige:sect-legacy')} />
          )}
        </div>
      </div>
    </SilkScroll>
  );
}

/** A legacy milestone can point here at a minor breakthrough. A live
 * sheet must always have a matching dialog, a focus target and an exit. */
export function UnripeGate() {
  const { sheet, guide, followGuide, closeSheet } = useSceneUi();
  if (!sheet?.startsWith('prestige:ascension:')) return null;
  return (
    <SilkScroll
      sheetId={sheet}
      title="此境尚未圆满"
      onClose={closeSheet}
      actions={
        <>
          <Action tone="secondary" size="compact" verb="关闭弹窗" onIntent={closeSheet} />
          <Action
            tone="battle"
            size="compact"
            verb="回丹田冲关"
            dataAttrs={{ 'data-guide': guide?.anchor || 'ascend-start' }}
            onIntent={() => followGuide({ system: 'meridian', anchor: 'breakthrough', hint: '在丹田冲关，修至此境圆满' })}
          />
        </>
      }
    >
      <div data-ui="v16" data-scene="prestige" className="wd-prestige-sheet">
        <p className="wd-t2">先回丹田冲关。修至大乘圆满，再来叩门。</p>
      </div>
    </SilkScroll>
  );
}
