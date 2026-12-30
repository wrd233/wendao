// 把白名单内的实测证据一次性编进书页。无依赖时明确中断；--draft 仅供本地编排布局。
// 临时 bundle 必须在仓库根启动：相对路径以当前 checkout 为准，不依赖脚本临时位置。
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { wishWeight } from '../../../../src/engine/gachaEngine';
import { STAR_CALL_POOLS } from '../../../../src/data/starGuardians';
import { WISH_WEIGHT, TREASURE_BASE_WEIGHTS, TREASURE_DRAW_COST, EPIC_PITY, MYTHIC_PITY } from '../../../../src/data/gacha';
import { DAO_LADDER, DAO_ORDINALS } from '../../../../src/data/daoLadder';
const draft = process.argv.includes('--draft');
const docs = 'docs/design/14g4', own = 'scripts/research/14g4/w2-e';
function read(path: string) { return readFileSync(path, 'utf8'); }
const sources: Record<string, string> = {};
function get(path: string, optional = false) { const p = join(docs, path); if (!existsSync(p) && optional && draft)
    return null; const raw = read(p); sources[path] = createHash('sha256').update(raw).digest('hex'); return JSON.parse(raw); }
const entry = get('w1-a/entry-summary.json'), stars = get('w1-a/star-summary.json'), treasure = get('w1-a/treasure-summary.json', true);
const base = get('w1-b/summary.json'), proposal = get('w2-d/proposal.json', true), redraw = get('w2-c/summary.json', true);
const currency = get('w2-a/matrix.json', true), risks = get('w2-b/summary.json', true);
const methods = { call: ['w1-a/entry-summary.json · 首十及常驻愿单，只在测过的预算显示联合命中。', 'w1-a/star-summary.json · 三种池各 10,000 名义账号，不把目标阶与任意首张混称。', 'w1-a/treasure-summary.json · 法宝功法池；起始已见和未见的定轨资格不同。', 'w2-c/summary.json · 冻结、合法精简心愿与两套未上线提案使用共同标尺。', 'src/data/starGuardians.ts、src/engine/starGuardians/engine.ts、src/data/gacha.ts、src/engine/gachaEngine.ts'], dao: ['w1-b/summary.json、w1-b/days.csv · 7 条大道 × 4 类画像 × 7 阶，含自然、境界封顶、考官、最早合流。', 'w2-d/proposal.json · 候选使用相同日历与画像，单道专精是一道一个互斥存档，不是在同一个玩家身上重复计算时间。', 'src/data/daoLadder.ts、src/engine/daoMasteryEngine.ts、src/engine/daoLadderEngine.ts'], money: ['w2-a/matrix.json · 四时期同锚，不混计一次性里程碑、固定模拟场景和可持续收益。', '浮点报价来自数据源。货币不同，不用单位数量的大小衡量仓位是否危险。'], risk: ['w2-b/summary.json · 各条对应原始检查、反例与修复方向；“未复现”不等于系统全局无漏洞。'] };
type Row = {
    profile: string;
    dao: string;
    natural: (number | null)[];
    combined: (number | null)[];
    raw: (number | null)[];
    examOnly: (number | null)[];
};
const qs = ['p01', 'p10', 'p25', 'p50', 'p75', 'p90', 'p99', 'high1Mean', 'max'] as const;
function dist(s: Record<string, number>) { assert(s); return Object.fromEntries(qs.map(k => { assert(Number.isFinite(s[k]), 'missing ' + k); return [k, s[k]]; })); }
const pools = Object.entries(STAR_CALL_POOLS).map(([id, c]) => {
    const w = stars.pools[id].waitInUnitDraws;
    return { id, name: c.name, currency: c.currencyName, p: c.baseEliteRate + c.baseVenerableRate, k: c.pity, target: stars.pools[id].target, waits: Object.fromEntries(Object.entries(w).map(([key, item]) => [key, dist(item as Record<string, number>)])) };
});
const policies = Object.fromEntries(Object.entries(entry.policies).map(([k, o]) => [k, (o as {
        unconditionalSuccessFractions: Record<string, number>;
    }).unconditionalSuccessFractions]));
const daoNames = Object.fromEntries(Object.entries(DAO_LADDER).map(([k, v]) => [k, v.name])), budgets = ['gift', 'regular7', 'regular14', 'regular30', 'low7', 'low14', 'low30'];
const profiles = { low: '低频 · 每日 5 分钟', regular: '常规 · 每日 15 分钟', active: '活跃 · 每日 45 分钟', focus: '专精 · 单道 15 分钟' };
assert.equal(base.tiers.length, 28);
assert.equal(stars.n, 10000);
assert.equal(entry.n, 10000);
for (const profile of Object.keys(profiles))
    assert.deepEqual(base.tiers.filter((r: Row) => r.profile === profile).map((r: Row) => r.dao).sort(), Object.keys(daoNames).sort(), '画像缺道或重复: ' + profile);
