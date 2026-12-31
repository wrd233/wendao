# Wave 2 · 四表入编蓝图

基线：Dot 1 Wave 1 `75d20056dd02ad269729336f8475342de2c3379c`。当前编码对照 `4a612569ba40081e0611ea85f02bc8b771068287`，不是该提交已经实装 C1–C4 的声明。

**输入一次，不手抄行。** C1 中的 120 行是 15 个 G0 核心和 105 个成长，C2 是 30 个兵形/作业格，C3 是 8 个题窗，C4 是 48 个关口及 25 条可选线路。编译期保留所有真实键、空值、嵌套判据、区间与 ID；生产执行应经下述只读查表及断言接入。不能把叙述字段当可执行公式，把战报当状态，也不能把全配置 JSON 搬进首页入口。

## 1 · 生成时：从已通过验收的原件制表

先跑 `node scripts/research/v15-combat/validate-v15-combat-specs.ts`，失败则拒绝生成。下面代码块依次当作带注释的同名文件。为避免把约 0.6 MB 的审阅注释送入首屏，生成两份：`as const` 的完整原文仅供**类型检查、测试或调试**；运行表只摘实际索引需要的列。运行表独立生成，不从完整表做运行时 import。每份输入的 SHA256 随生成值一并保存，防止蓝图/测试与新表串版。文件写入参数所给的**暂存目录**，不触碰线上存档；只有后续拥有生产写权的一方可选择安装到其 `src/data`。

```js
// file: generate-v15.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
const [source, output] = process.argv.slice(2)
if (!source || !output) throw Error('usage: node generate-v15.mjs INPUT_DIR OUTPUT_DIR')
const names = ['c1-guardians-105-nodes.json', 'c2-weapon-kit-synergies.json',
  'c3-interactive-windows.json', 'c4-48-exams-and-fixes.json']
const bytes = names.map(n => readFileSync(join(source,n)))
const [c1,c2,c3,c4] = bytes.map(b => JSON.parse(b.toString('utf8')))
const pins = Object.fromEntries(bytes.map((b,i)=>[names[i],createHash('sha256').update(b).digest('hex')]))
function count(label,rows,want,unique) {
  if (!Array.isArray(rows) || rows.length !== want || new Set(rows.map(unique)).size !== want)
    throw Error('invalid table: '+label)
}
count('nodes',c1.nodes,120,n=>n.guardianId+':'+n.nodeKey)
count('cells',c2.synergies,30,s=>s.weaponFormId+':'+s.kitId)
count('windows',c3.windows,8,w=>w.examId)
count('routes',c4.routes,25,r=>r.routeId)
count('exams',c4.exams,48,e=>e.floor)
if (![c1,c2,c3,c4].every(x=>x.runtimeBinding?.codex2SHA===c1.runtimeBinding.codex2SHA))
  throw Error('mixed engine binding')
const pick = (x,keys) => Object.fromEntries(keys.map(k=>{
  if (!Object.hasOwn(x,k)) throw Error('missing key '+k)
  return [k,x[k]]
}))
const rows = (xs,keys) => xs.map(x=>pick(x,keys.split(' ')))
const live = {
  hz:c3.hz, familyLimits:c1.familyLimits, nativeKinds:c1.runtimeBinding.nativeKindByDesignTrigger,
  nodes:rows(c1.nodes,'guardianId nodeKey primitiveId rarity unlockRealmIdx family rootTrigger cooldownTicks hardLockTicks maxChargesPerBattle maxTargets windowTicks maxRangeWorld observationType permanentMultiplierAdded producesRoot energyRefund'),
  // For actor-specific geometry, costs and upgrade profiles use the authoring DTO to build
  // the handler map. Missing handlers MUST be ineligible, never generic stat bonuses.
  nodeParameters:c1.nodes.map(n=>n.nodeKey==='G0'?{kind:'base'}:
    {kind:'variant',...pick(n.operation,['parameter','from','to','unit','coupledParameters'])}),
  forms:c2.forms.map(f=>pick(f,['weaponFormId','combatFormId','moveTableKey','arenaForm','styles'])),
  kits:rows(c2.kits,'kitId guardianIds gateId anyOfPrecedingPrimitives authoritativeStateKey'),
  cells:c2.synergies.map(s=>({...pick(s,'synergyId weaponFormId kitId gateId classification preferredStance allowedPartsByStance triggerRootFamily consumeTicketFamily windowTicks maxProcsPerWave maxProcsPerBattle maxTargets hardLockTicks observationType generatesRoot energyRefund permanentMultiplierAdded outputOrigin terminal'.split(' ')),
    op:pick(s.operation,['op','shareBps','delayTicks','keepAtDonorBps','selection','geometry','maxScheduledPackets'])})),
  windows:c3.windows.map(w=>({...pick(w,['examId','windowId','visualCueRef','family','openTick','closeTick','telegraphTicks','windowTicks','geometry']),
    witness:w.manual.observationType,maxAffectedTargets:w.manual.maxAffectedTargets})),
  exams:rows(c4.exams,'floor domain slot encounterId role questionId secondaryQuestionIds windowId cueId bossId formation placementWorld timing primaryParams autoPass mastery diagnosisKey routeIds rewardIdentity'),
  routes:rows(c4.routes,'routeId tacticId questionId requiredGuardians requiresGu requiresVenerable requiresRepeatBreak weaponFormIds')
}
const write = (name,defs)=>writeFileSync(join(resolve(output),name),
  '// GENERATED. No hand edits.\n'+Object.entries(defs).map(([key,val])=>
    'export const '+key+' = '+JSON.stringify(val)+' as const\n').join(''))
mkdirSync(resolve(output),{recursive:true})
write('v15-audit.raw.ts',{PINS:pins,C1:c1,C2:c2,C3:c3,C4:c4})
write('v15-live.raw.ts',{PINS:pins,LIVE:live})
```

