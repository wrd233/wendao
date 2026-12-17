import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { inkSynth } from '../../audio/inkSynth';
import { useInkScene } from '../../audio/useInkScene';
import { VEIN_MAP } from '../../data/sect';
import { LESSON_GATES, LESSON_PAGES, LESSON_PEAKS } from '../../data/sectRtsTutorial';
import { sideTotals } from '../../engine/sectRtsEngine';
import { lessonTarget } from '../../engine/sectRtsTutorial';
import { guideLotus, guideMoving, guidePeak, guideSources } from './sectRtsLessonFlow';
import { SectLotus } from './SectLotus';
import { displayedTroops } from './sectRtsCanvas';
import { useLessonBoard } from './sectRtsTutorialBoard';
import { SectRtsSpotlight } from './SectRtsSpotlight';
import './SectRtsSpotlight.css';

type Props = { onClose: () => void; muted?: boolean };

export default function SectRtsTutorial({ onClose, muted = false }: Props) {
  const [attempt, redo] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  useInkScene(muted ? null : 'battle');
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return createPortal(
    <dialog ref={dialog} aria-label="夺脉演练" className="sr-lesson"
      onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
      onKeyDown={event => event.stopPropagation()}
      onClick={event => event.stopPropagation()} onPointerDown={event => event.stopPropagation()}
      onPointerUp={event => event.stopPropagation()}>
      <Exercise key={attempt} muted={muted} onClose={onClose} onRestart={() => redo(n => n + 1)} />
    </dialog>, document.body,
  );
}

function Exercise({ muted = false, onClose, onRestart }: Props & { onRestart: () => void }) {
  const controls = useLessonBoard(muted);
  const { lesson, board, selected, canvas } = controls;
  const { battle, page, firstWing, gate } = lesson;
  const step = gate ?? page;
  const lotus = guideLotus(lesson, board);
  const tapPeak = guidePeak(lesson);
  const { troops } = sideTotals(battle, 'player');
  const enemy = sideTotals(battle, 'enemy').troops;
  const share = (100 * troops / Math.max(1, troops + enemy)) + '%';
  const sources = guideSources(lesson);
  const [seal, title, text] = gate ? LESSON_GATES[gate] : LESSON_PAGES[page];
  const destination = LESSON_PEAKS[lessonTarget(lesson)].name;
  const tip = gate ? text
    : controls.dragging && controls.swept > 1 ? '两峰听令。拖到朱砂主峰松手，一齐出剑！'
    : controls.dragging && page === 'surround' && !firstWing
      ? '别松手，划过' + LESSON_PEAKS[selected === 'home' ? 'center' : 'home'].name + '，再落在敌峰。'
    : controls.dragging ? '拖到' + destination + '，松手发令。'
    : selected ? '再点' + destination + '，便能发令。'
    : page === 'surround' && firstWing ? '一路已听令。再从' + LESSON_PEAKS[sources[0]].name + '发兵，直取朱砂主峰。'
    : page === 'capture' && battle.nodes.center.owner === 'player' ? '中脉已定。两峰从此一道聚兵。'
    : text;
  const reading = page === 'home' || page === 'center' || page === 'enemy';
  const victory = page === 'victory';
  const moving = guideMoving(lesson);
  const action = tapPeak ? '轻点' + LESSON_PEAKS[tapPeak].name
    : sources.length ? (selected ? '发令至' + destination : '选中' + LESSON_PEAKS[sources[0]].name) : null;
  const vein = VEIN_MAP.jade_spring;
  const choice = useRef<HTMLButtonElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const element = canvas.current!;
    const scope = element.closest('dialog')!;
    scope.dataset.sectTutorial = step;
    // Keep keyboard navigation inside the lesson, including on automatic stops.
    const focus = () => {
      const petal = scope.querySelector<HTMLButtonElement>('[data-lotus-petal]:enabled');
      (petal ?? choice.current ?? (sources.length || tapPeak ? element : skip.current))?.focus({ preventScroll: true });
    };
    const pending = requestAnimationFrame(focus);
    return () => cancelAnimationFrame(pending);
  }, [step, canvas, sources.length, tapPeak]);

  return <>
    <header className="sr-lesson-head" onPointerDown={controls.dismiss}>
      <b>夺脉演练</b>
      <div className="sr-lesson-balance" data-lesson-anchor="balance">
        <div><span>我方 {displayedTroops(troops)}</span><em>势头</em><span>{displayedTroops(enemy)} 敌方</span></div>
        <div className="sr-lesson-tug"><i style={{ width: share }} /><i style={{ width: share }} /></div>
      </div>
      <button type="button" className="sr-lesson-exit" ref={skip} onClick={onClose}>{victory ? '返回' : '跳过演练'}</button>
    </header>
    <div className="sr-lesson-field" data-lesson-anchor="field">
      <canvas ref={controls.terrain} aria-hidden="true" />
      <canvas ref={canvas} data-tutorial-board="" role={action ? 'button' : 'img'}
        aria-label={action ?? '三峰山势'}
        tabIndex={action ? 0 : -1}
        onPointerDown={controls.down} onPointerMove={controls.move} onPointerUp={controls.release}
        onPointerCancel={controls.release} onLostPointerCapture={controls.release}
        onKeyDown={event => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          if (!event.repeat) controls.keyOrder();
        }} />
      {lotus && <SectLotus {...lotus} onChoose={controls.choose} title="青玉主峰 · 莲花令" />}
    </div>
    <div className="sr-lesson-foot" onPointerDown={controls.dismiss}>
      {victory && <div data-lesson-anchor="reward" className="sr-lesson-reward">
        <b>{vein.name} · 每分钟</b><span>香火 +{vein.faithRate * 60}</span><span>灵石 +{(vein.stonesRate * 60).toFixed(1)}</span>
      </div>}
      <div className="sr-lesson-tip" data-tutorial-tip="" data-lesson-anchor="tip" role="status">
        <div data-tutorial-cue=""><span>{seal}</span><strong>{title}</strong></div>
        <p>{tip.match(/[^。！？]+[。！？]?/g)?.map((line, i) => <span key={i}>{line}</span>)}</p>
      </div>
      <div className="sr-lesson-command">
        {reading && <button ref={choice} type="button" onClick={() => controls.read(page)}>
          {page === 'enemy' ? '试着发兵' : '下一处'}
        </button>}
        {step === 'skill' && <button ref={choice} data-lesson-anchor="skill" type="button" onClick={controls.skill}>法相降临</button>}
        {victory && <button ref={choice} type="button" onClick={() => { if (!muted) inkSynth.play({ kind: 'seal' }); onClose(); }}>演练完成</button>}
        {page === 'retry' && <button ref={choice} type="button" onClick={onRestart}>重整旗鼓</button>}
        {gate && <span className="sr-lesson-status">{lotus ? '轻点亮起的玉印' : '轻点金框中的山峰'}</span>}
        {moving && <span className="sr-lesson-status">两军行阵</span>}
        {!!sources.length && <span className="sr-lesson-status">{page === 'dispatch' ? '半数出阵' : '七成半出阵'}</span>}
      </div>
    </div>
    <SectRtsSpotlight lesson={lesson} board={board} selected={selected} />
  </>;
}
