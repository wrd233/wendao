# 《问鼎长生录》Dot 生图资产清单与技术规范（护道人差分 + 锁妖塔透明底水墨小人）

> **用途**：本清单可直接交给 Dot / 生图工作流批量产出资产。所有路径均与前端资源加载规范一一对应，放入 `public/art/` 后游戏自动识别加载；尚未到位的资产会由引擎自动回退到当前矢量/名章渲染，零破图风险。

---

## 一、全局统一画风圣经（所有图片必须共用）

- **美术基底**：暗黑国风宣纸水墨 × 《蛊真人》冷峻仙魔奇诡质感（Dark Chinese Ink-Wash Xuan-Paper Xianxia, crisp silhouette, high-contrast brushwork）。
- **色盘锚点**：
  - 底墨色：`#0d1118` ~ `#151e26`（深玄青墨，避免纯死黑糊成一团）
  - 主点睛色：鎏金 `#e5b95c`（天庭/气道/重甲）、青玉 `#4fd1c5`（木道/治疗/灵泉）、朱砂 `#f26a5b`（暴走/妖王/魔尊/弹幕）、幽紫 `#a855f7`（影宗/蛊道/魂道）、冰青 `#7dd3fc`（冰雪/星道/剑气）
- **绝对禁忌**：禁止 3D 渲染塑料质感、禁止现代二次元平涂亮粉霓虹、禁止复杂杂乱的写实背景、禁止白底/伪棋盘格透明底。

---

## 二、2×2 四格动作精灵表与透明底 Canvas 战场小人硬规范（核心！）

所有战场角色（主角五兵形 / 15 护道人 / 10 小怪原型 / 15 妖王）已全面升级支持 **2×2 四格动作精灵表（Sprite Sheet）+ 元气骑士式程序动效**（移动蹦跶跳步与摇摆、攻击前扑拉伸、大招浮空蓄势、受击纯白闪白挤压、朝向翻转与残影），且向下完全兼容 1×1 单张静态透明图。

### 2.1 四格动作排布与自动对齐管线
每张角色战场动作图按 **`1024 × 1024`（1:1 正方形）2×2 四格**生成，再用本仓库内置的自动抠图与脚底对齐脚本 [align_sprite_sheet.py](../../scripts/sprites/align_sprite_sheet.py) 一键裁切、去溢色并输出为 **`512 × 512`（每格 `256 × 256`）** 或 **`768 × 768`（妖王每格 `384 × 384`）** 透明底 WebP：

| 格子位置 | 对应状态 | 动作指令 |
|---|---|---|
| 左上 `[0,0]` | **待机 `Idle`** | 戒备起手式，朝右 `→` |
| 右上 `[1,0]` | **移动 `Move`** | 前倾疾行/踏步/滑翔，衣摆羽翼向后舒展，朝右 `→` |
| 左下 `[0,1]` | **攻击 `Attack`** | 大开大合的挥砍/扑杀/射箭/拍掌，附带简练水墨招式弧光，朝右 `→` |
| 右下 `[1,1]` | **爆发 `Cast / Special`** | 蓄力/治疗绽放/冲锋低角/自爆膨胀/大招结印，朝右 `→` |

**自动抠图与对齐命令（支持绿幕 `#00FF00` / 品红幕 `#FF00FF` / 自动采样，带 3px 去溢色与脚底 `y=92%` 锁死）**：
```bash
# 处理 2×2 四格动作原图（角色主色偏青/绿/蓝/金时用 --chroma magenta；偏紫/红/橙时用 --chroma green）
python3 scripts/sprites/align_sprite_sheet.py raw_input.jpg public/art/enemies/sprites/<id>.webp --grid 2x2 --cell 256 --chroma green

# 处理 1×1 战场静态物件
python3 scripts/sprites/align_sprite_sheet.py raw_prop.jpg public/art/props/<propId>.webp --grid 1x1 --cell 256 --chroma magenta

# 生成深青宣纸底色 QA 质检拼版图（含中线与 y=92% 脚底基线）
python3 scripts/sprites/align_sprite_sheet.py --contact-sheet qa_preview.png public/art/enemies/sprites/*.webp
```

