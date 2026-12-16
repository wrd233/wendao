import { useEffect, useState } from 'react';
import { SCROLLS } from '../../data/swordDeck/relics';
import { COMBAT_FORMS, type CombatFormId } from '../../engine/combat/combatForm';
import type { Battle } from '../../engine/swordDeck';
import type { LessonChapter } from '../../engine/swordDeck/tutorial';
import { InkDialog } from '../modals/InkDialog';
import { artsLesson, type ChapterBook, type Phase, type recommendation } from './disclosure';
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
export function GateStory({ phase, book }: { phase: Phase; book: ChapterBook }) {
  const [first] = useState(() => phase >= 2 && !book.has('shallow'));
  const [opened] = useState(() => phase === 3 && !book.has('deep'));
  useEffect(() => {
    if (opened) book.remember('shallow', 'deep');
    else if (first) book.remember('shallow');
  }, [first, opened, book]);
  if (!first && !opened) return null;
  return <div className="sd-reveal">
    {first && <blockquote data-sword-story="shallow">
      <cite>陆青松 · 浅潭初捷</cite>
      <span>「剑已回鞘，水里怎还有一剑？</span>
      <span>那是器魂在应你。</span>
      <span>一剑有双势，五阶便能临阵易兵。」</span>
    </blockquote>}
    {opened && <p data-sword-story="deep">石门应声而开。五种兵形，任选一道入冢。</p>}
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
  phase: Phase; main: ReturnType<typeof recommendation>; cleared: number; eligible: boolean; book: ChapterBook;
  form: CombatFormId; start: () => void; skip: () => void; change: () => void;
  loadout: () => void; more: () => void; study: () => void;
};

export function SwordGate({ phase, main, cleared, eligible, book, form, start, skip, change, loadout, more, study }: GateProps) {
  const practice = main === 'rehearse';
  const deep = main === 'deep';
  const locked = !practice && !eligible;
  const title = practice ? '聚光演练' : deep ? '深冢远征 · 15 关' : '浅潭试剑 · 6 关';
  const subtitle = practice ? '约 2 分钟 · 两回合学出牌与组牌'
    : deep ? '寻古器，战剑主，得兵形残卷'
    : phase > 1 ? '重游旧路，不重授剑谱'
    : cleared ? '从第 ' + (cleared + 1) + ' 关继续 · 收集剑谱' : '闯过六道剑影，取谱助升阶';
  return <section className="sd-leaf sd-gate" data-sword-phase={phase} aria-labelledby="sword-title">
    <div className="sd-frontispiece">
      <span className="sd-kicker">古剑冢 · {phase === 1 ? '初临' : phase === 2 ? '浅潭初捷' : '深门洞开'}</span>
      <h2 id="sword-title">问剑牌局</h2>
      {phase === 1 ? <p>看势出牌，挡住来剑。<br />打空定力，截断蓄力再追击。</p>
        : <GateStory book={book} phase={phase} />}
    </div>
    <div className="sd-routes">
      <SwordChoice data-sword={main} data-sword-main={main} disabled={locked} onClick={start}>
        <RouteSeal deep={deep} />
        <b>{title}</b><span>{subtitle}</span>
        <i aria-hidden="true">›</i>
      </SwordChoice>
      {practice ? <SwordChoice data-sword="skip-tutorial" onClick={skip}>我已熟悉，跳过演练</SwordChoice>
        : <>
          {locked ? <div className="sd-hint">
            <p>入冢需剑道四阶、化神初期，并给佩戴的本命真身绑上剑格。</p>
            <SwordChoice data-sword="study" onClick={study}>先试五道残局</SwordChoice>
          </div> : phase === 3 ?
            <SwordChoice data-sword={deep ? 'to-shallow' : 'to-deep'} onClick={change}>
              {deep ? '改走浅潭 · 6 关' : '改走深冢 · 15 关'}
            </SwordChoice> : phase === 2 ?
              <p className="sd-hint">器魂可助阵。剑道五阶后，可在战中易兵。</p> :
              <p className="sd-hint">过关须亲自出牌，在对手半血前后各击中一次。</p>}
          <div className="sd-sidepaths">
            <SwordChoice data-sword="loadout" aria-haspopup="dialog" onClick={loadout}>
              {phase === 3 ? '调配兵形' : '行装'} · {COMBAT_FORMS[form].name}
            </SwordChoice>
            <SwordChoice data-sword="more" aria-haspopup="dialog" onClick={more}>
              {phase > 1 ? '残卷与试炼' : '更多试炼'}
            </SwordChoice>
          </div>
        </>}
    </div>
  </section>;
}

export function ReplayMenu({ close, start }: { close: () => void; start: (at: LessonChapter) => void }) {
  return <InkDialog title="重温演练" eyebrow="陆青松 · 随时可退" onClose={close}>
    <div className="sd-pages" data-sword="replay-menu">
      <SwordChoice data-sword="read" onClick={() => start('read')}><b>从头全练</b><span>认盘面、试两合、学组牌</span></SwordChoice>
      <SwordChoice data-sword="duel" onClick={() => start('duel')}><b>两合对练</b><span>横舟挡剑，叩石破定</span></SwordChoice>
      <SwordChoice data-sword="draft" onClick={() => start('draft')}><b>战后组牌</b><span>选牌、古器与岔路</span></SwordChoice>
    </div>
  </InkDialog>;
}

export function SidePaths({ close, study, duel, scrolls, phase }: {
  close: () => void; study: () => void; duel: () => void; scrolls: CombatFormId[]; phase: Phase;
}) {
  return <InkDialog title={phase > 1 ? '残卷与试炼' : '更多试炼'} eyebrow="溪上别径" onClose={close}>
    <div className="sd-pages" data-sword="paths">
      <SwordChoice data-sword="puzzles" onClick={study}><b>问剑五试</b><span>五道残局，不耗丹石</span></SwordChoice>
      <SwordChoice data-sword="exam" onClick={duel}><b>寒山试剑台</b><span>向考官问剑，求升阶道证</span></SwordChoice>
      {phase > 1 && <div className="sd-remnants">
        <h3>历次兵形残卷 · {scrolls.length} 种</h3>
        {phase === 2 && !scrolls.length && <p>再进一步，方能拓下兵形残卷。</p>}
        {phase === 3 && !scrolls.length && <p>携主兵形通关深冢，就能拓下相应残卷。</p>}
        {scrolls.map(id => <p key={id}><b>{SCROLLS[id].name}</b>　{SCROLLS[id].description}</p>)}
      </div>}
    </div>
  </InkDialog>;
}
