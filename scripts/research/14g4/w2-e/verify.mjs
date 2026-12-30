// Regression by clicks and DOM inputs; never imports a private game store.
// With --browser, an actual offline file:// page is tested too; absence of Chromium fails loudly.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { JSDOM, VirtualConsole } from 'jsdom';
const args = process.argv.slice(2), file = args.find(x => !x.startsWith('--')) ?? 'docs/design/14g4/wendao-ecosystem-sandbox.html', draft = args.includes('--draft');
const html = fs.readFileSync(file, 'utf8'), src = html.match(/<script>([\s\S]*?)<\/script>/gi);
assert.equal(src?.length, 1);
new vm.Script(src[0].slice(8, -9), { filename: 'sandbox-inline.js' });
const errors = [], blocked = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => errors.push(String(e)));
const dom = new JSDOM(html, { url: pathToFileURL(path.resolve(file)).href, runScripts: 'dangerously', virtualConsole: vc, beforeParse(w) { for (const id of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'])
        w[id] = function () { blocked.push(id); throw new Error('unexpected network ' + id); }; } });
const { window: w } = dom, d = w.document, $ = id => d.getElementById(id), txt = id => $(id).textContent, srcData = JSON.parse(txt('evidence'));
const log = [], ok = (name, v) => { assert(v, name); log.push(name); }, eq = (name, a, b) => { assert.deepEqual(a, b, name); log.push(name); };
function set(id, v) { const el = $(id); el.value = String(v); el.dispatchEvent(new w.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); }
const percent = x => (100 * x).toFixed(2) + '%', visibleSection = () => [...d.querySelectorAll('[role=tabpanel]')].filter(e => !e.hidden).map(e => e.id);
for (const [name, hash] of Object.entries(srcData.sources)) {
    const got = createHash('sha256').update(fs.readFileSync(path.join('docs/design/14g4', name))).digest('hex');
    eq('源数据指纹 ' + name, got, hash);
}
eq('页面启动无脚本错误', errors, []);
eq('只有内联资源', d.querySelectorAll('script[src],link[href],img[src],iframe,object,embed,source[src],video[src],audio[src],form[action]').length, 0);
ok('禁止页面联网', d.querySelector('meta[http-equiv="Content-Security-Policy"]').content.includes("connect-src 'none'"));
eq('仅首卷初显', visibleSection(), ['p-call']);
ok('初始可读结果', txt('odds').includes('%'));
set('spend', 0);
ok('零抽为零', txt('odds').includes('0.00%'));
const pool = srcData.pools[0];
set('miss', pool.k - 1);
set('spend', 1);
ok('硬保底前一抽的条件结果', txt('odds').includes('100.00%'));
set('miss', pool.k);
ok('超限空抽拒绝', !!$('odds').querySelector('.error'));
set('miss', 0);
set('spend', -1);
ok('负抽数拒绝', !!$('odds').querySelector('.error'));
set('spend', '');
ok('空输入不作零', !!$('odds').querySelector('.error'));
set('spend', 1);
set('ownCap', 1);
ok('只在自设口径显示提前保底', txt('altered').includes('100.00%') && !txt('odds').includes('100.00%'));
set('ownCap', 0);
ok('无效自设被拒', txt('altered').includes('请输入'));
set('wish', 'onlyMarkedThin');
set('wishN', 10);
ok('精简心愿的指定本体实测', txt('wishResult').includes(percent(srcData.policies.onlyMarkedThin['10_target'])));
set('wish', 'pairedThin');
set('wishN', 30);
ok('固定预算两人联合概率非独立近似', txt('wishResult').includes(percent(srcData.policies.pairedThin['30_pair'])));
set('wish', 'savedFactionTickets');
set('wishN', 50);
ok('阵营帖不跨商店币种', txt('wishResult').includes(percent(srcData.policies.savedFactionTickets['50_target'])) && txt('wishResult').includes('不会抽出另一阵营'));
set('pool', 'venerable');
set('goal', 'firstTarget');
ok('不同池不同货币', txt('waits').includes(srcData.pools.find(p => p.id === 'venerable').currency));
set('pool', 'standard');
if (srcData.redraw) {
    const st = srcData.redraw.cases;
    ok('候选长期扩张另查改发普通大能的分母，不只报提速', txt('redesign').includes(percent(st.find(c => c.id === 'B').pity.targetForcedPerElite)));
    for (const c of st)
        ok('候选或对照可辨 ' + c.id, txt('redesign').includes(c.name));
    set('compare', 'firstPair');
    set('cmpWindow', 'low14');
    const row = [...$('redesign').querySelectorAll('table')].at(-1).tBodies[0].rows;
    eq('候选口径行数', row.length, st.length);
    st.forEach((c, i) => eq('低频14天二人同行 ' + c.id, row[i].cells[3].textContent, percent(c.calendar.low14.pairReady)));
    const bt = srcData.redraw.trial.rows.at(-1);
    set('trialStage', bt.stage);
    eq('同敌实阵结果数，失败保留，不把预测当胜局', $('trial').querySelectorAll('tbody tr').length, 3);
}
else
    ok('仅允许草稿缺候选', draft);
if (srcData.tar)
    ok('珍宝与护道同令不能双花', txt('treasure').includes('不能既') && txt('treasure').includes('首次神话'));
else
    ok('仅允许草稿缺珍宝', draft);
$('t-call').focus();
$('t-call').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
eq('键盘向右到七道', d.activeElement.id, 't-dao');
eq('切卷不透叠', visibleSection(), ['p-dao']);
set('profile', 'low');
set('tier', 7);
set('daoMetric', 'raw');
eq('七道各一条且有文字', d.querySelectorAll('#chart .bar-wrap').length, 7);
const empties = srcData.days.filter(x => x.profile === 'low' && x.metrics.raw[6] === null).length;
eq('截尾不冒充零日', d.querySelectorAll('#chart .bar-val').length && [...d.querySelectorAll('#chart .bar-val')].filter(x => x.textContent === '未达').length, empties);
ok('含真实未达负例', empties > 0);
set('pickDao', 'market_tycoon');
eq('同道四种画像', d.querySelectorAll('#profiles tbody tr').length, 4);
if (srcData.days.every(x => x.metrics.afterCombined)) {
    set('daoMetric', 'afterCombined');
    set('profile', 'focus');
    set('tier', 5);
    const t = srcData.days.find(x => x.profile === 'focus' && x.dao === 'market_tycoon').metrics.afterCombined[4], v = [...d.querySelectorAll('#chart .bar-wrap')].find(e => e.textContent.includes(srcData.daoNames.market_tycoon));
    ok('候选七道实数来自同一重跑', t === null ? v.textContent.includes('未达') : v.textContent.replaceAll(',', '').includes(String(t) + ' 天'));
}
else
    ok('仅允许草稿缺候选七道', draft);
$('t-money').click();
eq('点开百货时价', visibleSection(), ['p-money']);
if (srcData.rows.length) {
    const count = srcData.rows.length;
    ok('至少15种 × 四期', count >= 15 && srcData.stages.length === 4);
    eq('矩阵无缺行', d.querySelectorAll('#heat tbody tr').length, count);
    const r = srcData.rows.find(x => x.cells[0].rate > 0);
    set('currency', r.id);
    set('stage', 0);
    set('amount', r.cells[0].rate);
    ok('一小时原币不换成另一种币', txt('quote').includes('1 小时'));
    const offer = srcData.rows.flatMap(r => r.cells.map((c, i) => ({ r, c, i }))).find(t => t.c.bill && t.c.bill.consumerOpen !== false);
    if (offer) {
        set('currency', offer.r.id);
        set('stage', offer.i);
        $('bill').click();
        eq('按已实测用途准确填量', numVal('amount'), offer.c.bill.cost);
    }
    const closed = srcData.rows.flatMap(r=>r.cells.map((c,i)=>({r,c,i}))).find(t=>t.c.bill?.consumerOpen===false);
    if(closed){set('currency', closed.r.id); set('stage', closed.i); ok('未开用途不能给可购按钮，即使已有存量', $('bill').hidden && txt('quote').includes('能攒，不等于能买'));}
    set('amount', -1);
    ok('负库存目标拒绝', !!$('quote').querySelector('.error'));
    const unknown = srcData.rows.map(r => [r, r.cells.findIndex(c => c.rate === null)]).find(([r, i]) => i >= 0);
    ok('有明确的未知小时来源', Boolean(unknown));
    set('currency', unknown[0].id);
    set('stage', unknown[1]);
    set('amount', 1);
    ok('无持续产率不能折价', txt('quote').includes('没有可换算的持续时价'));
    set('amount', 0);
    ok('需求为零，不假装开放', txt('quote').includes('0 小时'));
    set('filterMoney', '无此资源88C');
    ok('无匹配不展示伪行', txt('heat').includes('没有匹配') && !$('heat').querySelector('tbody'));
    set('filterMoney', '<img src=x onerror=alert(1)>');
    ok('搜索文案不会成为可执行标签', !$('heat').querySelector('img'));
    set('filterMoney', '');
    eq('清空还原四期热图', d.querySelectorAll('#heat tbody tr').length, count);
}
else
    ok('仅允许草稿缺矩阵', draft);
$('t-risk').click();
eq('仅险径可见', visibleSection(), ['p-risk']);
if (srcData.findings.length) {
    for (const item of srcData.findings) {
        set('riskType', item.category);
        set('riskStatus', item.status);
        set('riskWord', item.id);
        eq('逐条查验结果与类别 ' + item.id, $('risks').querySelectorAll('details').length, 1);
        ok('该条的证据而非标题复述 ' + item.id, txt('risks').includes(item.signal) && txt('risks').includes(item.evidence[0]));
    }
    set('riskStatus', 'all');
    const x = srcData.findings.find(y => y.severity === 'P0') ?? srcData.findings[0];
    set('riskType', x.category);
    set('riskWord', x.id);
    const detail = $('risks').querySelector('details');
    ok('风险分类与编号联合定位', detail?.textContent.includes(x.title));
    detail.querySelector('summary').click();
    ok('展开实证与反例而非只看标题', detail.open && detail.textContent.includes(x.signal) && detail.textContent.includes(x.evidence[0]));
    set('riskWord', '这不是发现89TT');
    ok('不存在风险不伪匹配', txt('riskCount').includes('0 条'));
    set('riskWord', '');
    set('riskType', 'all');
    set('riskStatus', '守住');
    eq('守住的反例与已命中风险分开', d.querySelectorAll('#risks details').length, srcData.findings.filter(x => x.status === '守住').length);
    set('riskStatus', 'all');
    eq('风险清单无漏项', d.querySelectorAll('#risks details').length, srcData.findings.length);
}
else
    ok('仅允许草稿缺红队', draft);
$('t-risk').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
eq('键盘回卷首', d.activeElement.id, 't-call');
eq('先前预算保留', numVal('spend'), 1);
function numVal(id) { return Number($(id).value); }
eq('运行与操作全程无脚本错误', errors, []);
eq('DOM 交互不调用网络', blocked, []);
dom.window.close();
const receipt = { mode: draft ? 'draft' : 'final', dom: { count: log.length, checks: log }, chromium: null };
if (args.includes('--browser')) {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN || undefined, headless: true, args: ['--disable-background-networking', '--disable-gpu'] });
    try {
        const rows = [];
        for (const [width, height] of [[1280, 800], [390, 844]]) {
            const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: width < 500, offline: true, reducedMotion: 'reduce', acceptDownloads: false });
            const p = await ctx.newPage(), requests = [], exceptions = [], checks = [];
            p.on('request', r => requests.push(r.url()));
            p.on('pageerror', e => exceptions.push(String(e)));
            await p.goto(pathToFileURL(path.resolve(file)).href);
            await p.locator('#odds strong').waitFor();
            for (const name of ['call', 'dao', 'money', 'risk']) {
                await p.locator('#t-' + name).click();
                assert(await p.locator('#p-' + name).isVisible());
                assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '横向滚动 ' + name);
                checks.push('noOverflow:' + name);
                for (const el of await p.locator('#p-' + name + ' select').all()) {
                    if (!await el.isVisible())
                        continue;
                    await el.scrollIntoViewIfNeeded();
                    const b = await el.boundingBox();
                    if (b) {
                        const hit = await el.evaluate(x => { const r = x.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return x === hit || x.contains(hit); });
                        assert(hit, 'central control obstructed');
                        checks.push('hit:' + await el.getAttribute('id'));
                    }
                }
                if (name === 'call') {
                    await p.selectOption('#wish', 'pairedThin');
                    await p.selectOption('#wishN', '30');
                    assert((await p.textContent('#wishResult')).includes(percent(srcData.policies.pairedThin['30_pair'])));
                    await p.fill('#spend', '-1');
                    assert(await p.locator('#odds .error').isVisible());
                    await p.fill('#spend', '10');
                }
                if (name === 'dao') {
                    await p.selectOption('#profile', 'low');
                    await p.selectOption('#tier', '7');
                    await p.selectOption('#daoMetric', 'raw');
                    assert.equal(await p.locator('#chart .bar-wrap').count(), 7);
                }
                if (name === 'money' && srcData.rows.length) {
                    await p.fill('#filterMoney', '无此资源88C');
                    assert((await p.textContent('#heat')).includes('没有匹配'));
                    await p.fill('#filterMoney', '');
                }
                if (name === 'risk' && srcData.findings.length) {
                    const summary = p.locator('#risks summary').first();
                    await summary.click();
                    assert(await p.locator('#risks details[open]').count());
                    await p.fill('#riskWord', '无此风险88C');
                    assert((await p.textContent('#riskCount')).includes('0 条'));
                }
                if (process.env.W2E_SHOTS) {
                    if (name === 'risk') {
                        await p.fill('#riskWord', '');
                        await p.locator('#risks summary').first().click();
                    }
                    await p.locator('#p-' + name + ' .entry').evaluate(e => e.scrollIntoView({ block: 'start' }));
                    fs.mkdirSync(process.env.W2E_SHOTS, { recursive: true });
                    await p.screenshot({ path: path.join(process.env.W2E_SHOTS, width + '-' + name + '.png') });
                }
            }
            await p.locator('#t-risk').focus();
            await p.keyboard.press('Home');
            assert.equal(await p.locator(':focus').getAttribute('id'), 't-call');
            assert.equal(exceptions.length, 0);
            const remote = requests.filter(u => !u.startsWith('file:'));
            assert.equal(remote.length, 0);
            rows.push({ width, height, checks: checks.length, externalRequests: remote.length, pageErrors: exceptions.length });
            await ctx.close();
        }
        receipt.chromium = { version: browser.version(), routes: rows };
    }
    finally {
        await browser.close();
    }
}
console.log(JSON.stringify(receipt, null, 2));
