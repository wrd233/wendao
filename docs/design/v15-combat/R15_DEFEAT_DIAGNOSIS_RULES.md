# R1.5｜战败后只说一件有证据的事

**交付**：[机读决策表](./r15-defeat-diagnosis-rules.json)。先问“这一局的终局和考题是否可复核”，再选一条事实，最后附一个可点的同敌试演动作。不输出战力建议、概率或付费入口。举例：部件还剩 18 HP、上限是 100，只有**硬截止真快照**与**整道题确实未过线**同时成立，才能说“部件在截止时仍余 18% 气血”。不能从画面位置猜“右下柱”，也不能把“票据已消耗”说成“柱已拆”。

## 输入和输出

- 输入 `{context, floor, examId, rows, quote?, form?, legalRouteIds?, practiceReady?}`。context 是**开场封存**的 9 字段；rows 为同一不可写旁路的 27 字段 Observation，不接客户端自报统计。九字段及真实源 SHA、树、模式、层号全部匹配。可为复核保留必要行；**缺信息不解释为零**。禁止从另一场试演借数据。真实源见 `4a612569…:src/engine/towerInk/{observation,ticketLedger,practiceArena}.ts`、`src/engine/combatBudget/quote.ts`。
- **现场不写盘**：回合结束、收到可信的 `family=encounter,terminal=true,type=lose|timeout` 再运行一次。普通胜局、进行中、未识别、不可信或模式不适配均只返回一个不可归因的哨兵 ID，不弹“失败”。试演可用其自身身份作回顾，不回流正式战报。
- 输出 `{id,diagnosisKey,params,text,action,quoteReason,evidence}`。C4 的 48 个键原样保留作路由（含 12 位正王、3 位客座）；不直接朗读 C4 的预设失败句。只要数字不可核验就用不带该数字的下一级。证据保留原根、当刻、相位、前后值及单位；战斗不读本输出。U3 十二套正式文案只在 1.6 对接，不自造此前端 ID。
- `practiceReady/legalRouteIds` 由现有名册、兵形、封禁与同敌试演可用性**在选择时**读取；只推荐当前可用的无指定人、零蛊路线。未知就只提示重看。重演由玩家另行选择；没有自动触发、扣丹、经验、掉落、首奖或存档写入。
- 世界模式不套塔题。75 秒讨伐即使零碎管也可能生还获胜；120 秒真杀超时不是击杀。有关世界王的未来提示必须接真实终局与其独立动作回执，见 [世界王双态表](./r15-worldboss-15kings.json)。普通 M4 受击不能反推出世界王破法成功。M4 实测挂载通用旁路后，讨伐到时获胜、真杀到时未杀、真杀双亡、真杀王死四臂均有专用终态，却各返回 0 条通用终局行：`stepWorldBossArena` 在通用 `stepArena` 返回后才通过 `progress` 收束世界王，不能强行套用塔的 `finishAttempt`。

## 如何选唯一分支

顺序由 JSON 的 `rules[].priority` 确定，号小先选。有效失败 → 核对层号与主考（副考不叠强制题）→ 校验导演终结统计 → Q6 硬截止实体快照（可选）→ 八题对应的过线/未过线 → 同一活根的不在时窗拒绝 → 一次可复核的原生受击 → 同局配装报价上下文 → 只报结束刻。拒绝原因不授权支出；`OUTSIDE_WINDOW` 可能是早、晚或逆序请求，不把它译成“你按迟了”。报价 `reasons` 可能描述前/后任一套装备，不能证明“没装备主兵导致败局”。`available:false` 不显示 0%。“已过考题”不等于战斗获胜。

