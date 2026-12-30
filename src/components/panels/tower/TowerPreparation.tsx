import { ActionForgeButton,GameSlotGrid,JadePopover,JadeReading } from '../../gameUi';
import { createArena } from '../../../engine/towerInk';
import { useVisitedAssets } from '../../layout/useVisitedAssets';
import { loadItemArt } from '../../../data/itemArt';
import { ItemMark } from '../../ItemMark';
import { trialFor, TrialReading, useTrial } from './Trial';
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Compass, Mountain, Sparkles } from 'lucide-react';
import { PILL_MAP } from '../../../data/pills';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../../data/relicsAndTechniques';
import { getTowerSegment } from '../../../data/roguelike';
import { equipRelicSlot, gearSlots } from '../../../engine/gearSetEngine';
import { phantomStage } from '../../../engine/phantomEngine';
import { alchemyFireUnlocked } from '../../../engine/progressionUnlocks';
import { techniqueSlots } from '../../../engine/trialEngine';
import { INK_DOMAINS, inkForms, inkMedicine, makeHordeSetup, towerRegion, type TowerPlan } from '../../../engine/towerFusion';
import { COMBAT_FORMS, relicCombatForm } from '../../../engine/combat/combatForm';
import { useWorldStore as useGameStore } from '../../../store/worldStore';
import { formatNumber } from '../../../utils/format';
import { useSceneUi, useViewSelection } from '../../layout/SceneUi';
import { BossInsight } from '../../layout/RetreatActions';
import { archetypeTones } from '../../visuals/InkGlyph';
import { ItemTile } from '../../visuals/ItemTile';
import { InkSheet } from '../../modals/InkSheet';
import { Discipline } from './TowerThreshold';
import { swordForms, swordSeals } from '../../../engine/swordDeck/equipment';
import { mechanismSummary } from '../../../engine/gearMechanisms';
import { BuildRibbon, firstTry, MechanismChange, RelicSignature, TechniqueSignature } from './BuildRibbon';
import { ARTS, artName, favoredForm, gearDelta, nextFloor } from './approach';
import {
  GUARDIAN_FACTIONS, GUARDIAN_RANKS, GUARDIAN_ROLES, STAR_GUARDIAN_MAP, STAR_GUARDIANS, STAR_REFLECTION_MAP,
  type GuardianId,
} from '../../../data/starGuardians';
import {
  computeSquadAura, effectiveGuardianProgression, readStarGuardians, unlockedGuardianSlots,
} from '../../../engine/starGuardians/engine';
import { GuardianPortrait } from '../star/GuardianPortrait';
import '../star/starGuardians.css';
import { ENEMY_ARCHETYPES, bossSpecForFloor, factionEmblemAsset, towerThemeForFloor, weaponSpriteAsset } from '../../../data/towerEcology';
import {
  DAO_ATTACH_META, daoMasterySummary, effectiveAttachStage, resolveAttachedDao, unlockedAttachDaos,
} from '../../../data/daoAttachment';
import { DAO_IDS, DAO_LADDER } from '../../../data/daoLadder';
import { daoTier } from '../../../engine/daoLadderEngine';

interface PreparationProps {
  atlas: boolean;
  rematch: boolean;
  floor: number;
  plan: TowerPlan;
  limit: number;
  choose: (floor: number | null) => void;
  ready: () => void;
}

// A promise the player can act on now: Q's actual reach and shape, not
// a terrain phase that doesn't run on groups or the opening fifth floor.
const SKILL_HINTS = {
  sword: '四剑同出，敌众则分，敌孤则聚。',
  blade: '先聚群妖，再向前重劈，三步内最痛。',
  thunder: '有邻敌就接雷，独敌则留电待下一击。',
  gu: '把蛊雾移到敌前，雾中连侵四回。',
  star: '身前两步织十字，交处可连中两击。',
} satisfies Record<TowerPlan['form'], string>;