### 2.2 6 条硬规范
1. **单色纯平幕布（零网格线）**：生成阶段使用纯平亮绿 `#00FF00`（非绿角色）或纯平亮品红 `#FF00FF`（青/绿/金/冰角色），**严禁画格子分隔线、边框、编号、文字与地面投影圆**，四格之间留足空白边距防互沾。
2. **统一默认朝右（Facing Right `→`）**：**全部 4 格一律采用 3/4 侧身朝右姿态**！代码将统一根据移动/攻击目标水平镜像翻转，绝不可混杂朝左与朝右（若某张生图朝左，可在对齐脚本加 `--flip-x` 一键翻正）。
3. **统一脚底锚点与留白**：对齐脚本会自动统一四格比例并将脚底精确钉在每格 **`y = 92%`**、下身重心居中，彻底消除切帧漂移抖动。
4. **微缩高辨识度（Readable at 48px~96px）**：
   - 推荐 **2.6~3.2 头身紧凑写意动作比例**，外圈保留 **2~3px 深墨粗轮廓 + 极细亮色边缘光（Rim Light）**，缩小到手机 56px 依然 0.2 秒辨认轮廓与招式；
   - 善用夸张剪影（巨盾、长剑、飘带、灯笼、巨角、蛇身盘绕）。
5. **命名与尺寸规格总表（✅ 表示已内置落地 `public/art/`）**：

| 资产类型 | 保存目录与命名 | 输出像素尺寸 | 规格与背景要求 | 单张体积上限 |
|---|---|---|---|---|
| 护道人常态头像/半身立绘 | `public/art/guardians/<id>.webp` | `512 × 512` | 暗黑水墨氛围底 | `≤ 90 KB` |
| 护道人七转/九转觉醒立绘差分 | `public/art/guardians/<id>-awakened.webp` | `512 × 512` | 暗墨+蛊光/气焰氛围底 | `≤ 95 KB` |
| 护道人大招切入横条（可选） | `public/art/guardians/<id>-ult.webp` | `768 × 240` | 暗墨水平速度线渐变底 | `≤ 70 KB` |
| 护道人常态战场 2×2 动作表 | `public/art/guardians/sprites/<id>.webp` | `512 × 512` (2×2) | **纯透明底（Alpha）** | `≤ 85 KB` |
| 护道人觉醒战场 2×2 动作表差分 | `public/art/guardians/sprites/<id>-awakened.webp` | `512 × 512` (2×2) | **纯透明底（Alpha）** | `≤ 90 KB` |
| 锁妖塔小怪/精英 2×2 动作表（10种，已落地 6 种 ✅） | `public/art/enemies/sprites/<archetype>.webp` | `512 × 512` (2×2) | **纯透明底（Alpha）** | `≤ 80 KB` |
| 锁妖塔妖王常态 2×2 动作表（15位） | `public/art/enemies/bosses/<bossId>.webp` | `768 × 768` (2×2) | **纯透明底（Alpha）** | `≤ 140 KB` |
| 锁妖塔妖王半血暴走 2×2 差分（15位） | `public/art/enemies/bosses/<bossId>-enraged.webp` | `768 × 768` (2×2) | **纯透明底（Alpha）** | `≤ 150 KB` |
| 战场可交互物件（5种） | `public/art/props/<propId>.webp` | `256 × 256` (1×1) | **纯透明底（Alpha）** | `≤ 45 KB` |
| 主角五兵形 2×2 动作表 | `public/art/hero/<form>.webp` | `512 × 512` (2×2) | **纯透明底（Alpha）** | `≤ 85 KB` |

6. **通用 Prompt 模板（2×2 战场动作表建议每张都拼接）**：
   - **2×2 动作表通用框架**：
     `1:1 square (1024x1024) 2x2 four-frame 2D game action sprite sheet, 4 distinct poses of the SAME character (Top-Left Idle, Top-Right Move, Bottom-Left Attack, Bottom-Right Special/Cast) with generous empty margins so nothing touches center or edges, ALL 4 frames facing STRICTLY RIGHT (→) in 3/4 side view, compact stylized 3-head-tall dark Chinese ink-wash xianxia action silhouette with bold black ink outline and luminous rim light, isolated on 100% flat solid chroma-key background (#00FF00 green or #FF00FF magenta), NO grid lines, NO borders, NO text, NO numbers, NO ground shadow`
   - **立绘卡片通用后缀**：
     `dark Chinese ink wash xianxia character portrait, upper body, moody xuan-paper charcoal ink background (#0d1118) with subtle ink mist and glowing elemental accents, ruthless cultivation novel aesthetic, dramatic rim lighting, no text, no frame, no watermark`

> **当前已生成并完成裁切对齐入库的 6 张 2×2 小怪动作表**：
> - ✅ `public/art/enemies/sprites/swarm_mite.webp`（噬灵蛊虫）
> - ✅ `public/art/enemies/sprites/wolf_stalker.webp`（疾影妖狼）
> - ✅ `public/art/enemies/sprites/shield_guard.webp`（玄甲重盾妖）
> - ✅ `public/art/enemies/sprites/archer_spirit.webp`（千羽弩妖）
> - ✅ `public/art/enemies/sprites/shaman_lantern.webp`（莲灯巫祝）
> - ✅ `public/art/enemies/sprites/blink_assassin.webp`（鬼影刺客）
>
> 待补齐小怪（4 张）：`bomber_spider`、`juggernaut_ram`、`brood_mother`、`laser_obelisk`；待补齐主角（5 张）、护道人战场小人（15 张）、妖王（15 张）与物件（5 张）。放入 `public/art/` 后无需改动任何前端代码即刻自动生效。

