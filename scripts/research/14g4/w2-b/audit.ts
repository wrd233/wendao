/** W2-B: production wallet/state-machine witnesses + Wave 1 disjoint, conditioned evidence.
 * Build from the repo root; see docs/design/14g4/w2-b/README.md. No user save is opened. */
import { goods,lifeBooks,SEED,T } from './probes';
import { economies,graph } from './edges';
import { seededRandom } from '../../../../src/utils/random';
import a from '../../../../docs/design/14g4/w1-a/friction-summary.json';
import b from '../../../../docs/design/14g4/w1-b/summary.json';
import c from '../../../../docs/design/14g4/w1-c/ledger.json';
import d from '../../../../docs/design/14g4/w1-d/summary.json';
import e from '../../../../docs/design/14g4/w1-e/summary.json';
import f from '../../../../docs/design/14g4/w1-f-evidence.json';
import gold from '../../../../docs/design/14g4/w2-b/stone-pool.json';
type Sev='P0'|'P1'|'P2';type Kind='套利'|'误购'|'库存'|'负担';
const now=Date.now,r=Math.random;
try{
  Date.now=()=>T;Math.random=seededRandom(SEED);
  const inventory=goods(),wallets=economies(),recipes=graph(),crossBook=await lifeBooks();
  const W=(p:string)=>'docs/design/14g4/'+p;
  const me=W('w2-b/summary.json'),wa=W('w1-a/friction-summary.json'),wb=W('w1-b/summary.json'),wc=W('w1-c/ledger.json'),
    wd=W('w1-d/summary.json'),we=W('w1-e/summary.json'),wf=W('w1-f-evidence.json');
  const result=(id:string,severity:Sev,category:Kind,title:string,verdict:string,signal:string,fix:string,evidence:string[],hit=true)=>
    ({id,severity,category,title,verdict,signal,fix,evidence,status:hit?'命中':'守住'});
  const cv=crossBook.nextLife.startThenLeaveNoSecondWin,w=wallets.engrave.rows[0],xp=d.poker.bridge.buyVsLockThenBuy,
    partial=b.controls.minuteOverflow,q=partial.quarter,full=partial.whole,gu=wallets.twoShardSystems.guardian,sat=wallets.saturated.boughtButUnusable,
    late=e.sect.veinSlates.at(-1)!, at10=e.sect.veinSlates.find(v=>v.veins===10)!,doses=c.alchemy.duplicateSlot,clock=e.sect.liveClock,
    v2=inventory.vaultKey[1],dust=inventory.crossLife,gh=d.market.ghost.blindShelfMinusPaid,life=c.bottle.find(x=>x.stars===5)!,
    locked=f.random.reforgeTries.find(x=>!x.boosted&&x.locked)!.attempts,unlocked=f.random.reforgeTries.find(x=>!x.boosted&&!x.locked)!.attempts,
    xpDays=b.tiers.filter(x=>x.profile==='regular'),low=Math.min(...xpDays.map(x=>x.natural.at(-1)!)),high=Math.max(...xpDays.map(x=>x.natural.at(-1)!)),
    lock=d.market.black[0].conditionalPostRefresh,sinks=d.market.sinks,price=f.random.declinedWash.debit;
  const findings=[
    result('B01','P0','套利','上一世商道首胜，下一世未胜却再收赏','跨世重奖；每次须真轮回，不是反复刷新凭空生钱。',
      '白注初胜→真轮回→再入书并离席；新胜局0，却再得'+cv.stones+'石、'+cv.essence+'器魄、同名奇珍×'+cv.weights+'、商道经验'+cv.xp+'。同世重放和仅打开读书均为0。','奖励唯一键与已付胜场水位同随历世；新一局只付增量。存量缺账不抹旧物、不批量补发。',[me+'#/crossBook','src/engine/marketDao/worldBridge.ts','src/store/worldStore.ts','src/engine/prestigeEngine.ts'],cv.stones>0&&cv.xp>0),
    result('B02','P1','套利','原护道法器洗去再刻，旧功重算','有成本、可重复的经验路线，非灵石或耗材增殖。','同件同砂，1轮花'+(-w.stone)+'石回到相同铭级，星道经验+'+w.xp+'；两次付款后第三次缺石被拒。','按此人的历史最高铭级给造诣；重修仍退足材料，换队不罚。',[me+'#/wallets/engrave',wa+'#/reEngrave'],w.xp>0&&w.identicalMaterials&&w.identicalItem),
    result('B03','P1','套利','锁货本身变成练商道的仪式','整单价实付，只多发经验；货会卖尽，过期旧价不可买。','同一件、同价'+(-xp.locked.stones)+'石，直接买+'+xp.ordinary.xp+'，先锁后买+'+xp.locked.xp+'；锁/不锁差'+(xp.locked.xp-xp.ordinary.xp)+'经验。','锁定用于保留货架；同一笔成交只记一次真实采购，首次学会锁货另作一次性教习。',[wd+'#/poker/bridge/buyVsLockThenBuy',wd+'#/market/black/0/conditionalPostRefresh'],xp.locked.xp!==xp.ordinary.xp),
    result('B04','P1','套利','溢灵微量淬体，零增长仍发脉道经验','浮点边界命中；非现行菜单可连续操作的结论。','引擎将一最小溢额按1/4分配八次：扣灵气'+q.qiDelta+'，炼体+'+q.bodyDelta+'，经验+'+q.xp+'；同额整投只能'+full.accepted+'次、+'+full.xp+'。整额投入1/79亦无炼体进度。','先量化真实消耗与可累计的炼体余量，再按新增进度发经验；测试0、1、79、80与近浮点边界。',[wb+'#/controls/minuteOverflow',we+'#/meridian/temper','src/engine/progressionEngine.ts'],q.qiDelta===0&&q.xp>0),
    result('B05','P1','误购','满阶护道人仍可用碎玉换本体','确定性净亏；旧宝池与护道人不是同一种碎货。','满大能付'+gu[0].ask+'返'+gu[0].refund+'，满尊者付'+gu[1].ask+'返'+gu[1].refund+'；反例：另一钱包的'+wallets.twoShardSystems.heaven.price+'枚天机碎片换满星满淬旧功法被拒。','付款与按钮共用可成长性判断；满额改为提示，不新增第四种兑换币。',[me+'#/wallets/twoShardSystems',wa+'#/fullExchangeNet'],gu.some(v=>v.net<0&&v.accepted)),
    result('B06','P1','误购','第二把铜钥不入袋，却照价收料','不是绝对无效果：第二次仍累加一份合成实证。','第二次扣'+(-v2.stone)+'石/'+(-v2.fragments)+'古宝碎片，新增钥匙'+v2.newKeys+'，合成实证+'+v2.evidence+'；第三次（限额）拒绝。','唯一物已持有时不结算造物；若需要复练，只用另行标价的便宜练法，先说清得失。',[me+'#/inventory/vaultKey','src/engine/curioEngine.ts','src/data/curios.ts'],v2.ok&&v2.newKeys===0),
    result('B07','P1','误购','双服同一战丹，入口多扣一份','稳定的纯损失；不是药效叠加。','槽一/槽二实耗'+doses.oneSpent+'/'+doses.twoSpent+'，结算效果'+(doses.sameEffects?'完全相同':'不同')+'。','备战时屏蔽同效重复槽；如未来真能叠，先显示可核的增量再扣第二粒。',[wc+'#/alchemy/duplicateSlot'],doses.sameEffects&&doses.twoSpent>doses.oneSpent),
    result('B08','P1','误购','换客卿不等于满培养试阵','有明确短期用途，不是白送常驻或满配；同客重复消费无新增价值。','每雇'+a.switch.guestStones+'石，实战阶/蛊/窍/铭为'+a.switch.guest.join('/')+'；普通换队花'+a.switch.squadCost+'。','客卿写明限场与四项实装；已雇不二收，另设不落档等养成试阵，不给第二套资产。',[wa+'#/switch','src/engine/starGuardians/engine.ts']),
    result('B09','P1','误购','锁词更贵，追指定新词却可能更慢','不是锁定必败：守旧词有真实价值；不该暗示锁定提高追词概率。','无额外增益、每臂一万：不锁/锁词 P50 '+unlocked.p50+'/'+locked.p50+'；P99 '+unlocked.p99+'/'+locked.p99+'。弃新保旧仍付'+price.stones+'石、'+price.spirit+'神识、洗练石×'+price.item+'。','显示可变词位数、此次消耗与保留旧词的后果；取消报价不扣，实际炼过不退款。',[wf+'#/random/reforgeTries',wf+'#/random/declinedWash']),
    result('B10','P2','误购','鬼市盲买的货架参考价，不能当卖出价','负平均的是货架价差，并非可兑现损失、真实偏好或全市场负收益。','无辨识、固定第一摊的一万个时段：参考价减实付均值'+gh.mean+'石，中位'+gh.p50+'，最差1%均值'+gh.lo1Avg+'；同摊二次买拒绝。','保住辨真、议价与香火分歧；去掉可套利式账面收益误导，只给用途、风险、退席。',[wd+'#/market/ghost']),
    result('B11','P1','库存','十五位全满，魂晶仍能买无处使用的材料','局部死库存；魂晶自身仍能买请星令等，并非整币报废。','全员满蛊满窍时可用8/12魂晶换'+sat.guMortal+'凡精/'+sat.apertureMat+'窍材；真实可消费角色'+sat.guReceivers+'/'+sat.apertureReceivers+'人。','无任何接收者时不许误兑；可提供自愿、单向、低价回收多余材料，不新设万能兑回边。',[me+'#/wallets/saturated','src/engine/worldBossMetaEngine.ts','src/engine/starGuardians/engine.ts'],sat.guReceivers===0&&sat.apertureReceivers===0),
    result('B12','P2','库存','三处无底池：越有钱，下一步越不值得','是边际衰减与机会成本，不是字面等级封顶。','R9第480关这套收入：地脉/剑阁/星尘下一级战力增益首低于0.1%分别在'+[sinks.leyline,sinks.swordVault,sinks.starDust].map(x=>x.firstNextBelowPointOnePct).join('/')+'级；下一级价超其24h来源在'+[sinks.leyline,sinks.swordVault,sinks.starDust].map(x=>x.firstNextOver24h).join('/')+'级。','标示大致还需多久和实际增益；留一次性纪念目标，不靠指数涨价塞住旧币。',[wd+'#/market/sinks']),
    result('B13','P2','库存','香火满了，后六脉不能继续算作被动扩产','无待办时的库存/焦虑风险；首占还有有限价值。',at10.veins+'/'+late.veins+'脉同为'+late.faithH+'香火/时，'+e.sect.faithCap+'封顶，空仓约'+late.timeToCapH+'小时装满。','按可用额度列真实入袋；溢出的选择性装饰或门派纪念须不转为破境刚需。',[we+'#/sect/veinSlates',we+'#/sect/firstCanReplayForMoney']),
    result('B14','P1','负担','青瓶和外门收入惩罚正常的在线/离线选择','两条不同的真实路径：青瓶离线炉损效果，外门则是前台细切漏生产。','五星青瓶完整库存为'+JSON.stringify(life.directFullInventory)+'，离线实收'+JSON.stringify(life.endInventory)+'；宗门同'+clock.seconds+'秒，前台'+clock.stepSec+'秒细切收参'+clock.frontGinseng+'，离线收'+clock.offlineGinseng+'。','在线/离线共用同份产出参数与整数余量，结算后再记回流；不能拿面板倍率顶替最终入袋。',[wc+'#/bottle',we+'#/sect/liveClock',we+'#/sect/jobs'],clock.frontGinseng!==clock.offlineGinseng||Object.keys(life.directFullInventory)[0]!==Object.keys(life.endInventory)[0]),
    result('B15','P1','负担','七道若全列每日课，慢道将被做成第二份工','固定参与预算下的结构性风险，非玩家留存结论；此处不混入另七个专精情景。','同一日历每日15分钟均衡分配，自然T7从'+low+'天到'+high+'天；商道走自然/合并最短为'+xpDays.find(x=>x.dao==='market_tycoon')?.natural.at(-1)+'/'+xpDays.find(x=>x.dao==='market_tycoon')?.combined.at(-1)+'天。','只立一道主修，每道保一项不可替代的实用权益；有重复的无决策领奖入口直接并回本业。',[wb+'#/tiers',wb+'#/parameters']),
    result('B16','P2','套利','没有发现从炼丹、分解、锁价里凭空取回原料','有限负对照，不能推出全游戏无套利。','录内'+recipes.productionRecipes+'方、'+recipes.materialToProductEdges+'条用料边、发现有向环'+recipes.cycles.length+'；竹剑铸后拆两档为−12石/−1草→2或4器魄；锁价'+lock.pairs+'对有'+lock.expiredRejected+'次拒绝旧票。','保持一次性实物、局内银两和外币分账；新增可逆兑换时把手续费、产出上限与整数舍入放入闭环复算。',[me+'#/recipes',me+'#/inventory/smith',me+'#/inventory/condense',wd+'#/market/black/0/conditionalPostRefresh'],recipes.cycles.length>0),
    result('B17','P2','套利','其他跨世奖励并未一并失守','负对照：图录奖、请星首礼与星尘转道韵不是跨世提款机。','图录首次获'+dust.codexFirstPaid+'果后仍不能重复；已领10请星令次世恢复入口仍不可领；159尘归零换'+dust.essenceMinted+'韵，15尘换'+dust.lowDustEssence+'，不能按可逆汇率折回。','保留已有历史标志，不为堵商道重奖而重置全游戏履历。',[me+'#/inventory/crossLife'],!dust.stayClaimed||dust.starGiftRepeatedAfterMarketReopen),
    result('B18','P1','套利','旧宝池的灵石十连，成了挤过器魄慢产的捷径','单向超低价增发，不是闭环赚石；须有可抽市场与已有五星图鉴，物种炼魄的可用性还受逐件实物册约束。',
      '3000石后期/终局约'+gold.arms.map(x=>x.input.secondsToFund.toFixed(3)).join('/')+'秒收入；后期满星十连器魄 P50 '+gold.arms[0].fiveStars.essence.p50+'、P90 '+gold.arms[0].fiveStars.essence.p90+'，8小时塔产参考'+gold.arms[0].fiveStars.passive8hReference+'。同种实付3000→36魄和12片→兑换一件原来没有的神话，石余0。',
      '保住已有珍物与兑换权；不要再把无差别灵石批量抽当常年副产器魄源。以非累计奖励的石付试抽或收束满星转魄为候选，需与一次首通、八小时守塔同口径并排验证。',
      [W('w2-b/stone-pool.json')+'#/arms',W('w2-b/stone-pool.json')+'#/controls/reopen',W('w2-a/matrix.json')+'#/rows','src/engine/gachaEngine.ts','src/engine/natalCraft/growth/legacyRules.ts']),
  ];
  const tails={ghost:{metric:'固定首摊货架参考价−实付；不是兑现价',...gh,pity:d.market.ghost.pity},
    wash:{metric:'无额外增益追一类目标新词所需洗次数，最差1%为花费上尾',unlocked,locked,pity:'两臂无保底；各10000条独立轨迹'}};
  console.log(JSON.stringify({schema:'14g4.w2-b.v1',baseline:'14891402409462bacffde61cc5507634e59dd128',seed:SEED,clock:T,
    scope:'离线虚构游戏合成账户；单机串行内存宿主，真实游戏状态机；不是实际玩家或服务器性能数据',
    findings,tails,inventory,wallets,recipes,crossBook},null,2));
}finally{Date.now=now;Math.random=r;}
