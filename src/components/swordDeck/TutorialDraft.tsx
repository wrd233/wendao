import { useLayoutEffect, useReducer, useRef } from 'react';
import { CARDS } from '../../data/swordDeck/cards';
import { RELICS } from '../../data/swordDeck/relics';
import { DRAFT_FORKS, DRAFT_RELIC } from '../../data/swordDeck/tutorialDraft';
import { tombChoices } from '../../engine/swordDeck/tomb';
import { startTutorialDraft, stepTutorialDraft, tutorialShield } from '../../engine/swordDeck/tutorialDraft';
import { SpotlightCoach } from './SpotlightCoach';
import { SwordChoice } from './useSwordPress';
import './TutorialDraft.css';

// Ink marks in the order offered: cloud, paired swallows, reeds.
function SlipMark({ id }: { id: string }) {
  return <svg className="sd-lesson-mark" viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <circle cx="40" cy="40" r="31" stroke="currentColor" opacity=".28" />
    <circle cx="48" cy="28" r="16" fill="currentColor" opacity=".14" />
    {id === 'cloud' ? <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M6 48h31c12 0 9-11 2-9-2 1-3 3-2 5M17 36c-1-4 3-9 9-8 2-11 20-14 26-2 10-3 17 10 9 16-4 3-10 1-10-3 0-3 3-5 6-4" />
      <path d="M20 55h31c9 0 19-4 24-12M35 61c10 1 19 0 24-2" opacity=".65" />
    </g> : id === 'volley' ? <g fill="currentColor">
      <path d="M7 21q26 5 33 17l6-5 8 1-7 5q14-1 26-17-3 20-32 22l-16 14 9-15-20 2 16-5z" />
      <path d="M34 56q10-5 19-2l5-5 4 1-3 4q9-2 15-8-5 9-18 12l-9 8 4-8-12 5 8-7z" opacity=".64" />
    </g> : <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M30 61Q27 39 15 28m21 32q1-29 18-39M40 60q8-20 20-22M9 60h41m-28 5h39M53 56h18" />
      <path d="M48 29q5-16 15-17-1 7-15 17M22 37Q9 30 10 22q9 1 12 15M51 44q7-14 20-12-4 8-20 12" fill="currentColor" />
    </g>}
  </svg>;
}

function Pendant() {
  return <svg className="sd-lesson-pendant" viewBox="0 0 110 120" fill="none" aria-hidden="true">
    <g stroke="#d5ad72" strokeWidth="1.6">
      <path d="M55 1 43 15l12 12 12-12L55 1Zm0 0v28M49 15h12M53 90l-4 26m8-26 5 26m-7-26v29" />
      <circle cx="55" cy="96" r="4" fill="#a74f34" />
    </g>
    <g stroke="currentColor">
      <circle cx="55" cy="58" r="34" fill="#163b37" strokeWidth="2" />
      <path d="M22 59q17-31 36-4t30-2M22 65q20-25 35-4t30-1M24 72q16-16 32-5t28-1" opacity=".9" />
      <circle cx="55" cy="58" r="28" strokeDasharray="1 4" />
      <circle cx="55" cy="58" r="11" fill="#0b2121" stroke="#ebc993" />
      <path d="M53 29q-15 0-23 17" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  </svg>;
}

