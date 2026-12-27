import { lazy, Suspense, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { GAUNTLET_BOON_MAP } from '../../data/arena';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { SWORD_GRIMOIRE, SWORD_SPIRITS, SWORD_TOMB_STAGES, type SwordSpiritId } from '../../data/swordDao';
import { swordTombBoonChoices } from '../../engine/daoExamEngine';
import { daoTier } from '../../engine/daoLadderEngine';
import { effectiveRelics } from '../../engine/gearSetEngine';
import { phantomStage } from '../../engine/phantomEngine';
import { canEnterSwordTomb, grimoireSeats, swordCombat, swordSpiritCanTame } from '../../engine/swordDaoEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { ActionForgeButton, StoryDescCard, StoryRichText } from '../gameUi';
import { DaoGate, daoExamSheetId } from '../layout/SingularityEntry';
import { useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { ItemTile, SheetItem } from '../visuals/ItemTile';

const SwordDeck = lazy(() => import('../swordDeck/SwordDeck'));

type Entry = 'trial' | 'exam' | 'tomb' | 'tutorial';
const row: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '.45rem' };
const acts = [
  ['trial', '问剑五试', '五道残局，不花丹石。', '破局'],
  ['exam', '寒山试剑台', '挑战考官，赢取升阶所需的道证。', '试剑'],
] as const;

export function SwordArtsSheet() {
  const { sheet } = useSceneUi();
  const epoch = useGameStore(s => s.saveEpoch);
  const [game, setGame] = useState<Entry | null>(null);
  const previous = useRef<Entry | null>(null);
  useLayoutEffect(() => {
    if (!game && previous.current && sheet === 'gear:sword-arts') {
      document.querySelector<HTMLButtonElement>('[data-sword="open-' + previous.current + '"]')?.focus({ preventScroll: true });
    }
    previous.current = game;
  }, [game, sheet]);
  if (game && sheet === 'gear:sword-arts') {
    return <Suspense fallback={<InkSheet id={sheet} title="问剑牌局" onClose={() => setGame(null)}>临水拂剑……</InkSheet>}>
      <SwordDeck key={epoch} mode={game === 'tutorial' ? 'tomb' : game}
        startTutorial={game === 'tutorial'} onExit={() => setGame(null)} />
    </Suspense>;
  }
  return <SwordShelf enter={setGame} />;
}

function SwordShelf({ enter }: { enter: (game: Entry) => void }) {
  const state = useGameStore();
  const { sheet, openSheet } = useSceneUi();
  const [target, setTarget] = useState<string | null>(null);
  const tier = daoTier(state, 'gear_soul');
  const relics = [...new Set([state.natalWeaponId, state.equippedBySlot.weapon])].filter((id): id is string =>
    !!id && effectiveRelics(state).includes(id) && phantomStage(state, id) >= 3);
  const relic = target && relics.includes(target) ? target : relics[0];
  const scrolls = grimoireSeats(state);
  const stages = state.swordTrials.tombCleared;
  const boons = swordTombBoonChoices(state);
  const back = () => openSheet('gear:sword-arts');

  if (sheet === 'gear:sword-spirits') return <InkSheet id={sheet} title="剑格绑定" eyebrow="藏剑阁">
    <p>{tier >= 6 ? '可同时绑定主兵与本命，每种剑格仅生效一次。' : '选主兵或本命挂一枚剑格。'}</p>
    {relics.length === 0 && <p>先穿戴真身主兵或本命道兵。</p>}
    <div className="sheet-actions" role="group" aria-label="选择绑定法宝">
      {relics.map((id) => <button key={id} className="ink-action" aria-pressed={relic === id} onClick={() => setTarget(id)}>
        {RELIC_MAP[id].name}
      </button>)}
    </div>
    <ul className="sheet-list" data-guide="sword-spirits">
      {(Object.keys(SWORD_SPIRITS) as SwordSpiritId[]).map((id) => {
        const spirit = SWORD_SPIRITS[id];
        const tamed = state.tamedSwordSpirits.includes(id);
        const bound = relic && state.boundSwordSpirits[relic] === id;
        return <li key={id}>
          <SheetItem glyph={{ kind: 'sword', tone: id === 'breaker' ? 'red' : 'gold' }}>
            <strong>{spirit.name}</strong><p>{spirit.description}</p>
          </SheetItem>
          <button className="ink-action" aria-label={`${bound ? '卸下' : '绑定'}${spirit.name}`} disabled={!relic || !swordSpiritCanTame(state, id)} aria-pressed={!!bound}
            onClick={() => { if (relic) state.bindSwordSpirit(relic, bound ? null : id); }}>{bound ? '卸下' : tamed ? '绑定' : '驯服'}</button>
        </li>;
      })}
    </ul>
    {Object.values(state.boundSwordSpirits).includes('breaker') && <button className="ink-action"
      disabled={!state.swordBreakerStance && !swordCombat({ ...state, swordBreakerStance: true }).breaker}
      aria-pressed={state.swordBreakerStance} onClick={state.toggleSwordBreaker}>
      {state.swordBreakerStance ? '收起折锋姿态' : '启用折锋姿态 · 伤害 −36%'}
    </button>}
    <button className="ink-action" onClick={back}>回剑道修习</button>
  </InkSheet>;

  if (sheet === 'gear:sword-scrolls') return <InkSheet id={sheet} title="剑意残卷" eyebrow="藏剑阁">
    <p>残卷跨世收藏。装配 {state.equippedGrimoire.length} / {scrolls} 席。</p>
    {!scrolls && <div data-guide="sword-scrolls"><DaoGate id="gear_soul" tier={5} /></div>}
    {!state.swordGrimoire.length && <p>闯古剑冢可拓印残卷。</p>}
    <div className="tile-grid" data-guide={scrolls ? 'sword-scrolls' : undefined}>
      {state.swordGrimoire.map((id) => {
        const equipped = state.equippedGrimoire.includes(id);
        const { name } = SWORD_GRIMOIRE[id];
        return <ItemTile key={id} glyph={{ kind: 'scroll', tone: 'violet' }} name={name}
          aria-label={`${equipped ? '卸下' : '装配'}${name}`} aria-pressed={equipped} marked={equipped ? 'active' : undefined}
          disabled={!equipped && state.equippedGrimoire.length >= scrolls} onClick={() => state.toggleGrimoire(id)} />;
      })}
    </div>
    <button className="ink-action" onClick={back}>回剑道修习</button>
  </InkSheet>;

  if (sheet === 'gear:sword-tomb') return <InkSheet id={sheet} title="古剑冢 · 沉潭试炼" eyebrow="藏剑阁">
    <p>亲过六关，从守剑残影借招，在本世古剑冢内生效。</p>
    <ol className="sheet-list" data-guide={stages >= SWORD_TOMB_STAGES.length || boons.length > 0 ? 'sword-tomb' : undefined}>{SWORD_TOMB_STAGES.map(({ name }, index) => <li key={name}>
      <strong>{name}</strong><span className={`ink-tag ${index < stages ? 'ink-tag-jade' : ''}`}>{index < stages ? '已过' : index === stages ? '待战' : '待启'}</span>
    </li>)}</ol>
    {boons.length > 0 && <ul className="sheet-list">{boons.map((id) => <li key={id}>
      <div><strong>{GAUNTLET_BOON_MAP[id].name}</strong><p>{GAUNTLET_BOON_MAP[id].desc}</p></div>
      <button className="ink-action" onClick={() => state.chooseSwordTombBoon(id)}>借招</button>
    </li>)}</ul>}
    {stages < SWORD_TOMB_STAGES.length && !boons.length && <button className="ink-primary" data-guide="sword-tomb"
      disabled={!canEnterSwordTomb(state)} onClick={() => openSheet(daoExamSheetId('tomb'))}>挑战{SWORD_TOMB_STAGES[stages].name}</button>}
    {stages < SWORD_TOMB_STAGES.length && !canEnterSwordTomb(state) && <p>化神初期起，携带已绑定剑格的本命真身入冢。</p>}
    <button className="ink-action" onClick={back}>回剑道修习</button>
  </InkSheet>;

  return <InkSheet id="gear:sword-arts" title="剑道修习" eyebrow="藏剑阁">
    <ul className="sheet-list" data-guide="sword-arts">
      <li className="sb-inline-feature-card">
        <StoryDescCard
          surface="parchment"
          title="问剑牌局 · 古剑冢"
          badge={`浅潭 ${stages}/${SWORD_TOMB_STAGES.length} 关`}
          footer={
            <div style={row}>
              <ActionForgeButton tone="gem" data-sword="open-tomb" style={{ flex: 1 }} onClick={() => enter('tomb')}>
                进入牌局
              </ActionForgeButton>
              <ActionForgeButton tone="gold" data-sword="open-tutorial" style={{ flex: 1 }} onClick={() => enter('tutorial')}>
                聚光演练
              </ActionForgeButton>
            </div>
          }
        >
          <p className="sb-desc-para">
            <StoryRichText
              text={`观察来招出牌拆解，先打空对手 **定力** 再挥出 ++重招爆发++。${
                boons.length
                  ? '当前可先 **借招入冢** 再出发。'
                  : stages < SWORD_TOMB_STAGES.length
                    ? '通关收集 **剑谱**，助你顺利升阶。'
                    : tier >= 5
                      ? '深入剑冢通关可拓印 ++剑意残卷++。'
                      : '剑冢已有 **器魂** 助阵。'
              }`}
            />
          </p>
        </StoryDescCard>
      </li>
      {acts.map(([key, name, hint, label]) => <li key={key} style={row}>
        <div><strong>{name}</strong><p>{hint}</p></div>
        <button data-sword={'open-' + key} className="ink-action" style={{ minHeight: 44, flexShrink: 0 }}
          onClick={() => enter(key)}>{label}</button>
      </li>)}
      <li style={row}><strong>剑格绑定</strong><button className="ink-action" onClick={() => openSheet('gear:sword-spirits')}>问格</button></li>
      <li style={row}><strong>剑意残卷</strong><button className="ink-action" onClick={() => openSheet('gear:sword-scrolls')}>阅卷</button></li>
    </ul>
  </InkSheet>;
}