---

## 三、分批交付优先级建议（让 Dot 按批推进最快见效）

- **Batch 1（P0 · 最优先，共 27 张 — 立刻解决战场上怪团成一团 + 首批主战阵容）**：
  - 9 种锁妖塔小怪/精英透明小人（9 张）
  - 前 3 位妖王（玄鳞妖蟒、赤煞虎王、伏灯山魈）常态 + 暴走双态（6 张）
  - 3 位首发标杆护道人（龙公、陈衣、薄青）各 4 张（常态头像、觉醒头像、常态小人、觉醒小人 = 12 张）
- **Batch 2（P1 · 15 位护道人全员立绘+小人双差分，共 48 张）**：
  - 剩余 12 位护道人各 4 张（常态头像、觉醒头像、常态小人、觉醒小人）
- **Batch 3（P2 · 剩余妖王双态 + 护道人大招横幅，共 39 张）**：
  - 其余 12 位妖王常态 + 暴走双态（24 张）
  - 15 位护道人大招切入横幅 `-ult.webp`（15 张）
- **Batch 4（P3 · 极致完善，共 10 张）**：
  - 战场可交互物件 5 张 + 主角 5 兵形透明小人 5 张

---

## 四、模块一：15 位《蛊真人》护道人完整生图与差分清单

> **差分设计核心原则**：
> - `base`（常态）：五转/六转初见形态，沉稳凌厉、辨识度清晰；
> - `awakened`（七转本命仙蛊觉醒 / 九转爆发态）：**不是简单加滤镜！**必须有肉眼可见的**本命仙蛊具象、形态蜕变或杀招气场**（如龙公浮现金色龙鳞气墙与紫金龙角炽燃、白凝冰彻底化作冰雪白相半透明冰躯、薄青五指剑光冲天、陈衣身后绽放青玉因果神树枝桠、红莲身后悬起巨大赤金春秋蝉日晷）。
> - `ult`（大招横幅）：768×240 极近景眼神/施法手印特写横条，配合大招台词横扫屏幕。

### A. 中洲天庭（主色：鎏金 `#e5b95c` / 玉白 `#fff1c1` / 青玉 `#4fd1c5`）

| ID | 角色 | 视觉锚点（常态 `base`） | 七转觉醒差分（`awakened`） | 大招横幅（`ult`） | 输出文件（5 张） |
|---|---|---|---|---|---|
| `long_gong` | **龙公**（气道主坦） | 魁梧银发紫金龙角老祖，宽大鎏金黑底天庭长袍，单掌前推半透明龙形气盾，压迫感极强 | 双角燃起炽烈紫金气焰，背后盘绕半透明金色三气真龙虚影，双臂覆盖鎏金龙鳞气甲 | 龙公金瞳怒睁、单掌撑起天地人三气漩涡的横幅特写 | `guardians/long_gong.webp`<br>`guardians/long_gong-awakened.webp`<br>`guardians/long_gong-ult.webp`<br>`guardians/sprites/long_gong.webp`<br>`guardians/sprites/long_gong-awakened.webp` |
| `feng_jiuge` | **凤九歌**（音道辅助） | 红白修长风雅道袍中年男子，负手或轻拂流光音波，周身飘浮古朴玉石音符与金青气流 | 周身展开巨大的金色《命运歌》环状音律星环，袍袖翻飞间射出璀璨九色音波剑刃 | 凤九歌侧颜轻吟、指尖拨动命运金弦的凌厉眼神横幅 | `guardians/feng_jiuge.webp`<br>`guardians/feng_jiuge-awakened.webp`<br>`guardians/feng_jiuge-ult.webp`<br>`guardians/sprites/feng_jiuge.webp`<br>`guardians/sprites/feng_jiuge-awakened.webp` |
| `chen_yi` | **陈衣**（木道治疗） | 青白宽袖温润仙尊弟子，手持一根缠绕青翠藤蔓的古木杖，周身飘散发光青玉灵叶 | 背后长出流光青玉《因果神树》华盖枝桠，木杖绽放金色因果之果，绿光庇护环绕全身 | 陈衣合掌闭目再睁、因果神树青金根须漫开的横幅特写 | `guardians/chen_yi.webp`<br>`guardians/chen_yi-awakened.webp`<br>`guardians/chen_yi-ult.webp`<br>`guardians/sprites/chen_yi.webp`<br>`guardians/sprites/chen_yi-awakened.webp` |

### B. 影宗魔道（主色：幽紫 `#c084fc` / 冰青 `#7dd3fc` / 银白）

