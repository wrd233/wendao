import { useEffect, useState } from 'react';
import { SCROLLS } from '../../data/swordDeck/relics';
import { COMBAT_FORMS, type CombatFormId } from '../../engine/combat/combatForm';
import type { Battle } from '../../engine/swordDeck';
import type { LessonChapter } from '../../engine/swordDeck/tutorial';
import { SilkScroll } from '../system';
import { swordIntentSummary } from '../../engine/swordDaoEngine';
import type { GameState } from '../../types/game';
import { artsLesson, type ChapterBook, type Phase } from './disclosure';
import { SpotlightCoach } from './SpotlightCoach';
import { SwordChoice } from './useSwordPress';

function RouteSeal({ deep }: { deep: boolean }) {
  return <svg className="sd-waymark" viewBox="0 0 50 42" aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    {deep ? <>
      <path d="M3 33 13 18l4 5L27 5l11 19 3-5 7 13M10 34l11-15-2 9 7-7 5 7-1-8 12 14" />
      <path d="m25 10-5 14 7-6 4 4-3-11" strokeWidth=".6" />
      <circle cx="11" cy="8" r="4" fill="currentColor" stroke="none" />
    </> : <>
      <path d="M3 25h12m3 0h7m6 0h15M9 30h19m6 0h6M16 35h17" />
      <path d="M14 21a11.5 11.5 0 1 1 22 0M6 16l7 1 4-4M34 6l4 1 5-3" />
    </>}
  </svg>;
}

// Two milestones can surface together on a returning save. Show them as one
// short inscription alongside the main action, never two blocking scenes.
export function GateStory({ phase, book, cleared = true }: { phase: Phase; book: ChapterBook; cleared?: boolean }) {
  const [first] = useState(() => cleared && phase >= 2 && !book.has('shallow'));
  const [opened] = useState(() => phase === 3 && !book.has('deep'));
  useEffect(() => {
    if (opened) book.remember('deep');
    if (first) book.remember('shallow');
  }, [first, opened, book]);
  if (!first && !opened) return null;
  return <div className="sd-reveal">
    {first && <blockquote data-sword-story="shallow">
      <cite>陆青松 · 浅潭初捷</cite>
      <span>「剑已回鞘，水里怎还有一剑？</span>
      <span>那是器魂在应你。</span>
      <span>到了深冢，便可借它临阵易兵。」</span>
    </blockquote>}
    {opened && <p data-sword-story="deep">石门应声而开。携双兵形入冢，可唤器魂、展剑域。</p>}
  </div>;
}

export function ArtsGlimpse({ book, battle }: { book: ChapterBook; battle: Battle }) {
  const [cue, setCue] = useState(() => {
    const hint = artsLesson(battle);
    if (hint && !book.has('arts')) return { hint, at: battle };
  });
  useEffect(() => {
    if (!cue) return;
    book.remember('arts');
    const timer = window.setTimeout(() => setCue(undefined), 5000);
    return () => window.clearTimeout(timer);
  }, [cue, book]);
  return cue?.at === battle ? <SpotlightCoach step="arts" title="陆青松 · 剑有余势"
    hint={cue.hint} selector='[data-sword-spot="arts"]' passive /> : null;
}

type GateProps = {
  phase: Phase; world: GameState; book: ChapterBook; form: CombatFormId;
  start: (depth: 6 | 15) => void; duel: () => void;
  loadout: () => void; more: () => void; study: () => void;
};