const DOMAIN_HINTS = [
  '叶遮时，飞剑去势受阻；等林隙露出再下重手。',
  '熔焰涌起时避其锋，地火熄后才是出手时。',
  '冰合则守，冰裂则攻。回锋不妨晚半步。',
  '群聚宜扫、束、劈、霆；濯水会冲淡蛊毒。',
  '碑应时收势，露时回剑、重劈与星束得利。',
  '渡雷宜借回势，雷落时莫急着引霆与引爆。',
  '影中实招多空落，雾、蛊与环星不畏虚影。',
  '门影正换，回锋易失。门开的一瞬才可追身。',
  '潮来借劈、束、环、扫，潮去留一手。',
  '水截时环星与余震得势，舟起时避开正劈。',
  '旗影吞细刃，蓄重一击可破旗。',
  '星离收手，交会时尽出重招。',
  '树幼宜轻，树成宜重；观树皮开合换势。',
  '云起先守，门隙透轻招，待山势回返再斩。',
];

function Atlas({ floor, limit, choose }: PreparationProps) {
  const best = useGameStore(s => s.bestTowerWave);
  const edge = nextFloor(best, limit);
  const [domain, setDomain] = useState(towerRegion(floor).domainId);
  const area = INK_DOMAINS[domain - 1];
  const start = area.start;
  const through = Math.min(edge, domain === INK_DOMAINS.length ? Math.max(edge, area.end) : area.end);
  // The last realm continues beyond its thousandth step. Only mount its most recent stretch.
  const shownStart = Math.max(start, through - 150);
  const posts = Array.from({ length: Math.max(0, through - shownStart + 1) }, (_, i) => shownStart + i)
    .filter(n => n === through || n % 5 === 1 || n % 5 === 0);
  const [entry, setEntry] = useState(String(floor));
  const entered = Number(entry);
  const valid = /^\d+$/.test(entry) && nextFloor(best, limit, entered) === entered;
  return <InkSheet id="combat:atlas" title="千层塔图" eyebrow={'今生已破 ' + best + ' 层'} wide>
    <div className="vt-scroll">
      <div className="vt-map" aria-label="十四域">
        {INK_DOMAINS.map(({ name, id, start: first }) => <button type="button"
          key={id} data-tower-domain={id} aria-pressed={domain === id} data-mist={first > edge}
          onClick={() => setDomain(id)}>
          <Mountain size={19} aria-hidden="true"/>{name}
        </button>)}
      </div>
      <div className="vt-hint">
        <strong>{area.name} · {start} 至 {area.end} 层</strong>
        <span>{area.king}守关 · {area.phase}</span>
        <p>{DOMAIN_HINTS[domain - 1]}</p>
        <span>追身 · {area.creatures[0]}　拦路 · {area.creatures[1]}　远袭 · {area.creatures[2]}</span>
        {start <= 100 && area.end >= 61 && <p>六十一层起先见渊影。踏破百层、飞升后，方入混沌深渊。</p>}
        {floor >= start && floor <= area.end && <p>第 {floor} 层 · {towerRegion(floor).affix}</p>}
      </div>
      {posts.length > 0 ? <div className="vt-posts" aria-label="段首与妖王">
        {posts.map(n => <button type="button" key={n} data-post={n} aria-pressed={n === floor}
          aria-label={'第 ' + n + ' 层 ' + towerRegion(n).enemy} onClick={() => choose(n)}>
          {n}{n % 5 === 0 && <i>王</i>}
        </button>)}
      </div> : <p>尚隔数重山，须先走到第 {start} 层。</p>}
      <div className="sheet-actions">
        <button type="button" className="ink-primary" data-tower="latest" onClick={() => choose(null)}>续登第 {edge} 层</button>
        <button type="button" className="ink-action" onClick={() => choose(1)}>重回首层</button>
      </div>
      {edge > 1 && <JadePopover title="寻一位旧敌">
        <form className="sheet-actions" onSubmit={e => { e.preventDefault(); if (valid) choose(entered); }}>
          <input className="ink-input" aria-label="重回层数" inputMode="numeric" value={entry} maxLength={16}
            onChange={e => setEntry(e.target.value)} />
          <button className="ink-action" type="submit" disabled={!valid}>{valid ? '赴约 · ' + towerRegion(entered).enemy : '可至第 ' + edge + ' 层'}</button>
        </form>
      </JadePopover>}
    </div>
  </InkSheet>;
}