`nodeParameters[i]` 与 `nodes[i]` 同源同序；保留原 `from/to/unit/coupledParameters`，不可把 string 枚举强行转成增伤数字。生成时重复键、删行、关键列丢失、混用运行时版本均拒绝；官方校验器对文件全集负责，单独的长度检查不能替代它。

## 2 · 编码时：一份真实 ID 的类型表；按需取数

下段复制为 `src/data/v15-code-ready.ts`；同目录放两份生成文件。部署时单独按战局懒载，不在首页或 120 Hz 热循环里造 Map。留在 `v15-audit.raw.ts` 的逐行 `operation.effect / eligibility / constraint`、`zeroGuCases`、`rootArbitration`、`C3.manual.predicate`、完整 `C4.routes.timeline` 是实现/测试的依据，不是让程序 eval 的脚本；未注册相应处理器或未能验证实际命中，一律拒绝，不能认定解题成功。

```ts
// file: v15-code-ready.ts
import type { GuardianId } from './starGuardians'
import type { FamilyRule, NativeEvent, TicketRequest } from '../engine/towerInk/ticketLedger'
import type { Observation } from '../engine/towerInk/observation'
import type { ArenaForm } from '../engine/towerInk/types'
import type { BattleForm, BattlePart } from '../engine/towerInk/moves'
import type { C1, C2, C3, C4 } from './v15-audit.raw'
import { LIVE } from './v15-live.raw.ts'

export type Guardian = (typeof C1.guardians)[number]
export type Node = (typeof C1.nodes)[number]
export type G0 = Extract<Node, {nodeKey:'G0'}>
export type Growth = Exclude<Node,G0>
export type CoreCase = (typeof C1.zeroGuCases)[number]
export type CoreId = Node['primitiveId']
export type Family = keyof typeof C1.familyLimits
export type Cell = (typeof C2.synergies)[number]
export type Form = Cell['weaponFormId']
export type Kit = (typeof C2.kits)[number]['kitId']
export type Stance = keyof Cell['allowedPartsByStance']
export type Win = (typeof C3.windows)[number]
export type Exam = (typeof C4.exams)[number]
export type Route = (typeof C4.routes)[number]
export type Question = Win['examId']
export type Clock = Pick<Win,'openTick'|'closeTick'>
export type Q4 = typeof C4.q4Fix.proposed
export type Q5Case = (typeof C4.q5BanCases)[number]
export type QParams<Q extends Question> = Extract<Exam,{questionId:Q}>['primaryParams']
export type Packet = Cell['operation']   // literal op/selectors, integer BPS & offset ticks
type Check<T extends true> = T
type Within<A,B> = [Exclude<A,B>] extends [never] ? true : false
export type SchemaChecks = [
  Check<Within<Node['guardianId'],GuardianId>>,
  Check<Within<GuardianId,G0['guardianId']>>,
  Check<Within<Node['rootTrigger'],keyof typeof LIVE.nativeKinds>>,
  Check<Within<(typeof LIVE.nativeKinds)[keyof typeof LIVE.nativeKinds],NativeEvent['kind']>>,
  Check<Within<(typeof LIVE.forms)[number]['arenaForm'],ArenaForm>>,
  Check<Within<(typeof LIVE.forms)[number]['moveTableKey'],BattleForm>>,
  Check<Within<Cell['allowedPartsByStance'][Stance][number],BattlePart>>,
  Check<Within<(typeof C2.kits)[number]['anyOfPrecedingPrimitives'][number],CoreId>>,
  Check<Within<Exam['windowId'],Win['windowId']>>,
  Check<Within<Exam['routeIds'][number],Route['routeId']>>,
  Check<Within<Win['manual']['observationType'],Observation['type']>>,
  Check<Within<Win['visualCueRef'],Exam['cueId']>>,
  Check<Within<Node['permanentMultiplierAdded']|Cell['permanentMultiplierAdded']|Cell['energyRefund'],0>>
]
type LiveNode = (typeof LIVE.nodes)[number]
type LiveCell = (typeof LIVE.cells)[number]
type LiveExam = (typeof LIVE.exams)[number]
function unique<R,K>(xs:readonly R[], key:(r:R)=>K): ReadonlyMap<K,R> {
  const m=new Map<K,R>()
  for (const r of xs) { const k=key(r); if(m.has(k)) throw Error('duplicate table key: '+String(k)); m.set(k,r) }
  return m
}
const nodeMap = unique<LiveNode,string>(LIVE.nodes,n=>n.guardianId+':'+n.nodeKey)
const cellMap = unique<LiveCell,string>(LIVE.cells,c=>c.weaponFormId+':'+c.kitId)
const floorMap = unique<LiveExam,number>(LIVE.exams,e=>e.floor)
const routeMap = unique(LIVE.routes,r=>r.routeId)
const windowMap = unique(LIVE.windows,w=>w.examId)
export const lookupNode = (guardian:GuardianId,key:Node['nodeKey'])=>nodeMap.get(guardian+':'+key)
export const lookupCell = (form:Form,kit:Kit)=>cellMap.get(form+':'+kit)
export const lookupFloor = (floor:number)=>floorMap.get(floor)
export const lookupWindow = (q:Question)=>windowMap.get(q)
export function routesAfterBan(e:LiveExam, guardian:GuardianId|null, form:Form|null) {
  return e.routeIds.flatMap(id=>{
    const r=routeMap.get(id); if (!r || r.questionId!==e.questionId) return []
    if (r.requiresGu!==0 || r.requiresVenerable || r.requiresRepeatBreak) return []
    if (guardian && r.requiredGuardians.some(g=>g===guardian)) return []
    return r.weaponFormIds.some(f=>f!==form) ? [r] : []
  })
}
// Convert an offset once at threat birth, not on each input. Fail closed on overflow.
export function absoluteWindow(w:Clock,t0:number):readonly [number,number] {
  if (!Number.isSafeInteger(t0) || t0<0 || !Number.isSafeInteger(w.openTick)
      || !Number.isSafeInteger(w.closeTick) || w.openTick<0 || w.openTick>=w.closeTick
      || !Number.isSafeInteger(t0+w.closeTick)) throw RangeError('invalid threat clock')
  return [t0+w.openTick,t0+w.closeTick]
}
export function isOpen(tick:number,[a,b]:readonly [number,number]) {
  return Number.isSafeInteger(tick) && tick>=a && tick<b
}
// FamilyRule is a team upper envelope; actor/node filters run separately BEFORE consumeTicket.
// An action cost and its protection class cannot be inferred from beneficial prose.
export function familyRule(family:Family,actionTicks:number,protection?:'control'|'ward'):FamilyRule {
  if (!Number.isSafeInteger(actionTicks)||actionTicks<=0) throw RangeError('positive action cost required')
  const limits=LIVE.familyLimits[family], rows=LIVE.nodes.filter(n=>n.family===family)
  if (!rows.length) throw RangeError('missing family')
  return {limit:limits.maxChargesPerBattle, hardLockTicks:limits.hardLockTicks, actionTicks,
    range:Math.max(...rows.map(n=>n.maxRangeWorld)),maxTargets:Math.max(...rows.map(n=>n.maxTargets)),
    ...(protection?{protection,recoveryTicks:limits.targetRecoveryTicks}:{})}
}
// Compile-time contract for the *future* pure preflight hooks, not exported by the M4 engine.
// Each primitive/selector needs an implementation. A partial registry fails a complete build.
export type PreflightContext = Readonly<{attemptID:string; phaseID:string; wave:number; tick:number;
  actor:TicketRequest['actor']; targets:TicketRequest['targets']; rootEventID:string}>
export type CheckRoot = (x:PreflightContext)=>boolean
export type MechanicHooks = Readonly<Record<CoreId,CheckRoot>>
export type SelectorHooks = Readonly<Record<Packet['selection'],CheckRoot>>
export type WindowHooks = Readonly<Record<Win['manual']['observationType'],CheckRoot>>
// This is deliberately a caller interface: do not read an Observation as an input capability.
export function passesCandidateGeometry(n:LiveNode, ctx:PreflightContext, hooks:Partial<MechanicHooks>) {
  const hook=hooks[n.primitiveId]
  if(!hook || !ctx.rootEventID || !Number.isSafeInteger(ctx.tick) || ctx.tick<0 ||
    ctx.actor.phaseID!==ctx.phaseID || !Number.isFinite(ctx.actor.hp) || ctx.actor.hp<=0 || !ctx.targets.length ||
    new Set(ctx.targets.map(t=>t.uid)).size!==ctx.targets.length ||
    ctx.targets.length>n.maxTargets || ctx.targets.some(t=>!t.uid || t.phaseID!==ctx.phaseID || !Number.isFinite(t.hp) || t.hp<=0 ||
      !Number.isFinite(t.distance) || t.distance<0 || t.distance>n.maxRangeWorld || t.lineOfSight!==true || t.hit!==true))
    return false
  return hook(ctx)
}
// Do not issue a root from these helpers. The only authority is a real native event plus the ledger.
// No side effects, wallet/Store handles, clock access, battle RNG, UI, rendering or audio here.
```

