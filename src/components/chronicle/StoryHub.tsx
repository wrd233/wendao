import { useState } from 'react';
import { actLives, readLives } from '../../engine/chronicle/lives';
import { lifeLabel, numeral, yearLabel } from '../../engine/chronicle/chronology';
import type { Echo, LivesAction, Student } from '../../engine/chronicle/livesTypes';
import { answerTiandao, pendingTiandao, type TiandaoLetter } from '../../engine/chronicle/tiandaoProtocol';
import { useWorldStore } from '../../store/worldStore';
import { useSceneUi } from '../layout/SceneUi';
import { InkDialog } from '../modals/InkDialog';
import { StoryFigure } from './StoryFigure';
import { KeepsakeLine, label, offeringName, RelicPicture, StoryGifts, type Offering } from './StoryGifts';
import { Scroll, Stamp, stillPaper, StoryPage, StoryRite, storySound, Wing, type Scene } from './StoryRite';

type Page =
  | { at: 'hall' }
  | { at: 'person' | 'reply' | 'old'; id: string }
  | { at: 'offer'; id: string; kind: Offering }
  | { at: 'paper'; paper: TiandaoLetter }
  | { at: 'sent'; reply: string; to: string };

const hall: Page = { at: 'hall' };
const person = (id: string): Page => ({ at: 'person', id });
const openings = { qingxuan: '檐角最后一滴雨，落进了茶杯。', asheng: '草鞋沾着新泥。', zhiyao: '袖口有股药香。' };
const giving = { gift: '接过，向你郑重一揖', recipe: '把纸铺平，从头读到尾', teach: '照着比划了一回' };

export default function StoryHub({ openLetter = false }: { openLetter?: boolean }) {
  const state = useWorldStore();
  const { sheet, closeSheet, openSheet } = useSceneUi();
  const { life, year, students, candidates, echoes, gifts, recipes, techniques, history } = readLives(state);
  const pending = pendingTiandao(state);
  const [page, setPage] = useState<Page>(() => openLetter && pending ? { at: 'paper', paper: pending } : hall);
  const [scene, setScene] = useState<Scene>();
  const [note, setNote] = useState('');
  const [warning, setWarning] = useState('');
  const pupil: Student | undefined = 'id' in page ? students.find(p => p.id === page.id) : undefined;
  const guest: Student | undefined = 'id' in page ? candidates.find(p => p.id === page.id) : undefined;
  const friend: Echo | undefined = page.at === 'old' ? echoes.find(e => e.id === page.id) : undefined;
  const arrived = page.at === 'person' && pupil ? pendingTiandao(state, pupil.id) : null;
  const items = { gift: gifts, recipe: recipes, teach: techniques };
  const heading = page.at === 'offer' ? label[page.kind] :
    page.at === 'paper' ? page.paper.title : page.at === 'sent' ? '信已寄出' :
    page.at === 'reply' ? (pupil?.name ?? '故人') + '的回书' :
    friend ? friend.place : (pupil ?? guest)?.name ?? '飞鸿与故人';

  function go(next: Page, moment?: Scene) {
    setWarning('');
    const still = stillPaper();
    setNote(moment && still ? moment.line : '');
    setScene(still ? undefined : moment);
    setPage(next);
    if (moment) storySound(moment.kind);
  }

  function write(action: LivesAction, next: Page, moment?: Scene) {
    if (state.chronicleAction(s => actLives(s, action))) {
      go(next, moment);
      return true;
    }
    setWarning('这一次未成。先回去看看，人和物可还在原处？');
    return false;
  }

  function visit(e: Echo) {
    const next: Page = { at: 'old', id: e.id };
    if (e.met) go(next);
    else write({ type: 'visit', id: e.id }, next,
      { kind: 'visit', title: e.place,
        line: e.dead ? '门环上，蛛丝未断。' : e.form === '分灯' ? '一星灯火，分照两盏。' : '有人俯身，拂净了石阶。',
        image: <StoryFigure person={e.student} old absent={e.dead} />,
        lamp: !e.dead && e.form === '分灯' });
  }

  function read(paper: TiandaoLetter) {
    storySound('open');
    go({ at: 'paper', paper });
  }

  function answer(paper: TiandaoLetter, choice: TiandaoLetter['choices'][number]) {
    let reason = '';
    const saved = state.chronicleAction(s => {
      const result = answerTiandao(s, paper.token, choice.id);
      if (!result.ok) reason = result.message;
      return result.patch;
    });
    if (!saved) return setWarning(reason || '信还在案头，稍后再寄。');
    go(paper.studentId ? person(paper.studentId) : { at: 'sent', to: paper.from, reply: choice.label },
      { kind: 'seal', title: choice.label, line: '一纸回书，托雁带去。' });
  }

  function receive(p: Student) {
    const next: Page = { at: 'reply', id: p.id };
    if (p.read) go(next);
    else if (!write({ type: 'reply', id: p.id }, next)) return;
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
      data-key={p.id} className="st-entry st-seat" onClick={() => go(person(p.id))}>
      <StoryFigure person={p} />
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

  function portrait(p: Student, old?: boolean) {
    return <div className="st-hero">
      <StoryFigure person={p} old={old} />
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
        <StoryFigure person={p} old absent={e.dead} />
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
        <button type="button" className="ink-primary st-full" data-story="learn" onClick={() =>
          write({ type: 'learn', id: e.id }, { at: 'old', id: e.id },
            { kind: 'learn', title: e.form, line: e.dead ? '展平纸背，再看一回。' : '这一次，换你作揖。' })}>
          {e.dead ? '循纸上旧迹，学' : '向故人学'}「{e.form}」
        </button>}
      {book}
    </>;
  }

  function content() {
    if (page.at === 'paper') {
      const { paper } = page;
      return <>
        {back(paper.studentId)}
        <Scroll name={paper.from} text={paper.body} />
        <h3>捎句话去</h3>
        {paper.choices.map(c => <button type="button" key={c.id} data-story="answer" data-key={c.id}
          className="st-entry st-answer" onClick={() => answer(paper, c)}>
          <span><b>{c.label}</b><small>{c.hint}</small></span><em>寄</em>
        </button>)}
      </>;
    }
    if (page.at === 'sent') return <>
      {back()}<Scroll text={page.reply} name={'寄给 ' + page.to} seal="已寄" />
      {pending && <button className="ink-action" data-story="mail" type="button" onClick={() => read(pending)}>
        再拆一封 · {pending.from}</button>}
      {book}
    </>;
    if (page.at === 'person' && guest) return <>
      {back()}{portrait(guest)}
      <p className="st-scene">{guest.opening}</p>
      <small>{students.length === 0 ? '三席尚空。若点头，' + guest.name + '便是这一世的开门弟子。' :
        students.length === 1 ? '门下已有' + students[0].name + '。再添一人，尚余一席。' : '三席只余其一。'}</small>
      <button type="button" data-story="admit" className="ink-primary st-full" onClick={() =>
        write({ type: 'admit', id: guest.id }, person(guest.id),
          { kind: 'admit', title: guest.name + '入门', line: openings[guest.persona] })}>收{guest.name}为亲传</button>
    </>;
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

  return <InkDialog title={scene ? scene.kind === 'visit' ? '故地重游' : '山中一刻' : heading}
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
    {warning && <p role="alert" className="st-warning">{warning}</p>}
  </InkDialog>;
}