// Keep both the decision and the item it affects in the same sheet.
function useSelectionNote(id: string) {
  const note = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (id) note.current?.scrollIntoView({ block: 'nearest' });
  }, [id]);
  return note;
}

function Relics({ floor, plan }: Pick<PreparationProps, 'floor' | 'plan'>) {
  const {guide} = useSceneUi();
  const [focus, setFocus] = useState(() => guide?.anchor.startsWith('kit-compare-') ? guide.anchor.slice(12) : '');
  const note = useSelectionNote(focus);
  const inventory = useGameStore(useShallow(s => ({
    owned: s.ownedRelics, worn: s.equippedRelics, bySlot: s.equippedBySlot, phantoms: s.phantomRelicIds,
  })));
  const state = useGameStore.getState();
  const item = RELIC_MAP[focus];
  const worn = gearSlots(state, state.trials.completed).find(slot => inventory.bySlot[slot] === focus);
  const slot = worn ?? item?.slot;
  const view = item && !worn ? trialFor(focus, slot, floor) : null;
  const trial = useTrial(view);
  const replacing = item && slot && equipRelicSlot(state, slot, worn ? null : focus);
  const current = makeHordeSetup(state, plan, floor);
  const future = replacing ? {...state, ...replacing} : null;
  const changed = future && makeHordeSetup(future, plan, floor);
  const changes = changed ? gearDelta(current, changed) : [];
  const suited = changed && favoredForm(changed);
  const oldSeals = item && future ? swordSeals(state).lines : [];
  const newSeals = item && future ? swordSeals(future).lines : [];
  const gains = newSeals.filter(line => !oldSeals.includes(line));
  const lost = oldSeals.filter(line => !newSeals.includes(line));
  const alternate = future && suited && suited !== plan.form && swordForms(future)[inkForms[suited]].learned
    ? makeHordeSetup(future, { ...plan, form: suited }, floor) : null;
  return <>
    <h3 className="kit-loadout-head">随身法宝 · {inventory.owned.length} 件（已佩 {inventory.worn.length}）</h3>
    {item && <div ref={note} className="vt-hint gf-pick" role="status">
      <strong>{item.name}</strong>
      <RelicSignature state={state} id={item.id}/>
      {gains.map(line => <p key={line} className="vt-script">问剑添印 · {line}</p>)}
      {lost.map(line => <p key={line}>问剑收印 · {line}</p>)}
      {replacing && <MechanismChange state={state} patch={replacing}/>}
      {!relicCombatForm(item.id) && <p>{item.description}</p>}
      {changed ? <>
        {trial.message && <p role="alert">{trial.message}</p>}
        {view?.status === 'ready' ? <JadeReading title="试装得失"><TrialReading view={view}/></JadeReading> : <JadePopover title="看气血与招式变化">
          <p>{worn ? '卸下' : '换上'}后仍以{ARTS[plan.form].name} · {artName(plan)}出手。</p>
          {changes.length > 0
            ? <div className="vt-changes">{changes.map(({label, before, after, down}) =>
              <span key={label} data-down={down}>{label} {before} → {after}</span>)}</div>
            : <p>气血与出招力道无明显变化。</p>}
          {alternate && <p className="vt-favor">届时若改用{ARTS[alternate.form].name}，一击 {formatNumber(alternate.player.attack)}。</p>}
        </JadePopover>}
        <button type="button" className="ink-action" data-kit="change" data-guide={'kit-compare-'+focus}
          onClick={() => { if (worn ? state.equipRelicSlot(slot, null) : trial.act('confirm')) setFocus(''); }}>
          {worn ? '卸下' : inventory.bySlot[slot] ? '替下' + RELIC_MAP[inventory.bySlot[slot] ?? ''].name : '佩上'}{!inventory.bySlot[slot] || worn ? item.name : ''}
        </button>
      </> : <p>此身暂不可佩，可至藏剑处查缘由。</p>}
    </div>}
    {!inventory.owned.length && <p>此行轻装，未得法宝。</p>}
    <GameSlotGrid label="随身法宝" columns={4} selected={focus} onPick={setFocus}
      items={inventory.owned.map(id=>({id,name:RELIC_MAP[id].name,rank:RELIC_MAP[id].rarity,
        attrs:{'data-kit-relic':id},icon:<ItemMark id={id} size={38}/>,
        dot:inventory.worn.includes(id)?'worn':undefined,
        badge:inventory.phantoms.includes(id)?'虚影 '+phantomStage(state,id)+'/4':undefined}))}/>
  </>;
}