## 3 · 接入边界：谁造根、谁登记、谁观测

| 信号 | 源表 → M4 实际字段 | 可以直接交给账本 | 必须留在 Wave 2 调度器的工作 |
|---|---|---|---|
| G0 挡弹/救援 | C1 `rootTrigger` 由 `runtimeBinding.nativeKindByDesignTrigger` 映射到 `NativeEvent.kind`；个人 `cooldownTicks` 与族 `hardLockTicks` 是两件事 | 原生实体更新从 `issueRootEvent('native',sourceUID,tick,event)` 取得真实 ID；`FamilyRule.limit` 是队伍族的总券 | 先核持有/有效节点、独立个人冷却/券、受体恢复世代、真效后件。调用 `passesCandidateGeometry` 只代表“通过几何与已注册处理器”，不是可消费证明。多个候选先按 C1.rootArbitration 选唯一者，**再**调用 `consumeTicket`。拒绝者零扣、零预占。目标恢复若从释放后算，不能只靠 M4 核销刻的 recoveryTicks。 |
| C2 二阶分账 | `triggerRootFamily=nativeAttack → kind=attack`；请求 `family=consumeTicketFamily`，非 `family=triggerRootFamily`；`outputOrigin=derived` 是成功输出性质 | 合法请求输入 `origin:'native'`；成功回执 `{accepted:true,origin:'derived',rootEventID,parentID,targetUIDs,actionAt,energy:0}`。空/旧/失配根拒绝 | 前置准备来自另一已发生的权威实体变化（最小年龄 1t、根异名）、K1–K6 唯一选定、live UID/部件/真轨迹、甲乙技能段、格/波上限、整数 BPS 守恒、无根无回能。数据的 `preferredStance` 是偏好，是否能接由 `allowedPartsByStance` 与真实打中决定。提交后接收方换相，只丢迟到份，**不退款**。 |
| C3 可互动窗 | `absoluteWindow(w,t0)` 对应 `NativeEvent.open/close`；不得靠鼠标时间生成 | 威胁真正出生时才能发 cast/projectile 根；后来在半开区间内请求。本版 `observeImpact` 给已决的 hit/attack 根开的是 `[s.tick,s.tick+1)`，不可把它强行延长 | `partUID / phaseID / castUID`、资格、移动/命中、真部件断裂均由模拟采样。`consumeTicket` 的通用 `type:'ticket'` 不能当 C3 的 `exam.*` 精通见证；契约后件观察须在权威世界真正改变后才增加。 |
| C4 排班/诊断 | `floor` 只查 48 关；三客座仍各用原 floor 的奖励归属 | `runPracticeEncounter(state,overrides,floor,options={})` 输入已准备状态；显式传 seed/tape/attemptID/sourceSHA/srcTree/saveEpoch；返回 `summary, observations` 等，不能入结算 | `summary.won`、通得过 Auto 判据、Manual 精通是三个不同谓词；C4 formation 的 `beastId` 是图鉴标签，不能把它再生成为一只敌人。M4 试演目前使用空 family rule 表；不得以接线通过推出新机制已装。 |
| 定价 | `pricing.ts` 的 `BudgetClaim.eventID` 属于付费净变化的报价，不是上述局内 `rootEventID` | `compileClaims` 拒同一报价来源跨轴两花；`domainBudget` 只离线评估 | 绝不从 120 Hz、观察日志、换装列表循环触发报价；生存不乘回伤害；战斗层不碰 Store 经济。 |

