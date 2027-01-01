# V16 核心视觉资产重绘总单与统一生图规范

**04 · Wave 2 生产决策稿**　[03 美术母版](03-VISUAL-AND-ART-DIRECTION-BIBLE.md) · [05 样板间](05-DESIGN-SYSTEM-AND-HERO-PROTOTYPES.md) · [S4 原始索引与调用行](../internal/s4-art-assets-matrix.md) · [主账](#main-ledger) · [外围](#aux-ledger)

**先打通一人、一塔、一盆、一柄剑在同一束光下的四个画面，再开整批。** P0 是样板及正循环切换前必须解决的旧图，共 **260** 件，首轮从中取下列 24 件做样。另列 **38** 张需要新画的图。P1 共 **214** 件，随次级场景迁移。任何 P1 若进入首发画面，同批提到该画面切换前。此单不执行覆盖、下架、删图或生成素材。

## 1　分母、决策与优先级

[目视报告](../01-VISUAL-BASELINE-EYEWITNESS.md) 的“约 577”是抽样估数。基线 `e5db7a8d` 与 S4 快照 `93710ee9` 在 `src/`、`public/` 无差异。本轮逐行核对 S4 第 291–1517 行的唯一路径和原字节，对照 Git 跟踪的两树图像集合，复看 `public/art` 及外围的缩图拼版，重点比对 03 的曝光样本。S4 的用途、静态推导与抽样可见记录保留原级别，**没有逐件实玩频率数据**。制图板、旧登记与预取按接线处置，不因路径像道具就断言上屏。

|范围|保留原样|调色复用|P0 必须重绘|P1 批量重绘|彻底删除|图像数|原字节|
|---|---:|---:|---:|---:|---:|---:|---:|
|`public/art`|4|116|260|214|1|595|22,346,286|
|`src/assets`|583|0|0|0|28|611|1,644,234|
|**主账**|**587**|**116**|**260**|**214**|**29**|**1,206**|**23,990,520**|
|其余 public 与 src 独立图|12|0|0|9|0|21|1,926,231|
|防漏合计|599|116|260|223|29|1,227|25,916,751|
|主账原字节按去向|2,570,968|3,971,920|11,578,728|5,846,786|22,118|—|23,990,520|

595 全为 WebP，611 由 596 SVG 与 15 WebP 构成。`art-prompts.json`、`palette.ts` 与三款 WOFF2 单独维护。页面内的 SVG、CSS、Canvas 也需要换笔法，未当作文件重复计。原字节不代表首载流量或重绘后的包体。

|主账交叉校核|保留原样|调色复用|P0 必须重绘|P1 批量重绘|彻底删除|合计|
|---|---:|---:|---:|---:|---:|---:|
|定址|4|16|21|0|0|41|
|造址|0|5|167|10|0|182|
|登记|0|95|72|204|0|371|
|预取|49|0|0|0|0|49|
|旧登记|519|0|0|0|0|519|
|制图|15|0|0|0|0|15|
|无链|0|0|0|0|29|29|
|**换维度，下面六行独立求和**| | | | | | |
|A|4|39|16|0|0|59|
|B|0|0|103|0|0|103|
|C|0|0|12|0|0|12|
|D|0|0|5|0|0|5|
|E|0|0|5|0|0|5|
|`?¹` 同批与 `?` 未定族合并|583|77|119|204|29|1,022|

`?¹` 是 351 件同产线图，`?` 包含 60 件 public 未定族及 611 件源内图。保留目视原标签。B 内的护道小图按战斗比例重做，A 内的旧塔也可退稿。

**按这个顺序裁决每一路径。**

1. 限定当前合法输入无链且有替代或纯历史遗留的 29 件走**彻底删除**，实际移除前执行 §6 的停用复核。有登记、只有 SW 预取、仅生产校样的 583 件走**保留原样**冷存，不再作为新显示源。
2. A0 四张母版**保留原样**，可以改取景，禁止覆盖原件。构图、轮廓、尺度、材质均合格，只需统一阴面与金边的走**调色复用**，在源图做色阶与色相校正，保持 alpha、锚点、裁幅和轮廓一致。禁给整页套滤镜。需要移光、重描或重构时改签重绘并重算。
3. 五域共用、样板首遇、人物跨镜身份、战斗读招或结算物权有一个会断裂，走 **P0 必须重绘**。场景深处同材质批次、可独立切换的长尾进 **P1 批量重绘**。定址、登记本身均不表示高频。保留和删除不送去生图。

## 2　生产顺序与首批包

### 2.1　24 件定调试制

数字是 S4 的行号，均包含在 260 内。先拿 A0 四件摆参考台。每组出灰剪影、着色、透明边检查和 390/1280 原位合成，最后仍要看原大图，禁止看单个大头像就批准整套卡。

|组|取样|要过的关|
|---|---|---|
|山、塔、人，6 件|473 塔岛、478 麻衣、449 旅人、404 剑姿、330 狼、314 蟒王|同一行者从静坐转实战，门槛与战场一座山，两种格宽各验四帧|
|灯下与星台，6 件|462 市、444 提灯者、355 东方长凡、353 觉醒、378 战姿、469 常池|左右人物共场，常态、觉醒、阵上三态同脸，透明边不带旧卡|
|归山与入口，6 件|423 盆、567 空箱、568 满箱、772 气、776 石、435 演武|24 px 区分可开、已得、持有，图标不靠红点|
|殿堂与主兵，6 件|461 洞、459 炉、463 殿、460 星、823 一星、827 五星|同镜头识别空间。同一剑的一脉成长，不能像换了武器|

定调时另画 `scene-gear` 双幅、东方长凡觉醒战姿和第 13 域深渊塔，计入 §3 新增的 38 件。首轮共 28 件，余下 236 件原位重绘和 34 件新增按包交割。首轮尚无纵稿的景可先做竖幅构图校样，正式双端签收必须等两幅都齐。定调过后按下表先完成 P0 组装，再进 P1。样片失败先修母版和提示词，禁止靠每个关卡另套滤镜找齐。

|包|旧件数 / 决策|交件与理由|模板|
|---|---|---|---|
|A0|4 保留|S4 419、431、480、481，丹房檐口、山图、松峰纵横双幅是三把尺|锁原图|
|A1|39 调色|11 建筑、4 山河入口、7 山顶环境件、17 洞府建筑。暗部回青，远物降饱和，保屋脊透视、长廊横形和雷殿竖形|调色校样|
|B0|9 P0|E 五景、旧山兜底、丹房、星天、魂景。调用拆分见 §3|景|
|B1|2 P0|丹房铜鼎和铸剑八卦炉。空膛和火层分离，檐火同一色温，铜脚落在地面|炉|
|T0|1 P0|`summit/combat.webp` 承第一域，余域净新增。远景画布、临门光圈同步换色|岛|
|H0|10 P0|四袍、旅人、五兵形。`linen/crane/crown/snow` 共用背面骨架、簪、带与缺角玉|坐、像、阵|
|H1|11 P0|其余 NPC 全进同一立绘工序，含掌灯、执瓶与持卷。名字来自事件，文件名不代替剧中人名|像|
|H2|63 P0|15 人 × 普通、觉醒、招式横幅、普通战姿，加三池。每人再补一张缺失的觉醒战姿|像、横、阵、池|
|T1|40 P0|十类敌、十五王各常与怒。塔与镇世碑共享原型，两端一起验|阵、王|
|T2|32 P0|六场物、五兵、21 特效。先换影响敌我判断的物、投射、区域，再换击中与斩痕|物、迹|
|I0|22 P0|五域页签、三枚峰印、其余十四枚 HUD。把铃铛样信使换成封缄信，设置收成带齿玉轮，战力不靠拳套|印|
|I1|6 P0|盆 `coffer_vessel/treasure_basin`、空满箱 `chest_empty/full`、`coffer_full`、`longevityChests`，校准不同用途与体量|宝|
|I2|34 P0|其余 23 资源、五阵营、六星材。同名跨路径共用原型，保持业务键独立|印、币|
|I3|24 P0|物品框 5、境界 12、塔徽 7。不同于护道人八种边材和十四种塔岛|框、印|
|G0|6 P0|基础青竹剑及其 1–5 星。一把剑占阁中央，不能交六个同图贴点版本|剑|
|A2|10 P1|探幽渡、窑、潭、星、冢各一横一纵，留原焦点，换同源天光|景|
|G1|66 P1|余 48 法宝与 18 功法，兵、衣、印、经册各自先过一张。进入藏剑阁的同槽候选与 G0 同验|器|
|G2|138 P1|30 奇珍、108 丹。打破密集同心金圈与靠末尾金点识品的问题|器、丹|
|G3|77 调色|道徽 7、草 19、炼器 3、种 19、灵火 5、生长 4、星核 14、地块 3、名号 3。草种同族成对，生长期轮廓按序不倒退|调色校样|
|K0 / K1 / K2|15 / 519 / 49 保留|制图、旧登记、预取三类冷存隔离，不加入展示候选|见 §6|
|X0|29 彻底删除|28 个 `v8-28c` 加兵器目录里的灵泉，禁误删道具灵泉|见 §6|
|W0 / W2|6 / 6 保留，外围|安装与图标契约独立。其余六件未见构建入图，不自动恢复调用|原位留档|
|W1|9 P1，外围|夜市河、桌、四张透明图集与宗战两张像集，另有夜河矢量稿|市、阵册|

## 3　新增账户与同屏交割

**38 个拟新增逻辑文件**，全部 P0。采用现有目录与稳定相对键，路径以下相对 `public/art/`。多倍率源稿、设定图、图集中的四帧、原位替换和程序绘制不加件。颜色变体按同一底稿派生，不让模型凭空再设计一次。

|新增|数量|单件寻址和交割|
|---|---:|---|
|八景纵幅|8|`{hub-mountain,scene-cave,scene-alchemy,scene-market,scene-sanctuary,scene-astral,spirit/hall,spirit/sky}-p.webp`。原键留给重绘横幅。`spirit/soul.webp` 用方形单层，单独验 SVG 实景|
|独立藏剑阁|2|`scene-gear.webp`、`scene-gear-p.webp`。移除 gear 对市集背景的依赖，市集原键保留给剧情与常市|
|浮岛其余域|13|`summit/combat-02.webp` 到 `summit/combat-14.webp`。01 原位替换 473。域 14 以后共用 14 的剪影，以真实域号、雾层和远峰区分|
|觉醒战姿|15|`guardians/sprites/{id}-awakened.webp`，逐一对应 S4 行 374–388 普通战姿。与上层目录同名觉醒肖像分开验。键表见下|

`bai_ningbing, bo_qing, chen_yi, chu_du, dongfang_changfan, feng_jiuge, hei_loulan, hong_lian, long_gong, lu_weiyin, qihai_laozu, wu_yong, xing_su, you_hun, zi_shan`。每人普通与觉醒各有一张像、一张四格战姿，共用一条招式横幅。基线 `src/data/towerEcology.ts:355–357` 可造觉醒战姿 URL，`src/components/towerInk/sprites.ts:59–65` 缺图回普通。不能把大立绘缩小塞进四格框。

### 3.1　九对场景与一个方层

取 `src/components/layout/SceneUi.tsx:46–76` 的真实键。下表“画面句”可直接拼到“景”模板。场景保持亮暗连贯，每一行指定一个位置留给可交互实体，禁止画死同一物。

|底图 → 现有去处|画面句|首屏验收|
|---|---|---|
|scene-cave → cave|清晨石穴开一线天井，左上竹梢滴水，暖雾落到右下溪口，中下土阶留空|普通建筑、空格与植株分层，地块边不丢|
|scene-alchemy → forge、refining|石台后有敞开的山窗，左上光擦过青铜悬梁，右后方炭火映地，正中空出炉座|八卦炉与铭纹台分开叠，不烤进底图|
|scene-market → market、lantern 剧场，原兼 gear|晚市帆棚从上缘探出，画面中段一湾浅金水路，左右各留一块青墙给人物|掌柜不挡货，双人同框不出现第三张脸|
|scene-sanctuary → annals、sect、school、clones、arena|回廊尽头露出云山，左梁挑青瓦，右侧朱柱退进雾里，前庭空阔|同院不同前物，卷册、旗、镜各用本页前景|
|scene-astral → laws、codex、prestige、ascension|断崖上白石栏围一轮月下云，远山横穿星河，中心一片平静月色|道图与渡仪可读，星线不压图谱|
|hub-mountain → combat 和故障回退|远望第一域松峰，石阶切入雾路，云中一段压低的天际，不画塔主体|图片失败也有同向光，无黑闪和重复塔|
|spirit/hall → alchemy|保留木阁圆窗，窗后青岭明亮，窗格影压向右下，鼎前铜案留空|铜鼎、香烟、通风分别在原层|
|spirit/sky → talents|月照石台，青雾托高一弧紫霞，左上疏星，中央无星团|选择池图与横幅只显一个主角|
|新 scene-gear → gear|竹帘挑起，临水剑架两端低伏，剑脊位置留一段薄雾，右下砚台一点暖反光|开场先见玩家那件兵器，空槽不造兵|
|spirit/soul → meridian 备用|淡玉内景，周缘两笔回气的烟线，中央半径三成处清空|960² 透明晕层。`src/styles/scene-meridian.css:6` 现隐藏通用底，实际 `InnerLandscape` 同步换笔。不靠解开隐藏显示双层|

### 3.2　塔岛与真实域一一对位

`src/data/grandTowerContract.ts:9–12,40–54`、`src/data/grandTower.ts:41–263` 与 `src/components/panels/tower/TowerThreshold.tsx:57–74,219`。每 50 关一域，前 600 关 12 座。用 `toGrandStageRef(floor)`，当前 `washLandscape` 的视觉域上界 14 只影响画，不改实际关号、采样带和战斗。**每幅交一座悬岩上的同族楼塔**，同门洞、同朝向、同踏步高度，改远近剪影。远景仍是 1920×1152 逻辑底画和程序雾，光环、开启与封印用 SVG，严禁烤入塔身。

|域 / 实际关段|岛模板的替换句|远景与门前识别物|
|---|---|---|
|01 青林外域 1–50|偏左一枝松，三层青瓦，第一阶带露|晴青双峰，门前两块方石|
|02 灵雾古林 51–100|盘根从悬岩穿下，长檐覆苔|雾后古木，双藤环门|
|03 赤岩鬼市 101–150|折桥接赤岩斜檐，挂一对纸灯|夕照河湾，垂灯作界|
|04 火狱熔窟 151–200|炉口嵌入黑青岩，裂隙见金红|热雾分山，门槛半熔|
|05 玄铁重甲 201–250|厚铁瓦包铜边，悬链从岩侧垂下|赭铁屏峰，门栓成双|
|06 寒潭冰狱 251–300|悬冰引出细长白脊，冷潭映檐|冰蓝侧峰，冰柱夹道|
|07 九幽毒沼 301–350|水根拱起墨瓦，兰叶一侧卷曲|浅青沼雾，叶片切缺口|
|08 净世琉璃 351–400|薄透翡翠檐分光，岩边玉阶|白青云隙，棱镜门额|
|09 太古剑冢 401–450|两柄古剑作侧峰，残塔檐如锋|长脊云涌，断剑门楣|
|10 九霄雷谷 451–500|尖瓦挑天，塔刹分作两股引雷针|静态层云，裂石为阶，电光另画|
|11 不动明王 501–550|宽基高台，石莲托住稳重方檐|暖灰峭壁，合掌形山口|
|12 天门登仙 551–600|天阶断在云间，白玉高门透出金边|云海开缝，门后无胜利字|
|13 深渊第一域 601–650|倒悬岩根，塔后缺月下沉|靛青雾海，门侧单断环|
|14 深渊续域 651 起|双重岩根套月，残檐向内收|远峰随原有域色变，门侧双断环|

`src/components/visuals/Badges.tsx:16` 的七个 `unified/tower` 文件按 `getTowerSegment(floor).biome` 取徽，保留该种索引，不拿来切 14 域。抽查 1、50/51、550/551、600/601、650/651、701，必须同时认对标签、岛、徽和背景。王战共用 `src/data/worldBossArt.ts:14–59` 的五个原型，对照 `red_furnace_lord → bone_furnace`、`nether_bone_emperor → tribulation_corpse`、`vermilion_phoenix → glaze_crow`、`abyss_kun → star_devourer`、`chaos_sovereign → abyss_lord`。保留原视觉尺寸与战场投影，另审该表的暗色背景渐变，禁止它盖回新画。

### 3.3　四项不能靠换文件完成的工作

- **人。** `src/components/panels/star/GuardianPortrait.tsx:23–58` 用 `awakened ?? rank >= 4` 选图，常态与觉醒失败依次回常态、名章。战场遵守它自己的有效觉醒布尔量。`src/data/starGuardians.ts:114–139` 的 12 转阶共用 8 个 borderTone。用同一 P08 绢背、断玉角和 1 px 内缘。violet/bright 为紫单角/双角，gold/bright 金单角/双角，crimson/bright 赭红单角/双角，jade-white 为玉冠，venerable 为日轮加真实阶名。未持有加空心结和“未得”，禁止画死进立绘。五张物品稀有框独立，`immortal → mythic` 仍按 `src/data/unifiedArtManifest.ts:72–80`。
- **剑。** `src/components/relic/Portrait.tsx:21–45` 在物种与形相同时对青竹剑按 1–5 星取图，其余按 species，异形有矢量分支。`unified/sword/1..5` 是同一剑的星级。战场 `hero` 与 `weapons` 才各有剑、刀、雷、蛊、星。矢量炉形、磨痕、预览、`CloudSeat.tsx:70–80` 的伴兵和降级小剑都比照 G0 材质，不能把未生效的试穿渲染成实装。
- **宝。** I1 分三种轮廓。聚宝盆低而宽，有兽耳。空满箱为有盖长箱，铰链一致。长生匣是竖匣配寿纹。按真实对象显状态。离线已入账用敞盆，待选与待开各用自己的标识，空盆不发光。旧 `GatheringCoffer` 代码的存在不构成复活入口的依据。
- **印。** 钱包还有内联图元，见 `src/components/shell/DomainTopHud.tsx:76–97`。灵气是中空气旋、灵石是切角六面体、器魄是断锋内一缕精光。主币 24 px、HUD 极小版和图鉴大图同剪影。底栏仙山用峰、山河用舟、演武用塔、修行用莲、器阵用交叠剑环，选中上托，锁与新增分开。相同语义的 HUD、山签和峰印共用母稿，不再多画一种塔。

## 4　可直接组装的统一 Prompt

**每次只交一件。** 复制“母段 + 对应模板一行的正文 + 负向段”，用上表画面句或逐件行的实物名、状态、尺寸替换花括号。`{物}` 从数据键的现有图、词条与实物说明取同一个对象，不能只把拼音 ID 投给模型。附 A0 的纵景、檐口和签过的同人正侧背稿，优先固定笔触样、角色稿和构图草图。无种子控制时用同一参考稿与版本做小批，不依赖提示词保证一致。除明写的夜、灯、室内外，使用母段日光。

**母段**

```text
为原创东方修仙绘本《问鼎长生录》制作一件可分层合成的游戏美术资产。参考同一座晨曦青绿仙山，远峰退入暖雾，石青与石绿铺大面，薄赭暖边，细工笔勾形，两遍不透明水粉转面，迎光处断笔。主光从左上十点钟、仰角三十五度照来，日光约四千八百开尔文，阴影受青天反光，暗面仍有颜色，落影向右下。夜景按分项改月光，方向不变。物体边缘用本色调深墨青，暖金只擦凸缘。材质分得出竹、玉、木、绢、铜。主物剪影清楚，远看先读动作，近看才见经纬。只交指定画面，文字、等级、边框、闪光与按钮交给运行时。
```

**负向段**

```text
去掉文字、数字、商标、水印、签名、界面截图、现成游戏角色、无关物件、照片皮肤、三维塑料、黑色粗描线、二头身、纯白贴纸边、炭笔泥棕底、中心黑洞、霓虹轮廓、四边辉光、全图泛黄、密集金粉和机械对称花框。透明件不画背景、地平线、色卡、棋盘格、投地暗块或裁切标记。全景不画前景可点物、角色、交互指示与任何悬浮面板。
```

**分项模板。** `透明` 指真实 RGBA、边缘无黑白底预混。`满幅` 指不透明 RGB 覆盖四边。像素为最终解码尺寸，稿可等比放大制作，不能把手绘草图硬拉伸。输出工具不支持透明、严格坐标或成组角色时，人工精修、分层与定位后再导出，未经处理的模型结果不可直上。

|模板|追加正文（含构图、光影、背景与成品规格）|
|---|---|
|景 B0（方魂除外） / A2|画一张{画面句}的{纵或横}景。左上{晨光 4800K／窗光 4700K／月光 6500K}擦过一处前景，雾连上下。消失点在宽 54%、高 38%，上 12% 与下 18% 低细节，中央宽 54% 保住人物净空。满幅。B0 纵 900×1950 或横 1920×1200，A2 用本行原尺寸与原焦点，另幅重新布景。|
|方魂 B0|一片 960×960 的浅玉经络内景晕层，左上月白两笔回气，半径 30% 内留空，边缘柔和退至全透明，中心不画人体、穴点和线，透明。|
|炉 B1|正面略俯视{铜鼎或八卦炉}，两耳对称，三足可落地，圆口能接上炉内动火，左窗暖亮、右腹有厚青铜锈，留 8% 透明边。鼎 864×864，八卦炉 256×256，透明，无火焰烟气。|
|岛 T0|悬岩托起一座山门楼塔，{域替换句}。三分之二正面视角，塔刹在高 8%，门洞中心高 57%，第一阶高 69%，岩根止于 92%，两侧留 8%。左上{昼光或月光}，岩底有天光。768×768 透明，无天空、光环、封印。|
|坐 H0|同一名旅人背对镜头盘坐，斜簪束发，向左飘带，腰间缺角玉，{麻衣／鹤纹／玉冠／雪衣}。脊柱压中线，肩放松，手腕接膝，下摆接地线在高 90%，头顶余 8%。左上晨光描肩，背有青反光，768×768 透明，不含云、剑、蒲团和地影。|
|像 H0 / H1 / H2|按同人设定稿画{角色、身份物、常态或觉醒}，自然七头身的胸上半像，三分之四朝{舞台内侧}，眼线在高 38%，头冠与衣袖入画，头顶余 8%，发尾断笔。左上暖光照眉，颌下反青，保留原年龄、肤色、佩件与衣褶走势。护道人 512²、旅人与 NPC 768²，透明，无框无底。|
|横 H2|{人名}的招式痕迹{标志器物与运势方向}横穿绢面，左上月光于起势处挑出一线金，弧尾向右下化雾。人物本体另叠，中心 40% 留空，边缘透明过渡，768×240 透明。|
|池 H2|观星台外的一弧{常池疏星／阵营裂旗／尊者日轮}，天青月光从左上穿过薄云，主形落右三分之一，中轴留给独立人物，四缘以雾接星台，768×280 满幅，无人物和卡面。|
|阵 H0 / H2 / T1|严格按同一{角色或敌}的侧身设定，朝右，{待机／移动／攻击／施法}单姿，人形 4.5 至 5 头，兽看真实骨架。靴底或接地点 92%，重心横向 50%，武器同向留在框内，头顶至少 6%，左右 6%。左上亮肩，衣摆断墨。只画单格，透明，普通 256²、四格王 384²，后续人工拼版，不画特效。|
|王 T1|{王名}、{通常／暴怒}，沿原轮廓和武器，面向右，肩爪尾构成三角，露出一个可读弱点。暴怒以张开冠刺与胸纹指示，同骨架、同接地点 92%，左上天光，右腹反青。384×384 单格透明，无地面光圈。|
|物 T2|画战场{物件或兵器}，保持原朝向、轴心和握柄，墙柱按原支点立，破柱与完柱共轮廓，左沿窄亮，暗面断笔，四面留 6% 透明边。按原行 128² 或 256²，透明无投地影。|
|迹 T2|只画{命中碎片／投射尖头／斩弧／区域环}本身，延续笔锋，来向与轴心依参考件。受光边浅、尾端退青。投射 128²，其他 256²，透明，中心和作用半径不偏移，留 6% 余量。预警线与伤害数字分离。|
|印 I0 / I2 / I3|{用途和唯一剪影}一枚，平视，青玉浅浮雕、左上 4900K 棱光，两刀切出负形，中心对齐，安全边 12%，按 24 px 仍可辨，透明。按原件 128²、256² 或 300²，不要字与角标。|
|币 I2|一枚{原资源与形状}，只用一个块面和一处镂空，左上玉石高光，青底反射，让它和{易混邻项}在灰阶下形状不同。留 12% 透明边，原行 128² 或 256²，透明，无数量和金圈。|
|宝 I1|同一组旧铜与青玉嵌件，略俯看{兽耳敞盆／空长箱／满长箱／寿纹竖匣}，左上光只扫前口，暗侧反青。空满长箱铰链、视角、占地不动，盆口可承独立物品。底脚高 86%，安全边 10%，原行 128²、256² 或 512²，透明，无文字、爆光或漂浮奖励。|
|框 I3|一副 256×256 透明玉角边材，正视，左上切光，下缘暗青，{品级对应的角纹}，中间宽高各 76% 完全透明，外侧 4% 透明，直边不堆花。禁头像、名称与等级点。|
|剑 G0|同一柄青竹练剑，剑首略向右，护手留缺口，竹节、剑柄和玉穗位置不变。{基础素竹／一星露节／二星缠青丝／三星玉格／四星金错脊／五星通透刃纹}，左上亮脊、右下绢穗。512×512，长轴占 84%，透明，不画星数和底台。|
|器 G1 / G2|单件{法宝、功法或奇珍的名字、用途与身份物}，器物略俯视，书册露一角折页，法器有一处独特镂空，保持原朝向。左上干笔高光，阴面青灰。256×256 透明，安全边 10%，无数量、品阶与圆形底座。|
|丹 G2|一枚{方名}，以{叶脉／霜裂／火舌等方别纹}识方，{原料或温性}改变一处外瓣，{品质}改变切面。左上单枚药珠高光、青色背光。256×256 透明，四面 12% 余量，无瓶签、金色套圈、星点与文字。|
|市 W1|{夜河远岸／案台}，左上月光，右侧一盏纸灯映水，循原透视在中部留陈物面，无人物、货物或字。河 1400×560 满幅，桌 1400×788 满幅。NightRiver 取同一构图，按原 1000×600 viewBox 人工重描分层矢量，保留原透明区域。|
|阵册 W1|单独画{市集物件或宗门人物}，市物按“器”、人按“像”取左上光，原朝向，透明，格内留 10% 余量。市物单稿 380²，宗门头像 440² 或 360²，按格装回原图集，禁模型自行排阵。|

**可整段投用样例（T0 第一域）**

```text
原创东方仙侠游戏绘本单件，768×768，真实透明底，画一座三层青瓦塔立在一块悬岩上。山门三分之二正面，第一层左檐横出一根带露松枝，门前一对方石，檐下朱木只露一角。塔刹落在画高百分之八，门洞中心百分之五十七，第一阶百分之六十九，岩根止于百分之九十二，两侧各留百分之八透明边。左上十点方向的暖晨光擦亮瓦沿和第一阶，右下岩体仍有天空的石青反光。细工笔勾形，石绿、薄赭与两遍水粉厚薄转面，迎光断线、阴面带色，金只擦檐角。缩到八十像素也认得出松、檐、门。只交塔岛。不要人物、背景、天空、地平线、光圈、封印、文字、水印、棋盘格、白边、粗黑线、霓虹、塑料三维感和死黑岩底。
```

## 5　出件、压片和错件拦截

### 5.1　按使用方式导出

- **景。** 主幅选择以舞台实际宽高比为准，窄于 1 用纵，宽屏用横，单次只预载所选幅面。390×844、360×800、1280×800 与中间方屏叠安全窗。A2 的 `ferry/kiln/pool/star/tomb` 使用原尺寸横稿与 `-p` 纵稿。B0 方魂只套“方魂”。横纵共同保留地标、视线和光源，不许拉长人物。新增目标中心、焦点和主体窗记录归一化坐标。四袍不进 A1 调色包，按 H0 统一重画。A1、G3 在源稿校色前后做 alpha 差分与轮廓叠图，非透明像素的覆盖边界必须相同。两端天空、发白高光和暗部按 03 的曝光线复测。
- **图集。** `src/data/spriteSheets.ts`、`src/components/towerInk/sprites.ts:39–88` 为索引。五主角、十五护道、十五新增觉醒、十敌均 512²，单格 256²。`python_king/tiger_king/lantern_ape/iron_general/iron_rhino` 的通常态 768²，单格 384²。分格顺序左上待机、右上移动、左下攻击、右下施法。四格外廓与脚底分别叠看，基线 `footRatio=.92`，同姿落脚漂移 ≤1 源像素。十个其他王常态与全部十五暴怒均为 384² 单图。`-awakened` 宽 ≥512、`-enraged` 宽 ≥700 且基键已登记才会继承切片，不能擅自把单图放大或改 URL 令精确匹配失效。用真实 URL 和 naturalWidth 逐张跑解析，强制一次失败回退。严禁把 2×2 大图直接露给玩家。
- **物件。** `src/data/unifiedArtManifest.ts:16–23,72–95` 保持 371 对 category/id 双向齐全。青竹剑、五张星剑、太极池 512²，剑廊 512×256，雷殿 256×512，其余 unified 256²。`stage:4` 仍回 3。更新同源 dominantColor、生成配置和打包审计，保留坏键回退。108 丹按实键分为 35 个基础键各配 `_fine`、`_celestial` 两变体，另三件废丹键，`_warm`、`_clear` 也是部分基础键的一部分，禁批量消去。品阶文字由数据输出，不硬画。
- **外圈。** `src/components/panels/market/AntiqueArt.tsx:7–53` 四张 950×760，按 Wares、Curios、Tools、Seals 的 5×4 顺序，在 800×640 逻辑坐标套用各自 gutters，逐一看边缘丝带，不按均匀网格强切。`src/components/sect/SectMuster.tsx:22,36–43` 用 880² 的 2×2 和 1080² 的 3×3，保留格序与索引。SVG 保持 viewBox、可读层名和引用关系。
- **缩放与交付。** 源稿保存分层、直通 alpha、sRGB 和清洁的透明外沿。交付原路径格式，WebP 彩图有损先试质量 86、透明边无损，细线图优先无损。分别在亮纸、墨玉、透明棋盘、实际雾层上以 100%/50% 与成屏 24/32/48/96 px 检查黑边、断线、漏帧和方向。极小 HUD 再看 14/16。UI 文字不得栅格化。PNG 校样不进入生产包。首选预算为横景 ≤450 KiB、纵景 ≤300 KiB、512² 立绘或四格 ≤96 KiB、256² 图标 ≤32 KiB，超额先复看画质，再拆选幅与加载。RGBA 解码按宽×高×4 估，单横景约 8.79 MiB。只解码当前与必要下一件，不一次拉 15 套觉醒或 14 座塔。
- **签样留痕。** 每件填 `源路径 / S4 行或 NEW 键 / 状态 id / 包 / 母稿与授权 / 模型及版本 / 实际提示词与可用种子 / 手修记录 / 尺寸 / alpha / 锚点 / 明度读数 / 源与交件 SHA-256 / 调用入口 / 双端截图 / 签字`。先过几何、身份、曝光，再由总导演过同屏。批首 1 件→同类 3 件（不足取全部）→余件，全部过机检和原位目视。任一同人变脸、格序错、付费状态画反、跨画风或焦点抢夺即退该批，不能用平均分放行。

### 5.2　必须一起看的十张照片

下表继承 [S4 冲突组合](../internal/s4-art-assets-matrix.md) 的状态限定。每组固定同一账号状态和画幅，拍替换前、后与资源失败帧。换图包和调用方同一发布单元，不能以一张脱离壳的立绘通过。

|编号 / 触发|同场包与观察点|一票退回|
|---|---|---|
|01 东方长凡星影第二拍或重放|B0 市、H2 左、H0 右，`InkAvgBlocking` 保住两侧|一边黑卡一边纸人，镜像后左右光源相反|
|02 塔实战|T0 远景过渡、T1/T2、H0/H2、战斗原语|阈门缩图代实战，小人透黑格、威胁被掩|
|03 镇世碑实战|五王别名、主角、护道、`WorldBossStage`|只改选王页，战场原型、暴怒或 fallback 未换|
|04 进入已摆建筑的洞府|B0、A1、G3|只验空地或脚底浮空|
|05 铸剑炉中台|B0 炉、B1 八卦炉|将丹房铜鼎当铸剑炉或底画重复烤炉|
|06 常市掌柜横幅|B0 市、H1 提灯者|拿夜市替常市，头像自带底方块|
|07 普通请星台未全屏|B0 星天、H2 池/人/横幅、I0|三层都在抢焦点，未得人物先亮为已持有|
|08 藏剑阁装备|新双幅、G0、同屏 G1、I0/I3、SVG 炉形|仍见货摊、混旧金边或错误剑星|
|09 铭纹殿炼器|B0 炉、G3 炼器、I0|墨黑底从旧子签返回时复现|
|10 历世器录器缘|B0 殿、I0、已验器物|底栏另起黑板，未持有器缘画成已得|

另验丹房、仙山、坐禅与内景、归山敞盆、心镜试演和导航 2/3/5 态。结果清单要覆盖常规、减动、缺图、低特效、冷开和从相邻域返回。S4 的 H 是壳层，实战隐藏时不强行叠上底栏。

## 6　冷存、删除与回退

1. K0 十五张联系表是 `scripts/generate-unified-art.mjs:171–194` 的制图输出。原版留档，后续校样另建版本，不把大拼版发进页面。K1 为 15 marks、460 natal 与 44 relics。保留登记源和 micro/regular 成对关系，未验现用前禁止作为主显示或离线替补。
2. K2 四十九个旧 SVG 在 `src/data/itemArt.ts:3–5,13–16,42–47`、`src/components/panels/tower/TowerPreparation.tsx:433–443` 下有联网、SW 已控制、持有前六个的预取分支。迁移时让预取与实际使用的同键图一致，核对新装、已控制、离线重开请求。停预取不等于删源。不可把一次请求当作一次观看。
3. X0 面向未来清理提交。`weapons/spirit_spring.webp` 与 `props/spirit_spring.webp` 在 S4 同哈希，合法兵形不含灵泉，`guardiansPaint.ts:143` 仍用后者，保留并重绘后者。`v8-28c` 查 `docs/development/V8-28C/FILES.txt:589–616` 的旧流程。逐件重查新分支静态 import、glob、字符串造址、外部入口、脚本、manifest、离线缓存及历史客户端，留旧发布可还原哈希。任何消费者未迁完就挂起删除、记调用方，复盘后重签。不得按“搜不到全名”执行目录清空。
4. 切换按版本化发布清单整组验 SHA 与可解码性，先装新资源再启新入口，旧 SW 控制的标签仍用完整旧组。精灵表需沿原键解析，禁裸加查询串。缺件依次回本代常态、同源简影或实体名章，保留占位宽高、状态与操作。大面积加载失败整组回退上一验过的发布，禁止跨代拼装、清玩家存档或碰云恢复。日志分开报原路径、回退层和实际画面。

<a id="main-ledger"></a>

## 7　主账逐件索引 · 1,206

每行一个旧文件、一项最终处置。S4 行号保留原始尺寸、字节、位置与具体源码链的反查入口。以下画布为**旧**规格，`vb` 为 viewBox。新增件仅见 §3。按完整路径查找可定位同名的普通、觉醒、小人、旧 SVG 与正式件。

<details>
<summary>public/art/enemies/bosses · 30 件 · P0 必须重绘 30</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|291|`public/art/enemies/bosses/abyss_lord-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|292|`public/art/enemies/bosses/abyss_lord.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|293|`public/art/enemies/bosses/ancient_emperor-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|294|`public/art/enemies/bosses/ancient_emperor.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|295|`public/art/enemies/bosses/bone_furnace-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|296|`public/art/enemies/bosses/bone_furnace.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|297|`public/art/enemies/bosses/calamity_lotus-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|298|`public/art/enemies/bosses/calamity_lotus.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|299|`public/art/enemies/bosses/glaze_crow-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|300|`public/art/enemies/bosses/glaze_crow.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|301|`public/art/enemies/bosses/immovable_king-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|302|`public/art/enemies/bosses/immovable_king.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|303|`public/art/enemies/bosses/iron_general-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|304|`public/art/enemies/bosses/iron_general.webp`|768×768|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|305|`public/art/enemies/bosses/iron_rhino-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|306|`public/art/enemies/bosses/iron_rhino.webp`|768×768|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|307|`public/art/enemies/bosses/lantern_ape-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|308|`public/art/enemies/bosses/lantern_ape.webp`|768×768|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|309|`public/art/enemies/bosses/mirage_immortal-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|310|`public/art/enemies/bosses/mirage_immortal.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|311|`public/art/enemies/bosses/nether_dragon-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|312|`public/art/enemies/bosses/nether_dragon.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|313|`public/art/enemies/bosses/python_king-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|314|`public/art/enemies/bosses/python_king.webp`|768×768|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|315|`public/art/enemies/bosses/star_devourer-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|316|`public/art/enemies/bosses/star_devourer.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|317|`public/art/enemies/bosses/tiger_king-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|318|`public/art/enemies/bosses/tiger_king.webp`|768×768|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|319|`public/art/enemies/bosses/tribulation_corpse-enraged.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|320|`public/art/enemies/bosses/tribulation_corpse.webp`|384×384|B / 造址|战斗中·按敌|T1|P0 必须重绘|

</details>

<details>
<summary>public/art/enemies/sprites · 10 件 · P0 必须重绘 10</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|321|`public/art/enemies/sprites/archer_spirit.webp`|512×512|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|322|`public/art/enemies/sprites/blink_assassin.webp`|512×512|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|323|`public/art/enemies/sprites/bomber_spider.webp`|512×512|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|324|`public/art/enemies/sprites/brood_mother.webp`|512×512|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|325|`public/art/enemies/sprites/juggernaut_ram.webp`|512×512|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|326|`public/art/enemies/sprites/laser_obelisk.webp`|512×512|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|327|`public/art/enemies/sprites/shaman_lantern.webp`|512×512|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|328|`public/art/enemies/sprites/shield_guard.webp`|512×512|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|329|`public/art/enemies/sprites/swarm_mite.webp`|512×512|B / 造址|战斗中·按敌|T1|P0 必须重绘|
|330|`public/art/enemies/sprites/wolf_stalker.webp`|512×512|B / 造址|战斗中·按敌|T1|P0 必须重绘|

</details>

<details>
<summary>public/art/exploration · 10 件 · P1 批量重绘 10</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|331|`public/art/exploration/ferry-p.webp`|840×1493|? / 造址|条件/深层|A2|P1 批量重绘|
|332|`public/art/exploration/ferry.webp`|1440×652|? / 造址|条件/深层|A2|P1 批量重绘|
|333|`public/art/exploration/kiln-p.webp`|840×1493|? / 造址|条件/深层|A2|P1 批量重绘|
|334|`public/art/exploration/kiln.webp`|1440×810|? / 造址|条件/深层|A2|P1 批量重绘|
|335|`public/art/exploration/pool-p.webp`|840×1493|? / 造址|条件/深层|A2|P1 批量重绘|
|336|`public/art/exploration/pool.webp`|1440×810|? / 造址|条件/深层|A2|P1 批量重绘|
|337|`public/art/exploration/star-p.webp`|840×1493|? / 造址|条件/深层|A2|P1 批量重绘|
|338|`public/art/exploration/star.webp`|1440×810|? / 造址|条件/深层|A2|P1 批量重绘|
|339|`public/art/exploration/tomb-p.webp`|730×1297|? / 造址|条件/深层|A2|P1 批量重绘|
|340|`public/art/exploration/tomb.webp`|1440×720|? / 造址|条件/深层|A2|P1 批量重绘|

</details>

<details>
<summary>public/art/guardians · 45 件 · P0 必须重绘 45</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|341|`public/art/guardians/bai_ningbing-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|342|`public/art/guardians/bai_ningbing-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|343|`public/art/guardians/bai_ningbing.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|344|`public/art/guardians/bo_qing-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|345|`public/art/guardians/bo_qing-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|346|`public/art/guardians/bo_qing.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|347|`public/art/guardians/chen_yi-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|348|`public/art/guardians/chen_yi-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|349|`public/art/guardians/chen_yi.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|350|`public/art/guardians/chu_du-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|351|`public/art/guardians/chu_du-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|352|`public/art/guardians/chu_du.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|353|`public/art/guardians/dongfang_changfan-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|354|`public/art/guardians/dongfang_changfan-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|355|`public/art/guardians/dongfang_changfan.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|356|`public/art/guardians/feng_jiuge-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|357|`public/art/guardians/feng_jiuge-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|358|`public/art/guardians/feng_jiuge.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|359|`public/art/guardians/hei_loulan-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|360|`public/art/guardians/hei_loulan-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|361|`public/art/guardians/hei_loulan.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|362|`public/art/guardians/hong_lian-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|363|`public/art/guardians/hong_lian-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|364|`public/art/guardians/hong_lian.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|365|`public/art/guardians/long_gong-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|366|`public/art/guardians/long_gong-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|367|`public/art/guardians/long_gong.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|368|`public/art/guardians/lu_weiyin-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|369|`public/art/guardians/lu_weiyin-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|370|`public/art/guardians/lu_weiyin.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|371|`public/art/guardians/qihai_laozu-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|372|`public/art/guardians/qihai_laozu-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|373|`public/art/guardians/qihai_laozu.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|389|`public/art/guardians/wu_yong-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|390|`public/art/guardians/wu_yong-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|391|`public/art/guardians/wu_yong.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|392|`public/art/guardians/xing_su-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|393|`public/art/guardians/xing_su-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|394|`public/art/guardians/xing_su.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|395|`public/art/guardians/you_hun-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|396|`public/art/guardians/you_hun-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|397|`public/art/guardians/you_hun.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|398|`public/art/guardians/zi_shan-awakened.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|
|399|`public/art/guardians/zi_shan-ult.webp`|768×240|B / 造址|条件/深层|H2|P0 必须重绘|
|400|`public/art/guardians/zi_shan.webp`|512×512|B / 造址|条件/深层|H2|P0 必须重绘|

</details>

<details>
<summary>public/art/guardians/sprites · 15 件 · P0 必须重绘 15</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|374|`public/art/guardians/sprites/bai_ningbing.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|
|375|`public/art/guardians/sprites/bo_qing.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|
|376|`public/art/guardians/sprites/chen_yi.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|
|377|`public/art/guardians/sprites/chu_du.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|
|378|`public/art/guardians/sprites/dongfang_changfan.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|
|379|`public/art/guardians/sprites/feng_jiuge.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|
|380|`public/art/guardians/sprites/hei_loulan.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|
|381|`public/art/guardians/sprites/hong_lian.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|
|382|`public/art/guardians/sprites/long_gong.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|
|383|`public/art/guardians/sprites/lu_weiyin.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|
|384|`public/art/guardians/sprites/qihai_laozu.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|
|385|`public/art/guardians/sprites/wu_yong.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|
|386|`public/art/guardians/sprites/xing_su.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|
|387|`public/art/guardians/sprites/you_hun.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|
|388|`public/art/guardians/sprites/zi_shan.webp`|512×512|B / 造址|战斗中·按阵容|H2|P0 必须重绘|

</details>

<details>
<summary>public/art/hero · 5 件 · P0 必须重绘 5</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|401|`public/art/hero/blade.webp`|512×512|D / 造址|战斗中·按兵形|H0|P0 必须重绘|
|402|`public/art/hero/gu.webp`|512×512|D / 造址|战斗中·按兵形|H0|P0 必须重绘|
|403|`public/art/hero/star.webp`|512×512|D / 造址|战斗中·按兵形|H0|P0 必须重绘|
|404|`public/art/hero/sword.webp`|512×512|D / 造址|战斗中·按兵形|H0|P0 必须重绘|
|405|`public/art/hero/thunder.webp`|512×512|D / 造址|战斗中·按兵形|H0|P0 必须重绘|

</details>

<details>
<summary>public/art · 6 件 · P0 必须重绘 6</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|406|`public/art/hub-mountain.webp`|1376×768|? / 定址|条件/深层|B0|P0 必须重绘|
|459|`public/art/scene-alchemy.webp`|1376×768|E / 定址|条件/深层|B0|P0 必须重绘|
|460|`public/art/scene-astral.webp`|1376×768|E / 定址|条件/深层|B0|P0 必须重绘|
|461|`public/art/scene-cave.webp`|1376×768|E / 定址|条件/深层|B0|P0 必须重绘|
|462|`public/art/scene-market.webp`|1376×768|E / 定址|条件/深层|B0|P0 必须重绘|
|463|`public/art/scene-sanctuary.webp`|1376×768|E / 定址|条件/深层|B0|P0 必须重绘|

</details>

<details>
<summary>public/art/icons/factions · 6 件 · P0 必须重绘 6</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|407|`public/art/icons/factions/coffer_full.webp`|128×128|? / 造址|条件/深层|I1|P0 必须重绘|
|408|`public/art/icons/factions/five_regions.webp`|128×128|? / 造址|条件/深层|I2|P0 必须重绘|
|409|`public/art/icons/factions/heavenly_court.webp`|128×128|? / 造址|条件/深层|I2|P0 必须重绘|
|410|`public/art/icons/factions/rogue_immortal.webp`|128×128|? / 造址|条件/深层|I2|P0 必须重绘|
|411|`public/art/icons/factions/shadow_sect.webp`|128×128|? / 造址|条件/深层|I2|P0 必须重绘|
|412|`public/art/icons/factions/venerable.webp`|128×128|? / 造址|条件/深层|I2|P0 必须重绘|

</details>

<details>
<summary>public/art/icons/star · 6 件 · P0 必须重绘 6</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|413|`public/art/icons/star/aperture_seal.webp`|128×128|? / 造址|条件/深层|I2|P0 必须重绘|
|414|`public/art/icons/star/essence_stone.webp`|128×128|? / 造址|条件/深层|I2|P0 必须重绘|
|415|`public/art/icons/star/natal_gu_core.webp`|128×128|? / 造址|条件/深层|I2|P0 必须重绘|
|416|`public/art/icons/star/star_engrave_sand.webp`|128×128|? / 造址|条件/深层|I2|P0 必须重绘|
|417|`public/art/icons/star/star_talisman.webp`|128×128|? / 造址|条件/深层|I2|P0 必须重绘|
|418|`public/art/icons/star/venerable_edict.webp`|128×128|? / 造址|条件/深层|I2|P0 必须重绘|

</details>

<details>
<summary>public/art/mountain/buildings · 12 件 · 保留原样 1 / 调色复用 10 / P0 必须重绘 1</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|419|`public/art/mountain/buildings/alchemy.webp`|512×512|A / 定址|仙山/山河·按解锁|A0|保留原样|
|420|`public/art/mountain/buildings/cave.webp`|512×512|A / 定址|仙山/山河·按解锁|A1|调色复用|
|421|`public/art/mountain/buildings/clone_cliff.webp`|512×512|A / 定址|仙山/山河·按解锁|A1|调色复用|
|422|`public/art/mountain/buildings/codex.webp`|512×512|A / 定址|仙山/山河·按解锁|A1|调色复用|
|423|`public/art/mountain/buildings/coffer_vessel.webp`|512×512|A / 定址|仙山/山河·按解锁|I1|P0 必须重绘|
|424|`public/art/mountain/buildings/forge_terrace.webp`|512×512|A / 定址|仙山/山河·按解锁|A1|调色复用|
|425|`public/art/mountain/buildings/law_observatory.webp`|512×512|A / 定址|仙山/山河·按解锁|A1|调色复用|
|426|`public/art/mountain/buildings/market.webp`|512×512|A / 定址|仙山/山河·按解锁|A1|调色复用|
|427|`public/art/mountain/buildings/mist_cloud.webp`|512×512|A / 定址|仙山/山河·按解锁|A1|调色复用|
|428|`public/art/mountain/buildings/rebirth_gate.webp`|512×512|A / 定址|仙山/山河·按解锁|A1|调色复用|
|429|`public/art/mountain/buildings/sect_hall.webp`|512×512|A / 定址|仙山/山河·按解锁|A1|调色复用|
|430|`public/art/mountain/buildings/thunder_altar.webp`|512×512|A / 定址|仙山/山河·按解锁|A1|调色复用|

</details>

<details>
<summary>public/art/mountain · 1 件 · 保留原样 1</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|431|`public/art/mountain/panorama.webp`|1920×1280|A / 定址|仙山/山河·按解锁|A0|保留原样|

</details>

<details>
<summary>public/art/mountain/tabs · 5 件 · P0 必须重绘 5</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|432|`public/art/mountain/tabs/armory.webp`|256×256|A / 定址|五域首屏|I0|P0 必须重绘|
|433|`public/art/mountain/tabs/cultivation.webp`|256×256|A / 定址|五域首屏|I0|P0 必须重绘|
|434|`public/art/mountain/tabs/mountain.webp`|256×256|A / 定址|五域首屏|I0|P0 必须重绘|
|435|`public/art/mountain/tabs/tower.webp`|256×256|A / 定址|五域首屏|I0|P0 必须重绘|
|436|`public/art/mountain/tabs/world.webp`|256×256|A / 定址|五域首屏|I0|P0 必须重绘|

</details>

<details>
<summary>public/art/mountain/world · 4 件 · 调色复用 4</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|437|`public/art/mountain/world/arena.webp`|256×256|A / 定址|仙山/山河·按解锁|A1|调色复用|
|438|`public/art/mountain/world/karma.webp`|256×256|A / 定址|仙山/山河·按解锁|A1|调色复用|
|439|`public/art/mountain/world/school.webp`|256×256|A / 定址|仙山/山河·按解锁|A1|调色复用|
|440|`public/art/mountain/world/world_boss.webp`|256×256|A / 定址|仙山/山河·按解锁|A1|调色复用|

</details>

<details>
<summary>public/art/portraits · 12 件 · P0 必须重绘 12</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|441|`public/art/portraits/asheng.webp`|363×360|C / 造址|条件/深层|H1|P0 必须重绘|
|442|`public/art/portraits/ferryman-guest.webp`|386×360|C / 造址|条件/深层|H1|P0 必须重绘|
|443|`public/art/portraits/keeper.webp`|353×366|C / 造址|条件/深层|H1|P0 必须重绘|
|444|`public/art/portraits/lantern-keeper.webp`|355×360|C / 定址|条件/深层|H1|P0 必须重绘|
|445|`public/art/portraits/liu-tingchao.webp`|382×366|C / 造址|条件/深层|H1|P0 必须重绘|
|446|`public/art/portraits/lu-qinghe.webp`|356×366|C / 造址|条件/深层|H1|P0 必须重绘|
|447|`public/art/portraits/lu-qingsong.webp`|357×366|C / 定址|条件/深层|H1|P0 必须重绘|
|448|`public/art/portraits/qingxuan.webp`|344×360|C / 造址|条件/深层|H1|P0 必须重绘|
|449|`public/art/portraits/traveler.webp`|373×360|C / 定址|条件/深层|H0|P0 必须重绘|
|450|`public/art/portraits/xiaoman.webp`|349×360|C / 造址|条件/深层|H1|P0 必须重绘|
|451|`public/art/portraits/yunxiu.webp`|363×360|C / 造址|条件/深层|H1|P0 必须重绘|
|452|`public/art/portraits/zhiyao.webp`|363×360|C / 造址|条件/深层|H1|P0 必须重绘|

</details>

<details>
<summary>public/art/props · 6 件 · P0 必须重绘 6</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|453|`public/art/props/earth_wall.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|
|454|`public/art/props/ink_pillar.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|
|455|`public/art/props/ink_pillar_cracked.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|
|456|`public/art/props/karma_tree.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|
|457|`public/art/props/spirit_spring.webp`|128×128|? / 造址|条件/深层|T2|P0 必须重绘|
|458|`public/art/props/star_lantern.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|

</details>

<details>
<summary>public/art/spirit · 4 件 · P0 必须重绘 4</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|464|`public/art/spirit/ding.webp`|864×864|? / 定址|条件/深层|B1|P0 必须重绘|
|465|`public/art/spirit/hall.webp`|1586×992|? / 定址|条件/深层|B0|P0 必须重绘|
|466|`public/art/spirit/sky.webp`|1586×992|? / 定址|条件/深层|B0|P0 必须重绘|
|467|`public/art/spirit/soul.webp`|960×960|? / 定址|条件/深层|B0|P0 必须重绘|

</details>

<details>
<summary>public/art/star · 3 件 · P0 必须重绘 3</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|468|`public/art/star/pool_factions.webp`|768×280|B / 造址|请星首屏·按池|H2|P0 必须重绘|
|469|`public/art/star/pool_standard.webp`|768×280|B / 造址|请星首屏·按池|H2|P0 必须重绘|
|470|`public/art/star/pool_venerable.webp`|768×280|B / 造址|请星首屏·按池|H2|P0 必须重绘|

</details>

<details>
<summary>public/art/summit · 17 件 · P0 必须重绘 8 / 调色复用 7 / 保留原样 2</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|471|`public/art/summit/cave.webp`|300×300|A / 造址|条件/深层|I0|P0 必须重绘|
|472|`public/art/summit/cloud.webp`|940×182|A / 造址|修行首屏|A1|调色复用|
|473|`public/art/summit/combat.webp`|300×300|A / 定址|演武首屏/条件|T0|P0 必须重绘|
|474|`public/art/summit/crane.webp`|510×499|A / 造址|修行首屏·境界|H0|P0 必须重绘|
|475|`public/art/summit/crown.webp`|510×543|A / 造址|修行首屏·境界|H0|P0 必须重绘|
|476|`public/art/summit/gear.webp`|300×300|A / 造址|条件/深层|I0|P0 必须重绘|
|477|`public/art/summit/heaven.webp`|1586×992|A / 造址|修行首屏·境界/方向|A1|调色复用|
|478|`public/art/summit/linen.webp`|510×478|A / 造址|修行首屏·境界|H0|P0 必须重绘|
|479|`public/art/summit/meridian.webp`|300×300|A / 造址|条件/深层|I0|P0 必须重绘|
|480|`public/art/summit/pine-portrait.webp`|700×992|A / 定址|修行首屏·境界/方向|A0|保留原样|
|481|`public/art/summit/pine.webp`|1586×992|A / 定址|修行首屏·境界/方向|A0|保留原样|
|482|`public/art/summit/snow.webp`|510×520|A / 定址|修行首屏·境界|H0|P0 必须重绘|
|483|`public/art/summit/spring.webp`|1586×992|A / 造址|修行首屏·境界/方向|A1|调色复用|
|484|`public/art/summit/stone.webp`|1024×576|A / 造址|修行首屏|A1|调色复用|
|485|`public/art/summit/storm.webp`|1586×992|A / 造址|修行首屏·境界/方向|A1|调色复用|
|486|`public/art/summit/tide.webp`|1586×992|A / 定址|修行首屏·境界/方向|A1|调色复用|
|487|`public/art/summit/void.webp`|1586×992|A / 定址|修行首屏·境界/方向|A1|调色复用|

</details>

<details>
<summary>public/art/unified/building · 20 件 · 调色复用 18 / P0 必须重绘 2</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|488|`public/art/unified/building/aura_monolith.webp`|256×256|A / 登记|条件/深层|A1|调色复用|
|489|`public/art/unified/building/bagua_furnace.webp`|256×256|A / 登记|条件/深层|B1|P0 必须重绘|
|490|`public/art/unified/building/bane_banner.webp`|256×256|A / 登记|条件/深层|A1|调色复用|
|491|`public/art/unified/building/celestial_observatory.webp`|256×256|A / 登记|条件/深层|A1|调色复用|
|492|`public/art/unified/building/herb_plot.webp`|256×256|A / 登记|条件/深层|A1|调色复用|
|493|`public/art/unified/building/jade_temper_pool.webp`|256×256|A / 登记|条件/深层|A1|调色复用|
|494|`public/art/unified/building/meditation_mat.webp`|256×256|A / 登记|条件/深层|A1|调色复用|
|495|`public/art/unified/building/pill_furnace_node.webp`|256×256|A / 登记|条件/深层|A1|调色复用|
|496|`public/art/unified/building/pocket_core.webp`|256×256|A / 登记|条件/深层|A1|调色复用|
|497|`public/art/unified/building/soul_stele.webp`|256×256|A / 登记|条件/深层|A1|调色复用|
|498|`public/art/unified/building/spirit_spring.webp`|256×256|A / 登记|条件/深层|A1|调色复用|
|499|`public/art/unified/building/sword_corridor.webp`|512×256|A / 登记|条件/深层|A1|调色复用|
|500|`public/art/unified/building/sword_pool.webp`|256×256|A / 登记|条件/深层|A1|调色复用|
|501|`public/art/unified/building/sword_tomb.webp`|256×256|A / 登记|条件/深层|A1|调色复用|
|502|`public/art/unified/building/taiji_pool.webp`|512×512|A / 登记|条件/深层|A1|调色复用|
|503|`public/art/unified/building/taiyin_pool.webp`|256×256|A / 登记|条件/深层|A1|调色复用|
|504|`public/art/unified/building/thunder_hall.webp`|256×512|A / 登记|条件/深层|A1|调色复用|
|505|`public/art/unified/building/thunder_pavilion.webp`|256×256|A / 登记|条件/深层|A1|调色复用|
|506|`public/art/unified/building/treasure_basin.webp`|256×256|A / 登记|条件/深层|I1|P0 必须重绘|
|507|`public/art/unified/building/wind_bell_pavilion.webp`|256×256|A / 登记|条件/深层|A1|调色复用|

</details>

<details>
<summary>public/art/unified/curio · 30 件 · P1 批量重绘 30</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|508|`public/art/unified/curio/abyss_ice.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|509|`public/art/unified/curio/altar_censer.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|510|`public/art/unified/curio/ancestral_focus.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|511|`public/art/unified/curio/arena_banner.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|512|`public/art/unified/curio/astral_chart.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|513|`public/art/unified/curio/bronze_mirror.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|514|`public/art/unified/curio/caravan_jade.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|515|`public/art/unified/curio/celestial_anchor.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|516|`public/art/unified/curio/distant_bell.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|517|`public/art/unified/curio/dragon_tooth.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|518|`public/art/unified/curio/duel_jade.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|519|`public/art/unified/curio/furnace_gasket.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|520|`public/art/unified/curio/hero_tassel.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|521|`public/art/unified/curio/incense_tablet.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|522|`public/art/unified/curio/jade_calculator.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|523|`public/art/unified/curio/last_challenger.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|524|`public/art/unified/curio/living_root.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|525|`public/art/unified/curio/merchant_weights.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|526|`public/art/unified/curio/moon_leaf.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|527|`public/art/unified/curio/old_vault_key.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|528|`public/art/unified/curio/pill_ladle.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|529|`public/art/unified/curio/red_elixir.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|530|`public/art/unified/curio/sect_compass.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|531|`public/art/unified/curio/seed_amber.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|532|`public/art/unified/curio/star_fragment.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|533|`public/art/unified/curio/sword_rubbing.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|534|`public/art/unified/curio/traveler_ink.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|535|`public/art/unified/curio/vein_globe.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|536|`public/art/unified/curio/void_blackstone.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|537|`public/art/unified/curio/ward_plate.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|

</details>

<details>
<summary>public/art/unified/dao · 7 件 · 调色复用 7</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|538|`public/art/unified/dao/alchemy_sage.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|539|`public/art/unified/dao/cave_world.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|540|`public/art/unified/dao/gear_soul.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|541|`public/art/unified/dao/market_tycoon.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|542|`public/art/unified/dao/meridian_innate.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|543|`public/art/unified/dao/sect_court.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|544|`public/art/unified/dao/talent_sovereign.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|

</details>

<details>
<summary>public/art/unified/herb · 19 件 · 调色复用 19</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|545|`public/art/unified/herb/ancient_star_lotus.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|546|`public/art/unified/herb/black_jade_scales.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|547|`public/art/unified/herb/chaos_tea.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|548|`public/art/unified/herb/cloud_lotus.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|549|`public/art/unified/herb/corrosive_vine.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|550|`public/art/unified/herb/crimson_ginseng.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|551|`public/art/unified/herb/frost_pollen.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|552|`public/art/unified/herb/green_spirit_grass.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|553|`public/art/unified/herb/heaven_orchid.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|554|`public/art/unified/herb/heaven_reed.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|555|`public/art/unified/herb/immortal_peach.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|556|`public/art/unified/herb/jade_dew_orchid.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|557|`public/art/unified/herb/moon_spirit_rice.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|558|`public/art/unified/herb/nether_lotus.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|559|`public/art/unified/herb/pearl_fern.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|560|`public/art/unified/herb/scorpion_grass.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|561|`public/art/unified/herb/snowbell.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|562|`public/art/unified/herb/star_purple_lingzhi.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|563|`public/art/unified/herb/thunder_fungus.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|

</details>

<details>
<summary>public/art/unified/hud · 16 件 · P0 必须重绘 16</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|564|`public/art/unified/hud/armory.webp`|256×256|?¹ / 登记|按具体控件|I0|P0 必须重绘|
|565|`public/art/unified/hud/back.webp`|256×256|?¹ / 登记|按具体控件|I0|P0 必须重绘|
|566|`public/art/unified/hud/bag.webp`|256×256|?¹ / 登记|按具体控件|I0|P0 必须重绘|
|567|`public/art/unified/hud/chest_empty.webp`|256×256|?¹ / 登记|按具体控件|I1|P0 必须重绘|
|568|`public/art/unified/hud/chest_full.webp`|256×256|?¹ / 登记|按具体控件|I1|P0 必须重绘|
|569|`public/art/unified/hud/fierce.webp`|256×256|?¹ / 登记|按具体控件|I0|P0 必须重绘|
|570|`public/art/unified/hud/gentle.webp`|256×256|?¹ / 登记|按具体控件|I0|P0 必须重绘|
|571|`public/art/unified/hud/golden.webp`|256×256|?¹ / 登记|按具体控件|I0|P0 必须重绘|
|572|`public/art/unified/hud/info.webp`|256×256|?¹ / 登记|按具体控件|I0|P0 必须重绘|
|573|`public/art/unified/hud/lock.webp`|256×256|?¹ / 登记|按具体控件|I0|P0 必须重绘|
|574|`public/art/unified/hud/mail.webp`|256×256|?¹ / 登记|按具体控件|I0|P0 必须重绘|
|575|`public/art/unified/hud/map.webp`|256×256|?¹ / 登记|按具体控件|I0|P0 必须重绘|
|576|`public/art/unified/hud/power.webp`|256×256|?¹ / 登记|按具体控件|I0|P0 必须重绘|
|577|`public/art/unified/hud/settings.webp`|256×256|?¹ / 登记|按具体控件|I0|P0 必须重绘|
|578|`public/art/unified/hud/story.webp`|256×256|?¹ / 登记|按具体控件|I0|P0 必须重绘|
|579|`public/art/unified/hud/tower.webp`|256×256|?¹ / 登记|按具体控件|I0|P0 必须重绘|

</details>

<details>
<summary>public/art/unified/pill · 108 件 · P1 批量重绘 108</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|580|`public/art/unified/pill/battle_focus.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|581|`public/art/unified/pill/battle_focus_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|582|`public/art/unified/pill/battle_focus_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|583|`public/art/unified/pill/battle_fury.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|584|`public/art/unified/pill/battle_fury_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|585|`public/art/unified/pill/battle_fury_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|586|`public/art/unified/pill/battle_life.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|587|`public/art/unified/pill/battle_life_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|588|`public/art/unified/pill/battle_life_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|589|`public/art/unified/pill/battle_pierce.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|590|`public/art/unified/pill/battle_pierce_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|591|`public/art/unified/pill/battle_pierce_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|592|`public/art/unified/pill/battle_wind.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|593|`public/art/unified/pill/battle_wind_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|594|`public/art/unified/pill/battle_wind_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|595|`public/art/unified/pill/frost_thunder_pill.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|596|`public/art/unified/pill/frost_thunder_pill_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|597|`public/art/unified/pill/frost_thunder_pill_clear.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|598|`public/art/unified/pill/frost_thunder_pill_clear_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|599|`public/art/unified/pill/frost_thunder_pill_clear_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|600|`public/art/unified/pill/frost_thunder_pill_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|601|`public/art/unified/pill/frost_thunder_pill_warm.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|602|`public/art/unified/pill/frost_thunder_pill_warm_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|603|`public/art/unified/pill/frost_thunder_pill_warm_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|604|`public/art/unified/pill/hidden_crimson_light.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|605|`public/art/unified/pill/hidden_crimson_light_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|606|`public/art/unified/pill/hidden_crimson_light_clear.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|607|`public/art/unified/pill/hidden_crimson_light_clear_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|608|`public/art/unified/pill/hidden_crimson_light_clear_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|609|`public/art/unified/pill/hidden_crimson_light_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|610|`public/art/unified/pill/hidden_crimson_light_warm.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|611|`public/art/unified/pill/hidden_crimson_light_warm_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|612|`public/art/unified/pill/hidden_crimson_light_warm_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|613|`public/art/unified/pill/hidden_frost_breath.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|614|`public/art/unified/pill/hidden_frost_breath_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|615|`public/art/unified/pill/hidden_frost_breath_clear.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|616|`public/art/unified/pill/hidden_frost_breath_clear_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|617|`public/art/unified/pill/hidden_frost_breath_clear_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|618|`public/art/unified/pill/hidden_frost_breath_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|619|`public/art/unified/pill/hidden_frost_breath_warm.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|620|`public/art/unified/pill/hidden_frost_breath_warm_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|621|`public/art/unified/pill/hidden_frost_breath_warm_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|622|`public/art/unified/pill/hidden_reverie_pill.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|623|`public/art/unified/pill/hidden_reverie_pill_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|624|`public/art/unified/pill/hidden_reverie_pill_clear.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|625|`public/art/unified/pill/hidden_reverie_pill_clear_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|626|`public/art/unified/pill/hidden_reverie_pill_clear_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|627|`public/art/unified/pill/hidden_reverie_pill_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|628|`public/art/unified/pill/hidden_reverie_pill_warm.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|629|`public/art/unified/pill/hidden_reverie_pill_warm_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|630|`public/art/unified/pill/hidden_reverie_pill_warm_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|631|`public/art/unified/pill/hidden_venom_pill.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|632|`public/art/unified/pill/hidden_venom_pill_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|633|`public/art/unified/pill/hidden_venom_pill_clear.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|634|`public/art/unified/pill/hidden_venom_pill_clear_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|635|`public/art/unified/pill/hidden_venom_pill_clear_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|636|`public/art/unified/pill/hidden_venom_pill_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|637|`public/art/unified/pill/hidden_venom_pill_warm.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|638|`public/art/unified/pill/hidden_venom_pill_warm_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|639|`public/art/unified/pill/hidden_venom_pill_warm_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|640|`public/art/unified/pill/hidden_void_bloom.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|641|`public/art/unified/pill/hidden_void_bloom_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|642|`public/art/unified/pill/hidden_void_bloom_clear.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|643|`public/art/unified/pill/hidden_void_bloom_clear_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|644|`public/art/unified/pill/hidden_void_bloom_clear_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|645|`public/art/unified/pill/hidden_void_bloom_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|646|`public/art/unified/pill/hidden_void_bloom_warm.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|647|`public/art/unified/pill/hidden_void_bloom_warm_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|648|`public/art/unified/pill/hidden_void_bloom_warm_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|649|`public/art/unified/pill/qi_gathering_pill.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|650|`public/art/unified/pill/qi_gathering_pill_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|651|`public/art/unified/pill/qi_gathering_pill_clear.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|652|`public/art/unified/pill/qi_gathering_pill_clear_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|653|`public/art/unified/pill/qi_gathering_pill_clear_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|654|`public/art/unified/pill/qi_gathering_pill_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|655|`public/art/unified/pill/qi_gathering_pill_warm.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|656|`public/art/unified/pill/qi_gathering_pill_warm_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|657|`public/art/unified/pill/qi_gathering_pill_warm_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|658|`public/art/unified/pill/refined_waste_pill.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|659|`public/art/unified/pill/refined_waste_pill_nether.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|660|`public/art/unified/pill/spirit_focus_pill.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|661|`public/art/unified/pill/spirit_focus_pill_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|662|`public/art/unified/pill/spirit_focus_pill_clear.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|663|`public/art/unified/pill/spirit_focus_pill_clear_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|664|`public/art/unified/pill/spirit_focus_pill_clear_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|665|`public/art/unified/pill/spirit_focus_pill_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|666|`public/art/unified/pill/spirit_focus_pill_warm.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|667|`public/art/unified/pill/spirit_focus_pill_warm_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|668|`public/art/unified/pill/spirit_focus_pill_warm_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|669|`public/art/unified/pill/star_breakthrough_pill.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|670|`public/art/unified/pill/star_breakthrough_pill_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|671|`public/art/unified/pill/star_breakthrough_pill_clear.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|672|`public/art/unified/pill/star_breakthrough_pill_clear_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|673|`public/art/unified/pill/star_breakthrough_pill_clear_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|674|`public/art/unified/pill/star_breakthrough_pill_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|675|`public/art/unified/pill/star_breakthrough_pill_warm.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|676|`public/art/unified/pill/star_breakthrough_pill_warm_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|677|`public/art/unified/pill/star_breakthrough_pill_warm_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|678|`public/art/unified/pill/toxic_fiend_pill.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|679|`public/art/unified/pill/toxic_fiend_pill_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|680|`public/art/unified/pill/toxic_fiend_pill_clear.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|681|`public/art/unified/pill/toxic_fiend_pill_clear_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|682|`public/art/unified/pill/toxic_fiend_pill_clear_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|683|`public/art/unified/pill/toxic_fiend_pill_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|684|`public/art/unified/pill/toxic_fiend_pill_warm.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|685|`public/art/unified/pill/toxic_fiend_pill_warm_celestial.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|686|`public/art/unified/pill/toxic_fiend_pill_warm_fine.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|
|687|`public/art/unified/pill/waste_pill.webp`|256×256|?¹ / 登记|条件/深层|G2|P1 批量重绘|

</details>

<details>
<summary>public/art/unified/rarity · 5 件 · P0 必须重绘 5</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|688|`public/art/unified/rarity/common.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|689|`public/art/unified/rarity/epic.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|690|`public/art/unified/rarity/legendary.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|691|`public/art/unified/rarity/mythic.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|692|`public/art/unified/rarity/rare.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|

</details>

<details>
<summary>public/art/unified/realm · 12 件 · P0 必须重绘 12</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|693|`public/art/unified/realm/concord_1.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|694|`public/art/unified/realm/deity_1.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|695|`public/art/unified/realm/deity_2.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|696|`public/art/unified/realm/foundation_1.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|697|`public/art/unified/realm/foundation_2.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|698|`public/art/unified/realm/golden_core_1.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|699|`public/art/unified/realm/mahayana.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|700|`public/art/unified/realm/nascent_soul_1.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|701|`public/art/unified/realm/primordial_immortal.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|702|`public/art/unified/realm/qi_1.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|703|`public/art/unified/realm/qi_2.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|704|`public/art/unified/realm/void_refiner_1.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|

</details>

<details>
<summary>public/art/unified/refining · 3 件 · 调色复用 3</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|705|`public/art/unified/refining/karmic.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|706|`public/art/unified/refining/silver.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|707|`public/art/unified/refining/violet.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|

</details>

<details>
<summary>public/art/unified/relic · 49 件 · P1 批量重绘 48 / P0 必须重绘 1</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|708|`public/art/unified/relic/relic_cloud_sword.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|709|`public/art/unified/relic/relic_danhuo_beads.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|710|`public/art/unified/relic/relic_danhuo_fan.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|711|`public/art/unified/relic/relic_danhuo_robe.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|712|`public/art/unified/relic/relic_dusk_brocade.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|713|`public/art/unified/relic/relic_earth_seal.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|714|`public/art/unified/relic/relic_heaven_drum.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|715|`public/art/unified/relic/relic_hidden_jade.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|716|`public/art/unified/relic/relic_ink_lantern.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|717|`public/art/unified/relic/relic_iron_cleaver.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|718|`public/art/unified/relic/relic_jade_thunder_chime.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|719|`public/art/unified/relic/relic_jiuxiao_armor.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|720|`public/art/unified/relic/relic_jiuxiao_spear.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|721|`public/art/unified/relic/relic_jiuyou_blade.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|722|`public/art/unified/relic/relic_jiuyou_robe.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|723|`public/art/unified/relic/relic_lucent_vessel.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|724|`public/art/unified/relic/relic_mingwang_armor.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|725|`public/art/unified/relic/relic_mingwang_pagoda.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|726|`public/art/unified/relic/relic_mingwang_staff.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|727|`public/art/unified/relic/relic_moon_bell.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|728|`public/art/unified/relic/relic_primordial_gourd.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|729|`public/art/unified/relic/relic_qingming_case.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|730|`public/art/unified/relic/relic_qingming_mark.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|731|`public/art/unified/relic/relic_qingming_robe.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|732|`public/art/unified/relic/relic_roaring_sword.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|733|`public/art/unified/relic/relic_shennian_armor.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|734|`public/art/unified/relic/relic_shennian_mask.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|735|`public/art/unified/relic/relic_shennian_sword.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|736|`public/art/unified/relic/relic_silk_sword.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|737|`public/art/unified/relic/relic_spider_ring.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|738|`public/art/unified/relic/relic_star_cannon.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|739|`public/art/unified/relic/relic_star_palace.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|740|`public/art/unified/relic/relic_star_sail.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|741|`public/art/unified/relic/relic_sun_furnace.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|742|`public/art/unified/relic/relic_taichu_edge.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|743|`public/art/unified/relic/relic_taixu_blade.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|744|`public/art/unified/relic/relic_taixu_orbit.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|745|`public/art/unified/relic/relic_thunder_box.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|746|`public/art/unified/relic/relic_tianji_coin.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|747|`public/art/unified/relic/relic_tianji_robe.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|748|`public/art/unified/relic/relic_tianji_sword.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|749|`public/art/unified/relic/relic_venom_gourd.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|750|`public/art/unified/relic/relic_wandering_seal.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|751|`public/art/unified/relic/relic_water_mirror.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|752|`public/art/unified/relic/relic_wood_token.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|753|`public/art/unified/relic/relic_wooden_sword.webp`|512×512|?¹ / 登记|条件/深层|G0|P0 必须重绘|
|754|`public/art/unified/relic/relic_zhoutian_beads.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|755|`public/art/unified/relic/relic_zhoutian_robe.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|756|`public/art/unified/relic/relic_zhoutian_ruler.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|

</details>

<details>
<summary>public/art/unified/resource · 24 件 · P0 必须重绘 24</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|757|`public/art/unified/resource/arenaPrestige.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|758|`public/art/unified/resource/bodyTemperExp.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|759|`public/art/unified/resource/bossBreakStacks.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|760|`public/art/unified/resource/daoEssence.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|761|`public/art/unified/resource/daoFruits.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|762|`public/art/unified/resource/deductionPoints.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|763|`public/art/unified/resource/faith.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|764|`public/art/unified/resource/fragments.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|765|`public/art/unified/resource/heavenShards.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|766|`public/art/unified/resource/immortalSeekTokens.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|767|`public/art/unified/resource/immortalSource.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|768|`public/art/unified/resource/longevityChests.webp`|256×256|?¹ / 登记|条件/深层|I1|P0 必须重绘|
|769|`public/art/unified/resource/memoirs.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|770|`public/art/unified/resource/pendingCuratedPicks.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|771|`public/art/unified/resource/pillRefinedEssence.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|772|`public/art/unified/resource/qi.webp`|256×256|?¹ / 登记|主屏/条件|I2|P0 必须重绘|
|773|`public/art/unified/resource/reforgeStones.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|774|`public/art/unified/resource/relicEssence.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|775|`public/art/unified/resource/spirit.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|776|`public/art/unified/resource/spiritStones.webp`|256×256|?¹ / 登记|主屏/条件|I2|P0 必须重绘|
|777|`public/art/unified/resource/starCoreShards.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|778|`public/art/unified/resource/starDust.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|779|`public/art/unified/resource/talentPoints.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|
|780|`public/art/unified/resource/timeDew.webp`|256×256|?¹ / 登记|条件/深层|I2|P0 必须重绘|

</details>

<details>
<summary>public/art/unified/seed · 19 件 · 调色复用 19</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|781|`public/art/unified/seed/ancient_star_lotus.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|782|`public/art/unified/seed/black_jade_scales.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|783|`public/art/unified/seed/chaos_tea.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|784|`public/art/unified/seed/cloud_lotus.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|785|`public/art/unified/seed/corrosive_vine.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|786|`public/art/unified/seed/crimson_ginseng.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|787|`public/art/unified/seed/frost_pollen.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|788|`public/art/unified/seed/green_spirit_grass.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|789|`public/art/unified/seed/heaven_orchid.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|790|`public/art/unified/seed/heaven_reed.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|791|`public/art/unified/seed/immortal_peach.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|792|`public/art/unified/seed/jade_dew_orchid.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|793|`public/art/unified/seed/moon_spirit_rice.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|794|`public/art/unified/seed/nether_lotus.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|795|`public/art/unified/seed/pearl_fern.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|796|`public/art/unified/seed/scorpion_grass.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|797|`public/art/unified/seed/snowbell.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|798|`public/art/unified/seed/star_purple_lingzhi.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|799|`public/art/unified/seed/thunder_fungus.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|

</details>

<details>
<summary>public/art/unified/spirit-fire · 5 件 · 调色复用 5</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|800|`public/art/unified/spirit-fire/chaos.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|801|`public/art/unified/spirit-fire/lotus.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|802|`public/art/unified/spirit-fire/moon.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|803|`public/art/unified/spirit-fire/nether.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|804|`public/art/unified/spirit-fire/thunder.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|

</details>

<details>
<summary>public/art/unified/stage · 4 件 · 调色复用 4</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|805|`public/art/unified/stage/0.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|806|`public/art/unified/stage/1.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|807|`public/art/unified/stage/2.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|808|`public/art/unified/stage/3.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|

</details>

<details>
<summary>public/art/unified/star-core · 14 件 · 调色复用 14</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|809|`public/art/unified/star-core/alchemy_core.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|810|`public/art/unified/star-core/body_core.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|811|`public/art/unified/star-core/boundary_core.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|812|`public/art/unified/star-core/cave_core.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|813|`public/art/unified/star-core/constellation_core.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|814|`public/art/unified/star-core/curio_core.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|815|`public/art/unified/star-core/dawn_core.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|816|`public/art/unified/star-core/dual_core.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|817|`public/art/unified/star-core/eclipse_core.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|818|`public/art/unified/star-core/fortune_core.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|819|`public/art/unified/star-core/set_core.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|820|`public/art/unified/star-core/spirit_core.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|821|`public/art/unified/star-core/sword_core.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|822|`public/art/unified/star-core/thunder_core.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|

</details>

<details>
<summary>public/art/unified/sword · 5 件 · P0 必须重绘 5</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|823|`public/art/unified/sword/1.webp`|512×512|?¹ / 登记|条件/深层|G0|P0 必须重绘|
|824|`public/art/unified/sword/2.webp`|512×512|?¹ / 登记|条件/深层|G0|P0 必须重绘|
|825|`public/art/unified/sword/3.webp`|512×512|?¹ / 登记|条件/深层|G0|P0 必须重绘|
|826|`public/art/unified/sword/4.webp`|512×512|?¹ / 登记|条件/深层|G0|P0 必须重绘|
|827|`public/art/unified/sword/5.webp`|512×512|?¹ / 登记|条件/深层|G0|P0 必须重绘|

</details>

<details>
<summary>public/art/unified/technique · 18 件 · P1 批量重绘 18</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|828|`public/art/unified/technique/tech_cloud_step.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|829|`public/art/unified/technique/tech_earth_manual.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|830|`public/art/unified/technique/tech_ember_script.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|831|`public/art/unified/technique/tech_five_elements_cannon.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|832|`public/art/unified/technique/tech_immortal_blade.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|833|`public/art/unified/technique/tech_jade_dragon.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|834|`public/art/unified/technique/tech_moon_guard.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|835|`public/art/unified/technique/tech_poison_sutra.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|836|`public/art/unified/technique/tech_qingyun_sword.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|837|`public/art/unified/technique/tech_quiet_light.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|838|`public/art/unified/technique/tech_sacred_pivot.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|839|`public/art/unified/technique/tech_storm_return.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|840|`public/art/unified/technique/tech_sword_rain_intent.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|841|`public/art/unified/technique/tech_taixu_heart.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|842|`public/art/unified/technique/tech_thunder_gate.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|843|`public/art/unified/technique/tech_toad_codex.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|844|`public/art/unified/technique/tech_viper_heart.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|
|845|`public/art/unified/technique/tech_wind_edge.webp`|256×256|?¹ / 登记|条件/深层|G1|P1 批量重绘|

</details>

<details>
<summary>public/art/unified/tile · 3 件 · 调色复用 3</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|846|`public/art/unified/tile/empty_plot.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|847|`public/art/unified/tile/generating_arrow.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|848|`public/art/unified/tile/leyline_plot.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|

</details>

<details>
<summary>public/art/unified/title · 3 件 · 调色复用 3</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|849|`public/art/unified/title/golden_immortal.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|850|`public/art/unified/title/tribulation.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|
|851|`public/art/unified/title/true_immortal.webp`|256×256|?¹ / 登记|条件/深层|G3|调色复用|

</details>

<details>
<summary>public/art/unified/tower · 7 件 · P0 必须重绘 7</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|852|`public/art/unified/tower/abyss.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|853|`public/art/unified/tower/chaos.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|854|`public/art/unified/tower/forest.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|855|`public/art/unified/tower/glaze.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|856|`public/art/unified/tower/iron.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|857|`public/art/unified/tower/king.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|
|858|`public/art/unified/tower/verdant.webp`|256×256|?¹ / 登记|条件/深层|I3|P0 必须重绘|

</details>

<details>
<summary>public/art/vfx/impacts · 4 件 · P0 必须重绘 4</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|859|`public/art/vfx/impacts/bomber_blast.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|
|860|`public/art/vfx/impacts/frost_shatter.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|
|861|`public/art/vfx/impacts/ink_burst.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|
|862|`public/art/vfx/impacts/thunder_crack.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|

</details>

<details>
<summary>public/art/vfx/projectiles · 9 件 · P0 必须重绘 9</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|863|`public/art/vfx/projectiles/archer_arrow.webp`|128×128|? / 造址|条件/深层|T2|P0 必须重绘|
|864|`public/art/vfx/projectiles/boss_fireball.webp`|128×128|? / 造址|条件/深层|T2|P0 必须重绘|
|865|`public/art/vfx/projectiles/flying_sword.webp`|128×128|? / 造址|条件/深层|T2|P0 必须重绘|
|866|`public/art/vfx/projectiles/gu_needle.webp`|128×128|? / 造址|条件/深层|T2|P0 必须重绘|
|867|`public/art/vfx/projectiles/qi_crescent.webp`|128×128|? / 造址|条件/深层|T2|P0 必须重绘|
|868|`public/art/vfx/projectiles/shaman_orb.webp`|128×128|? / 造址|条件/深层|T2|P0 必须重绘|
|869|`public/art/vfx/projectiles/star_bolt.webp`|128×128|? / 造址|条件/深层|T2|P0 必须重绘|
|870|`public/art/vfx/projectiles/thunder_lance.webp`|128×128|? / 造址|条件/深层|T2|P0 必须重绘|
|871|`public/art/vfx/projectiles/venom_glob.webp`|128×128|? / 造址|条件/深层|T2|P0 必须重绘|

</details>

<details>
<summary>public/art/vfx/slashes · 4 件 · P0 必须重绘 4</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|872|`public/art/vfx/slashes/blade_gold.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|
|873|`public/art/vfx/slashes/claw_jade.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|
|874|`public/art/vfx/slashes/ice_cyan.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|
|875|`public/art/vfx/slashes/sword_jade.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|

</details>

<details>
<summary>public/art/vfx/zones · 4 件 · P0 必须重绘 4</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|876|`public/art/vfx/zones/heal_lotus_ring.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|
|877|`public/art/vfx/zones/spawn_vortex.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|
|878|`public/art/vfx/zones/star_chess_ring.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|
|879|`public/art/vfx/zones/tornado_eye.webp`|256×256|? / 造址|条件/深层|T2|P0 必须重绘|

</details>

<details>
<summary>public/art/weapons · 6 件 · P0 必须重绘 5 / 彻底删除 1</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|880|`public/art/weapons/blade.webp`|128×128|? / 造址|战斗中·按兵形|T2|P0 必须重绘|
|881|`public/art/weapons/gu.webp`|128×128|? / 造址|战斗中·按兵形|T2|P0 必须重绘|
|882|`public/art/weapons/spirit_spring.webp`|128×128|? / 无链|无上屏证据|X0|彻底删除|
|883|`public/art/weapons/star.webp`|128×128|? / 造址|战斗中·按兵形|T2|P0 必须重绘|
|884|`public/art/weapons/sword.webp`|128×128|? / 造址|战斗中·按兵形|T2|P0 必须重绘|
|885|`public/art/weapons/thunder.webp`|128×128|? / 造址|战斗中·按兵形|T2|P0 必须重绘|

</details>

<details>
<summary>src/assets/unified · 15 件 · 保留原样 15</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|892|`src/assets/unified/armory1.webp`|624×520|? / 制图|离线校样|K0|保留原样|
|893|`src/assets/unified/armory2.webp`|624×416|? / 制图|离线校样|K0|保留原样|
|894|`src/assets/unified/controls1.webp`|624×416|? / 制图|离线校样|K0|保留原样|
|895|`src/assets/unified/emblems1.webp`|624×520|? / 制图|离线校样|K0|保留原样|
|896|`src/assets/unified/garden1.webp`|624×520|? / 制图|离线校样|K0|保留原样|
|897|`src/assets/unified/herbs1.webp`|624×520|? / 制图|离线校样|K0|保留原样|
|898|`src/assets/unified/herbs2.webp`|624×208|? / 制图|离线校样|K0|保留原样|
|899|`src/assets/unified/manuals1.webp`|624×312|? / 制图|离线校样|K0|保留原样|
|900|`src/assets/unified/pills1.webp`|624×520|? / 制图|离线校样|K0|保留原样|
|901|`src/assets/unified/pills2.webp`|624×520|? / 制图|离线校样|K0|保留原样|
|902|`src/assets/unified/pills3.webp`|624×520|? / 制图|离线校样|K0|保留原样|
|903|`src/assets/unified/pills4.webp`|624×312|? / 制图|离线校样|K0|保留原样|
|904|`src/assets/unified/resources1.webp`|624×416|? / 制图|离线校样|K0|保留原样|
|905|`src/assets/unified/stars1.webp`|624×416|? / 制图|离线校样|K0|保留原样|
|906|`src/assets/unified/treasures1.webp`|624×520|? / 制图|离线校样|K0|保留原样|

</details>

<details>
<summary>src/assets/v8-21b-items/marks · 15 件 · 保留原样 15</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|907|`src/assets/v8-21b-items/marks/blueprint.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|
|908|`src/assets/v8-21b-items/marks/codex.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|
|909|`src/assets/v8-21b-items/marks/daoEssence.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|
|910|`src/assets/v8-21b-items/marks/heavenShards.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|
|911|`src/assets/v8-21b-items/marks/herb.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|
|912|`src/assets/v8-21b-items/marks/immortalSeekTokens.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|
|913|`src/assets/v8-21b-items/marks/pill.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|
|914|`src/assets/v8-21b-items/marks/qi.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|
|915|`src/assets/v8-21b-items/marks/relicEssence.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|
|916|`src/assets/v8-21b-items/marks/seed.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|
|917|`src/assets/v8-21b-items/marks/spirit.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|
|918|`src/assets/v8-21b-items/marks/spiritStones.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|
|919|`src/assets/v8-21b-items/marks/talentPoints.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|
|920|`src/assets/v8-21b-items/marks/technique.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|
|921|`src/assets/v8-21b-items/marks/timeDew.svg`|320×320|? / 旧登记|无现行呈现证据|K1|保留原样|

</details>

<details>
<summary>src/assets/v8-21b-items/portraits · 49 件 · 保留原样 49</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|922|`src/assets/v8-21b-items/portraits/relic_cloud_sword.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|923|`src/assets/v8-21b-items/portraits/relic_danhuo_beads.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|924|`src/assets/v8-21b-items/portraits/relic_danhuo_fan.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|925|`src/assets/v8-21b-items/portraits/relic_danhuo_robe.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|926|`src/assets/v8-21b-items/portraits/relic_dusk_brocade.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|927|`src/assets/v8-21b-items/portraits/relic_earth_seal.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|928|`src/assets/v8-21b-items/portraits/relic_heaven_drum.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|929|`src/assets/v8-21b-items/portraits/relic_hidden_jade.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|930|`src/assets/v8-21b-items/portraits/relic_ink_lantern.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|931|`src/assets/v8-21b-items/portraits/relic_iron_cleaver.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|932|`src/assets/v8-21b-items/portraits/relic_jade_thunder_chime.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|933|`src/assets/v8-21b-items/portraits/relic_jiuxiao_armor.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|934|`src/assets/v8-21b-items/portraits/relic_jiuxiao_spear.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|935|`src/assets/v8-21b-items/portraits/relic_jiuyou_blade.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|936|`src/assets/v8-21b-items/portraits/relic_jiuyou_robe.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|937|`src/assets/v8-21b-items/portraits/relic_lucent_vessel.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|938|`src/assets/v8-21b-items/portraits/relic_mingwang_armor.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|939|`src/assets/v8-21b-items/portraits/relic_mingwang_pagoda.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|940|`src/assets/v8-21b-items/portraits/relic_mingwang_staff.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|941|`src/assets/v8-21b-items/portraits/relic_moon_bell.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|942|`src/assets/v8-21b-items/portraits/relic_primordial_gourd.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|943|`src/assets/v8-21b-items/portraits/relic_qingming_case.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|944|`src/assets/v8-21b-items/portraits/relic_qingming_mark.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|945|`src/assets/v8-21b-items/portraits/relic_qingming_robe.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|946|`src/assets/v8-21b-items/portraits/relic_roaring_sword.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|947|`src/assets/v8-21b-items/portraits/relic_shennian_armor.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|948|`src/assets/v8-21b-items/portraits/relic_shennian_mask.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|949|`src/assets/v8-21b-items/portraits/relic_shennian_sword.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|950|`src/assets/v8-21b-items/portraits/relic_silk_sword.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|951|`src/assets/v8-21b-items/portraits/relic_spider_ring.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|952|`src/assets/v8-21b-items/portraits/relic_star_cannon.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|953|`src/assets/v8-21b-items/portraits/relic_star_palace.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|954|`src/assets/v8-21b-items/portraits/relic_star_sail.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|955|`src/assets/v8-21b-items/portraits/relic_sun_furnace.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|956|`src/assets/v8-21b-items/portraits/relic_taichu_edge.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|957|`src/assets/v8-21b-items/portraits/relic_taixu_blade.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|958|`src/assets/v8-21b-items/portraits/relic_taixu_orbit.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|959|`src/assets/v8-21b-items/portraits/relic_thunder_box.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|960|`src/assets/v8-21b-items/portraits/relic_tianji_coin.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|961|`src/assets/v8-21b-items/portraits/relic_tianji_robe.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|962|`src/assets/v8-21b-items/portraits/relic_tianji_sword.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|963|`src/assets/v8-21b-items/portraits/relic_venom_gourd.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|964|`src/assets/v8-21b-items/portraits/relic_wandering_seal.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|965|`src/assets/v8-21b-items/portraits/relic_water_mirror.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|966|`src/assets/v8-21b-items/portraits/relic_wood_token.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|967|`src/assets/v8-21b-items/portraits/relic_wooden_sword.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|968|`src/assets/v8-21b-items/portraits/relic_zhoutian_beads.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|969|`src/assets/v8-21b-items/portraits/relic_zhoutian_robe.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|
|970|`src/assets/v8-21b-items/portraits/relic_zhoutian_ruler.svg`|320×320|? / 预取|整备·有 SW 且持有|K2|保留原样|

</details>

<details>
<summary>src/assets/v8-22b-natal/micro · 230 件 · 保留原样 230</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|971|`src/assets/v8-22b-natal/micro/category--curio.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|972|`src/assets/v8-22b-natal/micro/category--scroll.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|973|`src/assets/v8-22b-natal/micro/category--spirit-fire.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|974|`src/assets/v8-22b-natal/micro/category--star-core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|975|`src/assets/v8-22b-natal/micro/curio--abyss_ice.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|976|`src/assets/v8-22b-natal/micro/curio--altar_censer.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|977|`src/assets/v8-22b-natal/micro/curio--ancestral_focus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|978|`src/assets/v8-22b-natal/micro/curio--arena_banner.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|979|`src/assets/v8-22b-natal/micro/curio--astral_chart.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|980|`src/assets/v8-22b-natal/micro/curio--bronze_mirror.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|981|`src/assets/v8-22b-natal/micro/curio--caravan_jade.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|982|`src/assets/v8-22b-natal/micro/curio--celestial_anchor.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|983|`src/assets/v8-22b-natal/micro/curio--distant_bell.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|984|`src/assets/v8-22b-natal/micro/curio--dragon_tooth.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|985|`src/assets/v8-22b-natal/micro/curio--duel_jade.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|986|`src/assets/v8-22b-natal/micro/curio--furnace_gasket.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|987|`src/assets/v8-22b-natal/micro/curio--hero_tassel.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|988|`src/assets/v8-22b-natal/micro/curio--incense_tablet.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|989|`src/assets/v8-22b-natal/micro/curio--jade_calculator.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|990|`src/assets/v8-22b-natal/micro/curio--last_challenger.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|991|`src/assets/v8-22b-natal/micro/curio--living_root.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|992|`src/assets/v8-22b-natal/micro/curio--merchant_weights.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|993|`src/assets/v8-22b-natal/micro/curio--moon_leaf.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|994|`src/assets/v8-22b-natal/micro/curio--old_vault_key.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|995|`src/assets/v8-22b-natal/micro/curio--pill_ladle.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|996|`src/assets/v8-22b-natal/micro/curio--red_elixir.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|997|`src/assets/v8-22b-natal/micro/curio--sect_compass.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|998|`src/assets/v8-22b-natal/micro/curio--seed_amber.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|999|`src/assets/v8-22b-natal/micro/curio--star_fragment.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1000|`src/assets/v8-22b-natal/micro/curio--sword_rubbing.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1001|`src/assets/v8-22b-natal/micro/curio--traveler_ink.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1002|`src/assets/v8-22b-natal/micro/curio--vein_globe.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1003|`src/assets/v8-22b-natal/micro/curio--void_blackstone.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1004|`src/assets/v8-22b-natal/micro/curio--ward_plate.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1005|`src/assets/v8-22b-natal/micro/herb--ancient_star_lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1006|`src/assets/v8-22b-natal/micro/herb--black_jade_scales.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1007|`src/assets/v8-22b-natal/micro/herb--chaos_tea.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1008|`src/assets/v8-22b-natal/micro/herb--cloud_lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1009|`src/assets/v8-22b-natal/micro/herb--corrosive_vine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1010|`src/assets/v8-22b-natal/micro/herb--crimson_ginseng.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1011|`src/assets/v8-22b-natal/micro/herb--frost_pollen.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1012|`src/assets/v8-22b-natal/micro/herb--green_spirit_grass.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1013|`src/assets/v8-22b-natal/micro/herb--heaven_orchid.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1014|`src/assets/v8-22b-natal/micro/herb--heaven_reed.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1015|`src/assets/v8-22b-natal/micro/herb--immortal_peach.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1016|`src/assets/v8-22b-natal/micro/herb--jade_dew_orchid.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1017|`src/assets/v8-22b-natal/micro/herb--moon_spirit_rice.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1018|`src/assets/v8-22b-natal/micro/herb--nether_lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1019|`src/assets/v8-22b-natal/micro/herb--pearl_fern.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1020|`src/assets/v8-22b-natal/micro/herb--scorpion_grass.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1021|`src/assets/v8-22b-natal/micro/herb--snowbell.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1022|`src/assets/v8-22b-natal/micro/herb--star_purple_lingzhi.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1023|`src/assets/v8-22b-natal/micro/herb--thunder_fungus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1024|`src/assets/v8-22b-natal/micro/pill--battle_focus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1025|`src/assets/v8-22b-natal/micro/pill--battle_focus_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1026|`src/assets/v8-22b-natal/micro/pill--battle_focus_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1027|`src/assets/v8-22b-natal/micro/pill--battle_fury.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1028|`src/assets/v8-22b-natal/micro/pill--battle_fury_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1029|`src/assets/v8-22b-natal/micro/pill--battle_fury_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1030|`src/assets/v8-22b-natal/micro/pill--battle_life.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1031|`src/assets/v8-22b-natal/micro/pill--battle_life_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1032|`src/assets/v8-22b-natal/micro/pill--battle_life_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1033|`src/assets/v8-22b-natal/micro/pill--battle_pierce.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1034|`src/assets/v8-22b-natal/micro/pill--battle_pierce_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1035|`src/assets/v8-22b-natal/micro/pill--battle_pierce_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1036|`src/assets/v8-22b-natal/micro/pill--battle_wind.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1037|`src/assets/v8-22b-natal/micro/pill--battle_wind_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1038|`src/assets/v8-22b-natal/micro/pill--battle_wind_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1039|`src/assets/v8-22b-natal/micro/pill--frost_thunder_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1040|`src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1041|`src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1042|`src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1043|`src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1044|`src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1045|`src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1046|`src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1047|`src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1048|`src/assets/v8-22b-natal/micro/pill--hidden_crimson_light.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1049|`src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1050|`src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1051|`src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1052|`src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1053|`src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1054|`src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1055|`src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1056|`src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1057|`src/assets/v8-22b-natal/micro/pill--hidden_frost_breath.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1058|`src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1059|`src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1060|`src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1061|`src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1062|`src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1063|`src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1064|`src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1065|`src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1066|`src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1067|`src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1068|`src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1069|`src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1070|`src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1071|`src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1072|`src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1073|`src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1074|`src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1075|`src/assets/v8-22b-natal/micro/pill--hidden_venom_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1076|`src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1077|`src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1078|`src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1079|`src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1080|`src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1081|`src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1082|`src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1083|`src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1084|`src/assets/v8-22b-natal/micro/pill--hidden_void_bloom.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1085|`src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1086|`src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1087|`src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1088|`src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1089|`src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1090|`src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1091|`src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1092|`src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1093|`src/assets/v8-22b-natal/micro/pill--qi_gathering_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1094|`src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1095|`src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1096|`src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1097|`src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1098|`src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1099|`src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1100|`src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1101|`src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1102|`src/assets/v8-22b-natal/micro/pill--refined_waste_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1103|`src/assets/v8-22b-natal/micro/pill--refined_waste_pill_nether.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1104|`src/assets/v8-22b-natal/micro/pill--spirit_focus_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1105|`src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1106|`src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1107|`src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1108|`src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1109|`src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1110|`src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1111|`src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1112|`src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1113|`src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1114|`src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1115|`src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1116|`src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1117|`src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1118|`src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1119|`src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1120|`src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1121|`src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1122|`src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1123|`src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1124|`src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1125|`src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1126|`src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1127|`src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1128|`src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1129|`src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1130|`src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1131|`src/assets/v8-22b-natal/micro/pill--waste_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1132|`src/assets/v8-22b-natal/micro/relic--relic_jiuxiao_spear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1133|`src/assets/v8-22b-natal/micro/relic--relic_silk_sword.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1134|`src/assets/v8-22b-natal/micro/relic--relic_thunder_box.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1135|`src/assets/v8-22b-natal/micro/relic--relic_tianji_sword.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1136|`src/assets/v8-22b-natal/micro/resource--arenaPrestige.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1137|`src/assets/v8-22b-natal/micro/resource--bodyTemperExp.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1138|`src/assets/v8-22b-natal/micro/resource--bossBreakStacks.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1139|`src/assets/v8-22b-natal/micro/resource--daoEssence.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1140|`src/assets/v8-22b-natal/micro/resource--daoFruits.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1141|`src/assets/v8-22b-natal/micro/resource--deductionPoints.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1142|`src/assets/v8-22b-natal/micro/resource--faith.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1143|`src/assets/v8-22b-natal/micro/resource--fragments.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1144|`src/assets/v8-22b-natal/micro/resource--heavenShards.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1145|`src/assets/v8-22b-natal/micro/resource--immortalSeekTokens.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1146|`src/assets/v8-22b-natal/micro/resource--immortalSource.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1147|`src/assets/v8-22b-natal/micro/resource--longevityChests.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1148|`src/assets/v8-22b-natal/micro/resource--memoirs.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1149|`src/assets/v8-22b-natal/micro/resource--pendingCuratedPicks.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1150|`src/assets/v8-22b-natal/micro/resource--pillRefinedEssence.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1151|`src/assets/v8-22b-natal/micro/resource--qi.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1152|`src/assets/v8-22b-natal/micro/resource--reforgeStones.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1153|`src/assets/v8-22b-natal/micro/resource--relicEssence.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1154|`src/assets/v8-22b-natal/micro/resource--spirit.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1155|`src/assets/v8-22b-natal/micro/resource--spiritStones.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1156|`src/assets/v8-22b-natal/micro/resource--starCoreShards.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1157|`src/assets/v8-22b-natal/micro/resource--starDust.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1158|`src/assets/v8-22b-natal/micro/resource--talentPoints.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1159|`src/assets/v8-22b-natal/micro/resource--timeDew.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1160|`src/assets/v8-22b-natal/micro/seed--ancient_star_lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1161|`src/assets/v8-22b-natal/micro/seed--chaos_tea.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1162|`src/assets/v8-22b-natal/micro/seed--cloud_lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1163|`src/assets/v8-22b-natal/micro/seed--corrosive_vine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1164|`src/assets/v8-22b-natal/micro/seed--crimson_ginseng.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1165|`src/assets/v8-22b-natal/micro/seed--green_spirit_grass.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1166|`src/assets/v8-22b-natal/micro/seed--heaven_orchid.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1167|`src/assets/v8-22b-natal/micro/seed--heaven_reed.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1168|`src/assets/v8-22b-natal/micro/seed--immortal_peach.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1169|`src/assets/v8-22b-natal/micro/seed--jade_dew_orchid.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1170|`src/assets/v8-22b-natal/micro/seed--moon_spirit_rice.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1171|`src/assets/v8-22b-natal/micro/seed--nether_lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1172|`src/assets/v8-22b-natal/micro/seed--pearl_fern.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1173|`src/assets/v8-22b-natal/micro/seed--scorpion_grass.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1174|`src/assets/v8-22b-natal/micro/seed--snowbell.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1175|`src/assets/v8-22b-natal/micro/seed--thunder_fungus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1176|`src/assets/v8-22b-natal/micro/spirit-fire--chaos.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1177|`src/assets/v8-22b-natal/micro/spirit-fire--lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1178|`src/assets/v8-22b-natal/micro/spirit-fire--moon.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1179|`src/assets/v8-22b-natal/micro/spirit-fire--nether.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1180|`src/assets/v8-22b-natal/micro/spirit-fire--thunder.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1181|`src/assets/v8-22b-natal/micro/star-core--alchemy_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1182|`src/assets/v8-22b-natal/micro/star-core--body_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1183|`src/assets/v8-22b-natal/micro/star-core--boundary_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1184|`src/assets/v8-22b-natal/micro/star-core--cave_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1185|`src/assets/v8-22b-natal/micro/star-core--constellation_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1186|`src/assets/v8-22b-natal/micro/star-core--curio_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1187|`src/assets/v8-22b-natal/micro/star-core--dawn_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1188|`src/assets/v8-22b-natal/micro/star-core--dual_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1189|`src/assets/v8-22b-natal/micro/star-core--eclipse_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1190|`src/assets/v8-22b-natal/micro/star-core--fortune_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1191|`src/assets/v8-22b-natal/micro/star-core--set_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1192|`src/assets/v8-22b-natal/micro/star-core--spirit_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1193|`src/assets/v8-22b-natal/micro/star-core--sword_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1194|`src/assets/v8-22b-natal/micro/star-core--thunder_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1195|`src/assets/v8-22b-natal/micro/study--bamboo-deep.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1196|`src/assets/v8-22b-natal/micro/study--bamboo-plain.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1197|`src/assets/v8-22b-natal/micro/study--bamboo-return.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1198|`src/assets/v8-22b-natal/micro/study--bamboo-scars.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1199|`src/assets/v8-22b-natal/micro/study--mirror-plain.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1200|`src/assets/v8-22b-natal/micro/study--mirror-return.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|

</details>

<details>
<summary>src/assets/v8-22b-natal/regular · 230 件 · 保留原样 230</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|1201|`src/assets/v8-22b-natal/regular/category--curio.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1202|`src/assets/v8-22b-natal/regular/category--scroll.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1203|`src/assets/v8-22b-natal/regular/category--spirit-fire.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1204|`src/assets/v8-22b-natal/regular/category--star-core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1205|`src/assets/v8-22b-natal/regular/curio--abyss_ice.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1206|`src/assets/v8-22b-natal/regular/curio--altar_censer.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1207|`src/assets/v8-22b-natal/regular/curio--ancestral_focus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1208|`src/assets/v8-22b-natal/regular/curio--arena_banner.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1209|`src/assets/v8-22b-natal/regular/curio--astral_chart.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1210|`src/assets/v8-22b-natal/regular/curio--bronze_mirror.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1211|`src/assets/v8-22b-natal/regular/curio--caravan_jade.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1212|`src/assets/v8-22b-natal/regular/curio--celestial_anchor.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1213|`src/assets/v8-22b-natal/regular/curio--distant_bell.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1214|`src/assets/v8-22b-natal/regular/curio--dragon_tooth.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1215|`src/assets/v8-22b-natal/regular/curio--duel_jade.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1216|`src/assets/v8-22b-natal/regular/curio--furnace_gasket.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1217|`src/assets/v8-22b-natal/regular/curio--hero_tassel.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1218|`src/assets/v8-22b-natal/regular/curio--incense_tablet.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1219|`src/assets/v8-22b-natal/regular/curio--jade_calculator.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1220|`src/assets/v8-22b-natal/regular/curio--last_challenger.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1221|`src/assets/v8-22b-natal/regular/curio--living_root.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1222|`src/assets/v8-22b-natal/regular/curio--merchant_weights.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1223|`src/assets/v8-22b-natal/regular/curio--moon_leaf.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1224|`src/assets/v8-22b-natal/regular/curio--old_vault_key.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1225|`src/assets/v8-22b-natal/regular/curio--pill_ladle.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1226|`src/assets/v8-22b-natal/regular/curio--red_elixir.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1227|`src/assets/v8-22b-natal/regular/curio--sect_compass.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1228|`src/assets/v8-22b-natal/regular/curio--seed_amber.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1229|`src/assets/v8-22b-natal/regular/curio--star_fragment.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1230|`src/assets/v8-22b-natal/regular/curio--sword_rubbing.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1231|`src/assets/v8-22b-natal/regular/curio--traveler_ink.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1232|`src/assets/v8-22b-natal/regular/curio--vein_globe.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1233|`src/assets/v8-22b-natal/regular/curio--void_blackstone.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1234|`src/assets/v8-22b-natal/regular/curio--ward_plate.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1235|`src/assets/v8-22b-natal/regular/herb--ancient_star_lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1236|`src/assets/v8-22b-natal/regular/herb--black_jade_scales.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1237|`src/assets/v8-22b-natal/regular/herb--chaos_tea.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1238|`src/assets/v8-22b-natal/regular/herb--cloud_lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1239|`src/assets/v8-22b-natal/regular/herb--corrosive_vine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1240|`src/assets/v8-22b-natal/regular/herb--crimson_ginseng.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1241|`src/assets/v8-22b-natal/regular/herb--frost_pollen.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1242|`src/assets/v8-22b-natal/regular/herb--green_spirit_grass.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1243|`src/assets/v8-22b-natal/regular/herb--heaven_orchid.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1244|`src/assets/v8-22b-natal/regular/herb--heaven_reed.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1245|`src/assets/v8-22b-natal/regular/herb--immortal_peach.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1246|`src/assets/v8-22b-natal/regular/herb--jade_dew_orchid.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1247|`src/assets/v8-22b-natal/regular/herb--moon_spirit_rice.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1248|`src/assets/v8-22b-natal/regular/herb--nether_lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1249|`src/assets/v8-22b-natal/regular/herb--pearl_fern.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1250|`src/assets/v8-22b-natal/regular/herb--scorpion_grass.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1251|`src/assets/v8-22b-natal/regular/herb--snowbell.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1252|`src/assets/v8-22b-natal/regular/herb--star_purple_lingzhi.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1253|`src/assets/v8-22b-natal/regular/herb--thunder_fungus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1254|`src/assets/v8-22b-natal/regular/pill--battle_focus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1255|`src/assets/v8-22b-natal/regular/pill--battle_focus_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1256|`src/assets/v8-22b-natal/regular/pill--battle_focus_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1257|`src/assets/v8-22b-natal/regular/pill--battle_fury.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1258|`src/assets/v8-22b-natal/regular/pill--battle_fury_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1259|`src/assets/v8-22b-natal/regular/pill--battle_fury_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1260|`src/assets/v8-22b-natal/regular/pill--battle_life.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1261|`src/assets/v8-22b-natal/regular/pill--battle_life_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1262|`src/assets/v8-22b-natal/regular/pill--battle_life_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1263|`src/assets/v8-22b-natal/regular/pill--battle_pierce.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1264|`src/assets/v8-22b-natal/regular/pill--battle_pierce_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1265|`src/assets/v8-22b-natal/regular/pill--battle_pierce_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1266|`src/assets/v8-22b-natal/regular/pill--battle_wind.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1267|`src/assets/v8-22b-natal/regular/pill--battle_wind_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1268|`src/assets/v8-22b-natal/regular/pill--battle_wind_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1269|`src/assets/v8-22b-natal/regular/pill--frost_thunder_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1270|`src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1271|`src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1272|`src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1273|`src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1274|`src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1275|`src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1276|`src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1277|`src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1278|`src/assets/v8-22b-natal/regular/pill--hidden_crimson_light.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1279|`src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1280|`src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1281|`src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1282|`src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1283|`src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1284|`src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1285|`src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1286|`src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1287|`src/assets/v8-22b-natal/regular/pill--hidden_frost_breath.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1288|`src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1289|`src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1290|`src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1291|`src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1292|`src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1293|`src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1294|`src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1295|`src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1296|`src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1297|`src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1298|`src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1299|`src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1300|`src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1301|`src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1302|`src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1303|`src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1304|`src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1305|`src/assets/v8-22b-natal/regular/pill--hidden_venom_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1306|`src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1307|`src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1308|`src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1309|`src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1310|`src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1311|`src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1312|`src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1313|`src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1314|`src/assets/v8-22b-natal/regular/pill--hidden_void_bloom.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1315|`src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1316|`src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1317|`src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1318|`src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1319|`src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1320|`src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1321|`src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1322|`src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1323|`src/assets/v8-22b-natal/regular/pill--qi_gathering_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1324|`src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1325|`src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1326|`src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1327|`src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1328|`src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1329|`src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1330|`src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1331|`src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1332|`src/assets/v8-22b-natal/regular/pill--refined_waste_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1333|`src/assets/v8-22b-natal/regular/pill--refined_waste_pill_nether.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1334|`src/assets/v8-22b-natal/regular/pill--spirit_focus_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1335|`src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1336|`src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1337|`src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1338|`src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1339|`src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1340|`src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1341|`src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1342|`src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1343|`src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1344|`src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1345|`src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1346|`src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1347|`src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1348|`src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1349|`src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1350|`src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1351|`src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1352|`src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1353|`src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1354|`src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1355|`src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1356|`src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1357|`src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1358|`src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1359|`src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1360|`src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1361|`src/assets/v8-22b-natal/regular/pill--waste_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1362|`src/assets/v8-22b-natal/regular/relic--relic_jiuxiao_spear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1363|`src/assets/v8-22b-natal/regular/relic--relic_silk_sword.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1364|`src/assets/v8-22b-natal/regular/relic--relic_thunder_box.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1365|`src/assets/v8-22b-natal/regular/relic--relic_tianji_sword.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1366|`src/assets/v8-22b-natal/regular/resource--arenaPrestige.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1367|`src/assets/v8-22b-natal/regular/resource--bodyTemperExp.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1368|`src/assets/v8-22b-natal/regular/resource--bossBreakStacks.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1369|`src/assets/v8-22b-natal/regular/resource--daoEssence.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1370|`src/assets/v8-22b-natal/regular/resource--daoFruits.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1371|`src/assets/v8-22b-natal/regular/resource--deductionPoints.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1372|`src/assets/v8-22b-natal/regular/resource--faith.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1373|`src/assets/v8-22b-natal/regular/resource--fragments.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1374|`src/assets/v8-22b-natal/regular/resource--heavenShards.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1375|`src/assets/v8-22b-natal/regular/resource--immortalSeekTokens.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1376|`src/assets/v8-22b-natal/regular/resource--immortalSource.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1377|`src/assets/v8-22b-natal/regular/resource--longevityChests.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1378|`src/assets/v8-22b-natal/regular/resource--memoirs.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1379|`src/assets/v8-22b-natal/regular/resource--pendingCuratedPicks.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1380|`src/assets/v8-22b-natal/regular/resource--pillRefinedEssence.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1381|`src/assets/v8-22b-natal/regular/resource--qi.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1382|`src/assets/v8-22b-natal/regular/resource--reforgeStones.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1383|`src/assets/v8-22b-natal/regular/resource--relicEssence.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1384|`src/assets/v8-22b-natal/regular/resource--spirit.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1385|`src/assets/v8-22b-natal/regular/resource--spiritStones.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1386|`src/assets/v8-22b-natal/regular/resource--starCoreShards.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1387|`src/assets/v8-22b-natal/regular/resource--starDust.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1388|`src/assets/v8-22b-natal/regular/resource--talentPoints.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1389|`src/assets/v8-22b-natal/regular/resource--timeDew.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1390|`src/assets/v8-22b-natal/regular/seed--ancient_star_lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1391|`src/assets/v8-22b-natal/regular/seed--chaos_tea.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1392|`src/assets/v8-22b-natal/regular/seed--cloud_lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1393|`src/assets/v8-22b-natal/regular/seed--corrosive_vine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1394|`src/assets/v8-22b-natal/regular/seed--crimson_ginseng.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1395|`src/assets/v8-22b-natal/regular/seed--green_spirit_grass.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1396|`src/assets/v8-22b-natal/regular/seed--heaven_orchid.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1397|`src/assets/v8-22b-natal/regular/seed--heaven_reed.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1398|`src/assets/v8-22b-natal/regular/seed--immortal_peach.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1399|`src/assets/v8-22b-natal/regular/seed--jade_dew_orchid.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1400|`src/assets/v8-22b-natal/regular/seed--moon_spirit_rice.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1401|`src/assets/v8-22b-natal/regular/seed--nether_lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1402|`src/assets/v8-22b-natal/regular/seed--pearl_fern.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1403|`src/assets/v8-22b-natal/regular/seed--scorpion_grass.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1404|`src/assets/v8-22b-natal/regular/seed--snowbell.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1405|`src/assets/v8-22b-natal/regular/seed--thunder_fungus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1406|`src/assets/v8-22b-natal/regular/spirit-fire--chaos.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1407|`src/assets/v8-22b-natal/regular/spirit-fire--lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1408|`src/assets/v8-22b-natal/regular/spirit-fire--moon.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1409|`src/assets/v8-22b-natal/regular/spirit-fire--nether.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1410|`src/assets/v8-22b-natal/regular/spirit-fire--thunder.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1411|`src/assets/v8-22b-natal/regular/star-core--alchemy_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1412|`src/assets/v8-22b-natal/regular/star-core--body_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1413|`src/assets/v8-22b-natal/regular/star-core--boundary_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1414|`src/assets/v8-22b-natal/regular/star-core--cave_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1415|`src/assets/v8-22b-natal/regular/star-core--constellation_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1416|`src/assets/v8-22b-natal/regular/star-core--curio_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1417|`src/assets/v8-22b-natal/regular/star-core--dawn_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1418|`src/assets/v8-22b-natal/regular/star-core--dual_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1419|`src/assets/v8-22b-natal/regular/star-core--eclipse_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1420|`src/assets/v8-22b-natal/regular/star-core--fortune_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1421|`src/assets/v8-22b-natal/regular/star-core--set_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1422|`src/assets/v8-22b-natal/regular/star-core--spirit_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1423|`src/assets/v8-22b-natal/regular/star-core--sword_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1424|`src/assets/v8-22b-natal/regular/star-core--thunder_core.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1425|`src/assets/v8-22b-natal/regular/study--bamboo-deep.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1426|`src/assets/v8-22b-natal/regular/study--bamboo-plain.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1427|`src/assets/v8-22b-natal/regular/study--bamboo-return.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1428|`src/assets/v8-22b-natal/regular/study--bamboo-scars.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1429|`src/assets/v8-22b-natal/regular/study--mirror-plain.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1430|`src/assets/v8-22b-natal/regular/study--mirror-return.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|

</details>

<details>
<summary>src/assets/v8-23b-relics/micro · 22 件 · 保留原样 22</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|1431|`src/assets/v8-23b-relics/micro/herb--thunder_fungus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1432|`src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1433|`src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1434|`src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1435|`src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1436|`src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1437|`src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1438|`src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1439|`src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1440|`src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1441|`src/assets/v8-23b-relics/micro/relic--relic_danhuo_robe.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1442|`src/assets/v8-23b-relics/micro/relic--relic_jiuxiao_armor.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1443|`src/assets/v8-23b-relics/micro/relic--relic_shennian_mask.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1444|`src/assets/v8-23b-relics/micro/seed--corrosive_vine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1445|`src/assets/v8-23b-relics/micro/seed--nether_lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1446|`src/assets/v8-23b-relics/micro/seed--pearl_fern.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1447|`src/assets/v8-23b-relics/micro/study--bamboo-spring.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1448|`src/assets/v8-23b-relics/micro/trait--bamboo-ordinary.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1449|`src/assets/v8-23b-relics/micro/trait--bamboo-storm-knot.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1450|`src/assets/v8-23b-relics/micro/trait--bamboo-stout.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1451|`src/assets/v8-23b-relics/micro/trait--bamboo-swift.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1452|`src/assets/v8-23b-relics/micro/trait--bamboo-twin.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|

</details>

<details>
<summary>src/assets/v8-23b-relics/regular · 22 件 · 保留原样 22</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|1453|`src/assets/v8-23b-relics/regular/herb--thunder_fungus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1454|`src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1455|`src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1456|`src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_clear.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1457|`src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_clear_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1458|`src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_clear_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1459|`src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1460|`src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_warm.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1461|`src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_warm_celestial.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1462|`src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_warm_fine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1463|`src/assets/v8-23b-relics/regular/relic--relic_danhuo_robe.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1464|`src/assets/v8-23b-relics/regular/relic--relic_jiuxiao_armor.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1465|`src/assets/v8-23b-relics/regular/relic--relic_shennian_mask.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1466|`src/assets/v8-23b-relics/regular/seed--corrosive_vine.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1467|`src/assets/v8-23b-relics/regular/seed--nether_lotus.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1468|`src/assets/v8-23b-relics/regular/seed--pearl_fern.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1469|`src/assets/v8-23b-relics/regular/study--bamboo-spring.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1470|`src/assets/v8-23b-relics/regular/trait--bamboo-ordinary.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1471|`src/assets/v8-23b-relics/regular/trait--bamboo-storm-knot.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1472|`src/assets/v8-23b-relics/regular/trait--bamboo-stout.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1473|`src/assets/v8-23b-relics/regular/trait--bamboo-swift.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|
|1474|`src/assets/v8-23b-relics/regular/trait--bamboo-twin.svg`|96×96|? / 旧登记|无现行呈现证据|K1|保留原样|

</details>

<details>
<summary>src/assets/v8-28c · 28 件 · 彻底删除 28</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|1475|`src/assets/v8-28c/ancient_star_lotus.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1476|`src/assets/v8-28c/arenaPrestige.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1477|`src/assets/v8-28c/corrosive_vine.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1478|`src/assets/v8-28c/crimson_ginseng.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1479|`src/assets/v8-28c/daoEssence.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1480|`src/assets/v8-28c/green_spirit_grass.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1481|`src/assets/v8-28c/immortalSeekTokens.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1482|`src/assets/v8-28c/jade_dew_orchid.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1483|`src/assets/v8-28c/qi.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1484|`src/assets/v8-28c/qi_gathering_pill.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1485|`src/assets/v8-28c/reforgeStones.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1486|`src/assets/v8-28c/relicEssence.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1487|`src/assets/v8-28c/relic_earth_seal.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1488|`src/assets/v8-28c/relic_iron_cleaver.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1489|`src/assets/v8-28c/relic_jiuxiao_armor.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1490|`src/assets/v8-28c/relic_shennian_mask.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1491|`src/assets/v8-28c/relic_silk_sword.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1492|`src/assets/v8-28c/relic_venom_gourd.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1493|`src/assets/v8-28c/relic_water_mirror.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1494|`src/assets/v8-28c/relic_wooden_sword.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1495|`src/assets/v8-28c/scorpion_grass.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1496|`src/assets/v8-28c/spirit.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1497|`src/assets/v8-28c/spiritStones.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1498|`src/assets/v8-28c/spirit_focus_pill.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1499|`src/assets/v8-28c/talentPoints.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1500|`src/assets/v8-28c/thunder_fungus.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1501|`src/assets/v8-28c/timeDew.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|
|1502|`src/assets/v8-28c/toxic_fiend_pill.svg`|24×24 vb|? / 无链|无上屏证据|X0|彻底删除|

</details>

<a id="aux-ledger"></a>

## 8　外围逐件索引 · 21

仅防漏，不混入 1,206 件与主账五类分母。
<details>
<summary>public · 1 件 · 保留原样 1</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|886|`public/favicon.svg`|64×64 vb|? / 定址|外围/条件|W0|保留原样|

</details>

<details>
<summary>public/icons · 5 件 · 保留原样 5</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|887|`public/icons/apple-touch-icon.png`|180×180|? / 定址|外围/条件|W0|保留原样|
|888|`public/icons/moon-192.png`|192×192|? / 定址|外围/条件|W0|保留原样|
|889|`public/icons/moon-512.png`|512×512|? / 定址|外围/条件|W0|保留原样|
|890|`public/icons/seal-192.png`|192×192|? / 定址|外围/条件|W0|保留原样|
|891|`public/icons/seal-512.png`|512×512|? / 定址|外围/条件|W0|保留原样|

</details>

<details>
<summary>src/components/panels/market · 7 件 · P1 批量重绘 7</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|1503|`src/components/panels/market/NightRiver.svg`|1000×600 vb|? / 定址|外围/条件|W1|P1 批量重绘|
|1504|`src/components/panels/market/antiqueCurios.webp`|950×760|? / 定址|外围/条件|W1|P1 批量重绘|
|1505|`src/components/panels/market/antiqueRiver.webp`|1400×560|? / 定址|外围/条件|W1|P1 批量重绘|
|1506|`src/components/panels/market/antiqueSeals.webp`|950×760|? / 定址|外围/条件|W1|P1 批量重绘|
|1507|`src/components/panels/market/antiqueTable.webp`|1400×788|? / 定址|外围/条件|W1|P1 批量重绘|
|1508|`src/components/panels/market/antiqueTools.webp`|950×760|? / 定址|外围/条件|W1|P1 批量重绘|
|1509|`src/components/panels/market/antiqueWares.webp`|950×760|? / 定址|外围/条件|W1|P1 批量重绘|

</details>

<details>
<summary>src/components/panels/tower · 2 件 · P1 批量重绘 2</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|1510|`src/components/panels/tower/pool-phone.webp`|1024×1536|? / 无构建图|外围/条件|W1|P1 批量重绘|
|1511|`src/components/panels/tower/pool.webp`|1536×1024|? / 无构建图|外围/条件|W1|P1 批量重绘|

</details>

<details>
<summary>src/components/sect · 2 件 · 保留原样 2</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|1512|`src/components/sect/sectRtsBanners.webp`|880×880|? / 定址|外围/条件|W2|保留原样|
|1513|`src/components/sect/sectRtsBannersWide.webp`|1080×1080|? / 定址|外围/条件|W2|保留原样|

</details>

<details>
<summary>src/pwa · 1 件 · 保留原样 1</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|1514|`src/pwa/ink-moon.svg`|512×512|? / 无构建图|外围/条件|W2|保留原样|

</details>

<details>
<summary>src/styles · 3 件 · 保留原样 3</summary>

|S4 行|仓库路径|旧画布|原族 / 链|位置|包|唯一处置|
|---:|---|---|---|---|---|---|
|1515|`src/styles/linen-wash.webp`|85×80|? / 无构建图|外围/条件|W2|保留原样|
|1516|`src/styles/pine-wash.webp`|160×100|? / 无构建图|外围/条件|W2|保留原样|
|1517|`src/styles/stone-wash.webp`|147×83|? / 无构建图|外围/条件|W2|保留原样|

</details>
