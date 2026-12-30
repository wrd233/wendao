import { useState } from 'react';
import { actLives, readLives } from '../../engine/chronicle/lives';
import { lifeLabel, numeral, yearLabel } from '../../engine/chronicle/chronology';
import type { Echo, LivesAction, Student } from '../../engine/chronicle/livesTypes';
import { answerTiandao, pendingTiandao, type TiandaoLetter } from '../../engine/chronicle/tiandaoProtocol';
import { useWorldStore } from '../../store/worldStore';
import { useSceneUi } from '../layout/SceneUi';
import { InkDialog } from '../modals/InkDialog';
import { TiandaoTheatre } from './TiandaoTheatre';
import { StoryFigure } from './StoryFigure';
import { InkAvgTheatre } from './InkAvgTheatre';
import { portraitFile } from './InkAvgBlocking';
import { answerSheet, audience, counsel, reunion, type Direction } from './StoryCues';
import { KeepsakeLine, label, offeringName, RelicPicture, StoryGifts, type Offering } from './StoryGifts';
import { Scroll, Stamp, stillPaper, StoryPage, StoryRite, storySound, Wing, type Scene } from './StoryRite';

type Page =
  | { at: 'hall' }
  | { at: 'person' | 'reply' | 'old'; id: string }
  | { at: 'offer'; id: string; kind: Offering }
  | { at: 'paper'; paper: TiandaoLetter };

type Performance =
  | { at: 'welcome'; guest: Student; direction: Direction }
  | { at: 'counsel'; paper: TiandaoLetter; direction: Direction }
  | { at: 'reply' | 'reunion'; direction: Direction };
const question = (paper: TiandaoLetter): Performance => ({ at: 'counsel', paper, direction: counsel(paper) });

function Portrait({ person }: { person: Student }) {
  const file = portraitFile(person.persona);
  return file ? <img alt="" loading="lazy" decoding="async" className="st-figure st-portrait"
    src={import.meta.env.BASE_URL + file} /> : <StoryFigure person={person} />;
}

const hall: Page = { at: 'hall' };
const person = (id: string): Page => ({ at: 'person', id });
const openings = { qingxuan: '檐角最后一滴雨，落进了茶杯。', asheng: '草鞋沾着新泥。', zhiyao: '袖口有股药香。' };
const giving = { gift: '接过，向你郑重一揖', recipe: '把纸铺平，从头读到尾', teach: '照着比划了一回' };