function Techniques() {
  const { arts, active, main, limit } = useGameStore(useShallow(s => ({
    arts: s.unlockedTechniques, active: s.equippedTechniques, main: s.mainTechniqueId, limit: techniqueSlots(s),
  })));
  const [chosen, setChosen] = useState('');
  const note = useSelectionNote(chosen);
  const technique = TECHNIQUE_MAP[chosen];
  const running = active.includes(chosen);
  const store = useGameStore.getState();
  return <>
    <h3 className="kit-loadout-head">运转功法 · {active.length} / {limit}</h3>
    {technique && <div ref={note} className="vt-hint gf-pick" role="status">
      <strong>{technique.name}</strong>
      <TechniqueSignature state={store} id={chosen} compare/>
      <p>{technique.description}</p>
      <div className="sheet-actions">
        <button type="button" className="ink-action" disabled={!running && active.length >= limit}
          onClick={() => { store.toggleEquipTechnique(chosen); store.saveNow(); }}>
          {running ? '停转此法' : active.length >= limit ? '请先停转一部' : '运转此法'}
        </button>
        <button type="button" className="ink-action" disabled={main === chosen}
          onClick={() => store.setMainTechnique(chosen)}>{main === chosen ? '正在主修' : '改作主修'}</button>
      </div>
    </div>}
    {!arts.length && <p>尚无功法，得卷后可在此换用。</p>}
    <div className="tile-grid">
      {arts.map(id => {
        const art = TECHNIQUE_MAP[id];
        return <ItemTile data-kit-art={id} name={art.name} key={id} glyph={{kind:'book', tone: archetypeTones[art.archetype]}}
          badge={main === id ? '主修' : active.includes(id) ? '运转' : undefined}
          marked={chosen === id ? 'ready' : active.includes(id) ? 'active' : undefined}
          aria-pressed={chosen === id} onClick={() => setChosen(id)} />;
      })}
    </div>
  </>;
}

function Medicines({floor}: { floor: number }) {
  const { pills, slots, ready } = useGameStore(useShallow(s => ({
    pills: s.pills, slots: s.battlePillSlots, ready: alchemyFireUnlocked(s),
  })));
  const [selected, select] = useState<0 | 1>(0);
  if (!ready) return <p>丹火未成，待通晓丹道再备神丹。</p>;
  const stock = Object.keys(pills).filter(id => pills[id] > 0 && PILL_MAP[id]?.battleOnly);
  const store = useGameStore.getState();
  const {spent, used} = inkMedicine(store, floor);
  const names = (ids: string[]) => ids.map(id => PILL_MAP[id].name).join('、');
  return <>
    <div className="vt-dose">
      {([0, 1] as const).map(index => <button type="button" key={index} data-dose={index}
        aria-pressed={selected === index} onClick={() => select(index)}>
        丹位 {index + 1} · {slots[index] ? PILL_MAP[slots[index]].name : '未备'}
      </button>)}
    </div>
    <p>{used.length ? '起手生效：' + names(used) : '此战尚无药力'}。{spent.length ? '交锋耗去' + names(spent) + '。' : '此战不耗丹。'}同效取强。连战不续丹，丹力只随本场。</p>
    {stock.length ? <GameSlotGrid label="战备丹" columns={4} selected={slots[selected]??''}
      items={stock.map(id=>({id,name:PILL_MAP[id].name,badge:pills[id],rank:'rare',icon:<ItemMark id={id} kind="pill" size={36}/>}))}
      onPick={id=>store.setBattlePill(selected,id)}/> : <p>丹匣空空，去丹房炼一炉吧。</p>}
    {slots[selected] && <div className="vt-hint">
      <p><ItemMark id={slots[selected]} kind="pill" size={24} interactive/>{PILL_MAP[slots[selected]].description}</p>
      <button type="button" className="ink-action" onClick={() => store.setBattlePill(selected, null)}>取下此丹</button>
    </div>}
  </>;
}