**版本检针。** 两个 `runtimeBinding` 超集/改名看起来相似并不等于已挂好：M4 的 `TicketLedger` 在接受前排序受体（距离→UID）、先付再发旁路，既不是候选赢家选择器，也不是 C2 准备态缓存。正式合拢后如 `familyRule(...)` 不能以 TypeScript 的真实 `FamilyRule` 编译，先更新适配层，不把字段裁掉过编译器。

## 4 · 可复跑的两个闸

**负类型闸。** 把下面小段放在与适配器同目录的临时树；正类型、真实接口与三条“本应不通过”的调用一起交给严格 tsc。某条错拼反而合法时，编译器须报“unused @ts-expect-error”。

```ts
// file: v15-negative-types.ts
import {lookupNode,lookupCell,lookupWindow} from './v15-code-ready.ts'
lookupNode('bo_qing','G30'); lookupCell('blade','K3'); lookupWindow('Q4')
// @ts-expect-error 未登记角色，不接受展示名
lookupNode('薄青','G0')
// @ts-expect-error 关号不是作业号
lookupCell('gu','Q1')
// @ts-expect-error 成长节点序列不含 G9
lookupNode('chen_yi','G9')
```

**不运行战斗的 smoke。** 用生成的运行表和适配器真正构造查询，包含混淆的星轨/周天、未知楼层、同根、空 handler、四千余个禁选块；并非拿测试清单数量冒充真实 vitest。

