# 《问鼎长生录》V2 美术大返工、2×2 动作小人与战斗特效全套生图提示词手册

> **核心目标**：一次解决上一轮的四大痛点：
> 1. **小人能自然做动作**（全员升级 `2×2` 四格动作精灵表：`Idle / Move / Attack / Cast`）；
> 2. **彻底治好“画面太碎、乱飘宽袖淹没人物、远看不清特征”**（2.8 头身利落武侠剪影 + 3 色上限 + 禁多余飘带烟雾）；
> 3. **修正 10 处《蛊真人》原著人设串台与构图翻车**（保留上一批已经很惊艳的 15 尊妖王、5 件物件及 6 位准确护道人立绘，零返工浪费）；
> 4. **建立全套攻击特效（VFX）+ 武器 + 星道抽卡 UI 素材，并用「多素材合图 → 一键自动裁切」把生图张数压到最低！**

---

## 零、合图打包策略（哪些能塞一张图？哪些必须单独出？）

| 资产类别 | 推荐排布 | 每张图出多少素材 | 为什么这样分 |
|---|---|---|---|
| **2×2 战场动作小人**（主角/护道人/小怪/妖王） | **`2×2`（1 角色 = 1 张 1024×1024）** | 1 角色 × 4 帧动作 | 绝不要把 2 个不同动作角色硬塞进 8~16 格！每格保证 512px 原始精度，才不会变脸、串色、糊武器 |
| **水墨斩击弧光 VFX** | **`2×2` 合图** | **1 张出 4 个** | 独立静态透明特效，脚本 `--split-names` 一秒切 4 张 |
| **全战场弹幕 / 投射物 VFX** | **`3×3` 合图** | **1 张出 9 个** | 弹幕本体尺寸小（128px），9 合 1 精度完全溢出且风格 100% 统一 |
| **命中 / 爆炸 / 破定爆发 VFX** | **`2×2` 合图** | **1 张出 4 个** | 4 种高冲击力爆裂特效一次打包 |
| **地面法阵 / 持续领域 / 刷怪涡阵 VFX** | **`2×2` 合图** | **1 张出 4 个** | 俯视圆形法阵，游戏内用 Canvas 旋转+呼吸缩放 |
| **主角 5 灵器 + 天然灵泉眼** | **`3×2` 合图** | **1 张出 6 个** | 5 把悬浮兵器 + 1 个灵泉眼一次齐活 |
| **星道养成道具 / 阵营纹章 / 聚宝匣** | **`3×2` 合图** | **2 张出 12 个** | 统一暗黑鎏金水墨图标质感 |

**总计压缩效果**：原本零散画特效+道具+武器要 40+ 次生图，用合图策略后 **只要 7 张合图就能切出全部 39 个高频特效/武器/图标！**

---

## 一、全局视觉返工铁律（治好“太复杂、飘布太多、远看糊成一团”）

### 1.1 战场 2×2 动作小人「极简高辨识」通用模板（每张小人必带！）

> **设计核心（64px Silhouette Law）**：
> - **2.8~3.0 头身紧凑动作比例**（类似《元气骑士》暗黑国风进阶版 /《暖雪》/《明日方舟》干员小人，酷飒干练，**绝非 Q 版萌系，也绝非 7 头身碎线插画**）；
> - **收紧衣摆、束袖扎腰**，去掉一切无意义的巨大飘带、长拖尾破布、满屏墨烟云气；
> - **3 色上限**：深玄墨底色 + 1 个高饱和阵营主色 + 1 个极亮发光点睛色（兵器/眼睛/核心符文）；
> - **3px 粗深墨外轮廓** + **放大 1.4 倍的标志性兵器/头饰**，缩小到手机 56px 依然 0.2 秒认出是谁；
> - **幕布色避撞规则**：
>   - 角色含**青/绿/蓝/冰/金** → 用 **纯品红幕布 `#FF00FF`**（`solid flat bright chroma-key magenta (#FF00FF), ZERO pink or purple tints on character`）；
>   - 角色含**紫/红/橙/绯** → 用 **纯绿幕布 `#00FF00`**（`solid flat bright chroma-key green (#00FF00), ZERO green tints on character`）。

**【通用 2×2 动作小人英文前缀/后缀框架 — 复制拼接角色描述即可】**

```text
Generate a 1:1 square (1024x1024) 2x2 four-frame 2D action game sprite sheet in clean dark Chinese ink-wash xianxia style (inspired by Warm Snow & high-craft Soul Knight / Arknights combat chibis).

STRICT LAYOUT & CLEANLINESS RULES:
- Exactly 4 distinct poses of the SAME character in a clean 2x2 grid (Top-Left: Idle, Top-Right: Move, Bottom-Left: Attack, Bottom-Right: Special/Cast), with generous empty space around each sprite so NOTHING touches the center or edges.
- Background MUST be 100% pure flat solid chroma-key [GREEN #00FF00 / MAGENTA #FF00FF] everywhere. ZERO background color tint on the character.
- NO grid lines, NO borders, NO dividers, NO text, NO numbers, NO ground shadows, NO floor circles.
- ALL 4 frames MUST face STRICTLY RIGHT (→) in 3/4 side view with identical character design and consistent scale.

ANTI-CLUTTER SILHOUETTE RULES (CRITICAL):
- Compact heroic 2.8-head-tall stylized action proportions (readable at 56px–72px on mobile!), bold 3px crisp black ink outer outline, clean cel-ink shading with maximum 3 core colors (dark ink base + 1 faction color + 1 glowing accent).
- TIGHT, CLEAN MARTIAL SILHOUETTE: fitted sleeves, neat belted robes, minimal clean garment folds. STRICTLY NO oversized billowing fabric, NO messy tattered cloth ribbons, NO swirling ink-smoke clouds obscuring the body, NO noisy intricate filigree. Keep the face, signature headgear/hair, and oversized weapon/artifact unmistakably clear at small scale!
```

---

## 二、模块一：10 处原著人设与构图返工提示词（立绘 512×512 & 大招横幅 768×240）

> **说明**：上一批中 **龙公、薄青、陈衣（立绘）、楚度、武庸、幽魂魔尊** 以及 **15 尊妖王（30 张）、5 件物件** 均已高质量达标，无需重画立绘！以下仅重画出错的 **9 位护道人立绘/大招条 + 陈衣大招条**。

**【立绘通用后缀（附在下方每条后）】**
```text
dark Chinese ink-wash xianxia character portrait, upper body, moody dark charcoal xuan-paper background (#0d1118) with minimal clean mist (keep silhouette crisp, no messy clutter), ruthless cultivation novel aesthetic, dramatic rim lighting, no text, no frame, no watermark, 1:1 square.
```