function GuardianSquad() {
  const state = useGameStore();
  const { navigateTo } = useSceneUi();
  const sg = readStarGuardians(state);
  const ownedIds = STAR_GUARDIANS.map((g) => g.id).filter((id) => Boolean(sg.owned[id]));
  const slotCap = unlockedGuardianSlots(state);
  const aura = computeSquadAura(
    sg.activeSquad.map((id) => ({ faction: STAR_GUARDIAN_MAP[id].faction })),
    sg.activeReflections,
  );
  const loneWolf = sg.activeReflections.includes('sword_lone') && sg.activeSquad.length === 0;

  function toggleDeploy(id: GuardianId) {
    if (!sg.owned[id]) return;
    if (sg.activeSquad.includes(id)) {
      state.setActiveGuardians(sg.activeSquad.filter((x) => x !== id));
    } else {
      const next = sg.activeSquad.length >= slotCap ? [...sg.activeSquad.slice(1), id] : [...sg.activeSquad, id];
      state.setActiveGuardians(next);
    }
  }

  return <>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
      <h3 className="kit-loadout-head" style={{ margin: 0 }}>
        护道小队 · {sg.activeSquad.length} / {slotCap} 席（{loneWolf ? '孤星破军单刷中' : aura.label}）
      </h3>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {[0, 1, 2].map((idx) => {
          const preset = sg.presets[idx];
          return (
            <button
              key={idx}
              type="button"
              className="ink-action"
              disabled={!preset}
              onClick={() => preset && state.applyGuardianPreset(idx)}
            >
              {preset ? preset.name : `预设${idx + 1}未存`}
            </button>
          );
        })}
        {state.unlockedSystems.includes('talents') && (
          <button type="button" className="ink-action" data-tower="go-star" onClick={() => navigateTo('talents')}>
            去星道请星/养成
          </button>
        )}
      </div>
    </div>

    {sg.activeReflections.length > 0 && (
      <p className="sg-sub" style={{ margin: '0 0 8px' }}>
        诸道映星：{sg.activeReflections.map((r) => STAR_REFLECTION_MAP[r].name).join(' · ')}
      </p>
    )}

    {ownedIds.length === 0 ? (
      <div className="vt-hint">
        <p>尚未请来护道人。筑基期可在「星道 · 请星」免费领 20 抽新手礼，请大能入场并肩镇塔。</p>
        {state.unlockedSystems.includes('talents') && (
          <button type="button" className="ink-primary" onClick={() => navigateTo('talents')}>前往星道 · 请星台</button>
        )}
      </div>
    ) : (
      <div className="sg-squad-strip" style={{ marginTop: 4 }}>
        {ownedIds.map((id) => {
          const cfg = STAR_GUARDIAN_MAP[id];
          const owned = sg.owned[id]!;
          const eff = effectiveGuardianProgression(state, owned);
          const on = sg.activeSquad.includes(id);
          return (
            <button
              key={id}
              type="button"
              className={`sg-slot-box ${on ? 'is-guest' : ''}`}
              aria-pressed={on}
              data-kit-guardian={id}
              onClick={() => toggleDeploy(id)}
            >
              <GuardianPortrait id={id} rank={owned.rank} size="sm" />
              <span className="sg-slot-meta">
                <strong>{cfg.name}{on ? ' · 上阵' : ''}</strong>
                <small className="sg-inline-row">
                  <img src={factionEmblemAsset(cfg.faction)} className="sg-inline-icon is-xs" alt="" aria-hidden="true" />
                  <span>{GUARDIAN_FACTIONS[cfg.faction].short} · {GUARDIAN_ROLES[cfg.role].short} · {GUARDIAN_RANKS[eff.rank].short}</span>
                </small>
              </span>
            </button>
          );
        })}
      </div>
    )}
  </>;
}

