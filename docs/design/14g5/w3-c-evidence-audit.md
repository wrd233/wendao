# W3-C｜能否据此拍板：跨证据独立核稿

**判定：足以选择“先做哪些观测/候选试演”，不足以放行 V15 真战或生产迁移。** 本审计不重新设计角色，不把项目顺利运行当作“流派已平衡”。从逐战 CSV/机器 JSON 独立分组，按下方 50 组断言（另逐文件验哈希）复算；所查上游采用 git 对象而不是现行分支的同名文件。

## 卡片逐行验票

|卡|机读核查（单位/负例）|竞品事实用于什么|两案有何真正取舍／影响归属|
|---|---|---|---|
|C1|[15人节点](data/w1-a-guardians.json)：105个具名节点（另15个G1平滑，不计）中29无专属、2仅标记，**不是31人无用**。同档武庸F606 Lv30：二窍3222t胜→三窍3600t超时。|罗万补能看先后手，不许类推本作“400点”。|先披露 vs 重新报价改变既有战果；数据/竞技场/预算各有主责。|
|C2|[F45](data/w1-a-guardians.json)同档30/30胜均61t、无首大；不代表一辈子都没用。上游14G4常驻默认双目标N=10000等待P50=145、P99=632抽，**非天数**。|狮子本来能续命，分开有无与时窗长度。|基础试演与养高专属昂贵门槛比较；要在战场和经济之间隔离。|
|C3|[逐局CSV](w1-d-battles.csv)846胜18败；按场、周种、架势、档位重分144个六队块，唯一可胜者为0；最速T1…T6计27/40/10/6/33/28，无速度并列。|绿沙罩讲落点，妮姬讲按不同目标留爆裂。|对照结果 vs 有死穴的六本作业；选择后仍须维护每套反例。|
|C4|[全量墙](data/w1-c-enemies.json)36/36均定力32、装甲系数0.65、第一圈168t。0.65不是所有最终伤害常数。**同域招牌相同，跨域不同。** 15名册→8个签名族，12个凡间定席各10次。|启程的可达格/遮挡，不借其数值曲线。|A低风险改预告，B保48槽改考试并承担旧墙重放；三客座不添三份首杀。|
|C5|[朱雀桥](data/w1-e-pillar-window.json)弱档托管3/3活满9000t且0柱0管；另一受控档3个种首断都是托管2898t/读柱3294t，差396t。换[W1-C的卒业档](data/w1-c-enemies.json)种7反是3180/3054t。**固定政策不是普通人/高手分层，样本不可合并。**|拦截、拆件、最终有效伤害是不同事实。|沿用碎管 vs 分答题/精通；不以“日常活满”冒认真身击杀或给两份奖励。|
|C6|[赛道证据](data/w2-d-tracks.json)：F29十六局0次斩化身、预置2票在0/12/24/48/72/168小时得2/3/4/6/6/6，不能把日票当自由补签。|活动改变阵容需求与目标，不复制日课。|整合现有入口 vs 加独立带奖榜。14G6只消费候选观测，不许既拿“角色上场”又当实绩发奖。|
|C7|[归一能量边界](w1-f-budget.json)同tick三次请求都只受理一次；65能/八窍→1棋、65能/九窍→2棋、64能/九窍→1棋。拒绝时点t2、1440皆0，非所有角色永远安全。|连控与献祭是动作模板，不代表永动合理。|各自冷却 vs 公享票据/恢复窗；要检查旧同UID/模式，不能把局部时序兑换永久攻。|
|C8|[鲲样本](w1-d-battles.csv)：T6乙、零窍G20→30时，seed17败→胜、42胜→败；[Q4留出](w1-d-q4.json)24局55次背刺预警0次可归属的主角红血伤。不证明突袭不会造成任何护盾/队友损失。|妮姬爆裂和“部位有效”分别计。|分期放行可回滚 vs 整包替换更统一但风险集中。|