export function TutorialDraft({ onComplete }: { onComplete: () => void }) {
  const [state, dispatch] = useReducer(stepTutorialDraft, undefined, startTutorialDraft);
  const { phase, run } = state;
  const area = useRef<HTMLDivElement>(null);
  const equipped = run.relics.includes(DRAFT_RELIC);
  const choice = state.phase === 'route' ? state.choice : undefined;
  const lane = choice?.path.at(-1);
  const shield = state.phase === 'relic' ? tutorialShield(state) : undefined;
  const target = phase === 'cards' ? 'draft-card-cloud' : phase === 'relic' ?
    (equipped ? 'draft-map' : 'draft-relic') : choice ? 'draft-finish' : 'draft-route-battle';

  useLayoutEffect(() => {
    area.current?.querySelector<HTMLButtonElement>('[data-testid="' + target + '"]')?.focus({ preventScroll: true });
  }, [target]);

  const title = phase === 'cards' ? '三选一挑新简' : phase === 'relic' ? '古器与新招' : '沿金线选路';
  const hint = phase === 'cards'
    ? '游龙擅用飞剑。没相中的就选「不取」，牌库越精简，越容易抽到杀招。'
    : phase === 'relic' ? equipped
      ? '古器一经佩上，往后每一战都生效，直到这趟闯冢结束。'
      : '古器不用抽，也不花剑气。佩上分水佩，看看同一招能多挡多少。'
      : choice ? '点别的路也能比一比。真闯剑冢时，落子就不能反悔了。'
      : '想添古器就挑强敌，气血不足就先去营火。试着选一条路。';

  return <section className="sd-lesson" data-ui="v16" data-scene="swordDeck" data-testid="sword-tutorial-draft" aria-label="战后组牌演练">
    <div className="sd-lesson-scroll" data-local-scroll>
      <div className="sd-lesson-paper" data-draft-spot={phase} ref={area}>
        {phase === 'cards' && <>
          <span className="sd-kicker">演练 · 游龙御剑</span>
          <h2>挑一张带走</h2>
          <div className="sd-lesson-slips">
            {run.rewards.map((id, index) => {
              const card = CARDS[id];
              return <SwordChoice key={id} data-testid={'draft-card-' + id}
                onClick={() => dispatch({ type: 'pick', index })}>
                <SlipMark id={id} />
                <b>{card.name}</b><small>{card.cost} 剑气</small>
                <span>护盾 +{card.block}<em>{card.description}</em></span>
              </SwordChoice>;
            })}
          </div>
          <div className="sd-lesson-foot">
            <span>借来的牌库 · {run.deck.length} 张</span>
            <SwordChoice className="sd-quiet" data-testid="draft-skip"
              onClick={() => dispatch({ type: 'pick', index: -1 })}>不取（跳过）</SwordChoice>
          </div>
        </>}
        {state.phase === 'relic' && shield && <>
          <span className="sd-kicker">演练 · 古器</span>
          <h2>{RELICS[DRAFT_RELIC].name}</h2>
          <p>{state.index < 0 ? '没拿新牌 · 牌库仍有 ' : '已添「' + CARDS[shield.id].name + '」 · 牌库 ' + state.offer.deck.length + ' → '}{run.deck.length} 张</p>
          <div className="sd-lesson-jade" data-worn={equipped}>
            <Pendant />
            <div>
              <b>{state.index < 0 ? '普通' : ''}{CARDS[shield.id].name} · 护盾</b>
              <div className="sd-lesson-numbers" aria-live="polite">
                {shield.before} <span>→</span> <strong>{equipped ? shield.after : '？'}</strong>
              </div>
            </div>
          </div>
          <p aria-live="polite">{equipped ? RELICS[DRAFT_RELIC].description : '陆青松借来一枚玉佩，请你再试一招。'}</p>
          {equipped
            ? <SwordChoice key="map" className="sd-call" data-testid="draft-map"
              onClick={() => dispatch({ type: 'map' })}>去看岔路</SwordChoice>
            : <SwordChoice key="wear" className="sd-call" data-testid="draft-relic"
              onClick={() => dispatch({ type: 'equip' })}>佩上分水佩</SwordChoice>}
        </>}
        {phase === 'route' && <>
          <span className="sd-kicker">演练 · 浅潭第二关</span>
          <h2>一桥分三路</h2>
          <svg className="sd-lesson-paths" viewBox="0 0 300 44" preserveAspectRatio="none" aria-hidden="true">
            {[0, 1, 2].map(index => <path key={index} data-chosen={index === lane}
              d={'M150 4 C150 24 ' + (50 + index * 100) + ' 16 ' + (50 + index * 100) + ' 44'} />)}
            <path d="M150 0l5 5-5 5-5-5Z" fill="currentColor" />
          </svg>
          <div className="sd-lesson-roads">
            {tombChoices(run).map(node => {
              const kind = node.kind;
              if (kind !== 'battle' && kind !== 'elite' && kind !== 'camp') return null;
              const fork = DRAFT_FORKS[kind];
              return <SwordChoice key={kind} data-testid={'draft-route-' + kind} data-kind={kind}
                aria-pressed={lane === node.lane} onClick={() => dispatch({ type: 'route', lane: node.lane })}>
                <small>{node.name.split('·').at(-1)}</small>
                <b>{fork.title}</b><span>{fork.line}</span>
              </SwordChoice>;
            })}
          </div>
          <p className="sd-lesson-foes" aria-live="polite">
            {choice?.phase === 'camp' ? '可先在营火旁回复气血，再迎战。'
              : choice?.battle ? choice.battle.enemy.name + ' · 气血 ' + choice.battle.enemy.hp + '，定力 ' + choice.battle.enemy.poise
              : '点一条路，看看前方有什么。'}
          </p>
          <SwordChoice className="sd-call" data-testid="draft-finish" disabled={!choice}
            onClick={onComplete}>完成演练</SwordChoice>
        </>}
      </div>
    </div>
    <SpotlightCoach step={phase} title={title} hint={hint} selector={'[data-draft-spot=' + phase + ']'} />
  </section>;
}