function DaoAttachPicker() {
  const state = useGameStore();
  const available = unlockedAttachDaos(state);
  if (!available.length) return null;
  const active = resolveAttachedDao(state);
  const locked = DAO_IDS.filter((id) => !available.includes(id));
  const activeTier = active ? daoTier(state, active) : 0;
  const activeStage = active ? effectiveAttachStage(active, activeTier) : 1;
  const activeMeta = active ? DAO_ATTACH_META[active] : null;
  const awakened = !!active && activeTier >= 4 && state.awakenedSingularities.includes(active);

  return (
    <section className="dao-attach-box" aria-label="爬塔大道附身">
      <div className="dao-attach-head">
        <strong>大道附身</strong>
        <span>{active && activeMeta ? `${activeMeta.shortName} · ${activeTier}重${awakened ? '（极境主印）' : ''}` : '暂不附身'}</span>
        {locked.length > 0 && (
          <JadePopover title="未入门大道预览" trigger={`未入门 ${locked.length} 道`}>
            <p>任意大道修至 1 重即可附身入塔，随阶位与小游戏通关进度持续增强。</p>
            <ul className="sheet-list">
              {locked.map((id) => (
                <li key={id}>
                  <strong>{DAO_LADDER[id].name}</strong> · {DAO_ATTACH_META[id].roleTag}：{DAO_ATTACH_META[id].stages[0].summary}
                </li>
              ))}
            </ul>
          </JadePopover>
        )}
      </div>
      <div className="dao-attach-rail" role="group" aria-label="切换附身大道">
        {available.map((id) => {
          const meta = DAO_ATTACH_META[id];
          const t = daoTier(state, id);
          const on = active === id;
          return (
            <button
              key={id}
              type="button"
              className={`dao-attach-chip ${on ? 'is-active' : ''}`}
              data-dao-attach={id}
              aria-pressed={on}
              style={{ '--dao-accent': meta.accent } as CSSProperties}
              onClick={() => state.setAttachedDao(on ? null : id)}
            >
              <b>{meta.shortName}</b>
              <small>{t}重</small>
            </button>
          );
        })}
      </div>
      {active && activeMeta && (
        <div className="dao-attach-readout" role="status">
          <p>
            <strong>【{activeMeta.stages[activeStage - 1].title}】</strong>
            {activeMeta.stages[activeStage - 1].summary}
          </p>
          <small>{daoMasterySummary(state, active)}{awakened ? ' · 已自动担任主印首席' : ''}</small>
        </div>
      )}
    </section>
  );
}