**【大招横幅通用后缀（附在下方每条后）】**
```text
768x240 ultra-wide horizontal anime/ink-wash ultimate skill cut-in banner, SINGLE unified dramatic close-up composition (STRICTLY NO comic panels, NO split frames, NO multiple characters), fierce eyes and casting gesture on the right-center with clean dark horizontal ink speed lines fading to dark #09121a on the left for UI text legibility, no text, no watermark.
```

### 1. 凤九歌（返工：改回风雅潇洒男仙，去掉女相与西方竖琴！）
- **常态立绘 (`guardians/feng_jiuge.webp`)**：
  `Handsome, charismatic middle-aged MALE Chinese xianxia immortal (strictly male, sharp jawline, calm confident smirk, neat tied dark hair with jade crown), wearing crisp crimson-and-white tailored Taoist scholar robes, raising two fingers gracefully emitting clean golden-jade soundwave rings and floating ancient Chinese jade chimes (strictly NO western harp, NO female features).` + `[立绘通用后缀]`
- **七转觉醒 (`guardians/feng_jiuge-awakened.webp`)**：
  `Same handsome MALE immortal Feng Jiuge in awakened form, eyes glowing golden, a grand luminous golden Fate Song circular rune halo revolving behind him, crisp multicolored jade-gold soundwave blades launching forward from his flicked sleeve, clean dark ink contrast.` + `[立绘通用后缀]`
- **大招横幅 (`guardians/feng_jiuge-ult.webp`)**：
  `Close-up horizontal cut-in of handsome MALE immortal Feng Jiuge side-profile singing calmly with sharp golden eyes, fingertip plucking a single blazing golden fate-sound string sweeping horizontally across the dark ink sky.` + `[大招横幅通用后缀]`

### 2. 红莲魔尊（返工：改回桀骜青年男尊 + 春秋蝉，去掉女相与西方沙漏！）
- **常态立绘 (`guardians/hong_lian.webp`)**：
  `Handsome, defiant young MALE Chinese xianxia demon venerable (strictly male, sharp fiery eyes, proud smirk, black hair bound in a crimson-gold headband), wearing sleek crimson-and-black imperial martial robes with a burning red lotus emblem on the chest, hovering a luminous crimson-gold Spring Autumn Cicada insect (glowing golden-winged cicada, strictly NO glass hourglass, NO female features) above his outstretched fingertips.` + `[立绘通用后缀]`
- **九转觉醒 (`guardians/hong_lian-awakened.webp`)**：
  `Same defiant young MALE Demon Venerable Red Lotus in Rank-9 awakened state, blazing twelve-petal crimson time-lotus and a huge ancient bronze Chinese sundial ring erupting behind his back, golden Spring Autumn Cicada flaring brilliantly with time ripples.` + `[立绘通用后缀]`
- **大招横幅 (`guardians/hong_lian-ult.webp`)**：
  `Single close-up cut-in of defiant young MALE Red Lotus Demon Venerable smirking fiercely, crimson-gold Spring Autumn Cicada spreading luminous wings beside his glowing eyes as time-ripples shatter the dark ink horizon.` + `[大招横幅通用后缀]`

### 3. 星宿仙尊（返工：改回清冷女仙尊，去掉白胡子老头！）
- **常态立绘 (`guardians/xing_su.webp`)**：
  `Regal, aloof, breathtakingly graceful FEMALE Chinese xianxia immortal venerable (strictly female, cold transcendent gaze, long flowing dark-indigo hair crowned with a delicate gold starlight diadem), wearing clean deep-navy and antique-gold star-patterned immortal robes, delicately holding a floating luminous golden-blue celestial Go chessboard above her palm (strictly NO beard, NO male features).` + `[立绘通用后缀]`
- **九转觉醒 (`guardians/xing_su-awakened.webp`)**：
  `Same aloof FEMALE Star Constellation Immortal Venerable in Rank-9 awakened radiance, a vast crisp geometric golden starry Go-board constellation array expanding behind her with three blazing blue-gold stars orbiting her crown, cold divine majesty.` + `[立绘通用后缀]`
- **大招横幅 (`guardians/xing_su-ult.webp`)**：
  `Single close-up cut-in of aloof FEMALE Star Constellation Immortal Venerable's cold starlit eyes as her slender fingers place a blazing golden star Go stone, locking luminous constellation grid lines across the dark void.` + `[大招横幅通用后缀]`

### 4. 黑楼兰（返工：改回高挑英气黑发女战神，去掉红发肌肉男！）
- **常态立绘 (`guardians/hei_loulan.webp`)**：
  `Fierce, tall, athletic FEMALE Chinese martial warrior immortal (strictly female, sharp proud eyes, long wild JET-BLACK hair tied in a high ponytail, strictly NO male face, NO red hair), wearing sleek matte-black heavy battle armor with crimson-gold pauldrons, clenching massive iron-gold strength gauntlets crackling with fiery orange-gold aura.` + `[立绘通用后缀]`
- **七转觉醒 (`guardians/hei_loulan-awakened.webp`)**：
  `Same fierce jet-black-haired FEMALE warrior Hei Loulan in awakened Strength Path state, gauntlets blazing molten orange-gold, a towering glowing translucent golden Strength Phantom titan roaring cleanly behind her shoulders.` + `[立绘通用后缀]`
- **大招横幅 (`guardians/hei_loulan-ult.webp`)**：
  `Single close-up cut-in of fierce black-haired FEMALE warrior Hei Loulan grinning wildly while driving a blazing molten-gold armored fist straight forward through dark ink shockwaves.` + `[大招横幅通用后缀]`

### 5. 东方长凡（返工：改回瘦高儒雅男智道老祖，去掉老奶奶！）
- **常态立绘 (`guardians/dongfang_changfan.webp`)**：
  `Lean, shrewd elderly MALE Chinese Taoist strategist immortal (strictly male, thin scholarly goatee beard, calculating narrow eyes, silver-white hair pinned with a star-blue jade hairpin), wearing neat midnight-blue starry scholar robes, holding a folded star-patterned feather fan in one hand and two glowing ice-blue star-thought orbs floating over the other palm.` + `[立绘通用后缀]`
- **七转觉醒 (`guardians/dongfang_changfan-awakened.webp`)**：
  `Same lean elderly MALE strategist Dongfang Changfan in awakened state, eyes shining bright starlight blue, a sharp geometric cobalt-blue starlight web and falling meteor streaks igniting behind his raised feather fan.` + `[立绘通用后缀]`