| ID | 角色 | 视觉锚点（常态 `base`） | 七转觉醒差分（`awakened`） | 大招横幅（`ult`） | 输出文件（5 张） |
|---|---|---|---|---|---|
| `bo_qing` | **薄青**（剑道主C） | 凌厉冷峻青黑劲装剑仙，不佩实体剑鞘，右手五指并剑指，指尖凝出幽紫银白锋锐剑芒 | 周身悬浮五道撕裂空间的银白紫电剑影，一剑劈开暗墨裂隙，眉心泛起冷冽剑意寒芒 | 薄青五指并剑横划、双瞳映出五指拳心剑光的横幅 | `guardians/bo_qing.webp`<br>`guardians/bo_qing-awakened.webp`<br>`guardians/bo_qing-ult.webp`<br>`guardians/sprites/bo_qing.webp`<br>`guardians/sprites/bo_qing-awakened.webp` |
| `bai_ningbing` | **白凝冰**（冰雪控场） | 银白长发蓝瞳冷傲绝美身影，着素白镶冰蓝纹轻甲长裙，手持凝霜冰刃，冷气缭绕 | **《白相》觉醒**：半身化作晶莹剔透的冰晶灵体，身后暴起漫天冰棱风暴与寒霜龙卷 | 白凝冰冰蓝冷眸微眯、周身寒霜瞬间冻结画面的横幅 | `guardians/bai_ningbing.webp`<br>`guardians/bai_ningbing-awakened.webp`<br>`guardians/bai_ningbing-ult.webp`<br>`guardians/sprites/bai_ningbing.webp`<br>`guardians/sprites/bai_ningbing-awakened.webp` |
| `zi_shan` | **紫山真君**（智道控场） | 紫衣披散长发、略带癫狂又深不可测的枯瘦智道魔修，漂浮在半空，掌心托着发光紫晶星念球 | 身后展开精密旋转的紫色天机符文阵盘，癫狂双眸亮起清醒紫金智光，漫天紫雷算筹飞舞 | 紫山真君半疯半醒冷笑、紫金智道符文掠过眼前的横幅 | `guardians/zi_shan.webp`<br>`guardians/zi_shan-awakened.webp`<br>`guardians/zi_shan-ult.webp`<br>`guardians/sprites/zi_shan.webp`<br>`guardians/sprites/zi_shan-awakened.webp` |

### C. 五域豪强（主色：青风 `#5ad6b0` / 岩金 `#d6a449` / 暗红 `#e67e22`）

| ID | 角色 | 视觉锚点（常态 `base`） | 七转觉醒差分（`awakened`） | 大招横幅（`ult`） | 输出文件（5 张） |
|---|---|---|---|---|---|
| `wu_yong` | **武庸**（风道主C） | 威严青碧大氅南疆盟主，眉眼沉稳狠辣，右手执翡翠玉扇/袖卷青绿小型飓风，自带枭雄气度 | 身后呼啸起三道撕裂天地的青碧色《风起青萍》龙卷风刃，衣袍猎猎作响，翡翠风纹耀眼 | 武庸袖袍一挥、青色风眼在瞳孔中扩张的横幅特写 | `guardians/wu_yong.webp`<br>`guardians/wu_yong-awakened.webp`<br>`guardians/wu_yong-ult.webp`<br>`guardians/sprites/wu_yong.webp`<br>`guardians/sprites/wu_yong-awakened.webp` |
| `lu_weiyin` | **陆畏因**（土道主坦） | 沉稳敦厚的土褐僧袍/古朴斗笠行者，周身环绕悬浮玄黄岩盾碎片，慈悲却如山岳不动 | 背后升起巍峨玄黄厚土石碑与八方幻沙岩壁，岩甲覆身，散发浑厚金褐色大地护光 | 陆畏因双手合十按地、玄黄山岳虚影拔地而起的横幅 | `guardians/lu_weiyin.webp`<br>`guardians/lu_weiyin-awakened.webp`<br>`guardians/lu_weiyin-ult.webp`<br>`guardians/sprites/lu_weiyin.webp`<br>`guardians/sprites/lu_weiyin-awakened.webp` |
| `hei_loulan` | **黑楼兰**（力道主C） | 霸气玄黑战甲高挑女战神（大力真武体），英气逼人，双拳裹着赤金气力焰光，狂野好战 | 背后怒吼着一尊巨大半透明暗金力道虚影巨人，双拳爆裂赤橙冲击波，黑发狂舞 | 黑楼兰狞笑握拳轰出、背后大力虚影同步咆哮的横幅 | `guardians/hei_loulan.webp`<br>`guardians/hei_loulan-awakened.webp`<br>`guardians/hei_loulan-ult.webp`<br>`guardians/sprites/hei_loulan.webp`<br>`guardians/sprites/hei_loulan-awakened.webp` |

