// Optional historical seam. Build a genuine unfinished v1 on the pinned base.
// Run only against the base production output, not the new app.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { run } from './driver.mjs';
import { bk, duel, enter, file, herb, market, old, pathOf, same } from './paths.mjs';

async function before(t) {
  const { by, size, out, ready, gone, use, read, shot, check } = t;
  await enter(t);
  check(!await by(bk('director')).count(), '确认为旧版界面');
  await shot('cabinet');
  const before = await read();
  await file(t, old, '鹭渡来书');
  await use(bk('read'), '拆信');
  await use('[data-story=answer][data-key=keep]', '留灯');
  await ready('[data-rite=seal]');
  await gone('[data-rite=seal]');
  const paused = await read();
  check(same(pathOf(paused, 'reed-ferry'), ['keep']) && herb(before) === herb(paused),
    '只走旧卷第一幕，不先发第二幕的药');
  await writeFile(join(out, size + '-old.json'), JSON.stringify(paused));
}

await run('base', [['old', {}, before], ['threshold', { prepared: true }, async t => {
  await market(t);
  await duel(t);
}]]);