const days = base.tiers.map((x: Row) => {
    const after = proposal?.rows.find((r: Row) => r.profile === x.profile && r.dao === x.dao);
    if (proposal) {
        assert.deepEqual(after.before.natural, x.natural, '候选/基线自然口径不同: ' + x.dao);
        assert.deepEqual(after.before.combined, x.combined, '候选/基线合流口径不同: ' + x.dao);
    }
    const metrics = { natural: x.natural, combined: x.combined, raw: x.raw, exam: x.examOnly, middleNatural: after?.middle.natural ?? null, middleCombined: after?.middle.combined ?? null, afterNatural: after?.after.natural ?? null, afterCombined: after?.after.combined ?? null };
    for (const a of Object.values(metrics))
        if (a !== null) {
            assert.equal(a.length, 7);
            assert(a.every((v: number | null) => v === null || Number.isFinite(v) && v >= 1));
        }
    return { profile: x.profile, dao: x.dao, metrics };
});
const stages = currency?.stages ?? [], rows = currency?.rows ?? [], findings = risks?.findings ?? [];
if (currency) {
    assert(stages.length === 4 && rows.length >= 15, '币表不完整');
    assert.equal(new Set(rows.map((x: {
        id: string;
    }) => x.id)).size, rows.length);
    for (const r of rows) {
        assert.equal(r.cells.length, 4);
        for (const c of r.cells) {
            assert(c.rate === null || Number.isFinite(c.rate) && c.rate >= 0);
            assert(c.health && c.healthReason, '币格缺吸收分类');
            if (!(c.rate > 0))
                assert.equal(c.hoursPerUnit, null);
        }
    }
}
if (risks) {
    assert(findings.length >= 4 && findings.every((r: {
        id: string;
        title: string;
        evidence: string[];
    }) => r.id && r.title && r.evidence.length));
    assert.equal(new Set(findings.map((r: {
        category: string;
    }) => r.category)).size, 4);
}
if (redraw) {
    assert.equal(redraw.n, 10000);
    assert.deepEqual(redraw.cases.map((r: {
        id: string;
    }) => r.id).sort(), ['A', 'B', 'default', 'smart']);
    for (const r of redraw.cases) {
        assert(r.name && r.params);
        for (const k of ['firstTarget', 'firstPair', 'r3', 'r5', 'r8', 'r11'])
            dist(r.quantiles[k]);
        for (const k of budgets)
            assert(r.calendar[k], r.id + '缺' + k);
    }
}
const swordWeight = wishWeight('sword', 'sword');
assert.equal(wishWeight('sword', null), 1);
assert.equal(swordWeight, WISH_WEIGHT);
if (treasure) { assert.equal(treasure.source.wish, swordWeight); assert.deepEqual(treasure.fixture.limits, { epic: EPIC_PITY, mythic: MYTHIC_PITY }); }
const tar = treasure ? { expected: treasure.expectedPer100, dist: dist(treasure.accountDistribution.firstMythic), limit: treasure.fixture.limits, wish: treasure.swordShareFirst10, boundary: treasure.atMythicBoundary, source: { weight: swordWeight, weights: TREASURE_BASE_WEIGHTS, price: TREASURE_DRAW_COST, epicPity: EPIC_PITY, mythicPity: MYTHIC_PITY } } : null;
const srcTree = execFileSync('git', ['rev-parse', 'HEAD:src'], { encoding: 'utf8' }).trim();
assert.match(srcTree, /^[0-9a-f]{40}$/);
const data = { srcTree, sources, base: '14891402409462bacffde61cc5507634e59dd128', n: entry.n, calibration: entry.seed, pools, policies, tar, redraw, methods, days, profiles, daoNames, daoTiers: DAO_ORDINALS, limitDays: base.parameters.maxDays, stages, rows, findings };
const payload = JSON.stringify(data).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
const js = read(join(own, 'client.js'));
assert(!/<\/script/i.test(js));
const page = read(join(own, 'template.html')).replace('__PAYLOAD__', () => payload).replace('__SCRIPT__', () => js);
assert(!page.includes('__PAYLOAD__') && !page.includes('__SCRIPT__'));
process.stdout.write(page);