### D. 散修奇人（主色：星蓝 `#60b8f0` / 苍白气浪 / 霸血赤金）

| ID | 角色 | 视觉锚点（常态 `base`） | 七转觉醒差分（`awakened`） | 大招横幅（`ult`） | 输出文件（5 张） |
|---|---|---|---|---|---|
| `dongfang_changfan` | **东方长凡**（智/星道辅助） | 瘦高星蓝长袍北原智道宗师，手摇星纹羽扇或托星盘，身边浮着 2 颗发光蓝白星念光球 | 背后铺开璀璨深蓝星河与太乙星斗流星雨，星光丝线连成推演星网，双眸如星辰明灭 | 东方长凡轻点星盘、漫天流星雨映入眼帘的横幅特写 | `guardians/dongfang_changfan.webp`<br>`guardians/dongfang_changfan-awakened.webp`<br>`guardians/dongfang_changfan-ult.webp`<br>`guardians/sprites/dongfang_changfan.webp`<br>`guardians/sprites/dongfang_changfan-awakened.webp` |
| `qihai_laozu` | **气海老祖**（气道主坦/辅助） | 仙风道骨白须宽袖高人，脚踏翻涌青白气浪云海，周身一圈莹白气环护体，气度深不可测 | 周身化作排山倒海的浩瀚青白《无量气海》大漩涡，气墙化为璀璨阴阳鱼气壁吞吐反震 | 气海老祖长袖一拂、万丈青白气浪滔天涌起的横幅 | `guardians/qihai_laozu.webp`<br>`guardians/qihai_laozu-awakened.webp`<br>`guardians/qihai_laozu-ult.webp`<br>`guardians/sprites/qihai_laozu.webp`<br>`guardians/sprites/qihai_laozu-awakened.webp` |
| `chu_du` | **楚度**（力道主C） | 疤面精悍玄褐短打北原霸仙，眼神狠厉坚毅，双手提着沉重陨铁力道战斧/拳套，浑身肌肉虬结 | 浑身缠绕血金不屈霸气锁链与狂暴力道罡风，战意燃成赤金光柱，伤痕绽放霸仙烈芒 | 楚度浴血怒吼、不屈赤金罡气震裂墨空的横幅特写 | `guardians/chu_du.webp`<br>`guardians/chu_du-awakened.webp`<br>`guardians/chu_du-ult.webp`<br>`guardians/sprites/chu_du.webp`<br>`guardians/sprites/chu_du-awakened.webp` |

### E. 九转尊者（主色：尊金 / 朱红 / 冥紫黑 — 气场明显高一档）

| ID | 角色 | 视觉锚点（常态 `base` · 天生六转） | 九转尊者觉醒差分（`awakened`） | 大招横幅（`ult`） | 输出文件（5 张） |
|---|---|---|---|---|---|
| `xing_su` | **星宿仙尊**（星/智道尊者） | 绝代风华、超然冷冽的深蓝鎏金星袍女仙尊，头戴星冠，掌心托着发光立体天道星宿棋盘 | 身后浮现遮天蔽日的鎏金星穹纵横棋局，三颗璀璨星辰绕体旋转，眼神漠然俯瞰众生棋子 | 星宿仙尊纤指落子、漫天星轨骤然锁死乾坤的横幅 | `guardians/xing_su.webp`<br>`guardians/xing_su-awakened.webp`<br>`guardians/xing_su-ult.webp`<br>`guardians/sprites/xing_su.webp`<br>`guardians/sprites/xing_su-awakened.webp` |
| `hong_lian` | **红莲魔尊**（宙道尊者） | 英俊桀骜、眼角含煞的赤金绯袍青年魔尊，脚踏红莲火影，指尖悬着一只散发时间涟漪的赤金《春秋蝉》 | 身后绽开巨大燃烧的十二瓣时光红莲与逆转青铜日晷，时空碎片四散悬停，霸气改命 | 红莲魔尊桀骜勾唇、赤金春秋蝉展翼逆转光阴的横幅 | `guardians/hong_lian.webp`<br>`guardians/hong_lian-awakened.webp`<br>`guardians/hong_lian-ult.webp`<br>`guardians/sprites/hong_lian.webp`<br>`guardians/sprites/hong_lian-awakened.webp` |
| `you_hun` | **幽魂魔尊**（魂道尊者） | 极度阴森威压的漆黑幽紫魂雾魔尊，双目如深渊鬼火，周身拖曳无数漆黑魂手与暗紫魂渊黑洞 | 背后显化令人窒息的**三头千臂漆黑魔魂法相**，掌心吞噬万物的暗紫魂渊黑洞暴胀，杀意滔天 | 幽魂魔尊漆黑鬼瞳睁开、千臂魂手撕开黑暗的横幅 | `guardians/you_hun.webp`<br>`guardians/you_hun-awakened.webp`<br>`guardians/you_hun-ult.webp`<br>`guardians/sprites/you_hun.webp`<br>`guardians/sprites/you_hun-awakened.webp` |