export default function StoryHub({ openLetter = false }: { openLetter?: boolean }) {
  const state = useWorldStore();
  const [epoch] = useState(() => state.saveEpoch);
  const { sheet, closeSheet, openSheet } = useSceneUi();
  const { life, year, students, candidates, echoes, gifts, recipes, techniques, history } = readLives(state);
  const pending = pendingTiandao(state);
  const [page, setPage] = useState<Page>(() => openLetter && pending?.volumeId ? { at: 'paper', paper: pending } : hall);
  // Freeze only the reading, not the world. A year crossing while the player
  // listens must not restart a line or replace an answer under their finger.
  const [play, perform] = useState<Performance | undefined>(() => openLetter && pending?.studentId ? question(pending) : undefined);
  const [scene, setScene] = useState<Scene>();
  const [note, setNote] = useState('');
  const [warning, setWarning] = useState('');
  const pupil: Student | undefined = 'id' in page ? students.find(p => p.id === page.id) : undefined;
  const friend: Echo | undefined = page.at === 'old' ? echoes.find(e => e.id === page.id) : undefined;
  const arrived = page.at === 'person' && pupil ? pendingTiandao(state, pupil.id) : null;
  const items = { gift: gifts, recipe: recipes, teach: techniques };
  const heading = page.at === 'offer' ? label[page.kind] :
    page.at === 'paper' ? '飞鸿来书' :
    page.at === 'reply' ? (pupil?.name ?? '故人') + '的回书' :
    friend ? friend.place : pupil?.name ?? '飞鸿与故人';

  function go(next: Page, moment?: Scene) {
    setWarning('');
    perform(undefined);
    const still = stillPaper();
    setNote(moment && still ? moment.line : '');
    setScene(still ? undefined : moment);
    setPage(next);
    if (moment) storySound(moment.kind);
  }

  function write(action: LivesAction, next: Page, moment?: Scene) {
    const fresh = useWorldStore.getState();
    if (fresh.saveEpoch === epoch && fresh.chronicleAction(s => actLives(s, action))) {
      go(next, moment);
      return true;
    }
    setWarning('这一次未成。先回去看看，人和物可还在原处？');
    return false;
  }

  function visit(e: Echo) {
    const next: Page = { at: 'old', id: e.id };
    if (e.met) go(next);
    else if (!write({ type: 'visit', id: e.id }, next)) return;
    const seen = readLives(useWorldStore.getState()).echoes.find(row => row.id === e.id);
    if (seen?.met) perform({ at: 'reunion', direction: reunion(seen) });
    storySound('visit');
  }

  function read(paper: TiandaoLetter) {
    setWarning('');
    storySound('open');
    if (paper.studentId) perform(question(paper));
    else go({ at: 'paper', paper });
  }

  function learn(e: Echo) {
    write({ type: 'learn', id: e.id }, { at: 'old', id: e.id },
      { kind: 'learn', title: e.form, line: e.dead ? '展平纸背，再看一回。' : '这一次，换你作揖。',
        lamp: !e.dead && e.form === '分灯' });
  }

  function answer(paper: TiandaoLetter, choice: TiandaoLetter['choices'][number]) {
    let reason = '';
    const fresh = useWorldStore.getState();
    if (fresh.saveEpoch !== epoch) return setWarning('人事已改，请合卷再来。');
    const saved = fresh.chronicleAction(s => {
      const current = pendingTiandao(s, paper.studentId);
      if (current?.token !== paper.token || current.body !== paper.body) {
        reason = '案头的信已有变，请重新拆读。';
        return null;
      }
      const result = answerTiandao(s, paper.token, choice.id);
      if (!result.ok) reason = result.message;
      return result.patch;
    });
    if (!saved) return setWarning(reason || '信还在案头，稍后再寄。');
    go(paper.studentId ? person(paper.studentId) : hall,
      { kind: 'seal', title: choice.label, line: '一纸回书，托雁带去。' });
  }

  function receive(p: Student) {
    const next: Page = { at: 'reply', id: p.id };
    if (p.read) go(next);
    else if (!write({ type: 'reply', id: p.id }, next)) return;
    perform({ at: 'reply', direction: answerSheet(p) });
    storySound('open');
  }

  function back(target?: string) {
    return <button className="st-quiet" type="button" data-story="back" onClick={() => go(target ? person(target) : hall)}>
      ‹ {target ? '回到弟子身边' : '回到灯下'}
    </button>;
  }
  const book = sheet?.startsWith('shell:') && <button type="button" data-story="read-book" className="st-quiet"
    onClick={() => openSheet('shell:chronicle')}>翻开长生录 ›</button>;

  function seat(p: Student, visiting: boolean) {
    const cue = visiting ? '迎客' : p.ready ? '有信' : p.reply && !p.read ? '有回书' : '叙话';
    return <button type="button" key={p.id} data-story={visiting ? 'candidate' : 'student'}
      data-key={p.id} className="st-entry st-seat" onClick={() => {
        if (!visiting) return go(person(p.id));
        setWarning('');
        perform({ at: 'welcome', guest: p, direction: audience(p) });
        storySound('open');
      }}>
      <Portrait person={p} />
      <span><b>{p.name}</b><small>{visiting ? p.temper : p.aspiration}</small></span><em>{cue}</em>
    </button>;
  }
  function path(e: Echo) {
    return <button type="button" key={e.id} data-story="visit" data-key={e.id} data-name={e.student.name}
      className="st-entry st-path" onClick={() => visit(e)}>
      <span><b>{e.place}</b><small>{lifeLabel(e.student.life)} · {e.student.name}{e.student.gift ? '与' + e.student.gift.name : ''}</small></span>
      <em>{e.met ? '再看' : '往访'}</em>
    </button>;
  }

  const unseen = echoes.filter(e => !e.met);
  const seen = echoes.filter(e => e.met);
  const reply = students.find(p => p.reply && !p.read);
  const hallPage = <>
    <section className="st-hills">
      <Wing />
      {pending ? <button type="button" className="st-letter" data-story="mail" onClick={() => read(pending)}>
        <small>{pending.from} 来信</small><b>{pending.title}　›</b>
      </button> : reply ? <button type="button" className="st-letter" data-story="mail" onClick={() => receive(reply)}>
        <small>飞鸿落在檐下</small><b>{reply.name}的回书　›</b>
      </button> : <div><small>{unseen.length ? '故地重游' : students.length ? '门下清闲' : '山窗'}</small>
        <b>{unseen.length ? '旧时山径，还认得么？' : candidates.length && !students.length ? '有人叩门。' : '今日无信。'}</b>
      </div>}
    </section>
    {!!unseen.length && <section><h3>循旧路</h3>{unseen.map(path)}</section>}
    {!!students.length && <section>
      <h3>座下亲传 <small>三席已坐{numeral(students.length)}人</small></h3>
      {students.map(p => seat(p, false))}
    </section>}
    {candidates.length > 0 ? <section>
      <h3>山门来客 <small>{!students.length && '每世三席'}</small></h3>
      {candidates.map(p => seat(p, true))}
    </section> : !students.length && !echoes.length && <p className="st-muted">筑基后登塔五层，或修至金丹，自有人来访。</p>}
    {!!seen.length && <details><summary>重温旧事 · {seen.length}</summary>{seen.map(path)}</details>}
    {book}
  </>;

  function portrait(p: Student) {
    return <div className="st-hero">
      <Portrait person={p} />
      <div><small>{p.temper} · {numeral(p.age)}岁</small><p>{p.aspiration}</p></div>
    </div>;
  }

  function detail(p: Student) {
    return <>
      {back()}
      {portrait(p)}
      {arrived ? <button type="button" data-story="letter" className="st-entry st-mail" onClick={() => read(arrived)}>
        <span><small>一封信，问师父</small><b>{arrived.title}</b></span><em>拆信</em>
      </button> : p.reply ? <button type="button" data-story="reply" className="st-entry st-mail" onClick={() => receive(p)}>
        <span><small>{p.read ? '旧信' : '回书到了'}</small><b>{p.form || '山下见闻'}</b></span><em>{p.read ? '重读' : '展信'}</em>
      </button> : <p className="st-muted">指点一二，或等一载，听听{p.name}自己的打算。</p>}
      <h3>灯下相授 <small>{yearLabel(p.admitted)}入门</small></h3>
      {p.gift && <KeepsakeLine gift={p.gift} name={p.name} />}
      {p.technique && <p>亲授《{offeringName(state, 'teach', p.technique)}》</p>}
      {p.recipe && <p>留方《{p.recipe.name}》</p>}
      <div className="st-actions">
        {(['teach', 'gift', 'recipe'] as const).map(kind => !(kind === 'teach' ? p.technique : p[kind]) &&
          <button key={kind} type="button" data-story={kind} className="ink-action" onClick={() =>
            go({ at: 'offer', id: p.id, kind })}>{label[kind]}</button>)}
      </div>
    </>;
  }

  function crossing(e: Echo) {
    const p = e.student;
    const then = history.find(h => h.life === e.life);
    return <>
      {back()}
      <div className="st-hero st-reunion">
        {e.dead ? <StoryFigure person={p} absent /> : <figure className="st-old-print">
          <Portrait person={p} />
          <figcaption>旧影</figcaption>
        </figure>}
        <div><small>{lifeLabel(e.life)}门下 · {then?.end ? '一别' + numeral((e.met ?? year) - then.end) + '年' : '故人'}</small>
          <h3>{e.dead ? p.name + '的未寄遗札' : p.name + ' · ' + numeral(e.age) + '岁'}</h3>
          <small>{yearLabel(e.occurred)}{e.dead ? '留书' : '悟得'} · {yearLabel(e.met ?? year)}{e.dead ? '读到' : '重逢'}</small>
        </div>
      </div>
      <p className="st-scene">{e.opening}</p>
      {e.dead ? <Scroll name={p.name} text={e.voice} seal="未寄" /> :
        <blockquote>“{e.voice}”</blockquote>}
      {p.gift && <KeepsakeLine gift={p.gift} name={p.name} />}
      {e.learned ? <div className="st-insight"><Stamp>会心</Stamp>
        <div><b>{e.form}</b><p>{e.insight}</p></div></div> :
        <button type="button" className="ink-primary st-full" data-story="learn" onClick={() => learn(e)}>
          {e.dead ? '循纸上旧迹，学' : '向故人学'}「{e.form}」
        </button>}
      {book}
    </>;
  }

  function curtain() {
    if (!play) return null;
    const leave = () => { perform(undefined); setWarning(''); };
    const { direction } = play;
    const guest = play.at === 'welcome' && play.guest;
    const paper = play.at === 'counsel' && play.paper;
    const echo = play.at === 'reunion' && friend;
    const choices = guest ? <>
      <button type="button" data-story="admit" onClick={() =>
        write({ type: 'admit', id: guest.id }, person(guest.id),
          { kind: 'admit', title: guest.name + '入门', line: openings[guest.persona] })}>
        <b>收{guest.name}为亲传</b><span>{guest.aspiration}</span>
      </button>
      <button type="button" data-story="later" onClick={leave}>
        <b>来日再谈</b><span>留一盏茶，山门仍开着。</span>
      </button>
    </> : paper ? paper.choices.map(c => <button type="button" key={c.id} data-story="answer" data-key={c.id}
      onClick={() => answer(paper, c)}>
      <b>{c.label}</b><span>{c.hint}</span>
    </button>) : echo && !echo.learned ? <>
      <button type="button" data-story="learn" onClick={() => learn(echo)}>
        <b>{echo.dead ? '循旧迹学' : '向故人学'}「{echo.form}」</b><span>{echo.insight}</span>
      </button>
      <button type="button" data-story="look" onClick={leave}>
        <b>{echo.dead ? '展看遗札' : '再看一眼'}</b>
        <span>{echo.student.gift ? '看看当年留下的' + echo.student.gift.name + '。' : '且把这一式看清楚。'}</span>
      </button>
    </> : undefined;
    return <InkAvgTheatre {...direction} onClose={leave} choices={choices} warning={warning}
      choiceLabel={guest ? '山门三席 · 尚余' + numeral(3 - students.length) + '席' : paper ? '捎句话去' : '旧式新意'}
      closeLabel={play.at === 'reply' ? '展信' : '收卷'} />;
  }

  function content() {
    if (page.at === 'paper') return <TiandaoTheatre key={page.paper.token} paper={page.paper} book={book}
      onBack={() => go(hall)} onNext={next => go({ at: 'paper', paper: next })} />;
    if (play?.at === 'reunion' || play?.at === 'reply') return null;
    if (page.at === 'person' && pupil) return detail(pupil);
    if (page.at === 'reply' && pupil?.reply) return <>
      {back(pupil.id)}
      <Scroll text={pupil.reply} name={pupil.name} />
      {pupil.form && <div className="st-insight"><Stamp>自悟</Stamp>
        <div><b>「{pupil.form}」</b><p>信纸背面，有{pupil.name}自己添的一式。</p></div>
      </div>}
      {book}
    </>;
    if (friend) return crossing(friend);
    return hallPage;
  }

  return <InkDialog wide={page.at === 'paper' && !!page.paper.volumeId} title={scene ? '山中一刻' : heading}
    eyebrow={lifeLabel(life) + ' · 天地' + yearLabel(year)} sheetId={sheet ?? undefined} onClose={closeSheet}>
    {scene ? <StoryPage mark={scene.kind}><StoryRite scene={scene} dismiss={() => setScene(undefined)} /></StoryPage> :
      page.at === 'offer' && pupil ?
        <StoryGifts state={state} student={pupil} kind={page.kind} items={items[page.kind]}
          onBack={() => go(person(pupil.id))}
          onGive={item => write({ type: page.kind, id: pupil.id, item }, person(pupil.id),
            { kind: page.kind, title: offeringName(state, page.kind, item),
              image: page.kind === 'gift' && <RelicPicture id={item} />, line: pupil.name + giving[page.kind] + '。' })} /> :
        <StoryPage mark={page.at}>
          {note && <p role="status" className="st-note"><Stamp>记</Stamp>{note}</p>}
          {content()}
        </StoryPage>}
    {curtain()}
    {warning && !play && <p role="alert" className="st-warning">{warning}</p>}
  </InkDialog>;
}
