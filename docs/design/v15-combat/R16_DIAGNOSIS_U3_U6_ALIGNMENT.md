# R1.6｜把 48 张败报接到 12 种说法，而不是给每层预写死因

**交付**：[逐关索引与原文词典](./r16-diagnosis-alignment.json)。48 个 C4 原键全部与 R1.5 的同关路由、Dot 2 的同一题签相符。**01–08 每类恰六层；09–12 属于真实缺口/对照证据，没有“专属失败层”。** 暂无任何正式版本被准许用下述补充回执生成丰富败因；这套表先给接线者和验收员，不能当作已在游戏中见过 48 次败因。

## 谁提供什么

|冻结源|可沿用|不能推论|
|---|---|---|
|Dot 1 `b27da9d301a039604cabcf44ab885f6afb556ddf` 的 C4 与 R1.5|名字由 `diagnosisKey` 唯一定址；楼层、角色、主/副题、真实无指定人替代路和当前 22 条归约优先序|键只是选模板的索引。静态 `diagnosisText`、C5 成功印/失败印、收到按键、票据扣除不是死因。|
|Dot 2 `702bb20d14efe0a8a6c676bc67d6c3f6a6a88788` 的 U3 §3、U6 §1/4/5 与已交付 U16|U3 12 条主句及各自的证据/下一步；U16 已将 Dot1 **Wave 1** 的 48 行逐关锁定，原样参照，不冒充本轮新增工作；U6 规定怎样收真实盲测证据|U16 的开场印、应答按钮、实证后件、败报四种时态不能互换。U16 备选文字单列为 `dot2U16`，**不覆盖 U3 原句**；Q2 只见盾遮不能播“两侧先后打中”。|
|Codex 2 M4 `4a612569ba40081e0611ea85f02bc8b771068287`|真实 `Observation` 27 字段、有限票据、练习与只读报价。F150 同局用真实 400 行可核对 7200 刻超时、第 7116 刻一次主角红血变化，故 R15 为 `RECORDED_HIT`|它没有 U3 专属导演簿、实体经济拒付凭证或“只换借势”成对试演凭证。普通报价中的 DOMAIN / NO_MAIN / BARRIER / PREPARED_DOSE 不能代替其中任何一张。五个世界王走自己的日常/真杀终局；四个既测专用终局在通用旁路均是零个 terminal，不用塔的 U3 判王。|

JSON `sourceRefs` 提供固定提交、仓库路径、逐文件 Git blob。Dot2 的 U16 文档中“当前无 Observation”是其旧基础树事实；本轮依据 M4 真接口核准其已有通用观察、没有丰富专业归因。**不改 Dot 2 文件、C4 键、归约器优先序、奖励或生产类型。**

## 48 行与 12 个条件入口

|主类|对应楼层|必须新增的因果事实；没有它就保留 R15 原句|
|---|---|---|
|01 密群|15 / 115 / 195 / 295 / 380 / 515|同批不同活体同时封路，本场最后实际受击来自该团；统计的是同时在场的真身，不是挥剑次数。|
|02 远射|30 / 165 / 300 / 330 / 415 / 580|来自两侧的**两条不同原生来线**均实际打到主角；指向的弩手仍可接近。仅未断读条不足。|
|03 重盾|45 / 250 / 280 / 365 / 495 / 550|主招的真实 hit ID 分别被同盾承受，主攻错开真裂隙；盾出现不等于伤害全吃在盾上。|
|04 背刺|65 / 100 / 180 / 345 / 450 / 565|同一目标锁向后真身移位、背向、主角红血实减。后排受创不叫主角受创，只扣盾不读成掉血。|
|05 孤王|95 / 230 / 315 / 445 / 480 / 600|同一活王长招连段实伤，且能留下闪避给尾击；“另一相未打中”并非长招证据。|
|06 部件|145 / 200 / 265 / 395 / 500 / 530|实际停了本体但指定独立部件读条兑现。只剩 18% HP 不能补造“你停了本体”；否则保留 `PART_REMAINED` 的真读数。|
|07 灯供|80 / 150 / 215 / 350 / 430 / 595|同一来源在实际兑付点令首领增血或生出不同子体。用对应分支；148 刻关窗不替代 300 刻兑付，不重复统计同一幼体。|
|08 返弹|50 / 130 / 245 / 400 / 465 / 545|该轮第一枚可拦原生弹实际伤主角，且存在可化窗；在途不算错失。只知“未触核”不播“首弹中了你”。|
|09 灵石 / 10 器魄|独立于上述全部 48 行|仅本人选定的同一在役原物、同一转移与当下真实价格，余额扣除留款、其它门槛齐、只差其一。无法报价与已满星都不是“还差”。|
|11 道压|独立于上述全部 48 行|正好高一境且本场实际受压，当前蓄势真实不可用并有原因；有可开穴才报穴名，零个则依 U3 改末句。|
|12 借势|独立于上述全部 48 行|不借/借势两臂隔离复现，均败且只换该一次条件；多撑/同刻/更早三种不同措辞，不会因建议发生付款。|

F195、F395、F595 仍是客座演武，不发第 16 首杀；副题仅观察。以 F165 为例：`v15.F165.Q2.explain` → U3「02」候选。即使看到了“断远弦”，没有双侧实击就不能说两线打中。若恰有同器下一档真的差 31 石，那是 09 的**下一步约束**而不是“因少了 31 石而战败”。没有任何真证，就只说已知的受击/终局，不编句。

## 唯一输出、拒绝和交接