- **大招横幅 (`guardians/dongfang_changfan-ult.webp`)**：
  `Single close-up cut-in of shrewd elderly MALE Dongfang Changfan's calculating starlit eyes tapping a glowing blue-white celestial astrolabe as razor-sharp starfire meteors streak across the dark sky.` + `[大招横幅通用后缀]`

### 6. 气海老祖（返工：白须仙风道骨老祖，严禁光头与大海螺！）
- **常态立绘 (`guardians/qihai_laozu.webp`)**：
  `Serene, unfathomable ancient MALE Chinese Taoist patriarch immortal with long flowing snow-white hair tied in a neat Taoist topknot and long flowing white beard (strictly NOT bald, NO seashell, NO conch!), wearing clean ivory-white and pale-cyan Taoist robes, gently parting both hands to control a crisp luminous pale-cyan swirling ring of pure Qi currents.` + `[立绘通用后缀]`
- **七转觉醒 (`guardians/qihai_laozu-awakened.webp`)**：
  `Same white-haired white-bearded Taoist patriarch Qi Sea Ancestor in awakened state, a colossal crisp luminous cyan-and-ivory Taiji Yin-Yang Qi Sea vortex surging behind his outstretched sleeves, transcendent calm power.` + `[立绘通用后缀]`
- **大招横幅 (`guardians/qihai_laozu-ult.webp`)**：
  `Single close-up cut-in of serene white-bearded Taoist patriarch Qi Sea Ancestor sweeping one sleeve as a massive crystalline pale-cyan wave of Qi surges cleanly across the dark ink sky (NO conch shell).` + `[大招横幅通用后缀]`

### 7. 白凝冰（返工：把黑发彻底改成标志性的银白长发！）
- **常态立绘 (`guardians/bai_ningbing.webp`)**：
  `Cold, devastatingly aloof pale-skinned Chinese xianxia ice immortal with long flowing SNOW-SILVER-WHITE hair (strictly pure silver-white hair, NOT black hair!) and piercing icy-blue eyes, wearing clean snow-white and frost-cyan fitted martial robe-armor, holding a sharp crystalline translucent ice blade.` + `[立绘通用后缀]`
- **七转觉醒 (`guardians/bai_ningbing-awakened.webp`)**：
  `Same pure silver-white-haired Bai Ningbing awakened into White Form: half her body and outstretched blade turning into radiant translucent frost crystal, sharp geometric ice-blue crystal shards and frost storm flaring cleanly behind her.` + `[立绘通用后缀]`
- **大招横幅 (`guardians/bai_ningbing-ult.webp`)**：
  `Single close-up cut-in of pure silver-white-haired Bai Ningbing's icy-blue eyes narrowing coldly as razor-sharp crystalline frost shards freeze horizontally across the dark ink canvas.` + `[大招横幅通用后缀]`

### 8. 陆畏因（返工：古朴斗笠僧袍土道行者，去掉大胡子铁匠与铁锤！）
- **常态立绘 (`guardians/lu_weiyin.webp`)**：
  `Calm, compassionate middle-aged MALE Chinese wandering monk-cultivator (clean-shaven or very short neat stubble, strictly NO big viking beard, NO smith hammer!), wearing a weathered bamboo conical hat (douli) tilted back and neat earth-ochre & charcoal Buddhist-xianxia robes, palms pressed together calmly as three clean octagonal antique-gold earthen stone shields float around him.` + `[立绘通用后缀]`
- **七转觉醒 (`guardians/lu_weiyin-awakened.webp`)**：
  `Same bamboo-hatted wandering monk Lu Weiyin awakened, eyes glowing warm golden-ochre, towering carved antique-gold earth monolith steles and glowing desert-illusion halos rising cleanly behind his clasped palms.` + `[立绘通用后缀]`
- **大招横幅 (`guardians/lu_weiyin-ult.webp`)**：
  `Single close-up cut-in of calm bamboo-hatted monk Lu Weiyin pressing his palms downward as golden-ochre earthen mountain runes lock into place across the dark void.` + `[大招横幅通用后缀]`

### 9. 紫山真君（返工：披散长发疯癫智道魔修，去掉光头与半边面具！）
- **常态立绘 (`guardians/zi_shan.webp`)**：
  `Gaunt, eerie, half-mad yet deeply intelligent MALE Chinese demonic cultivator with wild flowing disheveled purple-black LONG hair (strictly long wild hair, NOT bald, NO metal mask!), gaunt sharp face with one mad widening eye glowing amethyst-purple, wearing neat dark-violet Taoist robes, cradling a brightly glowing purple crystal Wisdom-Thought orb in his bony fingers.` + `[立绘通用后缀]`
- **七转觉醒 (`guardians/zi_shan-awakened.webp`)**：
  `Same gaunt long-haired Purple Mountain True Monarch in lucid awakened state, both eyes blazing clear amethyst-gold wisdom light, a crisp rotating geometric violet heavenly-calculation rune disc hovering behind his head.` + `[立绘通用后缀]`
- **大招横幅 (`guardians/zi_shan-ult.webp`)**：
  `Single close-up cut-in of wild long-haired Purple Mountain True Monarch grinning eerily with blazing violet-gold eyes as crisp purple calculation talismans slash horizontally through the dark ink.` + `[大招横幅通用后缀]`

### 10. 陈衣大招横幅（仅修构图崩坏：`guardians/chen_yi-ult.webp`）
- **大招横幅 (`guardians/chen_yi-ult.webp`)**：
  `Single unified horizontal close-up cut-in (STRICTLY ONE single portrait, NO comic panels, NO split eyes, NO duplicate figures): serene young Chinese wood-path immortal Chen Yi in crisp jade-and-ivory robes opening glowing emerald eyes while raising his jade wood staff, luminous emerald-gold Karma Divine Tree branches and glowing leaves sweeping cleanly from right to left across a dark charcoal ink background.` + `[大招横幅通用后缀]`

---

## 三、模块二：战场 2×2 四格动作小人全套提示词（利落 2.8 头身 · 告别糊成一团）

> **使用方法**：以下每一项都拼接 **第一节【通用 2×2 动作小人英文框架】**，注意按标注切换绿幕 `#00FF00` 或品红幕 `#FF00FF`！生成完后用仓库脚本一键裁切对齐为 `512×512`（每格 `256×256`）透明 WebP。

### A. 主角五兵形 2×2 动作小人（5 张 → `public/art/hero/<form>.webp`）

> 统一主角造型锚点：**同一个 2.8 头身利落青年墨衣剑修**（束发金簪、收腰利落玄墨白边武士道袍，无拖沓长袖乱布，换武器与核心发光色即可一眼区分五兵形）。

