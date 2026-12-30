# A0　V13 第 165 关复战基线

同一普通档，19 个筑基等级和 11 个有代表性的破境分支，各打 4 种护道人及招式搭配，共 120 场。这里是**同一条路线的配对实验**。四种搭配共享同一个起点，无法据此估计玩家通关率。CSV 为 [v13-stage165.csv](v13-stage165.csv)，SHA-256 为 `670d5271d7eee7d869ea809074e183f04ce0407b24f93826e642340981134d6c`。

在基线 `14891402409462bacffde61cc5507634e59dd128` 的干净副本安装项目依赖。以下命令从项目根执行，从已有 V13 驱动取初始化和普通路线并在进程内跑，标准输出是 CSV。复测环境为 Node 24.19.0，tsx 4.23.18 已在原复测机 npm 缓存。若本机无缓存可在独立工具目录提供同版本 tsx。不要在生产浏览器运行。第 611 行边界只适用于上述基线。B 应将固定实验沉淀为独立研究入口，不能将按行截取用在游戏或长期测试中。

- realm 为 3 的记录立即入战，waitSeconds=0 表示没有在这条分支等待。realm 为 4 的记录以一秒为步长推进在线生产，等待条件达成，再实际渡劫并开战。等待不含渡劫动画与战斗耗时。
- cost 是从 60 级起累计花费，cashBeforeWait 是刚付完的存量。武器倍率、基础秒伤、X、附加倍率、目标秒伤是不同口径。enemyHpLeftFraction 为本关剩余生命占比，0.2 表示 20%。战斗按 120 Hz 推进。
- 对本档，70 到 75 级多花了 86,135 灵石。两者都等 521 秒，金丹原队甲式都打了 18.05 秒。陆畏因和薄青乙式则从 15.8167 变为 15.70 秒。76 级开始等 839 秒。部分花费虽会令存量跌破破境灵石要求，等待神识时仍可补足。结论只适用于本档的推进策略。
- 不能据此设定全局固定 75 级购买线。要比较购前、购后两条真实收益曲线，含当时的并行资源生产和消耗。

```bash
if [ -x /opt/homebrew/opt/node@24/bin/node ]; then export PATH="/opt/homebrew/opt/node@24/bin:$PATH"; fi
node --version  # 使用 Node 24
set -o pipefail
{ sed -n '1,611p' scripts/research/v13IdlePacingSim.ts | sed "s@'../../src/@'./src/@g"; cat <<'TS'
const r=new Run(false)
for (const m of [5,15,30,60,120]){r.play(m*60);r.snapshot(m+'m')}
const start=get()
check(start.bestTowerWave===164 && main(start).enhance===60 && start.spiritStones===265873,'V13 path mismatch')
const cols=['level','cost','cashBeforeWait','waitSeconds','realm','guardians','stance','weaponMultiplier','baseDps','poolX','spread','targetDps','seconds','outcome','enemyHpLeftFraction']
console.log(cols.join(','))
function sample(s,cost,cash,eta){
 for(const ids of [['chen_yi','lu_weiyin'],['lu_weiyin','bo_qing']])for(const stance of ['A','B']){
  const input={...s,...setActiveGuardians(s,ids)}
  const z=makeHordeSetup(input,{...plan(false),stance},165)
  check(z.starSquad?.members.map(g=>g.id).join('+')===ids.join('+'),'unexpected team')
  const a=createArena(z),o=inkResult(stepArena(a,120*ARENA_HZ)),b=z.budget!
  console.log([main(s).enhance,cost,cash,eta,s.realmIndex,ids.join('+'),stance,edge(main(s).enhance!),b.baseDps,b.X,b.spread,b.targetDps,o.ticks/ARENA_HZ,o.reason,Math.max(0,o.enemyHp)/z.enemy.hp].join(','))
 }
}
let paid=start
for(let lv=60;lv<=78;lv++){
 if(lv!==60){
  const result=applyGrowth(paid,{kind:'enhance',objectId:main(paid).id})
  check(result.ok,'cannot buy')
  paid={...paid,...result.patch}
 }
 check(main(paid).enhance===lv,'unexpected growth')
 const cash=paid.spiritStones, cost=start.spiritStones-cash
 sample(paid,cost,cash,0)
 if([60,69,70,71,72,73,74,75,76,77,78].includes(lv)){
  reset(paid); r.time=7200
  let eta=0
  while(!grandCultivationGoal(get()).ready && eta<4000){r.tick(1);eta++}
  r.advance();check(get().realmIndex===4,'waiting failed')
  sample(get(),cost,cash,eta)
 }
}
TS
} | ./node_modules/.bin/esbuild --loader=ts --format=esm --log-level=error | npm exec --offline -- tsx --input-type=module
```
