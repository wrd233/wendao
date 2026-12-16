import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { STRATEGIES, FORCE } from '../../../src/engine/meridianDao/strategies.ts';

// The test imports only the moves, never a precomputed victory. Both branches
// play the common prefix on screen. Fork a cold browser *before* day one.
export async function trialJourney(io) {
  const {at,use,main,side,snap,step,hash,info,enter,profile,page,checkpoint} = io;
  const title = '松雪回澜';
  const shelf = '[data-pulse-view=shelf]';
  const journal = '[data-meridian-journal][open]';
  const closeBook = '[data-meridian-journal-close]';
  const trial = k => '[data-pulse-trial="' + k + '"]';
  const today = n => '[data-pulse-day="' + n + '"]';
  const route = ['','guard','cycle','guard','teach','heal','thunder'];
  const view = k => '[data-volume="meridian-' + k + '"][open]';
  const reading = k => '[data-meridian-act="' + k + '"]';
  const method = '[data-meridian-name]';
  const inscription = '[data-meridian-inscribe]';
  const file = data => hash(JSON.stringify(data));
  // Count actual responses, not a URL embedded in a preload hint.
  const chunks = io.requests;

  async function wrongTurn() {
    // Taking the familiar path twice must fail. The failure authorizes neither
    // the second trial nor an inscription. Retry in the same session.
    await use(trial(1));
    for (const day of [1,2]) {
      await at(today(day)).waitFor();
      await use('[data-pulse-gate=main]');
      await use('[data-pulse-verb=rest]');
    }
    await at('[data-pulse-result=lost]').waitFor();
    const failure = await side();
    assert.equal(failure.proofs.length,0);
    assert.equal(failure.name,'');
    assert.equal(await at('[data-pulse-next]').innerText(),'回看六试');
    await snap('lost');
    await use('[data-pulse-retry]');
    await at(today(1)).waitFor();
    assert.deepEqual((await side()).active,{id:1,history:[]});
    await use('[data-pulse-return]');
    assert(await at(trial(2)).isDisabled());
    step('blind',{history:failure.active.history,proofs:0,retry:true,secondLocked:true});
  }

  async function journalLeaf() {
    const scope = at(journal + ' [data-local-scroll]').first();
    const bounds = await scope.boundingBox();
    const x = Math.round(bounds.x + bounds.width / 2);
    const y = Math.round(bounds.y + .8 * bounds.height);
    if (info.input === 'touch') {
      const session = await page().context().newCDPSession(page());
      const send = (type,n) => session.send('Input.dispatchTouchEvent',
        {type,touchPoints:n === null ? [] : [{x,y:y-n,id:1}]});
      await send('touchStart',0);
      for (let i=1;i<=12;i++) await send('touchMove',Math.round(bounds.height * .058 * i));
      await send('touchEnd',null);
      await session.detach();
      await page().waitForFunction(() => {
        const scroller = document.querySelector('[data-meridian-journal] [data-local-scroll]');
        return scroller.scrollTop > 0 && !window.scrollY;
      });
      info.interactions++;
    } else {
      await page().mouse.move(x,y);
      await page().mouse.wheel(0,650);
      info.interactions++;
    }
    await at('[data-meridian-proof="6"]').scrollIntoViewIfNeeded();
    await snap('witnesses');
    const metrics = await scope.evaluate(e => ({
      inner:e.scrollTop, outer:scrollY, bottom:e.scrollHeight-e.clientHeight,
    }));
    assert.equal(metrics.outer,0);
    if (metrics.bottom > 0) assert(metrics.inner>0);
    step('journal-scroll',metrics);
  }

  async function turn(id, force=false) {
    const plan = force ? FORCE : STRATEGIES[id];
    const result = force ? 'force' : route[id];
    const lights = [];
    await use(trial(id));
    for (const [index,{gate,verb}] of plan.entries()) {
      const day = index + 1;
      await at(today(day)).waitFor();
      const knob = '[data-pulse-gate=' + gate + ']';
      const seal = '[data-pulse-verb=' + verb + ']';
      const point = '[data-pulse-point=' + gate + ']';
      const previous = await side();
      assert.equal(previous.active.id,id);
      assert.deepEqual(previous.active.history,plan.slice(0,index));
      if (id === 3 && day === 4 && !force) {
        await page().reload();
        await at('.hub-mountain').waitFor();
        assert.deepEqual(await side(),previous);
        assert((await main()).mainQuest.meditate,'丹田吐纳未落卷');
        await enter();
        await use('[data-inner-open=trials]');
        await use(trial(3));
        await at(today(day)).waitFor();
        step('resume',{day,committed:previous.active.history.length,checksum:file(previous)});
      }
      if (id === 1 && !index) await snap('still');
      if (id === 3 && !index && !force) await snap('severed');
      // Exercise both the nodes on the ink chart and the one-handed row.
      await use(index % 2 === 0 ? point : knob);
      await at(knob + '[aria-pressed=true]').waitFor();
      await at(point + '[aria-pressed=true]').waitFor();
      assert.deepEqual(await side(),previous,'gate preview alone wrote a turn');
      const path = await at('[data-pulse-link][data-flow=yes]').evaluateAll(
        links => links.map(l => l.dataset.pulseLink));
      assert(path.length > 0,'no path painted after choosing ' + point);
      lights.push(path);
      if (id === 1 && !index) await snap('mind');
      if (id === 3 && day === 2 && !force) await snap('seal');
      if (id === 3 && day === 7) await snap('seven');
      if (id === 4 && !index) await snap('pupil');
      if (id === 5 && day === 2) await snap('stream');
      if (id === 6 && day === 3) await snap('thunder');
      await use(seal);
    }
    await at('[data-pulse-result=won]').waitFor();
    const book = await side();
    assert.equal(book.proofs.length,id);
    const proof = book.proofs.at(-1);
    assert.deepEqual([proof.id,proof.route,proof.days],[id,result,plan.length]);
    assert.deepEqual(proof.history,plan);
    if (id === 3) {
      assert.equal(proof.rerouteDay,1);
      await snap(result);
    }
    const {history,days,rerouteDay} = proof;
    step('trial.' + id + '.' + result,{history,days,rerouteDay,lights});
    await use('[data-pulse-next]');
    if (id % 2 === 0) await at(shelf).waitFor();
  }

  async function watch(act,choice) {
    const stage = view(act);
    const line = at(stage + ' [data-avg=line]');
    const advance = stage + ' [data-avg=advance]';
    const dialogue = [];
    const knot = '[data-meridian-choice=' + choice + ']';
    const scene = at(stage);
    await scene.waitFor();
    // Visit every line, including the forked account outside the stone door.
    // The final line can yield to the decision automatically in reduced motion.
    for (let i = 0; i < 24; i++) {
      await at(stage + '[data-beat="' + i + '"]').waitFor();
      await at(stage + '[data-ready=true]').waitFor();
      const text = await line.textContent();
      dialogue.push(text);
      if (act === 1 && text.includes(title)) await snap('lu');
      if (act === 2 && text === '七行。') {
        await snap('seven-lines');
        await use(stage + ' [data-avg=history]');
        const seen = await at(stage + ' [data-avg=backlog] li').allTextContents();
        assert.equal(seen.length,dialogue.length);
        assert(seen.every((entry,n) => entry.includes(dialogue[n])));
        await use(stage + ' [data-avg=back]');
      }
      if (act === 3 && text.includes(title)) await snap('keeper');
      if (await at(knot).count()) break;
      const next = await at(advance).getAttribute('aria-label');
      if (next !== '下一句') {
        // Let the theatre's own settling cue finish rather than racing the button.
        await at(knot).waitFor();
        break;
      }
      await use(advance);
    }
    await at(knot).waitFor();
    assert(dialogue.length >= 8);
    const script = dialogue.join('');
    if (act === 2) {
      assert.equal(await at('[data-meridian-choice]').count(),1);
      assert(script.includes(choice === 'guard' ? '七行。' : '门是我自己开的'));
    } else assert(script.includes(title));
    const options = await at('[data-meridian-choice]').allTextContents();
    await snap('choice-' + choice);
    const before = await side();
    assert(!before.choices[act]);
    await use(knot);
    await at('[data-meridian-verdict=' + choice + ']').waitFor();
    const book = await side();
    assert.equal(book.choices[act],choice);
    assert.equal(book.actNames[act],title);
    if (act === 2) await snap('signed-' + choice);
    await use('[data-meridian-return]');
    await at(stage).waitFor({state:'detached'});
    step('theatre.' + choice,{beats:dialogue.length,script:file(dialogue),options,choice});
  }

  async function nameMethod() {
    await at(journal).waitFor();
    assert.equal(await at(method).inputValue(),'蛰龙息');
    const pristine = await side();
    await use(method);
    await at(method).fill('系统');
    info.interactions++;
    await use(inscription);
    const error = await at(journal + ' [role=alert]').innerText();
    assert.match(error,/二至八/);
    if (io.phase === 'final') await snap('name-error');
    assert.deepEqual(await side(),pristine);
    await at(method).fill(title);
    info.interactions++;
    await snap('title');
    await use(inscription);
    await at(view(1)).waitFor();
    assert.equal((await side()).name,title);
    step('name',{default:pristine.name,rejected:error,title});
  }

  async function replay() {
    const book = await side();
    for (const k of [1,2,3]) {
      await use(reading(k));
      const stage = view(k);
      await use(stage + ' [data-avg=skip]');
      await at('[data-meridian-verdict=' + book.choices[k] + ']').waitFor();
      assert.equal(await at('[data-meridian-choice]').count(),0);
      if (k === 2) await snap('replay');
      await use('[data-meridian-return]');
      await at(stage).waitFor({state:'detached'});
      assert.deepEqual(await side(),book);
    }
    step('replay',{readOnly:[1,2,3],before:file(book),after:file(await side())});
  }

  async function publish(ending) {
    const prior = await side();
    await use('[data-pulse-close]');
    await at(shelf).waitFor({state:'detached'});
    const landscape = at('[data-scene=meridian]');
    if (io.phase === 'final') {
      // The vertical title margin is desktop-only. Both formats print the
      // signature on the journal button itself; check the visible text there.
      const visibleName = landscape.locator('[data-inner-open=journal] small').filter({hasText:title});
      await visibleName.waitFor({state:'visible'});
      assert((await visibleName.innerText()).includes(prior.heart));
    }
    const signed = (await landscape.innerText()).includes(title);
    if (ending === 'guard') {
      await snap('inscription');
      if (io.phase === 'final') {
        // Access from the other door; closing the journal must not open a trial.
        await use('[data-inner-open=journal]');
        await at(journal).waitFor();
        assert.equal(await at(method).inputValue(),title);
        await use(closeBook);
        await at(journal).waitFor({state:'detached'});
        await at(shelf).waitFor({state:'detached'});
        assert.deepEqual(await side(),prior);
        step('direct-journal',{title,readOnly:true});
      }
      await use(at('[data-inner-open=map]').first());
      await at('[data-sheet="meridian:map"]').waitFor();
      const details = await at('[data-sheet="meridian:map"]').innerText();
      const echoed = details.includes(title) && details.includes(prior.heart);
      step('return-title',{panel:signed,map:echoed});
      if (io.phase === 'final') assert(signed && echoed,details);
      await use('[data-sheet="meridian:map"] .ink-close');
    }
    await use('.scene-back-btn');
    await at('.hub-mountain').waitFor();
    await page().reload();
    await at('.hub-mountain').waitFor();
    const fresh = await side();
    assert.deepEqual(fresh,prior);
    const core = await main();
    assert.equal(core.schemaVersion,21);
    assert(!JSON.stringify(core).includes(title));
    await use('[data-story=book]');
    const essay = at('.cs-essay');
    await essay.waitFor();
    const text = await essay.innerText();
    const expected = ending === 'guard' ? '改道守神七日' : '燃血强冲';
    assert(text.includes(title) && text.includes('陆青松') && text.includes(expected),text);
    assert(!text.includes(ending === 'guard' ? '燃血强冲' : '改道守神七日'));
    await essay.locator('p').filter({hasText:expected}).last().scrollIntoViewIfNeeded();
    await snap('annals-' + ending);
    await use('[data-book=tiandao]');
    const [download] = await Promise.all([page().waitForEvent('download'),use('[data-book=draft]')]);
    const bytes = await readFile(await download.path());
    const draft = JSON.parse(bytes);
    assert.equal(draft.meridian.length,ending === 'guard' ? 4 : 3);
    assert(draft.meridian.every(note => text.includes(note.text)));
    assert.equal(draft.meridian[0].name,title);
    assert(draft.meridian.some(note => note.text.includes(expected)));
    assert(!/owner|history|revision|seed/.test(JSON.stringify(draft.meridian)));
    assert.deepEqual(await side(),prior);
    step('export.' + ending,{name:title,reload:file(fresh),schema:core.schemaVersion,
      draft:hash(bytes),meridian:draft.meridian});
  }

  const beforeTrial = chunks();
  assert(beforeTrial.some(name => name.startsWith('MeridianPanel-')));
  assert(!beforeTrial.some(name => /^Meridian(Trial|Theatre|Journal)-/.test(name)));
  step('panel',{beforeTrial});
  await use('[data-inner-open=trials]');
  await at(shelf).waitFor();
  await snap('shelf');
  await wrongTurn();
  await turn(1);
  await nameMethod();
  await watch(1,'lend');
  await use(closeBook);
  await turn(2);
  const fork = await checkpoint();
  const atFork = await side();
  assert.equal(atFork.proofs.length,2);
  await turn(3);
  await watch(2,'guard');
  await use(closeBook);
  await turn(4);
  await turn(5);
  await watch(3,'stone');
  await use(closeBook);
  await turn(6);
  await use('[data-pulse-journal]');
  await at(journal).waitFor();
  assert.equal(await at('[data-meridian-proof][data-signed=true]').count(),6);
  for (const heart of ['炼体','生息']) {
    await use('[data-meridian-heart=' + heart + ']');
    assert.equal((await side()).heart,heart);
  }
  const afterTrial = chunks();
  for (const part of ['MeridianTrial','MeridianTheatre','MeridianJournal','InkAvgTheatre']) {
    assert(afterTrial.some(name => name.startsWith(part + '-') && name.endsWith('.js')),part);
  }
  step('six-proofs',{heart:(await side()).heart,afterTrial});
  await snap('journal');
  await journalLeaf();
  await replay();
  await use(closeBook);
  await publish('guard');

  await profile(fork,'reduce');
  assert.deepEqual(await side(),atFork);
  await enter();
  await use('[data-inner-open=trials]');
  await turn(3,true);
  await watch(2,'force');
  await use(closeBook);
  await publish('force');
}