---

## 五、模块二：锁妖塔 9 大高辨识度妖兽生态原型（透明底战场小人）

> **设计目标**：彻底告别「黑糊糊一团」，让玩家在 0.2 秒内靠**体型比例 + 轮廓特征 + 点睛发光色**直接识别威胁等级和击杀优先级！全部 **256×256 透明底、默认朝右 `→`**。

| 原型 ID | 中文名 | 战内相对体型 | 主色与发光点睛 | 轮廓与造型描述（给 Dot 的核心视觉指令） | 输出路径 |
|---|---|---|---|---|---|
| `swarm_mite` | **噬灵蛊虫** | 极小 (`0.55x`) | 暗紫 `#2f1f44` + 毒紫眼 `#c084fc` | 低伏贴地疾爬的节肢水墨毒虫，夸张尖锐螯肢与透明残翅，轮廓短小尖锐、便于成群识别 | `public/art/enemies/sprites/swarm_mite.webp` |
| `wolf_stalker` | **疾影妖狼** | 中小 (`0.85x`) | 青黑 `#182c2c` + 幽绿眼 `#6ee7b7` | 弓背前扑流线型水墨妖狼，拉长的鬃毛墨痕与锋利白牙，充满高速突进动感 | `public/art/enemies/sprites/wolf_stalker.webp` |
| `bomber_spider` | **赤炎爆蛊蛛** | 中偏圆 (`0.90x`) | 焦黑 `#2a1616` + 亮橙红腹部 `#ff5e3a` | 腹部极度膨大发亮的赤红裂纹爆裂毒蛛，红光脉络像即将炸开的火药桶，一眼警示「快躲开/引爆它」 | `public/art/enemies/sprites/bomber_spider.webp` |
| `shield_guard` | **玄甲重盾妖** | 中大 (`1.15x`) | 铁褐 `#362a25` + 鎏金盾纹 `#e5b95c` | 身前竖起一面几乎遮住全身的厚重玄铁符文巨盾的重甲妖兵，只露一双红眼与长戟尖，极强「正面硬骨头」观感 | `public/art/enemies/sprites/shield_guard.webp` |
| `archer_spirit` | **千羽弩妖** | 中等悬浮 (`0.90x`) | 朱墨 `#3e1e26` + 朱砂箭光 `#ff7864` | 凌空悬浮的修长羽翼妖禽/妖师，拉满发光朱红灵弓或双翼射出赤焰羽箭，轻盈远程弹幕手轮廓 | `public/art/enemies/sprites/archer_spirit.webp` |
| `shaman_lantern` | **莲灯巫祝**（第一优先级切杀！） | 修长悬浮 (`1.00x`) | 墨绿 `#16332f` + 亮青绿灯笼 `#4fd1c5` | 披着破旧古袍悬浮半空的诡异妖巫，高举一根挂着**极明亮青绿幽火灯笼**的扭曲法杖，辨识度全屏最高 | `public/art/enemies/sprites/shaman_lantern.webp` |
| `blink_assassin` | **鬼影刺客** | 细长低矮 (`0.85x`) | 幽青黑 `#12202b` + 惨白双刃 `#e2f8ff` | 戴狰狞白骨面具、身形半化黑烟的修长影魔，反握两把惨白寒光短匕，俯身随时准备瞬移背刺 | `public/art/enemies/sprites/blink_assassin.webp` |
| `juggernaut_ram` | **玄铁重锤巨兽**（可诱导撞柱晕眩！） | **极大 (`1.55x`)** | 玄铁暗红 `#301c1a` + 炽金双角 `#f5b041` | 顶天立地般的巨型独角犀牛/重锤妖将，肩宽体厚、低头前顶着两根燃烧裂纹巨角与巨锤，压迫感拉满 | `public/art/enemies/sprites/juggernaut_ram.webp` |
| `brood_mother` | **噬灵母巢**（精英召唤体） | **极大 (`1.45x`)** | 腐紫黑 `#2b1838` + 荧光紫囊 `#d8b4fe` | 缓缓蠕动悬浮的巨大诡异水墨虫母，背部布满半透明发光紫茧与触须，随时喷吐毒雾孵化小蛊 | `public/art/enemies/sprites/brood_mother.webp` |
| `laser_obelisk` | **裂地阵眼碑**（旋转激光） | 高耸浮空 (`1.20x`) | 暗青石 `#1d2b36` + 炽红符眼 `#ff4d4f` | 悬浮半空、裂纹中透出刺目金红激光核心的古朴镇妖石碑，周围环绕 3 块碎石公转 | `public/art/enemies/sprites/laser_obelisk.webp` |