**产品卡结构。** README 首表有8行，分别完整复读唯一[卡片 JSON](data/w3-b-cards.json)的命题、实测、竞品、A、B、推荐、影响；每行A/B两处可勾选。独立复查指出 C4 初稿“域内王技仍有差异”有歧义，修为“不同域”；并要求快案与重构案均给具体代价。候选不等于老板已经勾选。核稿在2026-12-30另行抽查[罗万社区技能表](https://afk.guide/heroes/rowan/)与[普通狮子社区技能表](https://afk.guide/heroes/brutus/)相应+30/+20档，和[启程官方玩法说明](https://afkjourney.farlightgames.com/news/b97c15e2740727fe49fc689080d5f395/)的格子/地图遮蔽；前二者属于攻略记述，不当厂商现版本源代码。[W1-E完整15例](w1-e-benchmarks.md)区分历史版本、公开规则、推断与候选。未复演竞品客户端。

## 防止“都是战斗”却混了分母

|来源|还独立复算了什么|签收范围／不能说什么|
|---|---|---|
|[W1-A](W1-A-GUARDIAN-AUDIT.md)|F400两极档30战：19死亡、11超时、0胜。计入完整120秒的正常终局；不是“大塔第400层毕业真实胜率”。|普通/归一假想极限与真实定价分开；15人×7具名断点与15个G1分开。|
|[W1-B](w1-b/results.json)|20套兵形/形态切换实战全超时，但40行养成阶梯10胜30超时。28附身、24协同是主动 observation_cut，**不算超时或败**。商道0/1/20币在频率100时次拍都是36；伤害系数1/1.012/1.24。|局部机制确有触发不等于整场翻胜；双药 receipt 与发货分账。|
|[W1-C配对](data/w1-c-counterchecks.json)|48关口5胜41死2超时。白光不应对剩456HP，86t输入→89t化解剩500；五真身在66/65/31/30%受控血量均phase1/2/2/3，不是五场实杀。|42场全是 daily_raid、不是斩杀；有些混沌提前清完30管，不笼统当每场恰75s。另种7骨皇托管894杀47齐射3管，手动895杀9齐射2管。|
|[W1-D控制](w1-d-controls.csv)|270行=90交叉+60套三臂；相邻档真实前后、后价回退旗标各0个胜负不同。主矩阵另有粗档翻面，两者不矛盾。|探针 H/R/W/K 是F276/277/280/300；F/N/P/A 是四王**真身**。混沌不在864主表。Q4的X=F293是独立留出，不补成第九个主矩阵列。|
|[W1-F](w1-f-budget.json)|同一三窍F606 Lv30不改fingerprint，仅合法星移按键：3600t超时→3540t胜，首旋风290→240t，有效旋风目标仍29。|正翻并非加总伤或更多目标，不能从一场反推市场价。同对手不同档的单调性要看原A/B留出。|
|[W2-A](data/w2-a-guardian-kits.json)|15×7=105个候选节点各含trigger/effect/cap/counter/metric；R4指rankIndex4、七转，R6八转开窍，R7九转开铭。|输入购入≠当世有效；原始突破/基础普攻、候选G20及最高容错分别签收。|
|[W2-B](w2-b-kits.json)|6套含12个不同普通人、5形、7道（K6含互斥替道）；六套各256种子固定167抽，**只靠本组抽取材料**成“首核R4蛊20＋搭档”的计数全0。|不是全日自然获取0几率；也不能用145抽或史前愿单预测固定毕业天数。|
|[W2-C](data/w2-c-exams.json)|Q1–Q8各6墙、跨域重复0，195/395/595原槽客座。逐项连接W2-B：16条路线都正分，八对均[+2,+1]，另保不绑专卡的基础操作。|这是出题与路线**契约交集**，不把+2当V15胜率、把普通读条当朱雀可直接硬控。|
|[W2-D](data/w2-d-tracks.json)|15×5的岗位网只有30条主/备边，而非75个实战优势。75种“删一人+删一形”中恰2种失Q5：薄青+千蛊、楚度+御剑；再去掉薄青“可重复破定”的条件时，单删楚度也失Q5。32个候选观测票4收28拒。|存在真实反例，前期只有一首缘另缺六题。它检验同一个人的可审计贡献，非K5主角输出，所以不能用“K5可打”假装该护道人一定有用。|
|[W3-A](w3-a-redteam.json)|红队7个断点逐条留性质；引用的7个本分支文件与2个精确上游git对象的SHA-256全相符。|断言/有限状态红队不是无漏洞证明。14G3固定SHA的报价与14G4固定SHA的实物所有权、投入与资格不能混用。|

**字母名防错**：`probe:T1–T6` 是固定夹具阵容，`track:T1–T4` 是四条候选赛道，`K1–K6` 是候选作业，`Q1–Q8` 是候选题型。票/首胜/回放与同tick来源数据不同账户。不得将8个真实场和8道候选题强行一一配对。

## 合同和上游边界

[最终合同](V15_COMBAT_KITS_AND_ECOLOGY_CONTRACT.md)的15位角色行逐项与 W2-A 的名字、原语键、action、CD／次数／目标上限比较15/15相符。另查朱雀 T5 的三臂：8805→4679、回退旗标8605，三臂首大均353；这是同组双人旗标的比较，不当单角色因果。九幽同套/同装在 F364 的2160t截尾，御剑/千蛊为156/0条蚀骨、各6条毒巢；不能称整场获胜或整套失效。固定167抽的“齐两人”分六队为238/232/236/233/236/233（各256次），与“同时买够材料”“当世可用”“前14日能赢”均不同。

钉死14G2合同的 [B 报价四参](https://github.com/wrd233/wendao/blob/16ffa8c01428220c970376b94f568203072560a8/docs/design/14g/14g2-codex-b.md)：before/after/plan/floor 唯一入口由 B 所有，V13 源树并无 `src/engine/combatBudget/quote.ts`；没有擅造第五个mode参数、没有14G5实装的报价。14G3 原件合同的首推5.488029、裸I/II 3.058692/2.152166、旧域410.039649均原文吻合，不合并旧域13t与首推的权利。[14G6正式任务书](https://github.com/wrd233/wendao/blob/16ffa8c01428220c970376b94f568203072560a8/docs/design/14g/14g6-dot-d.md)要求耦合边界和减负，而非已经存在四套新账；W2-D 与主合同的只读机会、耗时、旧扫荡许可均为建议字段，不声明对方已接入。P0先观测/P1小范围再验/P2减负接口的生产文件仍只读。

**最终复查方法**：用下述校验从单文件 HTML 解出 payload，重算其全部内嵌来源哈希，15人/864局/6本作业/8题/8卡齐全，卡文案逐字段等于仓库 JSON。它校验离线数据新鲜，不冒充真人接受度；浏览器交互由 [离线验收](w2-e-offline.md) 独立负责。

**已闭环的改字与实测**：合同原稿把 F280 写作 Q3/Q5，现已与题库/沙盒统一为“Q3、只代理Q4锁向/承压”；F300 对应 Q5，若召卫另有 Q7 辅证。README 正文 4 套全胜从原行重数确认为 probe:T2–T5 各144，T1=140、T6=130。离线 HTML 的字节与 [QA记录](data/w2-e-offline-qa.json)哈希相同；桌面1280×800与触屏模拟390×844各132动作/105个角色节点对照/720格读数/0外连/0页面异常。不宣称实机、玩家理解度或 V15 自然胜率。至此 C1–C8 每卡证据、双方案及影响面的文案已同源，目录中的正式门与补充项目测试分开。

## 独立复算

下段是本次实际运行的只读命令，不写存档或复制上游文件。需要仓库 Node 24 和已抓取的两个只读上游对象。先跑 README 中据源生成证据的脚本，再在仓库根执行：

```sh
node <<'JS'
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{createHash}=require('node:crypto')
const P='docs/design/14g5/',read=f=>fs.readFileSync(P+f,'utf8'),J=f=>JSON.parse(read(f)),git=(...v)=>execFileSync('git',v,{encoding:'utf8'}),a=[]
const ck=(name,got,want)=>{assert.deepEqual(got,want,name);a.push([name,got])}
const count=(rows,f)=>rows.filter(f).length,uniq=xs=>[...new Set(xs)],pack=(xs,f)=>Object.fromEntries(uniq(xs.map(f)).sort().map(k=>[k,count(xs,x=>f(x)===k)]))
const csv=f=>{const [h,...ls]=read(f).trim().split('\n').map(x=>x.split(','));return ls.map(l=>{assert.equal(l.length,h.length);return Object.fromEntries(h.map((k,i)=>[k,l[i]]))})}
const one=(xs,p)=>{const s=xs.filter(p);assert.equal(s.length,1);return s[0]}
const A=J('data/w1-a-guardians.json').heroes,ns=A.flatMap(x=>x.nodes.filter(n=>n.key!=='G1')),nat=A.flatMap(x=>x.natural)
ck('实名节点',[A.length,ns.length,count(ns,n=>n.type==='无专属'),count(ns,n=>n.type==='仅写标记')],[15,105,29,2])
ck('F45首大缺席',[count(nat,x=>x.floor===45),count(nat,x=>x.floor===45&&x.ticks===61&&x.firstUlt===null&&x.result==='win')],[30,30])
ck('F400受控战终局',pack(nat.filter(x=>x.floor===400),x=>x.result),{lose:19,timeout:11})
const B=J('w1-b/results.json');ck('兵形组与养成横截', [B.liveForms.length,count(B.liveForms,x=>x.end==='timeout'),count(B.ladder,x=>x.end==='win'),count(B.ladder,x=>x.end==='timeout')],[20,20,10,30])
ck('截尾不可当失败',[count(B.attachments,r=>r.end==='observation_cut'),count(B.synergies,r=>r.end==='observation_cut')],[28,24])
ck('商道截面',[0,1,20].map(coins=>one(B.goldPulse,x=>x.coins===coins&&x.speed===1)).map(x=>[x.frequency,x.nextAtAfter,x.damageMult]),[[100,36,1],[100,36,1.012],[100,36,1.24]])
const C=J('data/w1-c-enemies.json'),C2=J('data/w1-c-counterchecks.json'),walls=C.walls.filter(x=>x.role==='hardwall')
ck('硬墙同开场',[walls.length,count(walls,x=>x.p0===32&&x.mult===.65&&x.tells.重甲震地.tick===168)],[36,36])
ck('48墙样本',pack(C.walls,x=>x.status),{lose:41,timeout:2,win:5})
ck('塔王名录/签名/凡间身份/出场', [C.kingProbes.length,uniq(C.kingProbes.map(x=>x.sig)).length,Object.keys(C.roster).length,Object.values(C.roster).reduce((a,v)=>a+v,0)], [15,8,12,120])
ck('真身受控2个阈值',C2.truePhases.map(x=>x.out.map(v=>v.phase).join('')),Array(5).fill('1223'))
ck('真实法定输入硬墙对照', C2.wallParry.map(x=>[x.hp,x.counters]),[[456,0],[500,1]])
const D=csv('w1-d-battles.csv'),groups=Object.groupBy(D,r=>[r.scene,r.stance,r.seed,r.gu,r.ap].join('/'))
const blocks=Object.values(groups);ck('配对块与胜负',[D.length,count(D,x=>x.result==='win'),count(D,x=>x.result==='lose'),blocks.length,count(blocks,g=>g.filter(x=>x.result==='win').length===1)],[864,846,18,144,0])
ck('六套独占最速',pack(blocks.map(g=>{const w=g.filter(x=>x.result==='win'),t=Math.min(...w.map(x=>+x.ticks));return one(w,x=>+x.ticks===t)}),x=>x.kit),{T1:27,T2:40,T3:10,T4:6,T5:33,T6:28})
ck('不同周种相反翻面',[17,42].map(seed=>[20,30].map(gu=>one(D,r=>r.scene==='A'&&r.kit==='T6'&&r.stance==='B'&&+r.seed===seed&&+r.gu===gu&&+r.ap===0).result)),[['lose','win'],['win','lose']])
const controls=csv('w1-d-controls.csv'),adj=J('w1-d-controls.json');ck('附加解混淆与原生/旗标翻盘',[controls.length,count(controls,x=>x.family==='cross'),adj.cases.length,count(adj.cases,x=>x.before!==x.after),count(adj.cases,x=>x.masked!==x.after)],[270,90,60,0,0])
const held=J('w1-d-q4.json').rows;ck('Q4警告和实伤',[held.length,...['warnBackstabs','realRedBackstabs'].map(k=>held.reduce((n,x)=>n+x[k],0))],[24,55,0])
const E=J('data/w1-e-pillar-window.json').rows
ck('朱雀原装备弱档不同种均未答题',count(E,x=>x.fixture==='unaltered-setup'&&x.policy==='auto'&&x.status==='win'&&x.endTick===9000&&x.terminal.pillars===0&&x.terminal.bars===0),3)
ck('控制档朱雀先手差',[7,17,42].map(seed=>['read-pillars','auto'].map(policy=>one(E,x=>x.fixture==='controlled'&&x.seed===seed&&x.policy===policy).events.find(y=>y.kind==='interrupt').tick)).map(([m,z])=>m-z),[396,396,396])
ck('换预算观测方向可反转',['auto','mechanism','no-add-damage'].map(mode=>one(C.raids,x=>x.id==='vermilion_phoenix'&&x.seed===7&&x.mode===mode)).map(x=>[x.first.interrupt??null,x.interrupts,x.rains]),[[3180,3,0],[3054,3,0],[null,0,2]])
ck('朱雀与骨皇不可按杀数排名',['auto','mechanism'].map(mode=>one(C.raids,x=>x.id==='nether_bone_emperor'&&x.seed===7&&x.mode===mode)).map(x=>[x.kills,x.volleys,x.bars]),[[894,47,3],[895,9,2]])
ck('混沌全周', [C.raids.length,uniq(C.raids.filter(x=>x.id==='chaos_sovereign').map(x=>x.mechanics.join('/'))).length], [42,6])
const F=J('w1-f-budget.json')
ck('二/三窍同域反例',one(F.heldPairs,x=>x.floor===606&&x.level===30).arms.map(x=>[x.ap,x.status,x.ticks]),[[2,'win',3222],[3,'timeout',3600]])
ck('既有三窍只换按键',one(F.tapePanel,x=>x.floor===606&&x.level===30&&x.ap===3).arms.map(x=>[x.status,x.ticks,x.firstVortex,x.vortexTargets]),[['timeout',3600,290,29],['win',3540,240,29]])
ck('星移去重',F.controlledBoundaries.shifts.slice(0,3).map(x=>[x.startEnergy,x.effective,x.trials[0].inputs,x.trials[0].accepted,x.trials[0].newChess]),[[65,8,3,1,1],[65,9,3,1,2],[64,9,3,1,1]])
const A2=J('data/w2-a-guardian-kits.json'),K=J('w2-b-kits.json'),S=J('data/w2-c-exams.json'),T=J('data/w2-d-tracks.json')
ck('候选节点字段',[A2.heroes.length,A2.heroes.flatMap(x=>x.nodes).filter(v=>['trigger','effect','cap','counter','metric'].every(k=>v[k])).length],[15,105])
ck('候选套件（不当V13）',[K.kits.length,uniq(K.kits.flatMap(k=>k.core)).length,uniq(K.kits.map(k=>k.form)).length,uniq(K.kits.flatMap(k=>[k.dao,k.alternateDao].filter(Boolean))).length],[6,12,5,7])
ck('每题双路线的实际K评级',S.questions.map(q=>q.routes.map(r=>one(K.kits,k=>k.id===r.kit).ratings[q.id].score)),Array(8).fill([2,1]))
ck('48关口排班与三客座',[S.schedule.length,S.schedule.filter(x=>x.title.startsWith('原墙客座')).map(x=>x.stage),count(S.schedule,(x)=>x.rewardRoute==='original-stage-id')],[48,[195,395,595],48]);ck('排班同号比邻',S.schedule.slice(1).filter((x,i)=>x.q===S.schedule[i].q).length,0)
const d=T.candidate;ck('真F29，不等于候选贡献',[T.v13.heartDemonRuns.length,count(T.v13.heartDemonRuns,x=>x.intrusionOutcome==='avatar_slain')],[16,0])
ck('票与扫荡',T.v13.bossTickets.ticketCheck.map(x=>x.tickets),[2,3,4,6,6,6]);ck('候选覆盖/成对删人删形',[d.formGrid.length,d.forms.length,d.edges.length,d.omitPairs.length,d.omitPairs.filter(x=>x.unsolved.length).map(x=>x.omitHero+'/'+x.omitForm+':'+x.unsolved.join())],[15,5,30,75,['bo_qing/venom_aura:Q5','chu_du/flying_sword:Q5']]);ck('候选去条件仍有孤桩弱点',d.strictNoConditional.filter(x=>x.unsolved.length).map(x=>[x.omit,x.unsolved]),[['chu_du',['Q5']]])
ck('候选结算票真/拒', [count(d.receipts,x=>x.expected===x.actual),count(d.receipts,x=>x.actual===true)],[32,4])
const H4='d2314518422fb958b5a606eda9936bc9508a5b9f',u=JSON.parse(git('show',H4+':docs/design/14g4/w1-a/star-summary.json'))
ck('上游普通双目标',[u.n,u.pools.standard.waitInUnitDraws.firstPair.p50,u.pools.standard.waitInUnitDraws.firstPair.p99],[10000,145,632])
ck('不得把167抽写成自然毕业',K.kits.map(k=>one(k.cost.regularBudgetQuantileAnchors.hist,v=>v.draws===167).firstCarrierR4Gu20PlusPartnerFromCallsOnly),[0,0,0,0,0,0])
const cards=J('data/w3-b-cards.json').cards,R=read('README.md');ck('决策卡表头在正文第一表',[R.indexOf('| 卡号')!==-1,cards.length,count(cards,v=>['question','pain','reference','optionA','optionB','recommendation','impact'].every(k=>v[k]&&R.includes(v[k])))],[true,8,8]);ck('勾选按钮数',R.split('\n').filter(l=>/^\| C[1-8] /.test(l)).map(l=>(l.match(/☐/g)||[]).length),Array(8).fill(2))
const red=J('w3-a-redteam.json');for(const [path,hash] of Object.entries(red.sourceHashes)){const bytes=path.includes(':')?git('show',path):read(path);assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,path)}
ck('红队引用散列数',[Object.keys(red.sourceHashes).length,red.found.length],[9,7])
const con=read('V15_COMBAT_KITS_AND_ECOLOGY_CONTRACT.md')
ck('合同与15人候选核心同版本',A2.heroes.filter(h=>{const row=con.split('\n').find(l=>l.startsWith('| '+h.name+' ·'));return row&&row.includes(h.primitive)&&row.includes(h.core.action)&&row.includes([h.core.cd,h.core.limit,h.core.maxTargets].join('/'))}).length,15)
ck('九幽的贴纸不等于实击',B.gear.filter(x=>x.set==='jiuyou_tag_control').map(x=>[x.form,x.eventCounts['蚀骨']??0,x.eventCounts['毒巢']??0,x.end,x.ticks]),[['sword',156,6,'observation_cut',2160],['gu',0,6,'observation_cut',2160]])
ck('合同所引朱雀三臂',controls.filter(x=>x.group==='P|T5|20/2|20/3').map(x=>[x.condition,+x.ticks,+x.firstGuard]),[['before',8805,353],['after',4679,353],['after_price_prior_flags',8605,353]])
ck('围绕收卡/生效的不同承诺',K.kits.map(k=>one(k.cost.regularBudgetQuantileAnchors.hist,v=>v.draws===167).both),[238,232,236,233,236,233])
const H3='01baad0bd137049e746b111cd912eb5243067d86',task='16ffa8c01428220c970376b94f568203072560a8'
const macro=git('show',H3+':docs/design/14g3/V15_MACRO_CONTRACT_DRAFT.md'),spec=git('show',task+':docs/design/14g/14g2-codex-b.md')
ck('14G3/14G2 只读合同',[[5.488029,3.058692,2.152166,410.039649].every(v=>macro.includes(String(v))&&con.includes(String(v))),spec.includes('before: GameState, after: GameState, plan: TowerPlan, floor: number'),con.includes('quoteCombatInvestment(before, after, plan, floor)'),fs.existsSync('src/engine/combatBudget/quote.ts')],[true,true,true,false])
const html=read('wendao-combat-archetypes-sandbox.html'),payload=JSON.parse(html.match(/<script type="application\/json" id="payload">([\s\S]*?)<\/script>/)[1])
for(const [path,sha] of payload.sources)assert.equal(createHash('sha256').update(read(path)).digest('hex'),sha,path)
ck('沙盒机读源与题卡一致', [payload.heroes.length,payload.lab.runs.length,payload.kits.length,payload.exams.questions.length,payload.cards.length], [15,864,6,8,8])
ck('沙盒卡内容与原文件',payload.cards,cards)
const qa=J('data/w2-e-offline-qa.json')
ck('生成沙盒与真实QA字节',[Buffer.byteLength(html),qa.sources,createHash('sha256').update(html).digest('hex')],[qa.bytes,payload.sources.length,qa.sha256])
ck('双视口离线交互',qa.profiles.map(v=>[v.viewport,v.gestures,v.heroNodeComparisons,v.matrixCellComparisons,v.externalRequests,v.pageErrors]),[[[1280,800],132,105,720,0,0],[[390,844],132,105,720,0,0]])
ck('正文语义映射和复跑归属',[con.includes('F280 接近 Q3、只代理 Q4'),con.includes('F300 对应 Q5 且可增援'),['probe:T1','track:T1','w3-c-evidence-audit.md','run-all.sh'].every(x=>R.includes(x))],[true,true,true])
ck('主矩阵四探针各全胜',[...['T1','T2','T3','T4','T5','T6'].map(k=>count(D,r=>r.kit===k&&r.result==='win'))],[140,144,144,144,144,130])
console.log(a.length+' groups OK');for(const [k,v] of a)console.log(k, k==='沙盒卡内容与原文件'?'8/8':JSON.stringify(v))
JS
```
