# 《问鼎长生录》V9 实玩与界面心智负担审计

基线为 V9 `15825d3`。截图来自 5176 的生产预览，桌面 1280×800，手机 390×844。使用炼气新档、元婴中盘档及大乘终局档隔离操作。中后期进度与物品由样本档提供，算例与截图中的具体操作在游戏中执行。桌面与手机采样的文档外层溢出均为 0 像素。

心智负担按首次找到目标所需的比较和选择计分。1 分为一眼可操作，3 分为需浏览同页入口，5 分为须同时读多段规则才能行动。评分针对基线。

| 界面 | 负担 | 一眼主目标 | 主要摩擦 | 取证 |
| --- | ---: | --- | --- | --- |
| 仙山 · 新档 | 1.5 | 高 · 吐纳 | 领赏后才出现下一步，连续点击丹田反馈弱于新任务提示 | [新档](v9_audit_screenshots/early-00-hub.jpg)、[吐纳](v9_audit_screenshots/early-03-practice.jpg)、[冲穴领赏](v9_audit_screenshots/early-05-first-acupoint.jpg) |
| 仙山 · 终局 | 3.0 | 中 · 主线与破境 | 地标密集，手机要滑动地标栏找次要系统 | [桌面](v9_audit_screenshots/end-00-hub.jpg)、[手机](v9_audit_screenshots/end-phone-00-hub.jpg) |
| 经脉气海 | 3.0 | 高 · 丹田 | 四条行气路线与灵纹并存。达标时觉醒提示明确 | [炼气](v9_audit_screenshots/early-01-scene.jpg)、[觉醒](v9_audit_screenshots/end-14-seal.jpg)、[落印](v9_audit_screenshots/end-15-awaken.jpg)、[手机](v9_audit_screenshots/end-phone-01-scene.jpg) |
| 锁妖塔 | 3.5 | 高 · 入塔，中 · 选层 | 选层藏在备战说明中，续战时三次补签与新层战前准备相连 | [结界](v9_audit_screenshots/end-02-scene.jpg)、[选层](v9_audit_screenshots/end-16-floor.jpg)、[引导入塔](v9_audit_screenshots/early-06-tower-guide.jpg)、[新档攻过两层](v9_audit_screenshots/early-07-first-two-floors.jpg)、[补抽机缘](v9_audit_screenshots/end-17-opening-boons.jpg)、[塔中](v9_audit_screenshots/end-live-tower.jpg)、[手机](v9_audit_screenshots/end-phone-02-scene.jpg) |
| 五方洞府 | 3.0 | 高 · 阵盘格 | 从阵谱回到阵盘才能确认相生位置，奇观图纸入口可分辨 | [阵盘](v9_audit_screenshots/end-03-scene.jpg)、[阵谱](v9_audit_screenshots/end-18-formations.jpg)、[奇观](v9_audit_screenshots/end-19-wonders.jpg) |
| 控火丹房 | 2.5 | 高 · 开炉 | 开炉后要辨别火候与压炉时机；异火与丹位各有直接入口 | [炉火](v9_audit_screenshots/middle-04-furnace.jpg)、[异火](v9_audit_screenshots/middle-05-fire.jpg)、[战备丹](v9_audit_screenshots/middle-06-medicine.jpg) |
| 藏剑阁 | 4.5 | 中 · 路标与器物 | 已得器物淹没在塔层可预见列表中。祭炼失败时要自己对照余额；卸功法比切秘诀更显眼 | [路标](v9_audit_screenshots/end-04-scene.jpg)、[祭炼](v9_audit_screenshots/end-20-forge.jpg)、[锁魂](v9_audit_screenshots/end-21-forge-lock.jpg)、[功法](v9_audit_screenshots/end-22-technique.jpg)、[手机](v9_audit_screenshots/end-phone-04-scene.jpg) |
| 问道星盘 | 3.0 | 中 · 星路 | 星宫、星宿与星孔分处两列工具，选宫后路径明确 | [主干](v9_audit_screenshots/end-05-scene.jpg)、[剑宫](v9_audit_screenshots/end-palace.jpg)、[星孔](v9_audit_screenshots/end-23-core.jpg)、[十二星宿](v9_audit_screenshots/end-24-constellation.jpg) |
| 天下名门 | 4.0 | 中 · 升阶 | 第六阶掉到第二行。门规与倍数重复，封锁时只说先完前阶秘试 | [原考校](v9_audit_screenshots/end-06-scene.jpg)、[目录](v9_audit_screenshots/end-25-school.jpg)、[掌门考校](v9_audit_screenshots/end-exam.jpg) |
| 天骄论道台 | 4.0 | 中 · 登台 | 四条血契展开后抢占擂台与榜单空间，连斩重复解释轮间继承 | [榜单](v9_audit_screenshots/end-07-scene.jpg)、[原血契](v9_audit_screenshots/end-26-pacts.jpg)、[实战](v9_audit_screenshots/end-27-duel-live.jpg)、[连斩选签](v9_audit_screenshots/end-28-gauntlet.jpg) |
| 万宝仙坊 | 2.5 | 高 · 货架 | 首屏可扫价，刷新和寻宝属于两种支出 | [货架](v9_audit_screenshots/end-08-scene.jpg)、[购入结算](v9_audit_screenshots/end-market-buy.jpg) |
| 万象仙录 | 3.0 | 中 · 三分页 | 收录、陈列与配方的目的不同，独立分页让内容可逐项查看 | [图鉴](v9_audit_screenshots/end-09-scene.jpg)、[博古架](v9_audit_screenshots/end-29-rack.jpg)、[合炼](v9_audit_screenshots/end-30-synthesis.jpg) |
| 开宗立派 | 2.5 | 高 · 立宗 | 开山后灵脉与收徒是两条起步路径 | [立宗前](v9_audit_screenshots/end-10-scene.jpg)、[开山后](v9_audit_screenshots/end-31-sect.jpg) |
| 元婴分身 | 2.0 | 高 · 选分身 | 职务与历练门槛需点入后阅读 | [分身](v9_audit_screenshots/middle-02-scene.jpg)、[职务](v9_audit_screenshots/middle-07-clone.jpg) |
| 轮回台 | 3.0 | 高 · 兵解 | 命格与道途同时出现，需要一次比较 | [轮回台](v9_audit_screenshots/middle-03-scene.jpg)、[道途](v9_audit_screenshots/middle-08-doctrine.jpg)、[命格](v9_audit_screenshots/middle-09-destiny.jpg) |
| 九霄仙门 / 引雷台 / 法则 | 2.5 | 高 · 仙门、护法与法则排布 | 淬铭和法则筛选需进入对应器物 | [九霄](v9_audit_screenshots/end-11-scene.jpg)、[引雷](v9_audit_screenshots/end-12-scene.jpg)、[法则](v9_audit_screenshots/end-13-scene.jpg) |