1. 先由 [R1.5 归约器](./R15_DEFEAT_DIAGNOSIS_RULES.md)处理同场正式终局、9 个档/版本/输入身份与拒绝/矛盾。未知源、同局两个终局、非败局、世界王/别层、矛盾证据不得用任何 U3。只保留 R15 哨兵，不渲染败因卡。一次合规的免费试演可有自己的战报；其身份与正式失败不混读。缺异步记录不是零。
2. R15 的 `PART_REMAINED / MISS_Qn` 已确定本题有可陈述的未过线事实；**只有本题额外的因果链和全部字面插值齐时**才丰富为对应 01–08。缺一项不把本题或别题说成死因。原 R15 审计 ID 始终保留，玩家只看最高的一条证据：**同题且与真实终止有直接因果的新实证 > 同条件仅换借势的双败对照 #12 > 当前可核的下一步缺口 > 原 R15 已知事实**；其中基于可支付性的 09–11 仅能丰富原报价/仅知终局，不能压过 R15 中具体的战斗事实。只有上文独立的新证据成立才改变显示。已有 `EXAM_PASSED` 不能倒写为失败；仅当另一原根、后来另一轮的具体致命损失已证，才能陈述后一拍，而不是推翻先前及格。单纯 `RECORDED_HIT` 不代表有致死因果，实证的 #12 可以比它更有用。在下一步诊断中先看实际压制，最后是**玩家选中的**单一操作缺口。重复传送相同回执去重；同一事实多份冲突退回只读原句，绝不按数组先后来判。最多一句、一项可做的查看/试演建议。
3. 补充回执由**本方可信引擎/经济/对照采集器**在内存生成；以正式接线版本的 SHA、src tree、rulesVersion 锁定生产者并重验同档世/种子/阵容/输入、原生锚、相位/部位/对手、取消/终止和当前可用去处。禁止从 HTTP/事件 payload 的一个 “verified” 位自我准入，UI 不得制作回执或串别的时刻。JSON 的 `runtimeAdmission.admittedRichProfiles` 是空表；以下夹具专用的生产者与源仅在测试调用中出现。候选测试通过不能放开 M4。普通 `Observation` 不被塞进新字段。
4. 录像/日志中保留规则和数值的单位：120 刻/秒，生命扣减 = before−after，回血方向相反，时间差带符号。实装/余额/蓄势/输入指纹改变则关闭旧报价/对照证明，重新选合法原生路线。先选动作后校验可用兵形、0 蛊与封禁；无法进同敌试演只可重看，不给假按钮。本卡渲染、翻看、重开、离场、Esc 无扣款扣丹、经验、掉落、首奖与存档写入；正式再战只能本人另选并按现有正式入口结算。未跑客户端前不声称已验 UI 零写。
5. U3 表 01–12 的 **12 个主句原样保存**；07 分支是 U3 同段原句，11/12 的区分措辞实现其明文备选原则。U16 Q2 遮挡、Q4 后排/护盾、Q5 换相、Q6 法断但柱未毁、Q7 只生小妖、Q8 落空等不同条件须留各自证据；不把 U16 对照句无条件替换 U3。参考桥对未实现的可选旁支保守地返回既有 R15 事实。

## U6：把交接变成可被推翻的实测

V/E/C/I 各用本版原生合成快照，固定 SHA/树/时钟/种子/输入带；跨臂只做语义匹配，不把 V13 直接当二因子共同底。用**已接 Wave 3 UI**的 I 才能谈用户看到什么；当前四臂 UI/真人栏均“待测”。真实败局 L 档优先 F165，若胜就选真实可复现败例，不合成“失败”。先录同局真实账与终局，然后用真实按钮录 390×844 触控/1280×800 桌面的 14-defeat → 15-practice → 16-exit；普通/减动、静音、键盘 Esc 归还焦点。比同钟“进／不进试演”对照、重进两次/中断/刷新：支出、掉落、首通、药耗、经验、存档写均为零，不把首奖误归试演。从 C4 副信号、U16 正印、未匹配档的报价都不得冒出另一条主句。

U6 建议 24 名未参与开发的玩家，N/U/R/L 各 6（桌面/触屏各 3）；须自愿且同意才录。真实 30 分钟会话含完整 15 分离席；只问“这次为什么输，下一步试什么？”，先记原话，另一评审独立判断是否对应真实因果及本人可做的一项改变；没遭遇败局记 NA，求助单列，不把脚本动作计作理解。每指标独立分母≥6；真实失败者正确回答≥80% 是**事先锁定的目标**而非结果，报分子、分母、NA、需帮助与 Wilson 95% 区间。一次代付款、试演写账、键盘困住或必做预算超限即退回，不以均值抹去。**本轮没有招募、没有真人分母。**

## Node 24 参考桥与自证伪复跑

从仓库根目录执行下列整个代码块。读取固定 Git 对象；窄克隆须先取固定的 Dot 2 和 Codex 2 对象。无网络、无第三方包、无生产写入。夹具读取器模拟后续真实生产者的**冻结事实摘要**；不声称已经实现空间判定、收款或真人试验。它绝不能从战报自行注册。默认调用不传读取器，仅可能返回原 R15 合格事实或静默。除 R15 原验外，M4 同一原生血根经幂等去重不得变成两个不同命中，非空终局根必须关联本尝试、父因同根；无击时空根只配 null/null；若已见 M4 原生计血根，终局再称空根则自相矛盾。污染即隐藏整句和动作，审计 ID 只留内部而非照显原报。

