import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export const bk = k => '[data-book="' + k + '"]';
export const volume = (id, band) => bk('volume') + '[data-volume="' + id + '"]' + (band ? '[data-band="' + band + '"]' : '');
export const book = '[data-story="book"]';
export const saved = (s, id) => s.tiandao?.volumes?.find(v => v.pack.id === id);
export const pathOf = (s, id) => saved(s, id)?.path.map(d => d.id);
export const herb = s => s.herbs.green_spirit_grass ?? 0;
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const old = await readFile(new URL('../../V8-04/samples/reed-letter.json', import.meta.url));
export const guest = await readFile(new URL('./inkstone.json', import.meta.url));
export const oath = await readFile(new URL('./oath.json', import.meta.url));

export async function enter(t, keyboard = false) {
  await t.use(book, '长生录', keyboard ? 'Enter' : '');
  await t.use(bk('tiandao'), '天机阁', keyboard ? 'Enter' : '');
  await t.ready(bk('draft'));
}
export async function file(t, bytes, name) {
  const [chooser] = await Promise.all([t.page.waitForEvent('filechooser'), t.use(bk('import'), '选入 ' + name)]);
  await chooser.setFiles({ name: name + '.json', mimeType: 'application/json', buffer: bytes });
}

// Clipboard limited to the headless browser and this ephemeral localhost origin.
export async function clipboard(t) {
  await t.page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: t.origin });
}
export async function pasteInto(t, sel, bytes) {
  const text = bytes.toString('utf8');
  await t.use(sel, '在空白处粘贴');
  await t.page.evaluate(value => navigator.clipboard.writeText(value), text);
  const event = await t.by(sel).evaluateHandle(e => {
    const seen = [];
    e.addEventListener('paste', p => seen.push(p.isTrusted), { once: true });
    return seen;
  });
  await t.page.keyboard.press('ControlOrMeta+v');
  assert.deepEqual(await event.jsonValue(), [true]);
  t.check((await t.by(sel).inputValue()).replaceAll('\r\n','\n') === text, '剪贴板真实 paste 事件及输入全文', bytes.length);
}

// No win is recorded until the real production DuelStage has finished.
export async function duel(t) {
  const { page, by, use, ready, read, shot, check } = t;
  check(!(await read()).lifeDefeatedMasters.includes('lu_qingsong'), '本世从未胜陆青松');
  await use('[data-hub-entry=gates]', '游历山门');
  await use('button[title^="论道台"]', '论道台');
  await ready('[data-guide=arena-ladder]');
  check((await by('.arena-roster-row[aria-current=true]').innerText()).includes('陆青松'), '本次应战者陆青松');
  await use('[data-guide=arena-ladder]', '登台论道');
  await ready('.duel-stage-root canvas');
  await shot('fight', 80);
  await by('.duel-result-card').waitFor({ timeout: 45_000 });
  await ready('.duel-result-card.is-victory');
  await ready('dialog[data-sheet="shell:curated"]');
  await use(page.getByRole('button', { name: '暂缓择取' }), '暂缓择取');
  await t.gone('dialog[open]');
  const text = await shot('victory');
  const won = await read();
  check(text.includes('陆青松') && await by('.duel-result-card.is-victory').isVisible() &&
    won.lifeDefeatedMasters.includes('lu_qingsong'), '原生论道战胜陆青松，胜绩已写入', won.lifeDefeatedMasters);
  await use(page.getByRole('button', { name: '返回论道榜' }), '返回论道榜');
  await use('.scene-back-btn', '归山');
  await ready(book);
}

// Derive two new facts through live V8-04B controls, not through the fixture.
export async function market(t, checkHalf) {
  const { use, ready, gone, read, shot, check } = t;
  const before = await read();
  check(!before.bazaar.ghost && !before.bazaar.gathering, '未结鬼市之怨，也无青眼');
  await use('[data-hub-entry=gates]', '游历山门');
  await use('button[title^="万宝仙坊"]', '万宝仙坊');
  await use('[data-market-tab=night]', '夜渡鬼市');
  await gone('[data-night=opening]');
  await use('[data-night-lot="3"]', '竞宝');
  await use('[data-night=inspect]', '辨看');
  await use('[data-night=pressure]', '威压截拍');
  await use('[data-night=confirm]', '确认截拍');
  await ready('[data-night=reveal]');
  const held = await read();
  const g = held.bazaar.ghost;
  check(g.grudges.length === 1 && g.deals[3].inspected && g.deals[3].receipt.method === 'pressure',
    '鬼市辨宝并真实结怨', [g.grudges.length, g.deals[3].receipt.method]);
  await shot('grudge', 720);
  await use('[data-night=close]', '收起宝物');
  if (checkHalf) {
    await use('.scene-back-btn', '先回山');
    await checkHalf();
    await use('[data-hub-entry=gates]', '再下山');
    await use('button[title^="万宝仙坊"]', '回到万宝仙坊');
  }
  await use('[data-market-tab=gathering]', '雅集');
  await use('[data-merchant="0"]', '北岸采药翁');
  await use('[data-offer=green]', '易青灵草');
  const grass = herb(await read());
  await use('[data-gathering=trade]', '换取图纸');
  await ready('[data-gathering=receipt]');
  const traded = await read();
  check(traded.bazaar.gathering.favor.herbalist === 1 && grass - herb(traded) === 24,
    '实付青灵草得采药翁青眼', [grass - herb(traded), traded.bazaar.gathering.favor.herbalist]);
  await shot('favor');
  await use('.scene-back-btn', '归山');
  await ready(book);
}