function Kit({ floor, plan, ready, rematch }: PreparationProps) {
  const [tab, select] = useViewSelection('tower-kit-tab', 0);
  const { openSheet, navigateTo, guide } = useSceneUi();
  useLayoutEffect(() => {
    if (guide?.anchor.startsWith('kit-compare-')) select(0);
  }, [guide?.anchor]);
  const state = useGameStore();
  // A quick close can unmount the tiles before their passive image effects.
  // Finish loading the first two rows for the next visit, even if offline.
  useLayoutEffect(() => {
    if (!navigator.onLine || !navigator.serviceWorker?.controller) return;
    for (const id of state.ownedRelics.slice(0, 6)) {
      void loadItemArt('relic:' + id, 48).then(art => {
        if (art) new Image().src = art.url;
      }).catch(() => {});
    }
  }, [state.ownedRelics]);
  const available = state.unlockedSystems;
  const setup = makeHordeSetup(state, { ...plan, ecology: true }, floor);
  const { player, enemy } = setup;
  const seals = mechanismSummary(state);
  const art = ARTS[plan.form];
  const favored = favoredForm(setup);
  const readings = swordSeals(state, inkForms[plan.form]);
  const match = favored && favored !== plan.form && swordForms(state)[inkForms[favored]].learned ? makeHordeSetup(state, {...plan, form: favored, ecology: true}, floor) : null;
  const rule = getTowerSegment(floor);
  const canGo = tab === 2 ? available.includes('alchemy') : tab === 3 ? available.includes('talents') : available.includes('gear');
  const dose = inkMedicine(state, floor).spent.length;
  const theme = enemy.boss ? null : towerThemeForFloor(floor);
  const bossSpec = enemy.boss ? bossSpecForFloor(floor) : null;
  const foes = createArena(setup).enemies;
  const archCounts = new Map<string, number>();
  for (const x of foes) {
    const label = x.role === '王' ? '妖王' : x.archetype ? ENEMY_ARCHETYPES[x.archetype].short : x.name;
    archCounts.set(label, (archCounts.get(label) ?? 0) + 1);
  }
  const groups = [...archCounts.entries()].map(([label, n]) => `${label} ×${n}`);
  return <InkSheet id="combat:prepare" title={rematch ? '再战前换装' : '入塔备战'} eyebrow={'第 ' + floor + ' 层 · ' + enemy.name} wide>
    <div className="vt-scroll gf-kit">
      <div className="kit-top">
        <div className="kit-brief">
          <div className="ui-threat">
            <JadePopover title="细看所长与敌势" trigger="ⓘ">
              <BossInsight target="tower" index={Math.ceil(floor / 5) * 5} />
              {!enemy.boss && <p>灵珠自来，连破攒下的剑势可带进第 {Math.ceil(floor / 5) * 5} 层。</p>}
              <p>{setup.formTraits && '随身器法擅长' + COMBAT_FORMS[setup.formTraits.id].name + '。'}每息 {player.speed.toFixed(2)} 击，
                会心 {Math.round(player.crit * 100)}%，护体减伤 {Math.round(player.defense * 100)}%。</p>
              <p>{rule.title}：剑伤抵御 {Math.round(rule.armorReduction * 100)}%，毒伤抵御 {Math.round(rule.poisonResist * 100)}%。
                {setup.wallPierced && '法则已破敌障。'}{setup.sect > 0 && '可借宗门合击。'}</p>
              <p>{setup.pills.length ? '战备：' + setup.pills.join('、') + '。' : '未借丹力。'}起手用丹，退场不还；连战不续丹。</p>
            </JadePopover>
            <strong>{enemy.domain} · 第 {floor} 层　{enemy.boss ? enemy.name : `${theme?.title}（${enemy.name}）`}</strong>
            <div className="kit-foe-meta"><span>{groups.join('　')}</span></div>
            <p className="kit-foe-tip">{enemy.boss ? (bossSpec ? `${bossSpec.signatureLabel}；${floor === 5 ? '白尖临身化解，红弧合拢前极闪。' : DOMAIN_HINTS[enemy.domainId - 1]}` : DOMAIN_HINTS[enemy.domainId - 1]) : (theme?.subtitle ?? '先切后排再清群妖。')}</p>
          </div>
          <div className="vt-power">
            <strong className="sg-inline-row">
              <img src={weaponSpriteAsset(plan.form)} className="sg-inline-icon" alt="" aria-hidden="true" />
              <span>{art.name} · {artName(plan)}</span>
            </strong>
            <span>一击 {formatNumber(player.attack)}</span><span>气血 {formatNumber(player.hp)}</span>
            <span>敌血 {formatNumber(enemy.hp)}</span>
            {!!setup.steleShield && <span className="vt-shield">镇妖碑护体 +{formatNumber(setup.steleShield)}</span>}
            {setup.daoAttach && (
              <span className="vt-shield" data-kit-dao-summary>
                附身 · {DAO_ATTACH_META[setup.daoAttach.dao].shortName} {setup.daoAttach.tier}重【{DAO_ATTACH_META[setup.daoAttach.dao].stages[setup.daoAttach.stage - 1].title}】
              </span>
            )}
            {setup.starSquad && (setup.starSquad.members.length > 0 || setup.starSquad.loneStar.emptySlots > 0) && (
              <span className="vt-shield" data-kit-squad-summary>
                {setup.starSquad.loneStar.emptySlots > 0 && setup.starSquad.members.length === 0
                  ? `孤星破军单刷（+${Math.round((setup.starSquad.loneStar.damageMult - 1) * 100)}%伤）`
                  : `护道 ${setup.starSquad.members.map((g) => g.name).join('·')}（${setup.starSquad.aura.label}）`}
              </span>
            )}
          </div>
          {match && <div className="vt-match">
            <span>此身擅长{ARTS[match.form].name}，一击 {formatNumber(match.player.attack)}。</span>
            <button type="button" className="ink-action" data-tower="match"
              onClick={() => state.setPlan({ ...plan, form: match.form })}>
              改用{ARTS[match.form].name}
            </button>
          </div>}
        </div>
        <div className="tf-outfit">
          <Discipline plan={plan}/>
          <DaoAttachPicker />
          <div className="kit-tactic-bar">
            <JadePopover title={'招式与配合 · '+art.skill}>
              <BuildRibbon summary={seals} hint={seals.stamps.length ? undefined : firstTry(state)?.line}/>
              {!!readings.lines.length && <div data-sword-seals="" className="vt-script" aria-live="polite">
                <strong>问剑</strong>
                <div>{readings.lines.map(line => <span key={line}>{line}</span>)}</div>
              </div>}
              <p>战技「{art.skill}」{SKILL_HINTS[plan.form]}
                {enemy.boss && (floor === 5 ? '白尖临身时化解，红弧合拢前极闪。' : DOMAIN_HINTS[enemy.domainId - 1])}</p>
            </JadePopover>
            <button type="button" className="ink-action" data-tower="auto" aria-pressed={plan.auto}
              onClick={() => state.setPlan({ ...plan, auto: !plan.auto })}>{plan.auto ? '神识托管' : '本人亲控'}</button>
          </div>
        </div>
      </div>
      <div className="ui-tabs" role="group" aria-label="战备">
        {['法宝', '功法', '战备丹', '护道小队'].map((name, n) => <button key={name} type="button" aria-pressed={tab === n}
          onClick={() => select(n)}>{name}</button>)}
      </div>
      {tab === 0 ? <Relics floor={floor} plan={plan} /> : tab === 1 ? <Techniques /> : tab === 2 ? <Medicines floor={floor}/> : <GuardianSquad />}
    </div>
    <div className="kit-footer">
      <div className="kit-shortcuts">
        {canGo && <button type="button" className="ink-action" onClick={() => navigateTo(tab === 2 ? 'alchemy' : tab === 3 ? 'talents' : 'gear')}>
          {tab === 2 ? '去丹房' : tab === 3 ? '去星道配队' : '去藏剑阁'}
        </button>}
        <button type="button" className="ink-action" onClick={() => openSheet('combat:atlas')}><Compass size={15} aria-hidden="true"/>换层</button>
        <button type="button" className="ink-action" onClick={() => openSheet('combat:milestones')}><Sparkles size={15} aria-hidden="true"/>镇妖碑</button>
      </div>
      <div className="ui-bar kit-enter"><ActionForgeButton tone="gold" data-tower="ready" onClick={ready}
        cost={dose?'耗丹 '+dose+' 枚':undefined}>{rematch?'整装再战':'入塔斩妖'} · 第 {floor} 层</ActionForgeButton></div>
    </div>
  </InkSheet>;
}

export default function TowerPreparation(props: PreparationProps) {
  useVisitedAssets();
  return props.atlas ? <Atlas {...props} /> : <Kit {...props} />;
}