*(注：以上共 10 个原型，覆盖轻、中、重、远程、奶/盾辅助、刺客、自爆、冲锋巨兽、召唤母巢、激光阵眼全部心流职能！)*

---

## 六、模块三：锁妖塔 15 位核心妖王（透明底 384×384 · 常态 + 半血暴走双差分）

> **差分爽点**：当妖王血量跌破 **50%** 触发「妖气暴涨」横幅时，战场上的妖王透明立绘小人直接无缝切换为 `-enraged.webp` 暴走差分（破甲/燃血/显化真身/多首多臂），演出感拉满！

| 妖王 ID | 对应层数与名号 | 常态 (`<id>.webp`) 造型锚点 | 半血暴走差分 (`<id>-enraged.webp`) 变化 | 输出路径（各 2 张） |
|---|---|---|---|---|
| `python_king` | **5F 玄鳞妖蟒** | 盘踞昂首的青玄鳞巨蟒，金黄竖瞳、吐赤红蛇信，身绕淡青妖雾 | 鳞片炸裂透出炽红血焰，生出双骨角与毒雾獠牙，蛇身人立暴起 | `enemies/bosses/python_king.webp`<br>`enemies/bosses/python_king-enraged.webp` |
| `tiger_king` | **10F 赤煞虎王** | 斑斓暗赤巨虎王，肩扛烈焰鬃毛，伏身蓄力扑杀姿态 | 浑身化作燃烧赤黑煞火的魔虎，双瞳喷火、巨爪拉出血红利芒 | `enemies/bosses/tiger_king.webp`<br>`enemies/bosses/tiger_king-enraged.webp` |
| `lantern_ape` | **15F 伏灯山魈** | 佝偻巨臂白毛诡异山魈，背负一串摇晃的苍白残灯与枯骨 | 背上所有残灯瞬间爆燃青白鬼火，双臂暴涨筋骨外露、怒张獠牙 | `enemies/bosses/lantern_ape.webp`<br>`enemies/bosses/lantern_ape-enraged.webp` |
| `iron_general` | **20F 镇狱玄甲将** | 残破黑铁重甲无头/覆面古将，手持断裂巨型镇狱长刀与破诏披风 | 铠甲碎裂处喷涌金红狱火，身后浮现残破战旗与千百断剑虚影 | `enemies/bosses/iron_general.webp`<br>`enemies/bosses/iron_general-enraged.webp` |
| `iron_rhino` | **25F 吞铁古犀** | 披覆熔铸刀剑甲壳的远古玄铁巨犀，巨角闪烁寒光 | 浑身铁甲烧得通红冒火星，巨角化作赤金熔岩长矛冲撞姿态 | `enemies/bosses/iron_rhino.webp`<br>`enemies/bosses/iron_rhino-enraged.webp` |
| `bone_furnace` | **30F 赤炉骨君** | 胸腔嵌着熄灭丹炉的修长白骨道君，黑袍飘荡、骨爪掐诀 | 胸腔赤炉烈焰轰然炸燃，白骨化作赤金劫骨，周身飞溅火星骨刺 | `enemies/bosses/bone_furnace.webp`<br>`enemies/bosses/bone_furnace-enraged.webp` |
| `glaze_crow` | **35F 琉璃鸦后** | 羽翼如金蓝琉璃般璀璨诡美的三足玄鸦妖后，翼展华丽 | 琉璃羽翼崩裂化作万千锋利光刃浮空，双目流淌赤金流火 | `enemies/bosses/glaze_crow.webp`<br>`enemies/bosses/glaze_crow-enraged.webp` |
| `calamity_lotus` | **40F 太古劫主** | 端坐枯血黑莲之上的残损古魔佛，半悲半怒、垂落断裂佛珠 | 黑莲绽裂涌出血海业火，背后伸出六只漆黑劫雷魔臂 | `enemies/bosses/calamity_lotus.webp`<br>`enemies/bosses/calamity_lotus-enraged.webp` |
| `mirage_immortal` | **45F 镜海蜃仙** | 身披水波银镜纱衣的无面仙影，身边悬浮两面半透明水墨铜镜 | 铜镜碎成无数锋锐镜片环绕旋转，本体裂出双重重影幻身 | `enemies/bosses/mirage_immortal.webp`<br>`enemies/bosses/mirage_immortal-enraged.webp` |
| `immovable_king` | **50F 不动明王** | 怒目金刚古铜色明王法相，一手持降魔杵、周身浮现金色佛光罩 | 金身裂开炽烈金红梵文，双目燃火、降魔杵化作巨型雷火光柱 | `enemies/bosses/immovable_king.webp`<br>`enemies/bosses/immovable_king-enraged.webp` |
| `nether_dragon` | **55F 九幽骨龙** | 蜿蜒盘旋的幽蓝冥火森白骨龙，龙口衔着苍白冥珠 | 骨节间暴涌暗紫九幽死气与冥雷，龙头怒啸撕裂空间 | `enemies/bosses/nether_dragon.webp`<br>`enemies/bosses/nether_dragon-enraged.webp` |
| `abyss_lord` | **60F 镇渊魔主** | 戴残破黑金王冠、披星渊黑袍的高大魔主，手持深渊巨剑 | 黑袍化作吞噬光线的深渊星海披风，王冠燃起暗紫魔焰 | `enemies/bosses/abyss_lord.webp`<br>`enemies/bosses/abyss_lord-enraged.webp` |
| `star_devourer` | **65F 噬星蜮皇** | 吞吐星屑的巨型水墨异兽虫皇，背壳如碎裂星河般闪烁 | 巨口裂开露出吞星黑洞漩涡，背壳星辰爆裂成赤紫星火 | `enemies/bosses/star_devourer.webp`<br>`enemies/bosses/star_devourer-enraged.webp` |
| `tribulation_corpse` | **70F 渡劫尸仙** | 浑身缠满渡劫天雷焦痕与残破道袍的悬空古尸仙，电弧跳动 | 九道白紫天雷直接劈落其身不散反聚，尸仙化作纯白雷电剑躯 | `enemies/bosses/tribulation_corpse.webp`<br>`enemies/bosses/tribulation_corpse-enraged.webp` |
| `ancient_emperor` | **75F 太古残帝** | 帝冕残缺、身背半块刻满大道残碑的威严古帝王虚影 | 残碑悬空碎裂化作镇界金印阵列，周身君临天下的帝皇紫金气浪翻腾 | `enemies/bosses/ancient_emperor.webp`<br>`enemies/bosses/ancient_emperor-enraged.webp` |