**两层证据，不伪报实装**：M4 已有角色受击、有限票据与正式 `finishAttempt` 输出。M4 的 `runPracticeEncounter` 当前配置空规则，缺省源指纹填 `unknown`；这种回放不支持可信归因。要复现请显式传入精确源 SHA、树和 epoch。M4 未导出 C4 的完整导演终结统计/部件截止快照。如果标注 M4 的流自称含有这些记录，直接返回 `EVIDENCE_CONFLICT`。机读表的 `sourceProfiles` 是前端构建时冻结的 SHA + src tree 白名单（从不读取请求自报的能力旗标），现在没有一项允许专业导演记录。Wave 2 合拢并用同场重放验证后，才加入对应发布 SHA、树与 `examFinals:true`。下文自测仅给本地纯函数另传一个明示的合成源，绝不伪装成真实 Git 提交。下列新类型是 Wave 2 **待接的只读投影**；不得为生成诊断造根、补结算或把“未采到命中”反推为“零次”。

| 题 | 导演在所有有效轮次结清后可以发出的事实 | 不能当作缺解的情况 |
|---|---|---|
| Q1 合围 | 同一批有效360刻内不同标记者终结数；取合规最佳批次 | 同一只连续中三剑 |
| Q2 射源 | 单轮封源数 **或** 同轮被实体拦截的不同箭数；两条路线都要有统计才判失败 | 两轮各挡一箭不能凑两枚；合法挡两箭不可判失败 |
| Q3 空门 | 独立活空门的实际打开次数 | 面板破防、绕侧、影子接触 |
| Q4 突袭 | 两道真实锁向都落判时，避让、化解或代承且主角当刻存活的根数 | 只有一道锁、受击对象不同、护弧动画但未接触 |
| Q5 换相 | 至少两个暴露世代已出现，实击过的不同世代数 | 同相连击；敌人未开第二相就结束 |
| Q6 部件 | 真部件关闭或副读条取消数；可附截止时部件实血/上限 | 击中不可断本体、票据成功、正血但已由开关关门 |
| Q7 灯供 | 300刻兑现时可核验的被阻止供给轮数 | 148刻关闭输入窗不是阻止结算 |
| Q8 弹轮 | 真实危险弹轮的过隙／拦截／擦弹次数按轮去重 | 无弹站位、光效、派生回流 |

### 专门投影的内外边界

`exam.final.Qn.opportunities` 以及各 `exam.final.Qn.<metric>` 在最终导演结清时由引擎出具，结构见 JSON.metrics：`sourceUID=exam/director, family=exam.audit, origin=derived, accepted=true, terminal=false, before=null, after=非负整数, unit=count`，在终局同刻、同相，用同一条已存在的原生根作只读引文，`rootEventID=parentID=causeID`；无合格根或轮次尚不完整，不发。Q2 的第二统计单独命名，不能假装沿用单字段。这里的“最大单轮数”“不同世代数”等是导演有全局计数时的**实值**，不是 UI 以日志行数拼成。HTTP/客户端任意 JSON 不得充当可信导演。

`exam.part.deadlineHp` 必须是对应真实原生读条、活部件的硬截止快照：同根同相同 targetUID/partUID/castUID，单位 `hpOfMax`，before=当刻上限，after=当刻剩余。该信号只说明该部件；还需同局 Q6 有完整不及格记录。多个部件最后截止同刻时不挑一个冒充“唯一问题”。最大血量未知、换相、过期或歧义只显示 Q6 一般事实。原生票据的 `accepted` 从不当作这个后件。

## 可直接移交的确定性参考归约器（纯函数，不接入生产）