1. **`hero/sword.webp`（御剑 · 幕布：`#FF00FF` 品红）**
   - Design: Compact 2.8-head-tall young ink-wash sword cultivator, dark hair in neat topknot with gold hairpin, fitted dark ink-teal and ivory belted martial robe (tight sleeves, crisp outline), wielding a large glowing mint-jade flying spirit sword (`#93ffdf`).
   - 4 Poses: TL Idle (sword held ready at hip) | TR Move (agile forward sprint leaning right) | BL Attack (crisp wide mint-jade horizontal sword slash lunge right) | BR Cast (two-finger sword-seal pose launching a bright mint-gold sword beam forward).

2. **`hero/blade.webp`（斩岳 · 幕布：`#00FF00` 绿幕）**
   - Design: Same 2.8-head-tall young cultivator wearing dark charcoal-crimson trimmed belted martial robe, hefting an oversized heavy black-iron broadsaber etched with glowing ember-gold runes (`#f1ca83` & `#ff7854`).
   - 4 Poses: TL Idle (heavy saber resting on shoulder) | TR Move (charging dash leaning forward, saber trailing back) | BL Attack (crushing overhead downward cleave right with blazing ember-gold crescent arc) | BR Cast (grounded war-cry slam flaring golden shockwave upward).

3. **`hero/thunder.webp`（引雷 · 幕布：`#FF00FF` 品红）**
   - Design: Same 2.8-head-tall young cultivator in dark navy-ink belted martial robe with pale-gold trim, crackling ice-blue thunderbolts (`#7dd3fc` & `#ffffff`) arcing cleanly around his gauntlets and a floating lightning orb.
   - 4 Poses: TL Idle (palms poised holding crisp white-blue thunder orb) | TR Move (electrified flash-step lean forward with tiny cyan sparks) | BL Attack (thrusting palm forward shooting a jagged ice-blue lightning bolt right) | BR Cast (both hands raised calling a sharp vertical sky-blue thunder pillar).

4. **`hero/gu.webp`（千蛊 · 幕布：`#FF00FF` 品红）**
   - Design: Same 2.8-head-tall young cultivator in dark ink-olive belted martial robe, carrying a distinct glowing antique-gold & emerald poison-gu gourd (`#a3e635`) at his waist, emerald venom wisps on his fingertips (keep cloak tight, no big fog clouds).
   - 4 Poses: TL Idle (crouched ready stance gripping the glowing emerald gu gourd) | TR Move (nimble low stride forward right) | BL Attack (snapping hand forward firing sharp glowing lime-jade venom darts right) | BR Cast (uncorking the gourd upward unleashing crisp glowing emerald gu insects).

5. **`hero/star.webp`（周天 · 幕布：`#00FF00` 绿幕）**
   - Design: Same 2.8-head-tall young cultivator in deep midnight-blue & gold belted star-robe, a crisp floating miniature antique-gold astrolabe ring (`#e5b95c`) and pale-violet starlight sigils (`#c084fc`) orbiting his hand.
   - 4 Poses: TL Idle (poised scholar-warrior stance with crisp gold astrolabe ring hovering ahead) | TR Move (gliding swift step forward right) | BL Attack (sweeping arm forward firing a razor-sharp violet-gold starlight lance right) | BR Cast (raising astrolabe high flaring a crisp golden star-ring burst).

---

### B. 15 位《蛊真人》护道人 2×2 动作小人（15 张 → `public/art/guardians/sprites/<id>.webp`）

> **减法原则**：全部按 **修正后的正确性别与原著特征**，2.8 头身利落剪影，收紧衣袖、放大武器与特征点，绝不画糊成一团的翻滚长布！
> *(提示：如果后续要加 `-awakened.webp` 觉醒动作差分，只需把对应的基础 2×2 动作表作为图生图参考，加上一句 `upgraded awakened aura: add [本命仙蛊特征] with brighter golden/elemental glow while keeping identical 4 poses` 即可零偏差产出！)*

1. **`long_gong`（龙公 · `#00FF00` 绿幕）**
   - Compact 2.7-head-tall imposing elder dragonman grandmaster, neat silver hair & tall branching purple-gold dragon horns, sleek belted black-and-gold imperial armored robe (NO sprawling cape), glowing golden dragon-claw gauntlets.
   - 4 Poses: TL Idle (commanding stance with glowing gold palm) | TR Move (heavy imperial march right) | BL Attack (forward golden dragon-palm shockwave strike) | BR Cast (raising both arms projecting a crisp round golden dragon-qi barrier).

2. **`feng_jiuge`（凤九歌 · `#00FF00` 绿幕）**
   - Compact 2.8-head-tall handsome MALE immortal (strictly male!), neat dark hair with gold crown, crisp tailored crimson-and-white martial scholar robe (neat sleeves, NO harp!), floating golden-jade soundwave rings around his hand.
   - 4 Poses: TL Idle (poised one hand behind back, floating gold music rune ahead) | TR Move (graceful swift forward glide right) | BL Attack (flicking hand right firing a sharp crimson-gold soundwave crescent) | BR Cast (both arms spread ringing a crisp golden Fate Song halo).

3. **`chen_yi`（陈衣 · `#FF00FF` 品红）**
   - Compact 2.8-head-tall serene young male wood immortal, neat dark hair, crisp fitted pale-ivory & jade belted robe, holding a prominent crooked ancient wooden staff topped with a bright glowing emerald-gold lotus-leaf bud (`#4fd1c5`).
   - 4 Poses: TL Idle (calm stance holding glowing jade wood staff upright) | TR Move (light nimble forward step right) | BL Attack (swinging staff forward casting a crisp emerald vine bolt right) | BR Cast (planting staff firmly as a bright emerald-gold sapling light flares above it).

4. **`bo_qing`（薄青 · `#00FF00` 绿幕）**
   - Compact 2.8-head-tall cold lean male sword immortal, neat dark ponytail, sleek fitted black-navy belted sword-tunic (NO floppy robes!), right hand in sharp sword-finger gesture radiating a HUGE glowing violet-white phantom sword blade (`#c084fc` & `#ffffff`).
   - 4 Poses: TL Idle (cold duelist stance with glowing violet sword-finger poised) | TR Move (razor-fast low forward sword-dash right) | BL Attack (lunging horizontal cleave right with a blazing violet-white sword arc) | BR Cast (five distinct glowing violet-silver mini spirit swords fanned behind his pointed hand).

