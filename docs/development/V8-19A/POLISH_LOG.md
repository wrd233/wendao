# 从「点到了，为什么没变」到「这手为什么值二十七万」

**V8-19A 两轮实玩** · [规则设计](DESIGN.md) · [计价与均衡](POKER_BALATRO_AUDIT.md)

首轮不是 V8-18A 旧桌截图，而是已经有四色灵牌、秘器、法宝和三折约定的首版候选。首轮冻结产物后发现的缺陷，仍在同一份初版上验证复现和完整通关；改动只进入第二轮。线上服务和任何玩家的存档均未使用。

| 生产构建 | 画面证据 | 手势 | 直接可见按钮中心命中 | 最小有效短边 |
| --- | ---: | ---: | ---: | ---: |
| [首轮](browser-round1.json) | [88 帧](screens/round1) | 663 | 828 / 828 | 44 像素 |
| [精修](browser-final.json) | [92 帧](screens/final) | 747 | 876 / 876 | 44 像素 |

另有一种独立场景：[同来源跨版本实玩](browser-migration.json)，以及初版第一次操作失败的[诊断原图](screens/diagnostic/phone-spell.jpg)，均不挤进这两轮的成功计数。

## 一、在首轮玩出了什么问题

### 1. 点了三张，架上看起来有四张

同手选择赤丹 1、青阵 1、鎏剑 4。原本只应前两张计价、另一张陪衬。两端初版都多留了一张亮着的赤丹 1，空格跌到下一行。第二夜的一张散牌还有两个高亮下标 0。手牌、估价、实际落槌是对的，错在架子的呈现：已选实体「1」与第 1 个空位共用渲染键。仅看得分或点选中心都发现不了。

| 初版：重复红一，空格掉行 | 精修：三张上架、两亮一暗 |
| --- | --- |
| ![架上重影](screens/round1/phone-pair.jpg) | ![计分与陪衬分明](screens/final/phone-pair.jpg) |

改为实牌、空位、秘器三套分开的标识，理牌只动手牌，不改架上次序。二轮在手牌每张点选再撤、选中三张来回理牌、按住看牌、换货与落槌前都复核总格数和顺序；再满架五张，点架上左一撤回，等 220 毫秒确认移动上来的次张没有被同一次触碰带走。实录：[手机余四](screens/final/phone-shelf-four.jpg) · [桌面余四](screens/final/desktop-shelf-four.jpg)。

### 2. 法宝一打开，手指下面的牌自己被选中了

首轮手机点赦魂诏，面板刚出现时，抬手后的浏览器点击又落在鎏剑 6 上。按提示正式点 6 反而撤销了选择，金钮不亮。第一次失败画面保留在下图左侧。冻结首版再玩时每次先看选中状态，发现穿透就亲自撤销并记录；2 次演练、6 次实局施法，共捕获 **8 次**，没有直接篡改状态。

| 首次阻断：看似描金，实际未勾 | 精修：勾选标记与改色后价格同时出现 |
| --- | --- |
| ![初版施法受阻](screens/diagnostic/phone-spell.jpg) | ![精修改色](screens/final/phone-lesson-color.jpg) |

打开会改变布局的弹层与撤架动作，等完整点击才执行；原地改变状态的目标牌和花色用触点释放响应。提示金框与已选打勾分开，勾移至上方中央，角标不再被挡；未选牌保留足够明度。精修要求空选择打开时绝无已勾目标，不能补点。改三张同色从 **7 次触碰降到 6 次**（开、选三、择色、确认），化骨散从 **5 次降到 4 次**。烧后牌库 52 → 50，两次法宝席从 2 → 1 → 0；界面与重放核对。

### 3. 两枚长铭牌互相压字

「照·+20底 +2眼」数字多，占宽反而小。「照·首牌再响二次」字符少，却是长中文。第二夜四更把鸣凤玦拖至铜镜与玄鸟罐之间，镜和螺同时借来连响，两边都出现这句长铭。首轮手机第一席徽标宽 95.34 像素，第二席 79.31，槽心相隔 72.625，两个框重叠约 **14.7 像素**。每个框自身都没有文字裁切，所以只检查滚动宽度会误判通过。

| 初版：第一、二席叠作一行 | 精修：每件都有自己的一行 |
| --- | --- |
| ![初版长铭并挤](screens/round1/phone-long-badges.jpg) | ![精修长铭有缝](screens/final/phone-long-badges.jpg) |