```js
// Node 24 or an ES module. No I/O, globals, timers, mutation or game calls.
export function diagnose(spec, req) {
  const str = v => typeof v === 'string' && v.trim() !== '';
  const int = v => Number.isSafeInteger(v) && v >= 0;
  const finite = v => typeof v === 'number' && Number.isFinite(v);
  const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const c = req?.context, flags = {always:true}, values = {}, seenKeys = [...spec.contextKeys,...spec.rowKeys];
  let floor, profile, witness = [], quoteCode = null;
  const result = () => {
    const r = spec.rules.find(r => (!r.examId || r.examId === floor?.examId) && flags[r.predicate]);
    if (!r) throw new Error('bad static diagnosis rule table');
    const p = Object.fromEntries(r.params.map(k => [k,values[k]]));
    if (Object.values(p).some(x=>x==null)) throw new Error('unbound static placeholder');
    const route = r.practiceAction==='native' && req.practiceReady===true
      && Array.isArray(req.legalRouteIds) && spec.routes.find(s=>s.examId===floor?.examId
        && floor.nativeRouteIds.includes(s.id) && s.forms.includes(req.form) && req.legalRouteIds.includes(s.id));
    const action = r.practiceAction==='none' ? {kind:'none'} : route
      ? {kind:'offerSameEnemyPractice',routeId:route.id,text:route.practiceText,seed:c.seed,floor:floor.floor}
      : r.practiceAction==='compare' && req.practiceReady===true
        ? {kind:'offerSameEnemyComparison',text:spec.compareAction,seed:c.seed,floor:floor.floor}
        : {kind:'reviewReplay',text:'重看同一局的预告与结算，不改配装。'};
    return {id:r.id, diagnosisKey:(r.practiceAction==='none' ? null : floor?.diagnosisKey??null),
      params:p,text:r.template.replace(/\{(\w+)\}/g,(_,k)=>{
        const n=p[k]; if(k!=='beforeHp'&&k!=='afterHp')return String(n);
        if(n>0&&n<0.01)return '不足0.01'; const rounded=Number(n.toFixed(2));return n===rounded?String(n):'约'+rounded;
      }),action,quoteReason:quoteCode,evidence:witness};
  };
  const reject = k => (flags[k]=true,result());
  if (!object(c)||!spec.contextKeys.every(k=>k==='seed'?int(c[k])&&c[k]<=0xffffffff:str(c[k])&&c[k]!=='unknown')
      || !['tower','practice','daily_raid','true_kill'].includes(c.encounterMode)) return reject('invalid');
  if (['daily_raid','true_kill'].includes(c.encounterMode)) return reject('world');
  if (!int(req.floor)||!str(req.examId)||!Array.isArray(req.rows)) return reject('invalid');
  floor = spec.floorTable.find(f=>f.floor===req.floor);
  if (floor && floor.examId!==req.examId) return reject('invalid');
  const admission=spec.sourceProfiles.find(s=>s.sourceSHA===c.sourceSHA&&s.srcTree===c.srcTree);
  if(!admission)return reject('invalid');
  const keys = spec.rowKeys, unique = new Map();
  for (const x of req.rows) {
    if (!object(x)||!seenKeys.every(k=>Object.hasOwn(x,k))
      || !spec.contextKeys.every(k=>x[k]===c[k])||!int(x.tick)||!str(x.phaseID)
      || !['native','derived'].includes(x.origin)||typeof x.rootEventID!=='string'||typeof x.sourceUID!=='string'
      || ![x.before,x.after].every(n=>n===null||finite(n))
      || ![x.parentID,x.targetUID,x.partUID,x.castUID,x.causeID,x.rejection].every(n=>n===null||typeof n==='string')
      || typeof x.terminal!=='boolean'||typeof x.accepted!=='boolean'||!str(x.family)||!str(x.type)||!str(x.unit)
      || (x.accepted?x.rejection!==null:!str(x.rejection))) return reject('invalid');
    // Encounter is pinned from launch, not guessed from a supplied key or a singleton terminal.
    if (x.phaseID.split('/')[0]!==String(req.floor)) return reject('invalid');
    unique.set(JSON.stringify(keys.map(k=>x[k])),x);
  }
  const rows = Array.from(unique.values());
  const term = rows.filter(x=>x.family==='encounter'&&x.terminal);
  if (!term.length) return reject('notLoss');
  if (term.length!==1) return reject('invalid');
  const end=term[0];
  if(end.sourceUID!=='arena'||end.origin!=='derived'||!end.accepted||end.unit!=='hp'||end.before!==null
    || !finite(end.after)||end.after<0||(end.type==='lose'&&end.after>0)||(end.type==='timeout'&&end.after<=0)||end.targetUID!==null||end.partUID!==null||end.castUID!==null
    || !['win','lose','timeout'].includes(end.type)||rows.some(x=>x.tick>end.tick && x.type!=='ticket'))return reject('invalid');
  if(end.type==='win')return reject('notLoss');
  if(!floor)return reject('unsupportedFloor');
  profile=spec.evidenceProfiles.find(v=>v.examId===floor.examId);
  const rootInAttempt = s=>{try{const a=JSON.parse(s);return Array.isArray(a)&&a.length===2&&a[0]===c.attemptID&&str(a[1])}catch{return false}};
  const natives=rows.filter(x=>x.origin==='native' && x.accepted && !x.terminal && x.parentID===null && x.causeID===null
    && str(x.sourceUID)&&rootInAttempt(x.rootEventID) && ['attack','hit','cast','projectile'].includes(x.family));
  const groups=new Map();
  for(const x of natives.filter(n=>n.family==='hit'||n.family==='attack')){
    const key=JSON.stringify([x.rootEventID,x.family,x.type,x.sourceUID,x.targetUID,x.phaseID,x.partUID,x.castUID,x.tick]);
    if(groups.has(key)||(x.unit==='hp'&&(!finite(x.before)||!finite(x.after)||x.after<0||x.before<=x.after)))return reject('conflict');
    groups.set(key,true);
  }
  const anchors=(x)=>natives.filter(n=>n.rootEventID===x.rootEventID&&n.phaseID===x.phaseID&&n.tick<=x.tick);
  const chain=x=>x.origin==='derived'&&rootInAttempt(x.rootEventID)&&x.parentID===x.rootEventID&&x.causeID===x.rootEventID&&anchors(x).length>0;
  const cmp=(a,b)=>a<b?-1:a>b?1:0;
  const pick=a=>a.slice().sort((x,y)=>y.tick-x.tick||cmp(JSON.stringify(keys.map(k=>x[k])),JSON.stringify(keys.map(k=>y[k]))))[0];
  const proof=x=>({tick:x.tick,phaseID:x.phaseID,rootEventID:x.rootEventID,castUID:x.castUID,partUID:x.partUID,
    sourceUID:x.sourceUID,targetUID:x.targetUID,type:x.type,before:x.before,after:x.after,unit:x.unit});
  values.endTick=end.tick; values.elapsedSeconds=Number((end.tick/120).toFixed(2)); witness=[proof(end)];
  const k=spec.metrics, pfx=k.typePrefix+floor.examId+'.';
  const finals=rows.filter(x=>x.family===k.family && x.type.startsWith(k.typePrefix));
  if(!admission.examFinals && rows.some(x=>x.family===k.family))return reject('conflict');
  const own=finals.filter(x=>x.type.startsWith(pfx));
  const allowed = [k.coverage,...profile.alternatives.map(a=>a.metric)];
  const facts=new Map();
  for(const x of own) {
    const m=x.type.slice(pfx.length);
    if(!allowed.includes(m)||!chain(x)||x.sourceUID!==k.sourceUID||x.terminal||!x.accepted
      ||x.before!==null||!int(x.after)||x.unit!=='count'||x.tick!==end.tick||x.phaseID!==end.phaseID
      ||x.targetUID!==null||x.partUID!==null||x.castUID!==null||facts.has(m))return reject('conflict');
    facts.set(m,x);
  }
  if(finals.length!==own.length||new Set(own.map(x=>x.rootEventID)).size>1)return reject('conflict');
  const sealed=allowed.every(m=>facts.has(m))&&facts.get(k.coverage).after>=profile.requiredOpportunities;
  if(sealed) {
    const passed=profile.alternatives.find(a=>facts.get(a.metric).after>=a.atLeast);
    const which=passed??profile.alternatives[0];
    values.got=facts.get(which.metric).after;values.need=which.atLeast;
    if(profile.alternatives[1])values.other=facts.get(profile.alternatives[1].metric).after;
    flags.passed=!!passed;flags.failed=!passed;
    witness=[proof(end),...allowed.map(m=>proof(facts.get(m)))];
    if(flags.failed && floor.examId==='Q6'){
      const snapshots=rows.filter(x=>x.family===k.family&&x.type===k.partSnapshot);
      const valid=snapshots.filter(x=>x.sourceUID===k.sourceUID&&chain(x)&&x.accepted&&!x.terminal&&str(x.castUID)&&str(x.partUID)
        && str(x.targetUID)&&x.unit==='hpOfMax'&&x.before>0&&finite(x.after)&&x.after>=0&&x.after<=x.before
        && anchors(x).some(n=>n.family==='cast' && n.castUID===x.castUID && n.partUID===x.partUID && n.targetUID===x.targetUID));
      // More than one part or deadline: name a part only if the latest sealed deadline is unambiguous.
      const maxTick=valid.reduce((a,x)=>Math.max(a,x.tick),-1);
      const latest=valid.filter(x=>x.tick===maxTick);
      if(snapshots.length===valid.length&&latest.length===1&&latest[0].after>0){
        const [x]=latest, u=x.after/x.before*100;
        values.hpPercent = u===100?'100%':u<1?'不足1%':Number.isInteger(u)?u+'%':'约'+Math.min(99,Math.max(1,Math.round(u)))+'%';
        flags.failedAndPart=true;witness.push(proof(x));
      }
    }
    return result();
  }
  const rejects=rows.filter(x=>x.type==='ticket' && !x.terminal && !x.accepted && x.rejection==='OUTSIDE_WINDOW'
    && x.unit==='uses'&&int(x.before)&&x.after===x.before&&chain(x) && x.tick<=end.tick);
  if(rejects.length){const ids=new Set(rejects.map(x=>x.rootEventID));values.rejectRoots=ids.size;flags.windowReject=true;
    witness.push(...[...ids].sort(cmp).map(id=>proof(pick(rejects.filter(x=>x.rootEventID===id)))));return result()}
  const hits=natives.filter(x=>x.family==='hit'&&x.targetUID==='player'&&/^enemy\/[0-9]+$/.test(x.sourceUID)&&x.unit==='hp'
     &&finite(x.before)&&finite(x.after)&&x.before>x.after&&x.before>0);
  if(hits.length){const h=pick(hits);flags.directHit=true;values.beforeHp=h.before;values.afterHp=h.after;
    witness.push(proof(h));return result()}
  const q=req.quote, v=q?.value;
  if(object(q)&&q.floor===req.floor&&['attemptID','setupFingerprint','sourceSHA'].every(s=>q[s]===c[s])&&object(v)){
    if(v.available===false&&spec.quotePolicy.unavailable.includes(v.reason)){flags.quoteUnavailable=true;quoteCode=v.reason}
    if(v.available===true&&Array.isArray(v.reasons)&&v.reasons.length&&v.reasons.every(z=>spec.quotePolicy.availableReasons.includes(z))
      && finite(v.targetDpsGain)&&finite(v.targetEhpGain)&&[v.before,v.after].every(pt=>object(pt)&&
        ['domain','mainLevel','fullCreditLevel','excessLevel','baseDps','targetDps','targetEhp','spread','spreadLimit'].every(k=>finite(pt[k])))){
      flags.quoteContext=true; flags.quoteNoMain=v.reasons.includes('NO_MAIN');flags.quoteBarrier=v.reasons.includes('BARRIER');quoteCode=[...new Set(v.reasons)].sort(cmp).join('|')
    }
  }
  return result();
}
```