5. **`bai_ningbing`（白凝冰 · `#FF00FF` 品红）**
   - Compact 2.8-head-tall icy-aloof cultivator with bright SNOW-SILVER-WHITE hair (strictly white hair!) and icy-blue eyes, sleek fitted snow-white & frost-cyan light armor dress, wielding a large crisp translucent ice-crystal saber (`#7dd3fc`).
   - 4 Poses: TL Idle (poised cool stance with crystalline ice saber angled forward) | TR Move (swift skating forward lunge right) | BL Attack (sharp forward ice-saber slash right with clean pale-blue frost arc) | BR Cast (thrusting saber skyward bursting crisp geometric ice spikes around her).

6. **`zi_shan`（紫山真君 · `#00FF00` 绿幕）**
   - Compact 2.8-head-tall gaunt wild-haired MALE demonic wisdom cultivator (long messy purple-black hair, NO mask, NOT bald!), neat fitted dark-violet belted robe, holding a large intensely glowing amethyst-purple crystal wisdom sphere (`#a855f7`).
   - 4 Poses: TL Idle (slightly hunched eerie stance holding glowing purple orb) | TR Move (floating erratic forward drift right) | BL Attack (thrusting palm right firing sharp purple wisdom-lightning darts) | BR Cast (raising orb high with a crisp rotating golden-purple rune ring behind his head).

7. **`wu_yong`（武庸 · `#FF00FF` 品红）**
   - Compact 2.8-head-tall commanding Southern Border male clan lord, neat dark-silver hair with jade crown, sharp fitted emerald-teal & charcoal belted battle coat, wielding a prominent glowing jade-green wind war-fan (`#5ad6b0`).
   - 4 Poses: TL Idle (proud warlord stance holding open jade wind fan) | TR Move (decisive swift forward stride right) | BL Attack (sweeping jade fan forward launching a sharp emerald wind-blade crescent right) | BR Cast (spinning fan aloft conjuring a crisp compact emerald miniature cyclone).

8. **`lu_weiyin`（陆畏因 · `#FF00FF` 品红）**
   - Compact 2.7-head-tall calm wandering male monk wearing a large distinct bamboo conical hat (douli) and neat belted earth-ochre monk robe (NO beard, NO hammer!), two chunky floating antique-gold rune stone tablets (`#d6a449`) guarding his front.
   - 4 Poses: TL Idle (serene hands-clasped stance with floating gold earth-stone shield ahead) | TR Move (steady grounded march forward right) | BL Attack (pushing palm forward slamming a glowing golden earth-rock fist right) | BR Cast (both palms pressing downward raising a crisp glowing ochre rock bastion wall).

9. **`hei_loulan`（黑楼兰 · `#00FF00` 绿幕）**
   - Compact 2.8-head-tall fierce tall FEMALE warrior with jet-black high ponytail (strictly female, black hair!), sleek fitted matte-black heavy armor, wearing HUGE oversized glowing crimson-gold strength gauntlets (`#f59e0b`).
   - 4 Poses: TL Idle (aggressive brawler guard raising oversized molten-gold gauntlets) | TR Move (explosive forward sprint charging right) | BL Attack (devastating lunging right-hook punch with fiery amber impact arc) | BR Cast (slamming both giant gauntlets together flaring a golden lion-like strength aura crest).

10. **`dongfang_changfan`（东方长凡 · `#FF00FF` 品红）**
    - Compact 2.8-head-tall lean elderly MALE strategist with neat white hair & scholarly goatee (strictly male!), crisp midnight-blue & gold belted scholar robe, waving a luminous blue-white starlight feather fan with two bright cyan star orbs (`#60b8f0`).
    - 4 Poses: TL Idle (calm strategist stance holding starlight fan and floating star orb) | TR Move (light swift scholar stride forward right) | BL Attack (pointing fan right firing sharp blue-white starlight darts) | BR Cast (raising fan skyward dropping crisp glowing cyan star meteors).

11. **`qihai_laozu`（气海老祖 · `#FF00FF` 品红）**
    - Compact 2.8-head-tall serene ancient MALE Taoist patriarch with neat white topknot and long white beard (NOT bald, NO conch shell!), clean fitted ivory-white & pale-cyan belted Taoist robe, a crisp luminous pale-cyan circular Qi ring orbiting his front.
    - 4 Poses: TL Idle (serene Taoist posture palms framing glowing cyan qi orb) | TR Move (effortless cloud-step glide forward right) | BL Attack (sweeping palm right launching a crisp pale-cyan crescent qi wave) | BR Cast (parting both hands projecting a bright cyan-white Taiji qi shield circle).

12. **`chu_du`（楚度 · `#00FF00` 绿幕）**
    - Compact 2.7-head-tall rugged scarred MALE northern warrior with crimson headband, sleek dark-brown belted martial vest showing muscular arms, dual-wielding two chunky black-iron war axes edged in blazing blood-gold fire (`#e67e22`).
    - 4 Poses: TL Idle (fierce grounded stance gripping twin iron war axes) | TR Move (ferocious berserker dash leaning right) | BL Attack (heavy X-cross twin axe chop right with fiery amber slash arc) | BR Cast (roaring power-up stance with glowing crimson-gold iron chains wrapping his arms).

13. **`xing_su`（星宿仙尊 · `#FF00FF` 品红）**
    - Compact 2.9-head-tall regal FEMALE immortal venerable (strictly female, NO beard!), dark-indigo hair with bright antique-gold starlight crown, sleek fitted deep-navy & gold star-robe (neat hemline, NO bulky cloud), holding a crisp floating glowing golden-cyan star Go chessboard (`#7dd3fc` & `#fde047`).
    - 4 Poses: TL Idle (aloof hovering stance holding luminous starlight chessboard) | TR Move (serene floating glide forward right) | BL Attack (flicking a blazing golden-blue star Go piece forward right) | BR Cast (raising hand summoning a crisp geometric golden star-constellation wheel behind her crown).

14. **`hong_lian`（红莲魔尊 · `#00FF00` 绿幕）**
    - Compact 2.9-head-tall proud handsome young MALE demon venerable (strictly male!), neat black hair with crimson-gold circlet, sleek fitted crimson-and-black royal martial coat, a bright glowing crimson-gold winged Spring Autumn Cicada (`#f26a5b` & `#fde047`) hovering by his hand (NO hourglass!).
    - 4 Poses: TL Idle (arrogant poised stance with glowing golden-crimson cicada hovering ahead) | TR Move (swift flashing stride forward right) | BL Attack (whipping a blazing crimson-gold time-slash arc right) | BR Cast (hands raised igniting a crisp flaming red lotus ring and bronze time-gear halo behind him).