精修按汉字与窄数字的相对字宽分档，长铭更紧凑，极长复制铭才横向收束，不省文字，不改读屏标签。实际读取相邻外框，二轮这四枚最小间隙 **4.94 像素**。常规养成仍显示 [二更 +20底 +2眼](screens/final/phone-growth.jpg) 与 [五更 +94底 +8眼](screens/final/phone-watch-5.jpg)。

### 4. 算盘里 48 × 2，为什么右边却是 288？

初版「货底」「眼力」与「估」很容易被理解成等式。精修把逐牌贡献称作「牌面货底」「牌面眼力」，右边明确是包含留手、秘器、暗规的「估总价」，并在行话谱分开解释。第五更 273,000 估价的边缘余量实测 13.41 像素，列间无相压。[查看这手牌每一步怎么算](DESIGN.md#为什么一张太初也能落出-273000)。

### 5. 第一眼应当看见四门，而不是一排说明

入口仍是河灯与乌木长案。案中用四张相同八点的扇面把「花色」与「点数」的区别摆出来，让扇面上被压住的牌保留可读的角签。演练讲解短句分行，让「跳过演练」不再叠住一排不可用操作；保留聚光四步，第三步手指拖起、过席、放下和青金共鸣均在真画面内。另查到一处命名误触通用样式生成，初版首屏样式多 215 字节，改为局部明确命名后回到 110,163 字节，与基点相同。

| 初版桌面 | 精修桌面 |
| --- | --- |
| ![初版案面](screens/round1/desktop-hall.jpg) | ![精修案面](screens/final/desktop-hall.jpg) |
| ![初版牌架](screens/round1/desktop-pair.jpg) | ![精修牌架](screens/final/desktop-pair.jpg) |

## 二、同样路线再打，不只拍静态图

两轮均用 **Chromium 143.0.7499.0** 运行打包后的页面。桌面为 1280 × 800、鼠标、细绘档；手机为 390 × 844、二倍像素比、移动端布局、真实浏览器触摸事件、节能档。这里的手机指 Chromium 移动视口与触控模拟，不是实体手机或手机芯片上的续航测量。精修另跑桌面静止档和手机系统减少动态，后者从细绘自动降到静止。每组独立浏览器上下文，从空白主档经游戏内导入打开三境测试角色。固定角色日期仅让测试口径一致，界面计时、音效、触摸、世界自动存储仍实时运行。

1. **新客与回看。** 每个主视口常速走完四步，保留聚光、落槌、复刻和改色照片。普通世界约每 15 秒自行存盘，较长拍摄穿过该时点时可能改变主档原始字节；逐项核对主档权益摘要不变、商册字节不动。首轮另选两个正常存盘时点之间，整套演练实测手机 9.183 秒、桌面 10.613 秒，主档逐字节相同，商册始终不存在。精修进一步在实局已选三张、商册非空时，先重温即跳过，再通过疾算重温**全部四步**（手机 6.830 秒、桌面 5.801 秒），确认两份完整存储的前后摘要各自相同，没有写入任一存档，回桌三张仍在、案头席次仍在。首访提示只用单独的设备标识。
2. **认牌与手感。** 手机八张每张约 85.53 × 114 像素，数字 45.92；桌面约 118.8 × 158.06，数字 63.99。中心加四个内角共 40 点逐一命中，另有选再撤 16 次真实输入，每次核对实体与触点类型。二轮手机、桌面从抬手到公开选中属性变化的最长样本为 3 / 5 毫秒。按点数、按花色各理一次，架上顺序一致；长按不误选，看 52 张牌库并筛出 13 张幽符。截图中数字区域亮度第九十分位和第十分位加权比，手机四色最低分别为 赤丹 6.71，鎏剑 10.51，青阵 10.1，幽符 8.11。这是对实拍对比和输入响应的检查，不能当成人类 0.2 秒认牌实验、色觉障碍用户测试或完整无障碍合规证明。
3. **三夜十五更。** 每端都用 [同一组操作](browser-routes.mjs) 选择吞噬精简、尊阶复判、玄铁留手，共 20 槌、299 个计价节拍；每更均实战，没有跳关。第一夜首槌先选牌，再把镜移到琮左侧，估价 1,141 → 1,647；重复点击锁定中的落槌只记一次。第二夜给十三点盖红印，第三夜把二点铸成玄铁留手。两轮相同实牌、价格、效果来源与席次逐拍相等，三夜各自峰值为 273,000 / 59,271 / 46,129。
4. **十二次取舍和三折约定。** 验到收手、得器、染煞、真奇珍，暗规没有吞掉已过关卡。桌面逐句读 11、10、11 段并选第一答；触摸端每折先看前两段，再走快进选第二答，覆盖六种答复。三夜后由 750 灵石到 838，得天机铜权一件、商印七，仙界秘拍开启。检查商册 56 名互异，再回常市、夜渡、雅集、寻宝；看牌后、三更中途和终局重载，商册与灵石各自不变。
5. **声音与功耗。** 从已经送播放的合成器单声道缓冲读取前 4,096 个采样点，取主频，不接麦克风。第一槌中间七音依次约为 258、291、334、388、441、528、592 赫兹，头尾另有槌声。静止与减少动态各打同一手 1,647，再重载，逐拍仍到、动画名集合为空。
6. **验收口径。** 每帧检查最上层可操作面，局部滚动区域外的按键单列，不算作直接命中；拖动时手持物下的让位目标不计。检查可见及读屏文字、聚光边距、按钮、徽标与页面溢出。浏览器唯一已有提示为图片等元素的溢出行为，与 [V8-18A 基点记录](../V8-18A/browser-baseline.json) 一致；无新浏览器错误或构建块大小警告。截图均为浏览器原始输出，不拼贴、不替换页面、不注入结果。

## 三、复核图索引

| 动作 | 桌面 · 初版 → 精修 | 手机 · 初版 → 精修 |
| --- | --- | --- |
| 乌木长案 | [初版](screens/round1/desktop-hall.jpg) → [精修](screens/final/desktop-hall.jpg) | [初版](screens/round1/phone-hall.jpg) → [精修](screens/final/phone-hall.jpg) |
| 同色演练 | [初版](screens/round1/desktop-lesson-suits.jpg) → [精修](screens/final/desktop-lesson-suits.jpg) | [初版](screens/round1/phone-lesson-suits.jpg) → [精修](screens/final/phone-lesson-suits.jpg) |
| 手动挪镜 | [初版](screens/round1/desktop-lesson-drag.jpg) → [精修](screens/final/desktop-lesson-drag.jpg) | [初版](screens/round1/phone-lesson-drag.jpg) → [精修](screens/final/phone-lesson-drag.jpg) |
| 演练共鸣 | [初版](screens/round1/desktop-lesson-beam.jpg) → [精修](screens/final/desktop-lesson-beam.jpg) | [初版](screens/round1/phone-lesson-beam.jpg) → [精修](screens/final/phone-lesson-beam.jpg) |
| 改色成顺 | [初版](screens/round1/desktop-lesson-color.jpg) → [精修](screens/final/desktop-lesson-color.jpg) | [初版](screens/round1/phone-lesson-color.jpg) → [精修](screens/final/phone-lesson-color.jpg) |
| 按点数 | [初版](screens/round1/desktop-hand-rank.jpg) → [精修](screens/final/desktop-hand-rank.jpg) | [初版](screens/round1/phone-hand-rank.jpg) → [精修](screens/final/phone-hand-rank.jpg) |
| 按花色 | [初版](screens/round1/desktop-hand-suit.jpg) → [精修](screens/final/desktop-hand-suit.jpg) | [初版](screens/round1/phone-hand-suit.jpg) → [精修](screens/final/phone-hand-suit.jpg) |
| 对子与陪衬 | [初版](screens/round1/desktop-pair.jpg) → [精修](screens/final/desktop-pair.jpg) | [初版](screens/round1/phone-pair.jpg) → [精修](screens/final/phone-pair.jpg) |
| 三张改色 | [初版](screens/round1/desktop-cast-recolor.jpg) → [精修](screens/final/desktop-cast-recolor.jpg) | [初版](screens/round1/phone-cast-recolor.jpg) → [精修](screens/final/phone-cast-recolor.jpg) |
| 两张焚毁 | [初版](screens/round1/desktop-cast-destroy.jpg) → [精修](screens/final/desktop-cast-destroy.jpg) | [初版](screens/round1/phone-cast-destroy.jpg) → [精修](screens/final/phone-cast-destroy.jpg) |
| 实局拖动 | [初版](screens/round1/desktop-reorder.jpg) → [精修](screens/final/desktop-reorder.jpg) | [初版](screens/round1/phone-reorder.jpg) → [精修](screens/final/phone-reorder.jpg) |
| 复制亮起 | [初版](screens/round1/desktop-resonance.jpg) → [精修](screens/final/desktop-resonance.jpg) | [初版](screens/round1/phone-resonance.jpg) → [精修](screens/final/phone-resonance.jpg) |
| 压舱冲线 | [初版](screens/round1/desktop-burst.jpg) → [精修](screens/final/desktop-burst.jpg) | [初版](screens/round1/phone-burst.jpg) → [精修](screens/final/phone-burst.jpg) |
| 吞月成长 | [初版](screens/round1/desktop-growth.jpg) → [精修](screens/final/desktop-growth.jpg) | [初版](screens/round1/phone-growth.jpg) → [精修](screens/final/phone-growth.jpg) |
| 镜螺双长铭 | [初版](screens/round1/desktop-long-badges.jpg) → [精修](screens/final/desktop-long-badges.jpg) | [初版](screens/round1/phone-long-badges.jpg) → [精修](screens/final/phone-long-badges.jpg) |
| 第五更高价 | [初版](screens/round1/desktop-watch-5.jpg) → [精修](screens/final/desktop-watch-5.jpg) | [初版](screens/round1/phone-watch-5.jpg) → [精修](screens/final/phone-watch-5.jpg) |
| 尊阶连响 | [初版](screens/round1/desktop-repeated.jpg) → [精修](screens/final/desktop-repeated.jpg) | [初版](screens/round1/phone-repeated.jpg) → [精修](screens/final/phone-repeated.jpg) |
| 玄铁留手 | [初版](screens/round1/desktop-held.jpg) → [精修](screens/final/desktop-held.jpg) | [初版](screens/round1/phone-held.jpg) → [精修](screens/final/phone-held.jpg) |
| 血契暗匣 | [初版](screens/round1/desktop-chest.jpg) → [精修](screens/final/desktop-chest.jpg) | [初版](screens/round1/phone-chest.jpg) → [精修](screens/final/phone-chest.jpg) |
| 凶匣染煞 | [初版](screens/round1/desktop-stall-2.jpg) → [精修](screens/final/desktop-stall-2.jpg) | [初版](screens/round1/phone-stall-2.jpg) → [精修](screens/final/phone-stall-2.jpg) |
| 奇珍入袋 | [初版](screens/round1/desktop-stall-3.jpg) → [精修](screens/final/desktop-stall-3.jpg) | [初版](screens/round1/phone-stall-3.jpg) → [精修](screens/final/phone-stall-3.jpg) |
| 碗底字 | [初版](screens/round1/desktop-tale-1.jpg) → [精修](screens/final/desktop-tale-1.jpg) | [初版](screens/round1/phone-tale-1.jpg) → [精修](screens/final/phone-tale-1.jpg) |
| 无声槌 | [初版](screens/round1/desktop-tale-2.jpg) → [精修](screens/final/desktop-tale-2.jpg) | [初版](screens/round1/phone-tale-2.jpg) → [精修](screens/final/phone-tale-2.jpg) |
| 过河钱 | [初版](screens/round1/desktop-tale-3.jpg) → [精修](screens/final/desktop-tale-3.jpg) | [初版](screens/round1/phone-tale-3.jpg) → [精修](screens/final/phone-tale-3.jpg) |
| 商册进度 | [初版](screens/round1/desktop-book.jpg) → [精修](screens/final/desktop-book.jpg) | [初版](screens/round1/phone-book.jpg) → [精修](screens/final/phone-book.jpg) |
| 掌眼图鉴 | [初版](screens/round1/desktop-relics.jpg) → [精修](screens/final/desktop-relics.jpg) | [初版](screens/round1/phone-relics.jpg) → [精修](screens/final/phone-relics.jpg) |

原始汇总包含每张图片的尺寸、SHA-256、可操作面几何、输入历程、座次、选择、各槌节拍及存档摘要。与两轮热区检查分开，另见[迁移前](screens/migration/desktop-legacy-v18a.jpg)和[迁移后](screens/migration/desktop-legacy-resumed.jpg)。