```js
// file: smoke-v15.mjs
import assert from 'node:assert/strict'
import { LIVE } from './v15-live.raw.ts'
import { TicketLedger } from '../engine/towerInk/ticketLedger.ts'
import { lookupNode, lookupCell, lookupFloor, lookupWindow, routesAfterBan,
  absoluteWindow,isOpen,familyRule,passesCandidateGeometry } from './v15-code-ready.ts'
const ids=[...new Set(LIVE.nodes.map(n=>n.guardianId))], forms=LIVE.forms.map(f=>f.weaponFormId)
const names=['G0','G10','G20','G30','A3','A9','E30','E60']
for(const id of ids) for(const key of names) assert.equal(lookupNode(id,key).guardianId,id)
for(const f of forms) for(const k of LIVE.kits) assert.equal(lookupCell(f,k.kitId).kitId,k.kitId)
assert.equal(lookupFloor(16),undefined)
const star=LIVE.forms.find(f=>f.weaponFormId==='star')
assert.equal(star.arenaForm,'周天'); assert.equal(star.moveTableKey,'星轨')
for (const e of LIVE.exams) {
  const w=lookupWindow(e.questionId); assert.equal(w.windowId,e.windowId)
  const span=absoluteWindow(w,e.timing.firstTellTick)
  assert.deepEqual([span[0]-1,span[0],span[1]-1,span[1]].map(t=>isOpen(t,span)),[false,true,true,false])
}
assert.throws(()=>absoluteWindow(lookupWindow('Q4'),Number.MAX_SAFE_INTEGER),RangeError)
let cases=0,min=Infinity,native=Infinity
for (const g of [null,...ids]) for (const f of [null,...forms]) {
  if (g===null && f===null) continue
  for(const e of LIVE.exams) {
    const routes=routesAfterBan(e,g,f), distinct=new Set(routes.map(r=>r.tacticId)).size
    const natural=new Set(routes.filter(r=>!r.requiredGuardians.length).map(r=>r.tacticId)).size
    assert.ok(distinct>=2 && natural>=1); min=Math.min(min,distinct);native=Math.min(native,natural);cases++
  }
}
assert.equal(cases,4560)
const f100=lookupFloor(100); assert.deepEqual(f100.primaryParams.resolveAtOffsetsTicks,[168,528])
assert.equal(f100.primaryParams.minimumSafeLateralOffsetWorld,1.5)
const n=lookupNode('long_gong','G0')
const unit={uid:'ally',hp:1,phaseID:'p'}
const x={attemptID:'a',phaseID:'p',wave:0,tick:1,rootEventID:'r',actor:unit,
  targets:[{...unit,uid:'shot',distance:n.maxRangeWorld,lineOfSight:true,hit:true}]}
const hooks={[n.primitiveId]:()=>true}
assert.equal(passesCandidateGeometry(n,x,hooks),true)
assert.equal(passesCandidateGeometry(n,x,{}),false)
assert.equal(passesCandidateGeometry(n,{...x,targets:[{...x.targets[0],hp:NaN}]},hooks),false)
assert.equal(passesCandidateGeometry(n,{...x,targets:[{...x.targets[0],distance:n.maxRangeWorld+.0001}]},hooks),false)
const rule=familyRule(n.family,30,'ward')
assert.equal(rule.hardLockTicks,240);assert.equal(rule.limit,3);assert.equal(rule.recoveryTicks,120)
assert.throws(()=>familyRule(n.family,0),RangeError)
for(const order of [['intercept','gather'],['gather','intercept']]) {
  const ledger=new TicketLedger('a','p',{intercept:rule,gather:familyRule('gather',30)})
  const id=ledger.issueRootEvent('native','ally',0,{eventUID:'shot-1',kind:'projectile',
    sourceHp:1,phaseID:'p',targetUIDs:['shot'],open:1,close:10})
  assert.ok(id)
  const req={origin:'native',rootEventID:id,tick:1,actor:unit,targets:[{...x.targets[0],distance:0.5}]}
  assert.equal(ledger.consumeTicket({...req,family:order[0]}).accepted,true)
  assert.equal(ledger.consumeTicket({...req,family:order[1]}).rejection,'SPENT')
}
for(const cell of LIVE.cells) assert.equal(cell.op.keepAtDonorBps+cell.op.shareBps.reduce((a,b)=>a+b,0),10000)
console.log(JSON.stringify({guardians:ids.length,nodes:LIVE.nodes.length,cells:LIVE.cells.length,
  windows:LIVE.windows.length,exams:LIVE.exams.length,routes:LIVE.routes.length,banFloorChecks:cases,minTactics:min,minNative:native}))
```