15. **`you_hun`（幽魂魔尊 · `#00FF00` 绿幕）**
    - Compact 2.9-head-tall terrifying abyssal MALE soul-path venerable, shadowy obsidian armor & hooded dark-violet mantle (keep silhouette sharp, NO messy blobs!), blazing violet ghost eyes, claw-like hands framing a crisp glowing dark-purple soul-vortex orb (`#a855f7`).
    - 4 Poses: TL Idle (menacing floating stance clutching dark-purple soul orb) | TR Move (predatory phantom glide forward right) | BL Attack (ripping forward right with two huge glowing violet spectral soul-claws) | BR Cast (unleashing a crisp blazing purple-black singularity sphere and four sharp spectral arms behind him).

---

### C. 剩余 4 类锁妖塔小怪 2×2 动作小人（4 张 → `public/art/enemies/sprites/<id>.webp`）

> 已有 6 类（`swarm_mite` / `wolf_stalker` / `shield_guard` / `archer_spirit` / `shaman_lantern` / `blink_assassin`）已在 `public/art/enemies/sprites/` 通过实机验收，以下仅补齐剩余 4 类：

1. **`bomber_spider.webp`（赤炎爆蛊蛛 · `#00FF00` 绿幕）**
   - Menacing compact ink-wash volatile demon spider, charred black spiky legs, HUGE round abdomen cracked with intensely glowing molten orange-red magma (`#ff5e3a` & `#fff2c4`).
   - 4 Poses: TL Idle (tensed spiky stance) | TR Move (fast skittering rush right) | BL Attack (forward fang lunge right) | BR Cast/Fuse (swollen critical bomb pose, abdomen blazing white-hot orange with ember sparks).

2. **`juggernaut_ram.webp`（玄铁重锤巨兽 · `#00FF00` 绿幕）**
   - Hulking broad-shouldered 2.5-head-tall iron-armored bull demon juggernaut (`#301c1a`), HUGE curved glowing molten-gold ram horns (`#f5b041`), wielding a massive cracked black-iron war hammer.
   - 4 Poses: TL Idle (imposing heavy stance resting hammer on shoulder) | TR Move (heavy stomping charge march right) | BL Attack (crushing overhead hammer slam right with gold impact arc) | BR Cast/Ram (head lowered bull-charge bullrush right, molten-gold horns blazing forward).

3. **`brood_mother.webp`（噬灵母巢 · `#00FF00` 绿幕）**
   - Large hovering grotesque ink-wash insect brood-queen (`#2b1838`), bold black ink outline, bright glowing translucent lavender-violet egg cocoons clustered on its back (`#d8b4fe`), short crisp tendrils below (keep silhouette clean!).
   - 4 Poses: TL Idle (hovering steadily with pulsing lavender eggs) | TR Move (slow undulating drift right) | BL Attack (head lunging right spitting a sharp purple venom glob) | BR Cast/Spawn (convulsing hatch pose with back cocoons flaring bright lavender-white).

4. **`laser_obelisk.webp`（裂地阵眼碑 · `#00FF00` 绿幕）**
   - Hovering carved ancient dark-slate stone monolith (`#1d2b36`), crisp bold black ink outline, blazing crimson-red demon eye embedded at upper center (`#ff4d4f`), 3 crisp small floating stone shards orbiting cleanly.
   - 4 Poses: TL Idle (floating upright, crimson eye half-open) | TR Move (tilting slightly gliding right) | BL Attack (eye snapping wide open charging a bright crimson focus core pointing right) | BR Cast/Beam (monolith cracked apart radiating blazing crimson-white laser rings).

---

### D. 高频镇塔妖王 2×2 动作小人（优先 P0 前 5 尊 → `public/art/enemies/bosses/<id>.webp`）

> 妖王输出尺寸建议 `--cell 384`（最终 `768×768`），保留上一批极佳的霸气造型，但收紧多余碎烟、做 4 格动作（TL 待机 / TR 移动突进 / BL 招牌猛攻 / BR 半血狂暴大招）：
> - **`python_king`**（`#FF00FF` 品红幕）：青玄巨鳞妖蟒，金瞳吐红信。TL 盘踞昂首 | TR 蜿蜒疾扑 | BL 毒牙猛咬吐毒弧 | BR 鳞片炸红焰暴起喷毒。
> - **`tiger_king`**（`#00FF00` 绿幕）：赤煞巨虎王，赤黑煞纹。TL 伏身低吼 | TR 烈焰奔袭 | BL 巨爪赤红撕裂斩 | BR 浑身燃煞火怒啸震地。
> - **`lantern_ape`**（`#FF00FF` 品红幕）：白毛巨臂伏灯山魈，背挂苍白鬼灯。TL 佝偻撑地 | TR 巨臂奔跃 | BL 巨拳砸地冲击 | BR 背灯全燃青白鬼火仰天暴怒。
> - **`iron_general`**（`#00FF00` 绿幕）：残破黑铁重甲镇狱古将，提断柄巨刀。TL 持刀屹立 | TR 重甲踏步前冲 | BL 巨刀横扫金红斩波 | BR 铠甲爆金红狱火低头狂冲。
> - **`iron_rhino`**（`#00FF00` 绿幕）：玄铁刀剑甲壳吞铁古犀，寒光巨角。TL 铁山矗立 | TR 沉重踏步加速 | BL 巨角上挑金铁火花 | BR 铁甲通红熔岩化狂犀冲锋。
> *(其余 10 尊妖王可先直接使用 `wendao-art-125.zip` 的高精度双态静态图，后续按同样 2×2 模板逐步补齐。)*

---

## 四、模块三：全新「攻击特效 VFX + 灵器 + UI」多素材合图提示词（7 张合图 = 39 个独立素材！）

> **核心秘诀**：每张合图都是纯净单色幕布 + 严禁网格线/文字，生成后直接用下方第 5 节的 `--split-names` 命令 1 秒自动切分并对齐成独立 `.webp`！

### 合图 A：`2×2` 水墨斩击弧光包（1 张出 4 个 → `public/art/vfx/slashes/`）
```text
Generate a 1:1 square (1024x1024) 2x2 VFX sprite atlas containing 4 distinct horizontal 2D game melee slash arc effects, ALL sweeping cleanly toward the RIGHT (→), isolated on 100% pure flat solid chroma-key magenta (#FF00FF) background. NO grid lines, NO borders, NO text, NO characters—pure weapon slash VFX only with generous empty spacing between the 4 quadrants. Bold crisp Chinese calligraphic ink-wash brushstroke edges with luminous glowing core:
- Top-Left: Crisp luminous mint-jade & white crescent flying-sword slash arc (#93ffdf & #ffffff) with sharp black ink splash tips.
- Top-Right: Heavy roaring antique-gold & ember-orange broadsaber cleave wave (#f1ca83 & #ff7854) with bold jagged ink outer edge.
- Bottom-Left: Razor-thin piercing icy-cyan & silver needle-sword energy crescent (#7dd3fc & #e0f7ff) with electric ink streaks.
- Bottom-Right: Ferocious triple parallel emerald-jade & pale-mint beast claw slash marks (#6ee7b7) with crisp calligraphic brush flicks.
```
*(注：若需要幽紫/血红斩击，可改用 `#00FF00` 绿幕再出一张 2×2：薄青幽紫剑芒、虎王赤煞三爪、红莲赤金时光斩、幽魂暗紫魂爪。)*