## 实际复跑

仓库根目录在 Node 24 执行下面的命令，从本页提取**同一份**参考实现和夹具，不装依赖、不写工作树：

```bash
p=$(mktemp --suffix=.mjs)
awk '/^```js$/ {code=1;next} /^```$/ {code=0} code' docs/design/v15-combat/R15_DEFEAT_DIAGNOSIS_RULES.md > "$p"
node "$p"
```

下列小夹具仅合成可控记录，不冒充真战。每个向量同时反序、整组重发并检查不修改输入；另对全部48关逐个验证死亡/超时两个终局。M4真接口类型确认不等于已投产专门见证。

```js
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const root = process.cwd()+'/docs/design/v15-combat/';
const read=n=>JSON.parse(readFileSync(root+n,'utf8'));
const S=read('r15-defeat-diagnosis-rules.json'), C4=read('c4-48-exams-and-fixes.json');
const C3=read('c3-interactive-windows.json'), actions=new Set(S.routes.map(s=>s.id));
assert.equal(S.floorTable.length,48);assert.equal(S.evidenceProfiles.length,8);
assert.equal(new Set(S.rules.map(r=>r.id)).size,S.rules.length);
assert.deepEqual(S.rules.map(r=>r.priority),[...new Set(S.rules.map(r=>r.priority))].sort((a,b)=>a-b));
assert.equal(new Set([...S.contextKeys,...S.rowKeys]).size,27);
for(const f of S.floorTable){
 const e=C4.exams.find(x=>x.floor===f.floor);
 assert.equal(f.examId,e.questionId);assert.equal(f.diagnosisKey,e.diagnosisKey);assert.equal(f.bossId,e.bossId);
 const p=S.evidenceProfiles.find(x=>x.examId===f.examId);
 assert.deepEqual(p.alternatives,e.autoPass.anyOf.map(a=>({metric:a.metric,atLeast:a.value})));
 assert(C3.windows.some(w=>w.examId===f.examId));assert(f.nativeRouteIds.length>0);
 for(const id of f.nativeRouteIds){const r=C4.routes.find(r=>r.routeId===id);assert(actions.has(id)&&e.routeIds.includes(id)&&!r.requiredGuardians.length&&!r.requiresGu&&!r.requiresVenerable)}
}
const FIX={sourceSHA:'fixture:director-v15',srcTree:'fixture:director-tree',examFinals:true};
const TEST={...S,sourceProfiles:[...S.sourceProfiles,FIX]}; // never ship this assertion-only fixture profile
assert(S.sourceProfiles.every(x=>x.examFinals===false));
function build(t) {
 const f=S.floorTable.find(x=>x.floor===t.floor), p=S.evidenceProfiles.find(x=>x.examId===f?.examId)??S.evidenceProfiles[0];
 const c={sourceSHA:t.m4?S.pinnedCodex2SHA:FIX.sourceSHA,srcTree:t.m4?S.pinnedCodex2SrcTree:FIX.srcTree,rulesVersion:'fixture-v15',saveEpoch:'22',
  encounterMode:t.mode??'tower',attemptID:'attempt/F'+t.floor,seed:17,setupFingerprint:'load-1',inputTapeHash:'tape-1'};
 const R=i=>JSON.stringify([c.attemptID,'event/'+i]), phaseID=t.floor+'/0/1/0', endTick=3600;
 const native={...c,tick:120,rootEventID:R(1),parentID:null,origin:'native',sourceUID:'enemy/7',targetUID:'enemy/12',
  partUID:'part/1',phaseID,castUID:'cast/7',family:'cast',type:'nativeCast',before:null,after:null,unit:'cast',causeID:null,
  accepted:true,rejection:null,terminal:false};
 const end={...native,tick:endTick,origin:'derived',parentID:R(1),causeID:R(1),sourceUID:'arena',targetUID:null,partUID:null,
  castUID:null,family:'encounter',type:'lose',before:null,after:0,unit:'hp',terminal:true};
 const closed=(m,n)=>({...end,sourceUID:S.metrics.sourceUID,family:S.metrics.family,
  type:S.metrics.typePrefix+p.examId+'.'+m,after:n,unit:'count',terminal:false});
 const part=(patch={})=>({...native,tick:420,origin:'derived',parentID:R(1),causeID:R(1),sourceUID:S.metrics.sourceUID,
  family:S.metrics.family,type:S.metrics.partSnapshot,before:100,after:18,unit:'hpOfMax',...patch});
 const hp={...native,tick:240,rootEventID:R(2),sourceUID:'enemy/7',targetUID:'player',partUID:null,castUID:null,
  family:'hit',type:'body',before:100,after:76,unit:'hp'};
 const ticket={...native,tick:250,sourceUID:'player',origin:'derived',parentID:R(1),causeID:R(1),family:'interrupt',type:'ticket',
  before:0,after:0,unit:'uses',targetUID:'enemy/7',castUID:null,partUID:null,accepted:false,rejection:'OUTSIDE_WINDOW'};
 const pt={domain:1,mainLevel:2,fullCreditLevel:1,excessLevel:1,baseDps:1,targetDps:2,targetEhp:10,spread:2,spreadLimit:2.5};
 const quote=(value)=>({floor:t.floor,attemptID:c.attemptID,setupFingerprint:c.setupFingerprint,sourceSHA:c.sourceSHA,value});
 const quoted=(...reasons)=>quote({available:true,reasons,targetDpsGain:0.02,targetEhpGain:0,before:{...pt},after:{...pt,targetDps:2.04}});
 const req={context:c,floor:t.floor,examId:p.examId,rows:[native,end],form:'sword',legalRouteIds:f?.nativeRouteIds??[],practiceReady:true};
 const rows=req.rows;
 if(t.seal){
  rows.push(closed(S.metrics.coverage,t.opportunities??p.requiredOpportunities));
  for(const a of p.alternatives)rows.push(closed(a.metric,t.counts?.[a.metric]??(t.seal==='pass'?a.atLeast:0)));
 }
 for(const mod of t.mods??[]){
  switch(mod){
   case 'part':rows.push(part());break;
   case 'tinyPart':rows.push(part({after:0.02}));break;
   case 'wrongCast':rows.push(part({castUID:'cast/unseen'}));break;
   case 'wrongPart':rows.push(part({partUID:'part/unseen'}));break;
   case 'wrongPhase':rows.push(part({phaseID:t.floor+'/0/2/0'}));break;
   case 'partTie':rows.push(part(),{...native,rootEventID:R(3),partUID:'part/b'},part({partUID:'part/b',rootEventID:R(3),parentID:R(3),causeID:R(3)}));break;
   case 'zeroDen':rows.push(part({before:0}));break;case 'deadPart':rows.push(part({after:0}));break;
   case 'windowOnly':rows.push({...native,tick:148,origin:'derived',parentID:R(1),causeID:R(1),family:'exam',type:'exam.window.closed'});break;
   case 'ticketOk':rows.push({...ticket,accepted:true,rejection:null,after:1});break;
   case 'rejectTwice':rows.push(ticket,{...ticket,tick:251});break;
   case 'postTerminalTicket':rows.push({...ticket,tick:endTick+1,terminal:true,rejection:'TERMINAL'});break;
   case 'negativeHit':rows.push({...hp,after:-1});break;case 'losePositive':end.after=1;break;case 'timeoutZero':end.type='timeout';break;case 'zeroWin':end.type='win';break;
   case 'hit':rows.push(hp);break;case 'contradictHit':rows.push(hp,{...hp,after:82});break;
   case 'derivedHit':rows.push({...hp,origin:'derived',parentID:R(1),causeID:R(1),rootEventID:R(1)});break;
   case 'dropAlternative':rows.splice(rows.findIndex(r=>r.type.endsWith('destroyedProjectileCount')),1);break;
   case 'qAuto':req.quote=quote({available:false,reason:'AUTO_ONLY'});break;
   case 'qNoMain':req.quote=quoted('BARRIER','NO_MAIN');break;
   case 'qBarrier':req.quote=quoted('BARRIER');break;
   case 'qDomain':req.quote=quoted('DOMAIN');break;
   case 'qUnknown':req.quote=quote({available:false,reason:'NEW_OR_UNKNOWN'});break;
   case 'qWrong':req.quote={...quoted('NO_MAIN'),attemptID:'unrelated'};break;
   case 'duplicate':rows.push(...rows.map(r=>({...r})));break;case 'reverse':rows.reverse();break;
   case 'mixAttempt':rows.push({...native,attemptID:'other'});break;
   case 'mixFloor':rows.push({...native,phaseID:'999/0/1/0'});break;
   case 'wrongQ':req.examId='Q8';break;case 'unknownSHA':req.context={...c,sourceSHA:'unknown'};break;
   case 'win':end.type='win';end.after=56;break;case 'noTerminal':rows.splice(rows.indexOf(end),1);break;
   case 'twoTerminals':rows.push({...end,type:'timeout'});break;
   case 'conflictCount':rows.push(closed(p.primaryMetric,1));break;
   case 'foreignAnchor':rows.at(-1).rootEventID=R(99);break;
   case 'wrongDirection':rows.at(-1).type='exam.final.Q2.remoteThreatsStopped';break;
   case 'noLegalRoute':req.legalRouteIds=[];break;case 'wrongForm':req.form='thunder';break;
   default:throw new Error(mod);
  }
 }
 return req;
}
let checks=0;
for (const t of S.testVectors) {
 const req=build(t), start=JSON.stringify(req), v=diagnose(TEST,req);
 assert.equal(v.id,t.expect,t.name);assert(!v.text.includes('{'),t.name);
 for(const [k,n] of Object.entries(t.params??{}))assert.equal(v.params[k],n,t.name+':'+k);
 if(t.action)assert.equal(v.action.kind,t.action,t.name);
 assert.deepEqual(diagnose(TEST,{...req,rows:req.rows.slice().reverse()}),v,t.name+': reverse');
 assert.deepEqual(diagnose(TEST,{...req,rows:[...req.rows,...req.rows]}),v,t.name+': duplicate');
 assert.equal(JSON.stringify(req),start,t.name+': mutation');checks++;
}
for (const f of S.floorTable) for(const status of ['lose','timeout']){
  const r=build({floor:f.floor,seal:'fail'});r.rows.find(x=>x.terminal).type=status;
  if(status==='timeout')r.rows.find(x=>x.terminal).after=1;
  const v=diagnose(TEST,r);assert.equal(v.id,'MISS_'+f.examId);assert.equal(v.diagnosisKey,f.diagnosisKey);checks++;
}
console.log('diagnosis:', S.floorTable.length, 'floor bindings;',S.rules.length,'unique ordered outcomes;',S.testVectors.length,'authored fixtures + 96 floor terminals;',checks,'passed; specialized facts synthetic, not production victory evidence');
```