从仓库根目录执行。四份指标文件是当前 checkout 的规格；类型依赖取**精确 M4 SHA**，不把昨日的 Wave 1 基线源码误当新接口。下面只写临时树，正式工程依赖装好时复用仓库锁定的 tsc；否则仅给临时树安装同版本编译器。不切换分支，不复制到生产源码。

```bash
set -eu
ROOT="$PWD"
SPEC="$ROOT/docs/design/v15-combat"
MD="$SPEC/wave2-code-ready/DATA_TABLES_BLUEPRINT.ts.md"
W="$(mktemp -d)"
REF=4a612569ba40081e0611ea85f02bc8b771068287
git cat-file -e "$REF^{commit}" || git fetch origin refs/heads/v15/codex-combat
git archive "$REF" -- src | tar -x -C "$W"
python3 - "$MD" "$W/src/data" <<'PY'
import pathlib,re,sys
src=pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
# Only extract explicitly named code; do not execute the surrounding prose.
parts=re.findall(r'^```(?:ts|js)\n// file: ([\w.-]+)\n(.*?)^```$',src,re.M|re.S)
assert {k for k,_ in parts}=={'generate-v15.mjs','v15-code-ready.ts','v15-negative-types.ts','smoke-v15.mjs'}
for name,body in parts: (pathlib.Path(sys.argv[2])/name).write_text(body,encoding='utf-8')
PY
node "$W/src/data/generate-v15.mjs" "$SPEC" "$W/src/data"
TSC="$ROOT/node_modules/typescript/bin/tsc"
if [ ! -f "$TSC" ]; then
  npm install --prefix "$W/tool" --cache "$W/npm-cache" --ignore-scripts --no-audit --no-fund --package-lock=false typescript@5.9.3
  TSC="$W/tool/node_modules/typescript/bin/tsc"