### 合图 B：`3×3` 全战场弹幕与飞行投射物包（1 张出 9 个 → `public/art/vfx/projectiles/`）
```text
Generate a 1:1 square (1024x1024) 3x3 VFX sprite atlas containing 9 distinct 2D action-game projectile icons, ALL pointing STRICTLY RIGHT (→) horizontally, isolated on 100% pure flat solid chroma-key green (#00FF00) background (ZERO green tints on projectiles). NO grid lines, NO borders, NO text, generous padding around each projectile. Crisp black ink outlines, high contrast readable at 24px–48px:
- Row 1 Col 1: Glowing ivory-gold & pale-cyan flying spirit sword projectile flying right with crisp short ink trail.
- Row 1 Col 2: Jagged crackling ice-blue & white lightning spear bolt flying right.
- Row 1 Col 3: Sharp glowing violet-amethyst venom needle dart flying right.
- Row 2 Col 1: Blazing antique-gold & star-blue four-pointed celestial star shard flying right.
- Row 2 Col 2: Glowing vermilion-red feathered demon spirit arrow flying right with fiery fletching.
- Row 2 Col 3: Bright glowing turquoise-white spirit orb projectile (keep cyan-blue, NO pure green) with ink-ring tail.
- Row 3 Col 1: Corrosive dark-violet & magenta glowing venom globule flying right.
- Row 3 Col 2: Fierce blazing molten crimson-orange boss fireball comet flying right with ink ember tail.
- Row 3 Col 3: Crisp luminous ivory-white & ice-blue curved crescent Qi-blade wave flying right.
```

### 合图 C：`2×2` 命中 / 自爆 / 雷击 / 破定爆发特效包（1 张出 4 个 → `public/art/vfx/impacts/`）
```text
Generate a 1:1 square (1024x1024) 2x2 VFX sprite atlas containing 4 distinct radial 2D game impact/explosion burst effects centered in each quadrant, isolated on 100% pure flat solid chroma-key green (#00FF00) background. NO grid lines, NO borders, NO text, generous empty margins so bursts never touch edges. Bold dark Chinese ink-wash splash style with bright glowing center:
- Top-Left: Crisp black-and-ivory Chinese ink-splatter hit burst with bright pale-gold spark center (universal melee hit).
- Top-Right: Violent molten crimson-orange & white-hot magma detonation starburst with flying ember shards (bomber spider / fire blast).
- Bottom-Left: Sharp crackling electric ice-blue & white radial thunderbolt shatter burst (lightning strike).
- Bottom-Right: Radiant antique-gold shattered seal ring exploding outward with luminous shards (poise-break / stun burst).
```

### 合图 D：`2×2` 地面持续法阵与传送涡阵包（1 张出 4 个 → `public/art/vfx/zones/`）
```text
Generate a 1:1 square (1024x1024) 2x2 VFX sprite atlas containing 4 distinct TOP-DOWN circular magical ground sigil / vortex decals, cleanly centered in each quadrant, isolated on 100% pure flat solid chroma-key magenta (#FF00FF) background. NO grid lines, NO borders, NO text, generous margins. High-contrast glowing dark Chinese ink-wash calligraphy rings readable on dark teal canvas:
- Top-Left: Swirling dark-charcoal & vermilion-gold demonic ink portal vortex ring (enemy spawn portal).
- Top-Right: Crisp luminous jade-emerald lotus healing formation ring with delicate glowing rune circle (Chen Yi Karma Tree / spring aura).
- Bottom-Left: Deep swirling antique-gold celestial Go-board & constellation ring decal (Star Constellation / Dongfang buff zone).
- Bottom-Right: Spiraling razor-sharp emerald-cyan wind cyclone eye rings with calligraphic gale arcs (Wu Yong tornado zone).
```
*(提示：幽魂魔尊的暗紫黑洞涡阵可单独用 `#00FF00` 绿幕生成 1 张 `vfx/zones/black_hole_swirl.webp`，避免与品红幕布撞色。)*

### 合图 E：`3×2` 主角 5 把独立悬空灵器 + 天然灵泉眼（1 张出 6 个 → `public/art/weapons/` & `props/`）
```text
Generate a 3:2 landscape (1152x768) 3x2 asset atlas containing 6 cleanly separated dark Chinese ink-wash xianxia items, isolated on 100% pure flat solid chroma-key magenta (#FF00FF) background. NO grid lines, NO borders, NO text, generous padding, bold 3px black ink outlines:
- Top-Left: Slender glowing mint-jade spirit flying sword pointing horizontally right (→).
- Top-Center: Heavy black-iron & ember-gold runed broadsaber pointing horizontally right (→).
- Top-Right: Crackling ice-blue lightning spirit pearl encircled by tiny gold rings.
- Bottom-Left: Ornate dark-ink & antique-gold poison-gu gourd glowing with bright emerald seal rune.
- Bottom-Center: Intricate antique-gold circular celestial star astrolabe disc with glowing cyan star core.
- Bottom-Right: Top-down circular ancient jade spirit spring pool glowing calm turquoise-mint with subtle stone rim (for battlefield blue-shield spring).
```

### 合图 F：`3×2` 星道养成专属道具图标包（1 张出 6 个 → `public/art/icons/star/`）
```text
Generate a 3:2 landscape (1152x768) 3x2 game item icon atlas containing 6 crisp dark Chinese ink-wash xianxia cultivation icons, isolated on 100% pure flat solid chroma-key green (#00FF00) background. NO grid lines, NO borders, NO text, bold ink outline & luminous jewel highlights readable at 48px:
- Top-Left: Star-Calling Talisman (dark-indigo paper talisman glowing with golden starlight calligraphy).
- Top-Center: Rank-9 Venerable Star Edict (ornate crimson-and-gold imperial jade command token radiating golden flame).
- Top-Right: Primeval Essence Stone (faceted luminous pale-gold & cyan crystalline immortal spirit stone).
- Bottom-Left: Natal Immortal Gu Embryo (mystical glowing violet-gold cicada-shaped crystal cocoon artifact).
- Bottom-Center: Nine-Aperture Seal (glowing antique-gold octagonal heavenly aperture stamp engraved with star dots).
- Bottom-Right: Ancient Star-Engraving Sand (small dark-ink porcelain bowl brimming with glittering iridescent violet-gold stardust).
```