### 冻结引擎实样，不是手造日志

Node 24.24.0 复跑得到：48 个 C4 层键、22 个有序结果；74 个具名夹具及 96 个逐层死亡/超时，**170 项通过**，不包含任何胜率承诺。另用真实 M4 `runPracticeEncounter` F150/Q7、seed 4151932302 的 400 行 Observation：冻结账在 7200 刻超时，主角剩 36.7823。最后一条可核验原生来袭是第 7116 刻「截云扇斩」，生命 54.1506 → 36.7823。归约结果仅 `RECORDED_HIT`、键 `v15.F150.Q7.explain`，绝不推断“漏灯”或“没打断”。将源改为 unknown 时返回 `NONE_INVALID`，不显示血量。本实验打开真实冻结运行时旁路，不是 V15 导演已落地，也不是对导致死亡的占比分析。

重演此探针需要本仓已有 M4 精确 Git 对象。以下命令从相同参考实现提取归约器，并同时核验真样本及不可信身份：

```bash
w=$(mktemp -d)
node --disable-warning=ExperimentalWarning scripts/research/v15-combat/validate-v15-combat-specs.ts --practice-sample > "$w/f150.json"
awk '/^```js$/ {i++;next} /^```$/ {if(i==1)exit} i==1' docs/design/v15-combat/R15_DEFEAT_DIAGNOSIS_RULES.md > "$w/check.mjs"
cat >> "$w/check.mjs" <<'JS'
import fs from 'node:fs'; import assert from 'node:assert/strict';
const raw = JSON.parse(fs.readFileSync(process.argv[2]));
const spec = JSON.parse(fs.readFileSync('docs/design/v15-combat/r15-defeat-diagnosis-rules.json'));
const good = diagnose(spec,raw), bad = diagnose(spec,{...raw,context:{...raw.context,sourceSHA:'unknown'}});
assert.equal(raw.rows.length,400); assert.equal(good.id,'RECORDED_HIT');
assert.equal(good.diagnosisKey,'v15.F150.Q7.explain'); assert.deepEqual(good.params,{beforeHp:54.1506,afterHp:36.7823});
assert.equal(good.evidence.at(-1).tick,7116); assert.equal(bad.id,'NONE_INVALID');
console.log(good.id,good.text,bad.id);
JS
node "$w/check.mjs" "$w/f150.json"
```