export function SwordGate({ phase, world, book, form, start, duel, loadout, more, study }: GateProps) {
  const t = world.swordTrials;
  const puzzles = t.puzzlesCleared?.length ?? 0;
  const shallow = t.shallowBestStage ?? 0;
  const exams = t.examinersCleared?.length ?? 0;
  const paths = [
    { id: 'puzzles', title: '问剑五试', score: puzzles + '/5', action: study,
      hint: puzzles < 5 ? '首破 · 剑伤 +6%　暴击率 +1.5%　灵石、器魄' : '五试皆破 · 重温残局' },
    { id: 'shallow', title: '浅潭试剑 · 6 关', score: shallow + '/6', action: () => start(6),
      hint: shallow < 6 ? '攻速 +4%　真伤 +1%　全通飞剑 +1' : '飞剑 +1 已得 · 重走潭畔' },
    { id: 'exam', title: '寒山试剑台', score: exams + '/7', action: duel,
      lock: world.realmIndex < 4 && '金丹期开放', hint: exams < 7 ? '首胜 · 暴击倍率 +0.08' : '七剑皆胜 · 切磋招式' },
    { id: 'deep', title: '深冢远征 · 15 关', score: (t.deepClearedCount ?? 0) + ' 次', action: () => start(15),
      lock: phase !== 3 && '化神期，浅潭全通或剑道五阶', hint: t.deepClearedCount ? '拓印兵形残卷' : '首通 · 剑伤 ×1.15　破定、神通 ×1.1' },
  ];
  return <section className="sd-leaf sd-palace" data-sword-phase={phase} aria-labelledby="sword-title">
    <span className="sd-kicker">寒潭 · 主殿</span>
    <h2 id="sword-title">问剑牌局</h2>
    <div className="sd-intent"><b>问剑剑意（永久）</b><span>{swordIntentSummary(t)}</span></div>
    <div className="sd-doors">{paths.map(path =>
      <SwordChoice key={path.id} data-sword={path.id} disabled={!!path.lock || world.realmIndex < 1}
        data-sword-main={path.id === (phase === 3 ? 'deep' : 'shallow') ? path.id : undefined} onClick={path.action}>
        <RouteSeal deep={path.id === 'deep' || path.id === 'exam'} />
        <b>{path.title}</b><em>{path.score}</em>
        <span>{world.realmIndex < 1 ? '炼气圆满开放' : path.lock || path.hint}</span>
      </SwordChoice>)}</div>
    <div className="sd-sidepaths">
      <SwordChoice data-sword="loadout" aria-haspopup="dialog" onClick={loadout}>行装 · {COMBAT_FORMS[form].name}</SwordChoice>
      <SwordChoice data-sword="more" aria-haspopup="dialog" onClick={more}>兵形残卷</SwordChoice>
    </div>
    <GateStory phase={phase} book={book} cleared={shallow === 6 || t.tombCleared === 6} />
  </section>;
}

export function ReplayMenu({ close, start }: { close: () => void; start: (at: LessonChapter) => void }) {
  return <SilkScroll title="重温演练" eyebrow="陆青松 · 随时可退" onClose={close}>
    <div data-ui="v16" data-scene="swordDeck" className="sd-pages" data-sword="replay-menu">
      <SwordChoice data-sword="read" onClick={() => start('read')}><b>从头全练</b><span>认盘面、试两合、学组牌</span></SwordChoice>
      <SwordChoice data-sword="duel" onClick={() => start('duel')}><b>两合对练</b><span>横舟挡剑，叩石破定</span></SwordChoice>
      <SwordChoice data-sword="draft" onClick={() => start('draft')}><b>战后组牌</b><span>选牌、古器与岔路</span></SwordChoice>
    </div>
  </SilkScroll>;
}

export function SidePaths({ close, scrolls, phase }: {
  close: () => void; scrolls: CombatFormId[]; phase: Phase;
}) {
  return <SilkScroll title="兵形残卷" eyebrow="溪上别径" onClose={close}>
    <div data-ui="v16" data-scene="swordDeck" className="sd-pages" data-sword="paths">
      <div className="sd-remnants">
        <h3>历次兵形残卷 · {scrolls.length} 种</h3>
        {phase < 3 && !scrolls.length && <p>再进一步，方能拓下兵形残卷。</p>}
        {phase === 3 && !scrolls.length && <p>携主兵形通关深冢，就能拓下相应残卷。</p>}
        {scrolls.map(id => <p key={id}><b>{SCROLLS[id].name}</b>　{SCROLLS[id].description}</p>)}
      </div>
    </div>
  </SilkScroll>;
}
