'use strict';
(() => {
    const data = JSON.parse(document.getElementById('evidence').textContent);
    const $ = id => document.getElementById(id);
    const esc = t => String(t ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    const fmt = n => typeof n === 'number' && Number.isFinite(n) ? new Intl.NumberFormat('zh-CN', { maximumFractionDigits: Math.abs(n) > 1e6 ? 0 : 5 }).format(n) : '未测';
    const pc = n => typeof n === 'number' && Number.isFinite(n) ? (100 * n).toFixed(2) + '%' : '未测';
    const panelIds = ['call', 'dao', 'money', 'risk'];
    const textObj = v => Array.isArray(v) ? v.map(textObj).join('；') : v !== null && typeof v === 'object' ? Object.values(v).filter(z => z !== null).map(textObj).join('；') : v === null || v === undefined ? '' : String(v);
    const num = id => { const v = $(id).value.trim(); return v === '' ? NaN : Number(v); };
    const hr = (x) => Math.abs(x) > 0 && Math.abs(x) < .00001 ? x.toExponential(2) : fmt(x);
    const need = '<p class="hint">此项研究数据尚未生成。这里不以零替代未知。</p>';
    const write = (id, html) => { $(id).innerHTML = html; };
    function opts(id, list, initial) { const selected = initial ?? $(id).value; $(id).replaceChildren(...list.map(([val, title]) => { const o = document.createElement('option'); o.value = val; o.textContent = title; return o; })); if (list.some(([val]) => String(val) === String(selected)))
        $(id).value = selected; }
    function on(ids, evt, fn) { for (const id of ids)
        $(id).addEventListener(evt, fn); }
    const table = (caption, heads, rows, small = false) => '<div class="scroll' + (small ? ' narrow' : '') + '" tabindex="0" role="region" aria-label="' + esc(caption) + '"><table><caption>' + esc(caption) + '</caption><thead><tr>' + heads.map(x => '<th scope="col">' + esc(x) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(cols => '<tr>' + cols.map((x, i) => i === 0 ? '<th scope="row">' + x + '</th>' : '<td>' + x + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
    function references(id, items) { $(id).replaceChildren(...items.map(s => { const li = document.createElement('li'); li.textContent = s; return li; })); }
    function selectTab(id, focus = false) { if (!panelIds.includes(id))
        return; for (const key of panelIds) {
        const yes = key === id, t = $('t-' + key);
        $('p-' + key).hidden = !yes;
        t.setAttribute('aria-selected', String(yes));
        t.tabIndex = yes ? 0 : -1;
    } if (focus)
        $('t-' + id).focus(); }
    panelIds.forEach((id, i) => { const t = $('t-' + id); t.addEventListener('click', () => selectTab(id)); t.addEventListener('keydown', e => { const to = e.key === 'ArrowRight' ? (i + 1) % 4 : e.key === 'ArrowLeft' ? (i + 3) % 4 : e.key === 'Home' ? 0 : e.key === 'End' ? 3 : null; if (to !== null) {
        e.preventDefault();
        selectTab(panelIds[to], true);
    } }); });
    // Quantiles are never interpolated: only rows from the underlying fixed simulation.
    const qfields = ['p10', 'p25', 'p50', 'p75', 'p90', 'p99', 'high1Mean'];
    const qheads = ['P10', 'P25', 'P50', 'P75', 'P90', 'P99', '最黑 1% 均值'];
    const qrow = q => qfields.map(k => esc(fmt(q?.[k])));
    const labelGoal = { firstTarget: '指定本体', firstPair: '目标两人齐备', firstGuardian: '任一角色', r3: '三阶所需', r5: '五阶所需', r8: '八阶所需', r11: '满阶所需', r3WithExchange: '三阶 · 同时动用溢出碎玉', r5WithExchange: '五阶 · 同时动用溢出碎玉', r8WithExchange: '八阶 · 同时动用溢出碎玉', r11WithExchange: '满阶 · 同时动用溢出碎玉' };
    const pools = () => data.pools.find(p => p.id === $('pool').value);
    const goals = () => { opts('goal', Object.keys(pools().waits).map(k => [k, labelGoal[k] ?? k])); waits(); };
    function waits() {
        const p = pools(), key = $('goal').value, q = p.waits[key];
        const person = p.target === 'bo_qing' ? '薄青' : p.target === 'xing_su' ? '星宿仙尊' : p.target;
        write('waits', '<p>取自<strong>' + esc(p.name) + '</strong>，目标 ' + esc(person) + '。投入只按' + esc(p.currency) + '计。两人目标另含陆畏因；下列是同条件等待数，不以当前填入的空抽改写。</p>' + table('10,000 个账号从零起步 · 单位：' + p.currency, ['目标', ...qheads], [[esc(labelGoal[key]), ...qrow(q)]]));
    }
    function odds() {
        const p = pools(), m = num('miss'), n = num('spend');
        $('miss').max = p.k - 1;
        if (!Number.isInteger(m) || m < 0 || m >= p.k || !Number.isInteger(n) || n < 0 || n > 5000) {
            write('odds', '<span class="error">请填 0 至 ' + (p.k - 1) + ' 的整数空抽，以及 0 至 5,000 的整数预算。不会替你截取输入。</span>');
            return;
        }
        const left = p.k - m, prob = n >= left ? 1 : -Math.expm1(n * Math.log1p(-p.p));
        write('odds', '<strong class="big">' + pc(prob) + '</strong><p>未来 ' + fmt(n) + ' 抽中，至少出现一位。当前距硬保底还有 ' + fmt(left) + ' 抽；非保底单抽来人 ' + pc(p.p) + '。</p><p class="hint">公式：未触及上限时为 1 − (1 − 单抽率) 的 ' + fmt(n) + ' 次幂；触及时为 100%。这里不是指定角色的出率。</p>');
    }
    const policies = { default: '常驻 · 默认八人', oneInShadow: '常驻 · 影宗仅标薄青', onlyMarkedThin: '常驻 · 全愿单只标薄青', pairedThin: '常驻 · 只标薄青与陆畏因', savedFactionTickets: '影宗 · 留帖定向薄青' };
    function wishtab() { const id = $('wish').value, obj = data.policies[id]; const lengths = [...new Set(Object.keys(obj).map(k => Number(k.split('_')[0])))].sort((a, b) => a - b); opts('wishN', lengths.map(k => [String(k), k + (id === 'savedFactionTickets' ? ' 张阵营帖' : ' 枚请星令')])); wish(); }
    function wish() { const id = $('wish').value, obj = data.policies[id], n = $('wishN').value; write('wishResult', '<strong class="big">' + pc(obj[n + '_target']) + '</strong> 的账号拿到薄青。<p>任一人 ' + pc(obj[n + '_any']) + '，薄青与陆畏因同时拥有 ' + pc(obj[n + '_pair']) + '。</p><p class="hint">' + (id === 'savedFactionTickets' ? '影宗定向不会抽出另一阵营的陆畏因。只有已经存下该批星帖并解锁阵营池才适用。' : '这些是开局首批抽取，含首十发的新人机制；未中也计入分母。') + '</p>'); }
    function treasure() {
        const t = data.tar;
        if (!t) {
            write('treasure', need);
            return;
        }
        const charges = t.source.price;
        write('treasure', '<p>同一请星令不能既请人又寻宝。按冻结数据，寻宝每次 ' + fmt(charges.token) + ' 令或 ' + fmt(charges.stones) + ' 灵石；心愿改变流派权重（×' + fmt(t.source.weight) + '），不是指定法宝必出。初始权重按凡/珍/史诗/神话为 ' + Object.values(t.source.weights).map(fmt).join(' / ') + '。参照档高稀有 / 神话硬上限：' + fmt(t.limit.epic) + ' / ' + fmt(t.limit.mythic) + ' 抽。</p>' + table('首次神话物品 · 抽数', ['目标', ...qheads], [['取得任意神话', ...qrow(t.dist)]]) + '<p class="note">真实首 10 抽里，御剑占比从无心愿 ' + pc(t.wish.noWish) + ' 到设置流派 ' + pc(t.wish.withWish) + '。只比较流派，不是指定单件。已能定轨的物品在神话边界首次命中 ' + pc(t.boundary.hitShare) + '；此前未发现的目标不据此承诺。</p>');
    }
    function redesign() {
        const v = data.redraw;
        if (!v) {
            write('redesign', need);
            return;
        }
        const setting = $('compare').value;
        const period = $('cmpWindow')?.value ?? 'regular7';
        const bRule = v.cases.find(c => c.id === 'B'), forced = bRule.pity.targetForcedPerElite;
        const release = '<p class="note"><strong>不能只选最快那条。</strong>候选乙改写了 ' + pc(forced) + ' 的普通大能机会；以 W2-C 所提 10% 上限衡量，' + (forced > .1 ? '此项未通过，不能据此直接启用。' : '此项通过，其他长期门槛仍须独立验证。') + '</p>';
        const detail = v.cases.map(c => { const r = c.calendar[period]; return [esc(c.name), esc(fmt(r.draws?.p50)), esc(pc(r.targetReady)), esc(pc(r.pairReady)), esc(pc(r.rank3Ready)), esc(pc(r.rank11Ready))]; });
        write('redesign', table('相同起点 · 到达目标的抽数', ['路线', ...qheads], v.cases.map(c => [esc(c.name), ...qrow(c.quantiles[setting])])) + table('来源不同的保底 · 仅统计共同的前 300 抽', ['路线', '卡在硬保底 / 全部抽数', '硬保底 / 已出角色', '改发目标 / 全部抽数'], v.cases.map(c => [esc(c.name), esc(pc(c.pity.guardianHardShare)), esc(pc(c.pity.hardAmongGuardians)), esc(pc(c.pity.targetForcedShare))])) + '<p class="note">当前选中的目标是「' + esc(labelGoal[setting]) + '」。默认与精简心愿是现行；两套候选的概率改造不是线上事实。' + v.cases.filter(c => c.id === 'A' || c.id === 'B').map(c => esc(c.name) + '：' + esc(textObj(c.params?.label || c.params?.targetPolicy))).join('；') + '。</p>' + ('<p class="hint">取舍反例：只想让薄青在首十出现时，现行只标一人 ' + pc(data.policies.onlyMarkedThin['10_target']) + '；候选甲以两人齐备为目标，薄青首十 ' + pc(v.cases.find(c => c.id === 'A').calendar.gift.targetReady) + '。缩短组队不代表每个单人心愿也更快。</p>') + table('相同窗口的机会 · 日历与抽数不能互换', ['路线', '抽数中位', '目标到手', '两人齐备', '达到三阶', '达到满阶'], detail) + release);
    }
    function alternate() { const p = pools(), m = num('miss'), n = num('spend'), k = num('ownCap'); if (!Number.isInteger(k) || k < 1 || k > 500 || !Number.isInteger(m) || m < 0 || m >= p.k || m >= k || !Number.isInteger(n) || n < 0 || n > 5000) {
        $('altered').textContent = '请输入 1 至 500 的上限，且必须大于当前合法空抽；抽数预算也须有效。';
        return;
    } const val = n >= k - m ? 1 : -Math.expm1(n * Math.log1p(-p.p)); $('altered').textContent = '仅将上限改成 ' + k + ' 抽，其他不动：这 ' + n + ' 抽内至少来一位的概率为 ' + pc(val) + '。它既不是现行承诺，也不是下方两套候选中的指定卡出率。'; }
    function trial() { const r = data.redraw?.trial?.rows.find(x => String(x.stage) === $('trialStage').value); if (!r) {
        write('trial', need);
        return;
    } const rows = [['native', '现行换人'], ['A-rehearsal', '候选甲 · 无奖试演'], ['B-one-slot', '候选乙 · 单席共鸣']].map(([k, n]) => { const b = r.replay[k]; return [esc(n), esc(b.won ? '胜' : b.reason === 'timeout' ? '未胜 · 超时' : '未胜'), esc(fmt(b.ticks) + ' 刻'), esc(fmt(b.hp)), esc(fmt(b.enemyHp))]; }); write('trial', table('同一合成装备与对手 · 引擎实跑', ['路线', '结束', '战斗刻', '自身余血', '敌方余血'], rows) + '<p class="hint">同样的人物与敌人，只换试阵规则。投影不发奖励，也不把借来的阶位写成所有权；没翻盘就保留败局。</p>'); }
    function setupCalls() {
        opts('pool', data.pools.map(p => [p.id, p.name + ' · ' + p.currency]));
        opts('wish', Object.keys(data.policies).map(k => [k, policies[k] ?? k]));
        opts('compare', ['firstTarget', 'firstPair', 'r3', 'r5', 'r8', 'r11'].map(k => [k, labelGoal[k]]));
        const h = $('compare').parentNode.parentNode;
        const lab = document.createElement('label'), se = document.createElement('select');
        lab.className = 'ctl';
        lab.textContent = '另看预算窗口';
        se.id = 'cmpWindow';
        lab.append(se);
        h.append(lab);
        opts('cmpWindow', [['gift', '开局首十'], ['regular7', '常规第 7 天'], ['regular14', '常规第 14 天'], ['regular30', '常规第 30 天'], ['low7', '低频第 7 天'], ['low14', '低频第 14 天'], ['low30', '低频第 30 天']], 'regular7');
        opts('trialStage', (data.redraw?.trial?.rows ?? []).map(r => [String(r.stage), '第 ' + r.stage + ' 关']));
        trial();
        on(['trialStage'], 'change', trial);
        goals();
        odds();
        alternate();
        wishtab();
        treasure();
        redesign();
        on(['pool'], 'change', () => { goals(); odds(); alternate(); });
        on(['goal'], 'change', waits);
        on(['spend', 'miss'], 'input', () => { odds(); alternate(); });
        on(['ownCap'], 'input', alternate);
        on(['wish'], 'change', wishtab);
        on(['wishN'], 'change', wish);
        on(['compare', 'cmpWindow'], 'change', redesign);
    }
    const labels = { combined: '现行 · 最早合流', natural: '现行 · 自然（含境界封顶）', raw: '现行 · 仅看累积经验', exam: '现行 · 只走实证', middleNatural: '候选甲 · 只改门槛（自然）', middleCombined: '候选甲 · 只改门槛（合流）', afterNatural: '候选乙 · 自然（含境界封顶）', afterCombined: '候选乙 · 最早合流' };
    function dao() {
        const p = $('profile').value, m = $('daoMetric').value, k = +$('tier').value - 1, ds = $('pickDao').value;
        function pick(row) { return row.metrics[m]?.[k] ?? null; }
        const cohort = data.days.filter(x => x.profile === p), max = Math.max(1, ...cohort.map(x => pick(x) ?? 0));
        const units = v => v === null ? '未达' : fmt(v) + ' 天';
        write('chart', cohort.map(x => { const v = pick(x); return '<div class="bar-wrap"><span>' + esc(data.daoNames[x.dao]) + '</span><span class="bar" aria-hidden="true"><span class="fill" style="display:block;width:' + (v === null ? 0 : v / max * 100) + '%"></span></span><span class="bar-val">' + esc(units(v)) + '</span></div>'; }).join(''));
        $('chartNote').textContent = '第 ' + (k + 1) + ' 阶 · ' + labels[m] + ' · 各条由首日计；长条表示等得更久。';
        const share = data.days.filter(x => x.dao === ds);
        write('profiles', table(data.daoNames[ds] + ' · ' + (k + 1) + ' 阶', ['画像', '天数'], share.map(x => [esc(data.profiles[x.profile]), esc(units(pick(x)))]), true));
        $('daoCaveat').textContent = '观察上限 ' + fmt(data.limitDays) + ' 天。未达含样本期内未取得，不能推出永久不可达。专精是七个互斥的单道存档。自然口径包含境界门槛；最早合流允许已具备证据并过考；真实人手耗时未观测。';
    }
    function setupDao() { opts('profile', Object.entries(data.profiles), 'regular'); opts('tier', data.daoTiers.slice(1).map((name, i) => [String(i + 1), String(i + 1) + ' 阶 · ' + name]), '3'); opts('pickDao', Object.entries(data.daoNames), 'gear_soul'); opts('daoMetric', Object.entries(labels).filter(([k]) => (!k.startsWith('middle') && !k.startsWith('after')) || data.days.some(x => Array.isArray(x.metrics[k]))), 'combined'); dao(); on(['profile', 'tier', 'daoMetric', 'pickDao'], 'change', dao); }
    const health = { locked: '未开放', conditional: '条件产出', healthy: '仍可消化', watch: '留意库存', saturates: '终会饱和', isolated: '限局或隔离' };
    function stageName(x, i) { return (x.label ?? x.name ?? ['前期', '中期', '后期', '终局'][i]) + ' · ' + x.stage + ' 关'; }
    const bases = { '8h_rest_claim_dividend': '一次闭关 8 小时，回访领取可兑现收益；不把未开匣子当收入。', conditional_owned_veins_all_travel: '有已占灵脉且按既定游历岗位结算时。', conditional_clock: '只在本行所述开放条件及结算时钟成立。', '32h_return_overflow_not_regular': '32 小时后回访的溢出场景，不能当作每小时稳定收入。', 'event_only/no_reference': '仅事件所得、资格未到或缺稳定参照，不折算为固定时价。', conditional_repeat_12bars_2tickets_daily: '假定每天两令、持续打满 12 格；不把会话强度当常规。' };
    const billNames = { oneBreakthrough: '一次当前破境', fourBasicBrews2each: '四炉基础丹的用草', swordVaultFirst: '剑库首档', tenStandardCallsViaShop: '商店换十次常驻请星', tenCallReserve: '十抽准备量', oneRecruitBoard: '一次招募板', firstDustSink: '首档观星投入', firstExchangeTwoLotus: '首次兑换两株星莲' };
    function money() {
        if (!data.rows.length) {
            write('quote', need);
            write('heat', need);
            return;
        }
        const i = Number($('stage').value), r = data.rows.find(x => x.id === $('currency').value), c = r.cells[i], v = num('amount');
        const billOpen = Boolean(c.bill && c.bill.consumerOpen !== false);
        $('bill').hidden = !billOpen;
        $('bill').onclick = null;
        if (billOpen) {
            $('bill').textContent = '按「' + (billNames[c.bill.id] ?? '既有用途') + '」填入 ' + fmt(c.bill.cost) + ' ' + (r.unit ?? '');
            $('bill').onclick = () => { $('amount').value = String(c.bill.cost); money(); };
        }
        if (!Number.isFinite(v) || v < 0 || v > 1e15) {
            write('quote', '<span class="error">请输入 0 至 1,000,000,000,000,000 之间的有限数量。</span>');
        }
        else {
            const h = c.rate > 0 ? v / c.rate : null;
            const headline = v === 0 ? '0 小时' : h === null ? '没有可换算的持续时价' : hr(h) + ' 小时';
            write('quote', '<strong class="big">' + headline + '</strong><p>' + esc(r.name) + ' · ' + esc(stageName(data.stages[i], i)) + '，' + (c.rate === null ? '没有实测的固定小时来源' : '基准产入 ' + hr(c.rate) + ' / 时') + '。' + esc(bases[c.rateBasis] ?? '以该资源研究中注明的条件为准。') + '</p><p class="hint">来源：' + esc(textObj(r.source)) + '。去向：' + esc(textObj(r.sink)) + '。' + esc(textObj(c.healthReason)) + '</p><p class="hint">八小时参考取得 ' + (c.stock8h === null ? '无固定量' : fmt(c.stock8h) + ' ' + esc(r.unit ?? '')) + '；不是玩家的实际结存。</p>' + (c.bill?.consumerOpen===false ? '<p class="note"><strong>能攒，不等于能买。</strong>这一境还没开放「'+esc(billNames[c.bill.id]??'这项用途')+'」，不显示购买捷径。</p>' : ''));
        }
        const q = $('filterMoney').value.trim().toLowerCase(), rr = data.rows.filter(x => !q || [x.name, textObj(x.source), textObj(x.sink)].join(' ').toLowerCase().includes(q));
        write('heat', rr.length ? table(rr.length + ' 项资源 · 同行纵览四期，手机可在表内横向滑动', ['资源', ...data.stages.map(stageName)], rr.map(x => [esc(x.name), ...x.cells.map(z => '<span class="pill ' + esc(z.health) + '">' + esc(health[z.health] ?? z.health) + '</span><span class="mark">' + (z.rate === null ? '时价未定' : hr(z.rate) + ' /时') + '</span>')])) : '<p class="hint">没有匹配的资源。清空关键词再看全表。</p>');
    }
    function setupMoney() { opts('stage', data.stages.map((x, i) => [String(i), stageName(x, i)])); opts('currency', data.rows.map(x => [x.id, x.name])); money(); on(['stage', 'currency'], 'change', money); on(['amount', 'filterMoney'], 'input', money); }
    function risk() {
        const id = $('riskType').value, status = $('riskStatus').value, k = $('riskWord').value.trim().toLowerCase();
        const rows = data.findings.filter(x => (id === 'all' || id === x.category) && (status === 'all' || status === x.status) && (!k || [x.id, x.title, x.signal, x.verdict, x.fix].join(' ').toLowerCase().includes(k))).sort((a, b) => a.severity.localeCompare(b.severity) || a.id.localeCompare(b.id));
        $('riskCount').textContent = '共 ' + rows.length + ' 条。每条可展开看依据和止损办法。';
        write('risks', rows.length ? rows.map(x => '<details class="risk"><summary><span class="pill ' + (x.severity === 'P0' ? 'hot' : x.severity === 'P1' ? 'warn' : 'yes') + '">' + esc(x.status === '守住' ? '守住 · 负对照' : x.severity + ' · 命中') + '</span><strong>' + esc(x.title) + '</strong><span class="muted">' + esc(x.category) + '</span></summary><p><strong>' + esc(x.verdict) + '</strong>。' + esc(x.signal) + '</p><p>建议：' + esc(x.fix) + '</p><p class="ref">' + esc(textObj(x.evidence)) + '</p></details>').join('') : '<p class="hint">没有匹配项。清除搜索或换个类型。</p>');
    }
    function setupRisk() { opts('riskType', [['all', '全部类型'], ...Array.from(new Set(data.findings.map(x => x.category))).map(x => [x, x])]); risk(); on(['riskType', 'riskStatus'], 'change', risk); on(['riskWord'], 'input', risk); }
    setupCalls();
    setupDao();
    setupMoney();
    setupRisk();
    for (const id of panelIds) {
        references(id + 'Refs', [...data.methods[id], ...Object.entries(data.sources).filter(([k]) => ({ call: /w1-a|w2-c/, dao: /w1-b|w2-d/, money: /w2-a/, risk: /w2-b/ })[id].test(k)).map(([k, v]) => '输入指纹 ' + k + ' · SHA-256 ' + v)]);
    }
    $('footerTag').textContent = '研究基点 ' + data.base.slice(0, 12) + ' · 引擎树 ' + data.srcTree.slice(0, 8) + ' · 万次样本的分位，不是付费承诺';
})();
