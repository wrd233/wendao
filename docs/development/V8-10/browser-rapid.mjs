import assert from 'node:assert/strict';

// CDP drives Chromium's touch pipeline. Never synthesize DOM events, retry a
// missing tap or insert a cooldown between releasing the card and tapping end.
async function point(el) {
  return el.evaluate(n => {
    const r = n.getBoundingClientRect();
    const x = r.x + r.width/2, y = r.y + r.height/2;
    if (!n.contains(document.elementFromPoint(x,y))) throw Error('control intercepted: '+n.getAttribute('aria-label'));
    return {x,y};
  });
}

export async function pressure({p, cdp, info, at, use, side, sword, snap, step, baseline}) {
  await use(sword('open-trial'));
  const rows = [];
  await p.evaluate(() => {
    window.contactTrace = [];
    for (const type of ['pointerdown','pointerup','pointercancel','click']) {
      addEventListener(type, e => {
        const b = e.target.closest('button');
        const name = b?.dataset.cardId ?? b?.dataset.swordAction;
        if (name) window.contactTrace.push([name,type,Math.round(e.timeStamp*10)/10,e.isTrusted]);
      },true);
    }
  });
  for (let i=0;i<24;i++) {
    await use(sword('trial-5'));
    await use(sword('begin'));
    await at('[data-sword-battle]').waitFor();
    const guard = at('[data-card-id=guard]').first();
    const end = at('[data-sword-action=end]');
    const from = await point(guard);
    const to = await point(end);
    const {battle,actions} = (await side()).active;
    assert.deepEqual([battle.turn,actions.length],[1,0]);
    const send = (type, pt) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints:pt ? [{...pt, id:3, radiusX:3, radiusY:3}] : [],
    });
    await p.evaluate(()=>{ window.contactTrace.length=0; });
    await send('touchStart', from);
    const moves = i%4+1;
    for (let n=1;n<=moves;n++) await send('touchMove',{x:from.x+1,y:from.y-(95+n*10)*n/moves});
    await send('touchEnd');
    await send('touchStart',to);
    await send('touchEnd');
    info.interactions+=2;
    // Only observe after both physical gestures have finished.
    await p.waitForTimeout(110);
    const trace = await p.evaluate(()=>window.contactTrace);
    const post = (await side()).active;
    const events = trace.map(([id,evt])=>id+':'+evt);
    const t = (id,evt) => trace.find(r=>r[0]===id && r[1]===evt)?.[2];
    const acts = post?.actions.map(a=>a.type);
    const good = post?.battle.turn===2 && post.battle.stats.plays===1 && acts.join(',')==='play,end';
    const gapMs = Math.round((t('end','pointerdown')-t('guard','pointerup'))*10)/10;
    const row = {attempt:i+1,moves,gapMs,click:events.includes('end:click'),good,turn:post?.battle.turn,acts};
    if (!i || !good || !row.click) row.trace = trace;
    rows.push(row);
    assert(trace.every(r=>r[3]),'untrusted event');
    if (!i) await snap('swift');
    if (!good) console.log('lost',row);
    if (i===23) break;
    await use('.wj-leave');
    await use(sword('open-trial'));
    await use(sword('abandon'));
    await use(sword('abandon'));
  }
  info.rapid = rows;
  step('rapid', {total:rows.length, applied:rows.filter(r=>r.good).length, nativeClicks:rows.filter(r=>r.click).length});
  if (!baseline) {
    assert(rows.every(r=>r.good && Number.isFinite(r.gapMs) && r.gapMs>=0), 'swipe→end lost or doubled');
  }
}