### 合图 G：`3×2` 五大阵营纹章 + 聚宝匣（1 张出 6 个 → `public/art/icons/factions/`）
```text
Generate a 3:2 landscape (1152x768) 3x2 game emblem atlas containing 6 crisp dark Chinese ink-wash xianxia icons, isolated on 100% pure flat solid chroma-key green (#00FF00) background. NO grid lines, NO borders, NO text, iconic high-contrast silhouette readable at 40px:
- Top-Left: Heavenly Court Emblem (antique-gold imperial dragon-cloud crest inside circular dark ink seal).
- Top-Center: Shadow Sect Emblem (razor-sharp violet-silver sword & dark crescent crest inside circular ink seal).
- Top-Right: Five Regions Warlord Emblem (crossed bronze-gold battle halberds & mountain crest inside ink seal).
- Bottom-Left: Rogue Immortal Emblem (flowing pale-cyan Taiji cloud & star feather crest inside ink seal).
- Bottom-Center: Rank-9 Venerable Crown Emblem (blazing crimson-gold nine-pointed sun-lotus crown crest).
- Bottom-Right: Overflowing Immortal Treasure Coffer (ornate dark-iron & gold Chinese treasure chest lid cracked open overflowing with glowing gold spirit stones and starlight).
```

### 附：3 张星道「请星」卡池主视觉横幅（`768×280` 暗黑水墨氛围底，无需抠图）
1. **`public/art/star/pool_standard.webp`（万界请星常驻池）**：
   `768x280 wide dark Chinese ink-wash xianxia banner: grand ancient starlight gateway opening amid dark charcoal ink clouds and deep-navy cosmos, glowing antique-gold celestial rings and drifting jade-blue star motes, calm majestic atmosphere, left side darker (#0a121b) for UI text legibility, no characters, no text, no watermark.`
2. **`public/art/star/pool_factions.webp`（五域奇才轮换池）**：
   `768x280 wide dark Chinese ink-wash xianxia banner: dramatic collision of five elemental ink currents—golden dragon qi, emerald gale, frost shards, amber mountain rock, and violet sword lightning—converging over dark xuan-paper mountain peaks, left side darker for UI text legibility, no characters, no text, no watermark.`
3. **`public/art/star/pool_venerable.webp`（九转尊者星陨池）**：
   `768x280 wide dark Chinese ink-wash xianxia banner: apocalyptic imperial crimson-gold and abyssal-violet meteor shower raining down around a colossal burning golden time-lotus and starry Go constellation over a dark void, supreme Rank-9 venerable majesty, left side darker for UI text legibility, no characters, no text, no watermark.`

---

## 五、一键裁切、去溢色与脚底对齐命令（配套脚本已就绪！）

本仓库脚本 [align_sprite_sheet.py](file:///Users/wangrundong/work/游戏时间/scripts/sprites/align_sprite_sheet.py) 现已支持 **2×2 动作表对齐**、**目录批量处理（`--batch`）** 和 **多素材合图一键切分（`--split-names`）**：

```bash
# 1. 单个 2×2 动作小人（绿幕或品红幕自动/显式指定，输出 512x512 脚底锁定 y=92%）
python3 scripts/sprites/align_sprite_sheet.py raw_long_gong.jpg public/art/guardians/sprites/long_gong.webp --grid 2x2 --cell 256 --chroma green

# 2. 整目录批量处理 2×2 动作小人（自动采样每张图幕布色，同名导出 .webp）
python3 scripts/sprites/align_sprite_sheet.py raw_guardians_2x2/ public/art/guardians/sprites/ --batch --grid 2x2 --cell 256 --chroma auto

# 3. 切分「合图 A：2x2 水墨斩击弧光」→ 自动生成 4 张独立透明 WebP
python3 scripts/sprites/align_sprite_sheet.py raw_slashes.jpg public/art/vfx/slashes/ --grid 2x2 --cell 256 --chroma magenta --anchor center --split-names sword_jade,blade_gold,ice_cyan,claw_jade

# 4. 切分「合图 B：3x3 弹幕投射物」→ 自动生成 9 张独立透明 WebP
python3 scripts/sprites/align_sprite_sheet.py raw_projectiles.jpg public/art/vfx/projectiles/ --grid 3x3 --cell 128 --chroma green --anchor center --split-names flying_sword,thunder_lance,gu_needle,star_bolt,archer_arrow,shaman_orb,venom_glob,boss_fireball,qi_crescent

# 5. 切分「合图 C：2x2 爆发特效」→ 自动生成 4 张独立透明 WebP
python3 scripts/sprites/align_sprite_sheet.py raw_impacts.jpg public/art/vfx/impacts/ --grid 2x2 --cell 256 --chroma green --anchor center --split-names ink_burst,bomber_blast,thunder_crack,frost_shatter

# 6. 切分「合图 D：2x2 地面法阵」→ 自动生成 4 张独立透明 WebP
python3 scripts/sprites/align_sprite_sheet.py raw_zones.jpg public/art/vfx/zones/ --grid 2x2 --cell 256 --chroma magenta --anchor center --split-names spawn_vortex,heal_lotus_ring,star_chess_ring,tornado_eye

# 7. 切分「合图 E：3x2 主角 5 灵器 + 灵泉眼」→ 自动生成 6 张独立透明 WebP
python3 scripts/sprites/align_sprite_sheet.py raw_weapons.jpg public/art/weapons/ --grid 3x2 --cell 128 --chroma magenta --anchor center --split-names sword,blade,thunder,gu,star,spirit_spring

# 8. 切分「合图 F / G：星道道具 & 阵营徽章」→ 各自动生成 6 张独立透明 WebP
python3 scripts/sprites/align_sprite_sheet.py raw_star_icons.jpg public/art/icons/star/ --grid 3x2 --cell 128 --chroma green --anchor center --split-names star_talisman,venerable_edict,essence_stone,natal_gu_core,aperture_seal,star_engrave_sand
python3 scripts/sprites/align_sprite_sheet.py raw_faction_icons.jpg public/art/icons/factions/ --grid 3x2 --cell 128 --chroma green --anchor center --split-names heavenly_court,shadow_sect,five_regions,rogue_immortal,venerable,coffer_full

# 9. 一键生成深青宣纸底色 QA 质检拼版图
python3 scripts/sprites/align_sprite_sheet.py --contact-sheet qa_check.png public/art/guardians/sprites/*.webp
```
