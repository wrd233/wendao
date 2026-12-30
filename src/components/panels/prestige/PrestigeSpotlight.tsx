import { useId, useLayoutEffect, useReducer, useRef } from 'react';
import { DESTINY_MAP } from '../../../data/destinies';
import { destinyAdvice } from '../../../data/prestige/destiny';
import { crossings, memoryCost, sampleFates, sampleFruits } from '../../../data/prestige/guide';
import { practice, startPractice } from '../../../engine/prestige/guide';
import './PrestigeSpotlight.css';

function NightBoat() {
  return <svg aria-hidden="true" viewBox="0 0 280 80" className="ferry-moonboat" fill="none">
    <circle cx="147" cy="32" r="27" fill="#f9d598" opacity=".12" />
    <circle cx="147" cy="32" r="22" stroke="currentColor" strokeWidth=".65" />
    <path fill="#244441" d="M0 60 47 24l8 6 9-10 30 24 8-5 33 21zm150 0 67-38 7 9 22-21 34 50z" />
    <path fill="#0d2024" d="m0 34 36 16 22-9 8 4 8-5 44 21H0zm280-7-20 9-15-6-58 31h93z" />
    <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path d="m97 50 22 4 43-1 19-8-13 13-52 2z" fill="#10212a" />
      <path d="m121 54 7-12 18-1 9 12m-23-10-2 10m15-11 3 10m13-1 5-14m-4-2 9-1m-5 2 16 30" />
      <path d="m11 60 84-1m96 1 73-2M61 64h94m5 0h20m-71 4 97-1m-76 5h31" opacity=".55" strokeWidth=".7" />
      <path d="m57 10 6 4 4-3m12 13 4 3 4-4m130-13 6 2 3-4" strokeWidth=".8" />
    </g>
  </svg>;
}

/** The dialog owns a fictional crossing, not even a copy of a live character. */
export function PrestigeSpotlight({ onClose }: { onClose: () => void }) {
  const [s, act] = useReducer(practice, undefined, startPractice);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const lesson = crossings[s.step - 1];
  const studied = s.fruits < sampleFruits;
  const note = s.step === 2 && s.packed
    ? '星核只占一格，道果会一直跟着你。留在山门的弟子仍有自己的一生。'
    : s.step === 3 && studied
      ? '这门本领往后每一世都在。日后另学「阵图铭心」，筑基后还能按手头的灵石复原旧阵。'
      : lesson.note;

  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const prior = document.activeElement;
    const trigger = document.querySelector<HTMLElement>('[data-ferry-coach]');
    node.showModal();
    return () => {
      node.close();
      const restore = trigger?.isConnected ? trigger : prior;
      if (restore instanceof HTMLElement && restore.isConnected && !document.querySelector('dialog[open]')) {
        restore.focus({ preventScroll: true });
      }
    };
  }, []);

  useLayoutEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
    title.current?.focus({ preventScroll: true });
  }, [s.step]);

  return <dialog className="ferry-inquiry" ref={dialog} data-ferry-step={s.step} aria-labelledby={id}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="ferry-inquiry-head">
      <strong>轮回问津</strong>
      <span>约 60 秒 · 只演练，不兵解</span>
      <button type="button" data-ferry-exit onClick={onClose}>退出</button>
    </header>
    <div className="ferry-inquiry-scroll" data-local-scroll ref={panel}>
      <div className="ferry-lessons">
        <ol aria-label="问津四步">
          {crossings.map(({ name }, index) => <li key={name} aria-current={s.step === index + 1 ? 'step' : undefined}>
            {name}
          </li>)}
        </ol>
        <h2 ref={title} tabIndex={-1} id={id} aria-describedby={id + '-note'}>{lesson.title}</h2>
        <section className="ferry-beacon" data-ferry-target aria-label={'演练 · ' + lesson.name} key={s.step}>
          {s.step === 1 && <>
            <NightBoat />
            <span className="ferry-caption">例 · 初修元婴，亲登锁妖塔二十层</span>
            <strong data-ferry-result role="status">{s.looked ? '来世可得 ' + sampleFruits + ' 枚道果' : '此去，能给来世留下些什么？'}</strong>
            <button type="button" data-ferry-try onClick={() => act('try')}>{s.looked ? '收起回望' : '试着回望本世'}</button>
          </>}
          {s.step === 2 && <>
            <dl data-ferry-result aria-live="polite">
              <div><dt>随身带走</dt><dd>{s.packed ? '历世道果、星核一枚' : '历世道果'}</dd></div>
              <div><dt>留于世间</dt><dd>旧山门里，弟子守着一盏灯</dd></div>
              <div><dt>归于天地</dt><dd>{s.packed ? '此身修为、灵石' : '此身修为、灵石、星核一枚'}</dd></div>
            </dl>
            <button type="button" data-ferry-try onClick={() => act('try')}>{s.packed ? '取出星核' : '把星核装进行囊'}</button>
          </>}
          {s.step === 3 && <>
            <span className="ferry-caption">道果树 · 前世道忆</span>
            <span aria-hidden="true" className="ferry-points" data-open={studied}>
              <i /><i /><i /><i /><i />
            </span>
            <strong data-ferry-result role="status">{studied ? '余 ' + s.fruits + ' 枚道果 · 灵气一足，穴位自开' : '身有 ' + s.fruits + ' 枚道果 · 还要亲自冲穴'}</strong>
            <button type="button" data-ferry-try onClick={() => act('try')}>
              {studied ? '重看点亮前' : '试学前世道忆 · ' + memoryCost + ' 道果'}
            </button>
          </>}
          {s.step === 4 && <>
            <div className="ferry-fateful">
              {sampleFates.map((fate, i) => <button key={fate} type="button" data-ferry-sample={fate} data-ferry-try={i === 0 ? '' : undefined}
                aria-pressed={s.chosen === fate} onClick={() => act(fate)}>
                <span aria-hidden="true">{destinyAdvice(fate).mark}</span>{DESTINY_MAP[fate].name}
              </button>)}
            </div>
            <strong data-ferry-result role="status">{s.chosen ? destinyAdvice(s.chosen).line : '试点一签，看看这世怎么走。'}</strong>
          </>}
        </section>
        <p className="ferry-inquiry-tip" data-ferry-tip id={id + '-note'}>{note}</p>
      </div>
    </div>
    <footer className="ferry-inquiry-nav">
      <button type="button" onClick={() => act('back')} data-ferry-prev disabled={s.step === 1}>上一步</button>
      <span>{s.step} / {crossings.length}</span>
      <button type="button" data-ferry-next onClick={() => s.step === 4 ? onClose() : act('next')}>
        {s.step === 4 ? '回到渡口' : '再看' + crossings[s.step].name}
      </button>
    </footer>
  </dialog>;
}