## 优先落地的减负

- 藏剑阁默认展示已得法宝，单独保留未得法宝的查阅入口。祭炼明确显示三项资源的持有量与需求，按钮只写目标阶。卸下已运转的功法降为次要操作。[主视图](v9_audit_screenshots/fix-end-20-forge.jpg)、[实际祭炼至通天至宝](v9_audit_screenshots/fix-end-32-forged.jpg)
- 天下名门把第六阶排回同一梯级，重复的职阶和倍率说明收去。考校页直接显示须领取哪条秘试，完整门规与晋升效果随点随阅。[修后考校](v9_audit_screenshots/end-school-gate.jpg)、[门规](v9_audit_screenshots/fix-end-25-school.jpg)
- 论道台把四条血契和加赏收入共享抽屉，保留带契登台的主操作。连斩简化为两种赛程和每轮选签提示。[血契抽屉](v9_audit_screenshots/fix-end-26-pacts.jpg)
- 锁妖塔改名「选层与备战」，把起始层置于首项，塔域和护法说明留在其后。[修后选层](v9_audit_screenshots/fix-end-16-floor.jpg)

## V9 实玩与数值调优

- 新档实点丹田吐纳，按任务签冲开灵海穴，领赏后由卷一任务签进入锁妖塔。既有普通相生数值回归通过实际游戏动作达到炼气圆满 35.1 秒、筑基初期 136.9 秒、筑基圆满 189.1 秒、金丹 1057.9 秒。前 15 分钟的主要等待出现在筑基圆满至结丹的资源积累，基线的两处开局地标足够。此时间来自按秒操作的模拟，浏览器走查覆盖的是分段动作。
- 同一大乘样本把灵纹、星宫和器物改成浅养成，塔战估算战力为 290 万，完整投入未觉醒为 1840 万。对完整投入样本实际点击觉醒先天道体，派生战力到 8404 万，论道飞剑单击估算从 4193 增到 12373。前两个构筑投入量不同，觉醒前后是同档单变量对照。先天道体保留经脉贯通与十二阶灵纹，淬体门槛由 24 万降至 21 万。
- 祭炼古宝和通天至宝的器魄需求从 120／280 降至 105／200。基线 200 器魄的样本在末阶被挡，修后可到通天至宝。终阶仍需 900 灵性和 4.5 万灵石。以战养功的通层基础悟道从固定 6 调为 6 至 16，随塔层上升；论道胜场按对手气血追加有上限的悟道。
- 门规考校检查了六阶显示、首席后的秘试锁定以及门规入口，并从护法档实际登台对阵青云掌门。保持各门规则与掌门法相阶段。论道实点封禁神通，擂台显示神通已封，并实际出招。连斩首场获胜并选签。重复低榜血契的寻仙令收益降低，天榜及更高榜单的多契纪录更值钱。首趟大乘连斩在第 1／3／5／10 轮结算 2／11／24／53 枚寻仙令，五轮重赏保持原值。
- 本轮未逐一手打八门全部考校及十五位凡间天骄。不同构筑的比较用于定位质变和节奏，未用作全榜胜率结论。

## V10 上线前验收

| 交互 | 验收结果 | 取证 |
| --- | --- | --- |
| 历世长卷 | 在旧 V19 载入空卷，实际兵解、选命格后回看并刷新，保留刚结算的道途、命格、法宝和塔层。另以九雷结算验证飞升落笔、重入凡尘合并同世战绩、超过二十世时保留最近二十笔。 | [历世长卷](v9_audit_screenshots/v10-chronicle.jpg) |
| 锁妖塔奇遇 | 实际从第一层打到奇遇，选择稳健奖励并核对已存战报。固定种子的引擎走查在第 4／8 层后收到奇遇，验证失手扣血、重复选择无二次奖励，改为托管后继续到第 18 层。更早的普通机缘仍沿用其选签流程。 | [桌面奇遇](v9_audit_screenshots/v10-tower-event.jpg)、[手机奇遇](v9_audit_screenshots/v10-phone-event.jpg) |
| Web Audio | 纯合成五系战技及剑鸣、暴击、弹反、破定、闪避、觉醒、祭炼、翻签。浏览器离线渲染验证五系波形差异、静音零音源和突发叠音最多 12 个声部。本次叠音样本归一化峰值为 0.089。 | 塔中浏览器会话实际创建振荡器和滤波噪声节点。 |

所列三张 V10 截图的卡片和抽屉均在视口内，外层横纵溢出 0 像素，截图会话 Console 和页面异常均为 0。手机为 Chromium 视口，音效验收用浏览器渲染与开关实测。