---

## 七、模块四：战场物件与主角五兵形小人（Batch 4 锦上添花）

### 1. 战场可交互物件（`256 × 256` 透明底）
| 文件路径 | 视觉说明 |
|---|---|
| `public/art/props/ink_pillar.webp` | 完好古朴水墨石柱，刻淡青符文，底座贴 `y=92%`（挡弹幕+巨兽撞晕） |
| `public/art/props/ink_pillar_cracked.webp` | **裂纹差分**：被击中 1 次后裂开深缝、碎石微悬，一眼提示「再挨一发就碎！」 |
| `public/art/props/earth_wall.webp` | 陆畏因召出的厚重玄黄岩石护壁，表面浮现土道金纹 |
| `public/art/props/karma_tree.webp` | 陈衣大招种下的发光青玉《因果神树》，枝叶蓬松但不挡人物（半透灵光质感） |
| `public/art/props/star_lantern.webp` | 护道人倒地后化作的悬浮暗金水墨星灯（主角贴近可拉起复活） |

### 2. 主角 5 种兵形透明小人（可选替换当前矢量主角，`256 × 256` 透明底、统一朝右）
| 文件路径 | 兵形特征 |
|---|---|
| `public/art/hero/sword.webp` | **御剑**：青玄墨袍少年/青年修士，掐剑诀、身边悬浮一柄流光飞剑 |
| `public/art/hero/blade.webp` | **斩岳**：同角色换持一柄厚重赤金纹玄铁重刀，蓄势劈斩姿态 |
| `public/art/hero/thunder.webp` | **引雷**：同角色掌托青白雷珠、衣袂电弧翻涌 |
| `public/art/hero/gu.webp` | **千蛊**：同角色腰挂墨绿蛊葫芦、指间飞舞发光毒蛊与灵雾 |
| `public/art/hero/star.webp` | **周天**：同角色身后浮现淡紫鎏金星盘光环、指引星束 |

---

## 八、Dot 批量生图交付自检清单

在把生成的图片放入 `public/art/` 前，请核对以下 5 项：
1. **路径拼写与本清单 100% 一致**（全小写下划线，后缀 `.webp`）。
2. **透明底检验**：`sprites/`、`bosses/`、`props/`、`hero/` 下的所有 WebP 必须具有真实 Alpha 透明通道，放到 `#092023` 深青背景上边缘无白边/绿边/锯齿。
3. **朝向检验**：全部战场小人均为**朝右 `→`** 站姿，且脚底位于 `y ≈ 92%`。
4. **差分差异度检验**：把 `base` 和 `awakened`（以及妖王 `base` 和 `enraged`）并排缩小到 `64px` 观看，必须在 0.5 秒内一眼看出气场/形态的质变。
5. **体积控制**：单张 WebP 控制在表中上限内（如用 `cwebp -q 88 -alpha_q 95` 压缩），确保全图鉴加载丝滑不卡顿。