fi
(cd "$W"; node "$TSC" --noEmit --strict --allowImportingTsExtensions --target ES2022 \
  --module ESNext --moduleResolution bundler --lib ES2023,DOM,DOM.Iterable --skipLibCheck \
  --resolveJsonModule src/data/v15-code-ready.ts src/data/v15-negative-types.ts \
  src/engine/towerInk/*.scene.d.ts src/engine/natalCraft/growth/*.scene.d.ts src/engine/natalCraft/lifetime/*.scene.d.ts)
node --experimental-transform-types "$W/src/data/smoke-v15.mjs"
```

**已验证（仅此范围）。** Node `v24.24.0`、TypeScript `5.9.3`、真实 M4 源树；严格编译退出 0（3 条 @ts-expect-error 均非空断言），随后查询与真实账本双序反例退出 0。前置制表使用完整的四份 JSON，一遍生成；不是“已测手工时间节省 50%”。交付时输出：

```text
{"guardians":15,"nodes":120,"cells":30,"windows":8,"exams":48,"routes":25,"banFloorChecks":4560,"minTactics":2,"minNative":2}
```

**写给合拢者。** 将表按战局入口独立加载；本蓝图的 raw 审阅 TS 为 443,242 字节，挑列后的 live TS 为 211,840 字节（该版本的生成源码尺寸，**不是**构建物、压缩量或首屏测量）。再按控制流抽去 `where/sourceRule/stageNote` 等解释字段、生成每类题的确定性处理器、用 signed-off 录带做真引擎盲验；若需要一个守护/组队/敌方原语而其 evaluator 尚未实现，保持该路径未接入。禁止通用“满足即增伤”的兜底。验收病例见同目录 `WAVE2_TEST_CASES.md`；C6 的禁选可达性是配置层证明，不能直接解锁上线。