```bash
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const base='docs/design/v15-combat/', read=n=>readFileSync(base+n,'utf8'), j=n=>JSON.parse(read(n));
const M=j('r16-diagnosis-alignment.json'),R=j('r15-defeat-diagnosis-rules.json'),C=j('c4-48-exams-and-fixes.json');
const git=(...a)=>execFileSync('git',a,{encoding:'utf8',maxBuffer:1e7});
const source=n=>{const s=M.sourceRefs[n];assert.equal(git('rev-parse',s.commit+':'+s.path).trim(),s.blob);return git('show',s.commit+':'+s.path)};
for(const n of Object.keys(M.sourceRefs))source(n);
const U=JSON.parse(source('u16-q-copy-map.json')), u3=source('U3_INVITES_HOMECOMING_DEFEAT_SPEC.md').split('\n');
assert.equal(M.floorBindings.length,48);assert.equal(new Set(M.floorBindings.map(x=>x.diagnosisKey)).size,48);
for(const f of M.floorBindings){
 const e=C.exams.find(x=>x.floor===f.floor),z=U.exams.find(x=>x.diagnosisKey===f.diagnosisKey),r=R.floorTable.find(x=>x.diagnosisKey===f.diagnosisKey);
 for(const k of ['floor','encounterId','questionId','role','windowId','cueId','routeIds','diagnosisKey','secondaryQuestionIds']){assert.deepEqual(f[k],e[k]);assert.deepEqual(f[k],z[k])}
 assert.deepEqual(f.nativeRouteIds,r.nativeRouteIds);assert.equal(f.bossId,r.bossId);assert.equal(f.u3Id,z.u3Diagnosis);assert.equal(z.useOnlyWhenEvidenceMatches,true);assert.deepEqual(f.independentU3Ids,['09','10','11','12']);
}
assert.equal(M.templates.length,12);assert.equal(new Set(M.templates.map(t=>t.u3Id)).size,12);
for(const t of M.templates){const a=u3[t.sourceLine-1].match(/^\|(\d{2}) ([^|]+)\|“([^”]+)”\|([^|]+)\|$/u);
 assert.deepEqual(a.slice(1),[t.u3Id,t.sourceEvidence,t.copy,t.freeAction]);assert.equal(t.sourceVariants.base,t.copy);
 if(t.dot2U16){for(const k of Object.keys(t.dot2U16))assert.equal(t.dot2U16[k],U.questions['Q'+Number(t.u3Id)][k]);assert.equal(M.floorBindings.filter(f=>f.u3Id===t.u3Id).length,6)}else assert.equal(t.dot2CrossId,U.otherU3Diagnosis[t.u3Id]);}
assert(source('U6_AB_REGRESSION_AND_BLIND_TEST.md').includes(M.u6BlindGate.question));assert.deepEqual(M.runtimeAdmission.admittedRichProfiles,[]);
const blocks=[...source('R15_DEFEAT_DIAGNOSIS_RULES.md').matchAll(/^```js\n([\s\S]*?)^```$/gm)].map(m=>m[1]);
assert.equal(blocks.length,2);
const {diagnose,build,TEST}=await import('data:text/javascript;base64,'+Buffer.from(blocks.join('\n')+'\nexport {build,TEST}').toString('base64'));
const nat=x=>Number.isSafeInteger(x)&&x>=0, str=x=>typeof x==='string'&&x.trim()!==''&&x!=='unknown', label=x=>str(x)&&x.length<=40&&!/[{}\x00-\x1f]/.test(x), diff=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b>=0&&a>b,
 uniq=a=>Array.isArray(a)&&a.length>0&&a.every(str)&&new Set(a).size===a.length,sec=t=>Number((t/120).toFixed(3)),hp=n=>n>0&&n<0.001?'不足0.001':String(Number(n.toFixed(3)));
const advice=['','clusterLine','reachShooter','holdBurst','sideStep','reserveDodge','denyPart','cutSupply','interceptFirst'];
function words(id,x,c,f,pkg){
 const b=p=>['base',p];
 switch(id){
  case '01':return uniq(x.near)&&x.near.length>=2&&x.near.includes(x.lastSource)&&x.liveSimultaneousPinch===true&&diff(x.before,x.after)&&b({n:x.near.length});
  case '02':{const s=x.shots;return Array.isArray(s)&&s.length===2&&s.every(z=>z&&typeof z==='object')&&uniq(s.map(z=>z.root))&&uniq(s.map(z=>z.source))&&s.map(z=>z.side).sort().join(',')==='左侧,右侧'.split(',').sort().join(',')&&s.every(z=>z.target==='player'&&z.uncaught===true&&diff(z.before,z.after))&&s[0].tick<s[1].tick&&s.some(z=>z.source===x.reachableShooter&&z.side===x.direction)&&b({'方位':x.direction})}
  case '03':return uniq(x.mainHits)&&x.shieldOnlyHits===x.mainHits.length&&x.shieldPositive===true&&x.missedRealFracture===true&&label(x.mark)&&b({n:x.mainHits.length,'盾裂标记':x.mark});
  case '04':return x.target==='player'&&x.actualVictim==='player'&&x.caster===x.hitSource&&str(x.caster)&&str(x.cast)&&x.cast===x.hitCast&&x.moved===true&&x.backContact===true&&x.unit==='hp'&&diff(x.before,x.after)&&nat(x.tick)&&b({t:sec(x.tick),h:hp(x.before-x.after)});
  case '05':return uniq(x.hits)&&x.hits.length>=2&&x.sameLivingBossSequence===true&&x.positivePlayerHits===true&&x.tailDodge===true&&nat(x.first)&&nat(x.last)&&x.first<x.last&&b({'时段':sec(x.first)+'至'+sec(x.last)+'秒',n:x.hits.length});
  case '06':return str(x.part)&&str(x.boss)&&x.boss!==x.part&&x.stopped===x.boss&&x.bodyWasStopped===true&&str(x.partCast)&&x.partCast===x.completed&&x.effectResolved===true&&label(x.name)&&b({'部件名':x.name});
  case '07':if(x.actualSettlement!==true||x.sameCycle!==true||!str(x.source)||!label(x.name))return null;
    if(x.effect==='heal'&&x.target==='boss'&&diff(x.after,x.before))return b({'灯/巢名':x.name,h:hp(x.after-x.before)});
    return x.effect==='spawn'&&x.born===true&&uniq(x.children)&&['spawn',{'巢名':x.name,n:x.children.length}];
  case '08':return str(x.firstRoot)&&x.firstRoot===x.hitRoot&&x.firstNativeProjectile===true&&x.interceptible===true&&x.legalWindow===true&&x.target==='player'&&diff(x.before,x.after)&&['左侧','右侧','上方','下方'].includes(x.direction)&&b({'方向':x.direction});
  case '09':case '10':{const kind=id==='09'?'enhance':'star',coin=id==='09'?'stone':'essence',a=pkg.selection;
   if(c.encounterMode!=='tower'||!a||a.kind!==kind||x.kind!==kind||!str(x.uid)||x.uid!==a.uid||x.uid!==x.currentUID||!str(x.quoteRev)||x.quoteRev!==a.quoteRev||x.quoteRev!==x.liveQuoteRev||x.currency!==coin||x.onlyDeniedBy!==coin||x.eligible!==true||x.otherGates!==true||!nat(x.now)||!nat(x.cap)||x.now>=x.cap||x.next!==x.now+1||![x.cost,x.balance,x.reserve].every(nat)||x.reserve>x.balance)return null;
   const n=x.cost-(x.balance-x.reserve);return n>0&&b({n});}
  case '11':if(c.encounterMode!=='tower'||x.gap!==1||x.applied!==true||x.rushEligible!==false||!label(x.reason)||![f.encounterId,f.sourceStageTitle].includes(x.stage)||!Array.isArray(x.open)||!x.open.every(label))return null;
    return x.open.length?b({'关名':x.stage,'已可开的穴':x.open[0]}):['noOpenAcupoint',{'关名':x.stage}];
  case '12':{const a=x.control,z=x.rush;if(!a||!z||!str(a.id)||!str(z.id)||a.id===z.id||a.buff!==false||z.buff!==true||x.shadowPrice!==true||x.onlyChanged!=='rush'||![a,z].every(q=>['lose','timeout'].includes(q.result)&&nat(q.tick)))return null;
   if(!['enemy','floor','seed','sourceSHA','srcTree','rulesVersion','saveEpoch','baseLoadout','inputTapeHash','clock'].every(k=>a[k]!=null&&a[k]===z[k])||!['clock','enemy','baseLoadout'].every(k=>str(a[k]))||a.enemy!==pkg.enemy||a.floor!==f.floor||a.baseLoadout!==c.setupFingerprint||!['seed','sourceSHA','srcTree','rulesVersion','saveEpoch','inputTapeHash'].every(k=>a[k]===c[k]))return null;
   const dt=z.tick-a.tick;return dt===0?['same',{}]:dt<0?['earlier',{}]:b({'秒':sec(dt)});}
 }return null;
}
export function selectU3(m,s,req,readers=new Map()){
 const c=req.context,b=diagnose(s,req),plain=(hard=false)=>({kind:hard?'noU3':'r15',u3Id:null,auditId:b.id,text:hard?null:b.text,action:hard?null:b.action});
 if(m.r15Precedence.block.includes(b.id))return plain(true);
 const f=m.floorBindings.find(x=>x.floor===req.floor&&x.questionId===req.examId&&x.diagnosisKey===b.diagnosisKey);if(!f)return plain(true);
 const keys=[...s.contextKeys,...s.rowKeys], rows=[...new Map(req.rows.map(o=>[JSON.stringify(keys.map(k=>o[k])),o])).values()],
 ends=rows.filter(o=>o.family==='encounter'&&o.terminal),sameRoot=id=>{try{const v=JSON.parse(id);return Array.isArray(v)&&v.length===2&&v[0]===c.attemptID&&str(v[1])}catch{return false}};
 if(ends.length!==1)return plain(true);const end=ends[0];
 if(end.rootEventID===''?(end.parentID!==null||end.causeID!==null):(!sameRoot(end.rootEventID)||end.parentID!==end.rootEventID||end.causeID!==end.rootEventID))return plain(true);
 if(c.sourceSHA===m.runtimeAdmission.codex2SHA&&c.srcTree===m.runtimeAdmission.codex2SrcTree){const seen=new Set();
   for(const o of rows.filter(o=>o.origin==='native'&&o.accepted&&!o.terminal&&o.unit==='hp'&&['hit','attack'].includes(o.family))){
    if(!sameRoot(o.rootEventID)||seen.has(o.rootEventID))return plain(true);seen.add(o.rootEventID);
   }
   if(end.rootEventID===''&&seen.size)return plain(true);
 }
 if(!m.runtimeAdmission.admittedRichProfiles.some(p=>p.sourceSHA===c.sourceSHA&&p.srcTree===c.srcTree&&p.rulesVersion===c.rulesVersion))return plain();
 const get=readers.get(JSON.stringify([c.sourceSHA,c.srcTree,c.rulesVersion]));if(typeof get!=='function')return plain();
 try {
 const pkg=get(req,b);
 if(!pkg?.context||!Array.isArray(pkg.receipts)||!s.contextKeys.every(k=>c[k]===pkg.context[k])||pkg.key!==f.diagnosisKey||pkg.encounter!==f.encounterId||!str(pkg.enemy))return plain();
 const hold=new Map(),families=new Map();
 for(const v of pkg.receipts){if(!v?.data||!str(v.id)||!str(v.family)||!nat(v.tick)||v.tick>end.tick||v.attempt!==c.attemptID||v.floor!==f.floor||v.encounter!==f.encounterId||v.enemy!==pkg.enemy||!str(v.phase)||v.phase.split('/')[0]!==String(f.floor))return plain();
  const key=JSON.stringify(v);if(hold.has(v.id)){if(hold.get(v.id)!==key)return plain();continue}hold.set(v.id,key);
  if(families.has(v.family))return plain();families.set(v.family,v);
 }
 for(const id of [f.u3Id,...m.r15Precedence.crossPriority]){
  const v=families.get(id), t=m.templates.find(z=>z.u3Id===id);if(!v||!t||v.type!==t.receiptKind)continue;
  const x=v.data, n=Number(id), primary=n<=8;
  if(primary){
   const native=(id,fn)=>rows.some(o=>o.origin==='native'&&!o.terminal&&o.accepted&&sameRoot(id)&&o.rootEventID===id&&o.phaseID===v.phase&&o.tick<=v.tick&&fn(o));
   const playerHit=(o,uid)=>o.family==='hit'&&o.unit==='hp'&&o.sourceUID===uid&&o.targetUID==='player'&&diff(o.before,o.after);
   if(v.link!=='directTerminalChain'||v.endTick!==end.tick||v.endRoot!==end.rootEventID||v.verb!==advice[n]||req.practiceReady!==true||!native(v.anchor,()=>true)||!t.wordCompatibleNativeRoutes.includes(v.route)||!f.nativeRouteIds.includes(v.route)||!Array.isArray(req.legalRouteIds)||!req.legalRouteIds.every(str)||!req.legalRouteIds.includes(v.route)||!s.routes.some(z=>z.id===v.route&&z.forms.includes(req.form)))continue;
   if(b.id==='EXAM_PASSED'&&(!str(v.creditedCycle)||!str(v.cycle)||v.creditedCycle===v.cycle||!nat(v.creditedTick)||v.creditedTick>=v.tick||v.anchor===v.creditedRoot||!native(v.creditedRoot,o=>o.tick===v.creditedTick)))continue;
   if(id==='01'&&!native(v.anchor,o=>playerHit(o,x.lastSource)&&o.before===x.before&&o.after===x.after&&o.tick===v.tick))continue;
   if(id==='02'&&(!Array.isArray(x.shots)||!x.shots.every(z=>z&&typeof z==='object'&&native(z.root,o=>playerHit(o,z.source)&&o.before===z.before&&o.after===z.after&&o.tick===z.tick))))continue;
   if(id==='03'&&(!Array.isArray(x.mainHits)||!x.mainHits.includes(v.anchor)||!str(x.mainCast)||!str(x.shieldUID)||!x.mainHits.every(root=>native(root,o=>o.family==='attack'&&o.sourceUID==='player'&&o.castUID===x.mainCast&&o.targetUID===x.shieldUID&&o.unit==='shield'&&diff(o.before,o.after)&&o.after>0))))continue;
   if(id==='04'&&!native(v.anchor,o=>playerHit(o,x.hitSource)&&o.castUID===x.hitCast&&o.tick===x.tick&&x.tick===v.tick&&o.before===x.before&&o.after===x.after))continue;
   if(id==='05'&&(!Array.isArray(x.hits)||x.last!==v.tick||!x.hits.every(z=>native(z,o=>playerHit(o,x.boss)&&o.tick>=x.first&&o.tick<=x.last))))continue;
   if(id==='06'&&!native(v.anchor,o=>o.family==='cast'&&o.partUID===x.part&&o.castUID===x.partCast))continue;
   if(id==='07'&&!native(v.anchor,o=>o.family==='cast'&&o.sourceUID===x.source&&str(x.cast)&&o.castUID===x.cast&&v.tick-o.tick===300))continue;
   if(id==='08'&&(v.anchor!==x.firstRoot||!native(v.anchor,o=>o.family==='projectile'&&o.targetUID==='player')||!rows.some(o=>o.rootEventID===v.anchor&&o.parentID===v.anchor&&o.causeID===v.anchor&&o.phaseID===v.phase&&o.tick===v.tick&&o.origin==='derived'&&o.accepted&&!o.terminal&&o.unit==='hp'&&o.type==='projectile.hit'&&o.targetUID==='player'&&o.before===x.before&&o.after===x.after&&diff(o.before,o.after))))continue;
  }else if(n===12){if(v.link!=='pairedReplay')continue}
  else if(v.link!=='currentNextStep'||!m.r15Precedence.crossRefinable.includes(b.id))continue;
  const val=words(id,x,c,f,pkg);if(!val)continue;
  const [variant,params]=val,text=t.sourceVariants[variant]?.replace(/\{([^{}]+)\}/g,(_,k)=>Object.hasOwn(params,k)?params[k]:'{missing}');
  if(!text||/[{}]/.test(text))continue;
  const action=primary?{kind:'offerSameEnemyPractice',seed:c.seed,floor:f.floor,routeId:v.route}:n===12?{kind:'reviewPairedReplay'}:n===11?{kind:'viewPressure'}:{kind:'viewMatchingQuote',uid:x.uid};
  return {kind:'u3',u3Id:id,auditId:b.id,text,variant,action,evidenceID:v.id};
 }
 return plain();
 }catch{return plain()} // Broken optional producer must not break the replay or publish a guess.
}
function fixture(id,floor,opts={}){
 const f=M.floorBindings.find(x=>x.floor===floor)??M.floorBindings.find(x=>x.u3Id===id)??M.floorBindings[0],primary=Number(id)<9,req=build({floor:f.floor,seal:primary?'fail':undefined,...opts}),c=req.context,e=req.rows.find(o=>o.terminal),a=req.rows.find(o=>o.origin==='native');
 const rt=M.templates.find(t=>t.u3Id===f.u3Id);const route=R.routes.find(z=>f.nativeRouteIds.includes(z.id)&&rt.wordCompatibleNativeRoutes.includes(z.id));req.form=route.forms[0];req.legalRouteIds=[...f.nativeRouteIds];
 const root=i=>JSON.stringify([c.attemptID,'u3/'+i]), i=root(1),ii=root(2),
 v={id:'receipt/'+id,family:id,type:M.templates.find(t=>t.u3Id===id).receiptKind,attempt:c.attemptID,encounter:f.encounterId,enemy:'plan/1',floor:f.floor,phase:a.phaseID,tick:240,anchor:i,endTick:e?.tick,endRoot:e?.rootEventID,link:primary?'directTerminalChain':id==='12'?'pairedReplay':'currentNextStep',route:route.id,verb:advice[Number(id)],cycle:'later',creditedCycle:'early',creditedRoot:a.rootEventID,creditedTick:a.tick};
 const cast={...a,rootEventID:i,tick:240,sourceUID:'lamp/3',castUID:'partcast',partUID:'part3',targetUID:'player'},
 hit=(root,source,tick,before,after)=>({...cast,rootEventID:root,sourceUID:source,tick,before,after,unit:'hp',family:'hit',partUID:null,castUID:'hitcast'});
 switch(id){
  case '01':req.rows.push(hit(i,'e1',240,100,76));v.data={near:['e1','e2','e3'],lastSource:'e1',liveSimultaneousPinch:true,before:100,after:76};break;
  case '02':req.rows.push(hit(i,'e1',230,100,76),hit(ii,'e2',240,76,65));v.data={shots:[{root:i,source:'e1',target:'player',side:'左侧',uncaught:true,tick:230,before:100,after:76},{root:ii,source:'e2',target:'player',side:'右侧',uncaught:true,tick:240,before:76,after:65}],direction:'右侧',reachableShooter:'e2'};break;
  case '03':req.rows.push(...[ii,i].map((z,k)=>({...cast,tick:230+10*k,rootEventID:z,sourceUID:'player',targetUID:'shield/1',castUID:'mainCast',family:'attack',unit:'shield',before:120-20*k,after:100-20*k})));v.data={mainHits:[ii,i],mainCast:'mainCast',shieldUID:'shield/1',shieldOnlyHits:2,shieldPositive:true,missedRealFracture:true,mark:'裂甲金纹'};break;
  case '04':req.rows.push(hit(i,'e1',240,100,76));v.data={target:'player',actualVictim:'player',caster:'e1',hitSource:'e1',cast:'hitcast',hitCast:'hitcast',moved:true,backContact:true,unit:'hp',before:100,after:76,tick:240};break;
  case '05':req.rows.push(hit(i,'boss/7',240,76,65),hit(ii,'boss/7',210,100,76));v.data={hits:[ii,i],boss:'boss/7',sameLivingBossSequence:true,positivePlayerHits:true,tailDodge:true,first:210,last:240};break;
  case '06':req.rows.push(cast);v.data={part:'part3',boss:'boss1',stopped:'boss1',bodyWasStopped:true,partCast:'partcast',completed:'partcast',effectResolved:true,name:'左柱'};break;
  case '07':req.rows.push(cast);v.tick=540;v.data={cast:'partcast',actualSettlement:true,sameCycle:true,source:'lamp/3',name:'东灯',effect:'heal',target:'boss',before:100,after:118};break;
  case '08':req.rows.push({...cast,family:'projectile'},{...cast,origin:'derived',parentID:i,causeID:i,type:'projectile.hit',unit:'hp',before:100,after:60});v.data={firstRoot:i,hitRoot:i,firstNativeProjectile:true,interceptible:true,legalWindow:true,target:'player',before:100,after:60,direction:'右侧'};break;
  case '09':case '10':{const kind=id==='09'?'enhance':'star',coin=id==='09'?'stone':'essence';v.data={kind,currency:coin,onlyDeniedBy:coin,uid:'r7',currentUID:'r7',quoteRev:'q8',liveQuoteRev:'q8',eligible:true,otherGates:true,now:2,cap:5,next:3,cost:150,balance:125,reserve:6};break}
  case '11':v.data={gap:1,applied:true,rushEligible:false,reason:'尚不可蓄势',stage:f.encounterId,open:['曲池']};break;
  case '12':{const p={id:'control',buff:false,result:'lose',tick:720,enemy:'plan/1',floor:f.floor,baseLoadout:c.setupFingerprint,clock:'fixed120'};
    for(const k of ['seed','sourceSHA','srcTree','rulesVersion','saveEpoch','inputTapeHash'])p[k]=c[k];
    v.data={control:p,rush:{...p,id:'treated',buff:true,tick:960},shadowPrice:true,onlyChanged:'rush'};break}
 }
 const pkg={context:{...c},key:f.diagnosisKey,encounter:f.encounterId,enemy:'plan/1',selection:{uid:'r7',kind:v.data.kind,quoteRev:'q8'},receipts:[v]};
 return {req,v,pkg};
}
const fixtureM={...M,runtimeAdmission:{...M.runtimeAdmission,admittedRichProfiles:[{sourceSHA:'fixture:director-v15',srcTree:'fixture:director-tree',rulesVersion:'fixture-v15'}]}};
const run=q=>selectU3(fixtureM,TEST,q.req,new Map([[JSON.stringify(['fixture:director-v15','fixture:director-tree','fixture-v15']),()=>q.pkg]])),
 raw=q=>selectU3(M,R,q),N={floor:0,cross:0,negative:0,special:0,root:0};
for(const f of M.floorBindings){
 const q=fixture(f.u3Id,f.floor),v=run(q);assert.equal(v.u3Id,f.u3Id,'F'+f.floor);assert.equal(v.auditId,'MISS_'+f.questionId);assert(!v.text.includes('{'));N.floor++;
 for(const id of f.independentU3Ids){const z=run(fixture(id,f.floor));assert.equal(z.u3Id,id);assert(!z.text.includes('{'));N.cross++;}
}
const no=(id,name,fn)=>{const q=fixture(id);fn(q);assert.equal(run(q).u3Id,null,name);N.negative++},
 yes=(id,opts,fn,variant)=>{const q=fixture(id,null,opts);fn(q);const z=run(q);assert.equal(z.u3Id,id);assert.equal(z.variant,variant);assert(!z.text.includes('{'));N.special++};
for(const [id,k,x] of [
 ['01','near',['e1','e1']],['01','liveSimultaneousPinch',false],['02','reachableShooter','missing'],['03','shieldOnlyHits',1],['03','missedRealFracture',false],
 ['04','moved',false],['04','unit','shield'],['04','actualVictim','ally'],['04','after',100],['05','tailDodge',false],['05','sameLivingBossSequence',false],
 ['06','bodyWasStopped',false],['06','effectResolved',false],['06','completed','anotherCast'],['07','actualSettlement',false],['07','after',100],
 ['08','interceptible',false],['08','hitRoot','inflight'],['08','legalWindow',false],['09','reserve',140],['09','onlyDeniedBy','stone+essence'],['09','liveQuoteRev','stale'],
 ['10','cap',2],['10','otherGates',false],['11','open',null],['11','rushEligible',true],['11','gap',2],['12','shadowPrice',false],['12','onlyChanged','equipment']
])no(id,id+':'+k,q=>q.v.data[k]=x);
no('07','input close is not supply settlement',q=>q.v.tick=388);no('07','wrong supply cast',q=>q.v.data.cast='differentCast');
no('01','non piercing gu route',q=>{q.req.form='gu';q.v.route='R_Q1_fuse'});no('08','native gap cannot grant reflection',q=>{q.req.form='gu';q.v.route='R_Q8_gap'});
no('11','stage from other report',q=>q.v.data.stage='F999');no('03','enemy cast not player shield contact',q=>q.req.rows.forEach(o=>{if(o.castUID==='mainCast')o.castUID='other'}));
no('08','flying projectile is not a settled hit',q=>q.req.rows=q.req.rows.filter(o=>o.type!=='projectile.hit'));
no('02','malformed shot',q=>q.v.data.shots[0]=null);no('04','string is not a boolean',q=>q.v.data.moved='false');no('09','string is not a quote eligibility',q=>q.v.data.otherGates='false');
no('02','same side',q=>q.v.data.shots[1].side='左侧');no('02','same root',q=>q.v.data.shots[1].root=q.v.data.shots[0].root);
no('07','spawn not confirmed',q=>q.v.data.effect='spawn');no('12','input',q=>q.v.data.rush.inputTapeHash='other');no('12','treatment changed item',q=>q.v.data.rush.baseLoadout='other');
no('12','one win',q=>q.v.data.control.result='win');no('12','enemy differs',q=>q.v.data.rush.enemy='other');
for(const k of M.runtimeAdmission.boundContext)no('04','mixed '+k,q=>q.pkg.context[k]=typeof q.pkg.context[k]==='string'?'other':q.pkg.context[k]+1);
for(const id of ['01','04','06','08']){no(id,'wrong verb '+id,q=>q.v.verb='wrong');no(id,'other phase '+id,q=>q.v.phase='999/0/1/0')}
no('04','route list cannot be matched as substring',q=>q.req.legalRouteIds='foreign/'+q.v.route+'/not-a-route');no('04','route forbidden',q=>q.req.legalRouteIds=[]);no('04','eligibility unknown',q=>q.req.practiceReady=false);no('09','other original',q=>q.pkg.selection.uid='other');
no('09','other action',q=>q.pkg.selection.kind='star');no('09','practice is not formal',q=>{q.req.context.encounterMode='practice';q.pkg.context.encounterMode='practice';q.req.rows.forEach(o=>o.encounterMode='practice')});
no('04','contradicting duplicate',q=>q.pkg.receipts.push({...q.v,data:{...q.v.data,before:999}}));no('04','wrong key',q=>q.pkg.key='v15.F565.Q4.explain');
no('04','reassign previous pass to failure',q=>{Object.assign(q,fixture('04',null,{seal:'pass'}));q.v.creditedRoot=q.v.anchor});
yes('07',{},q=>Object.assign(q.v.data,{effect:'spawn',born:true,children:['a','b']}),'spawn');yes('11',{},q=>q.v.data.open=[],'noOpenAcupoint');
yes('12',{},q=>q.v.data.rush.tick=360,'earlier');yes('12',{},q=>q.v.data.rush.tick=720,'same');yes('04',{},q=>q.pkg.receipts.push(structuredClone(q.v)),'base');
yes('04',{seal:'pass'},q=>assert.equal(diagnose(TEST,q.req).id,'EXAM_PASSED'),'base');yes('12',{mods:['hit']},q=>assert.equal(diagnose(TEST,q.req).id,'RECORDED_HIT'),'base');
{
 const a=fixture('04'),b=fixture('12',a.req.floor),s=fixture('09',a.req.floor);a.pkg.receipts.push(b.v,s.v);a.pkg.selection=s.pkg.selection;
 assert.equal(run(a).u3Id,'04');a.pkg.receipts.reverse();assert.equal(run(a).u3Id,'04');N.special+=2;
 const x=fixture('11'),y=fixture('12',x.req.floor),z=fixture('09',x.req.floor);x.pkg.receipts.push(y.v,z.v);x.pkg.selection=z.pkg.selection;
 assert.equal(run(x).u3Id,'12');x.pkg.receipts=x.pkg.receipts.filter(v=>v.family!=='12').reverse();assert.equal(run(x).u3Id,'11');N.special+=2;
}
for(const mode of ['daily_raid','true_kill']){assert.equal(run(fixture('04',null,{mode})).kind,'noU3');N.negative++}
for(const mod of ['win','noTerminal','twoTerminals','mixAttempt','unknownSHA']){assert.equal(run(fixture('04',null,{mods:[mod]})).kind,'noU3');N.negative++}
{const q=fixture('09',15,{m4:true}), key=JSON.stringify([q.req.context.sourceSHA,q.req.context.srcTree,q.req.context.rulesVersion]);
 const got=selectU3(M,R,q.req,new Map([[key,()=>q.pkg]]));assert.equal(got.u3Id,null);assert.equal(got.kind,'r15');N.negative++}
const g=build({floor:150,m4:true,mods:['hit']}),good=raw(g),h=g.rows.find(x=>x.family==='hit'),te=g.rows.find(x=>x.terminal);
assert.equal(good.auditId,'RECORDED_HIT');assert.equal(good.kind,'r15');N.root++;
assert.deepEqual(raw({...g,rows:[...g.rows,...g.rows].reverse()}),good);N.root++;
for(const q of [
 {...g,rows:[...g.rows,{...h,tick:h.tick+1,sourceUID:'enemy/14',before:h.after,after:33}]},
 {...g,rows:g.rows.map(z=>z!==te?z:{...z,rootEventID:'["other","event/1"]',causeID:'["other","event/1"]',parentID:'["other","event/1"]'})},
 {...g,rows:g.rows.map(z=>z!==te?z:{...z,parentID:null})}
]){const v=raw(q);assert.equal(v.kind,'noU3');assert.equal(v.text,null);assert.equal(v.action,null);N.root++;}
const empty={...te,rootEventID:'',parentID:null,causeID:null};
const impossible=raw({...g,rows:g.rows.map(z=>z===te?empty:z)});assert.equal(impossible.kind,'noU3');assert.equal(impossible.text,null);N.root++;
const record={...g,rows:[empty]};assert.equal(raw(record).auditId,'LOSS_ONLY');assert.equal(raw(record).kind,'r15');N.root++;
const real=JSON.parse(execFileSync(process.execPath,['--disable-warning=ExperimentalWarning','scripts/research/v15-combat/validate-v15-combat-specs.ts','--practice-sample'],{encoding:'utf8',maxBuffer:1e7}));
const mv=raw(real);assert.equal(real.rows.length,400);assert.equal(mv.auditId,'RECORDED_HIT');assert.equal(mv.u3Id,null);assert.equal(mv.kind,'r15');assert.deepEqual(raw({...real,rows:[...real.rows,...real.rows].reverse()}),mv);N.root+=2;
console.log('R16: 7 pinned blobs, 48 C4/R15/U16 joins, 12 literal U3 families. Synthetic selections/checks:',N);
console.log('M4 F150:',real.rows.length,'rows;',mv.auditId,'only. Rich profiles / actual participants: 0 / 0.');
JS
```

实跑环境 Node 24.24.0，源对象与上表一致。旧 R15 的 170 项回归仍通过；R16 合成输出为 **48 主类 + 192 跨关条件**，另有 **80 项拒绝、11 项分支/并列/幂等、9 项原根生命周期与 M4 样本检查**。4 条条件在每一层都必须经过相同的来源、同物/同对照和资格检验；192 绝非 192 场玩家真实卡关。固定 M4 F150 复算 400 行，最终只保留 RECORDED_HIT；误将 M4 reader 注入空发布表也不显示专业败因。未实测最终 UI、收入或真人理解。

反例中，Q7 原生施法后第 148 刻仍不能讲“已回血”，必须是同一 cast 的第 300 刻实际兑付；千蛊的无签合法路线不能建议“一剑穿过去”；仅穿隙可过的 Q8 不建议化解；另一个楼层的“高你一境”不替换本关。路线资格必须是精确 ID 数组，不能对字符串做子串匹配。
