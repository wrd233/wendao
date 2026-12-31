# C5｜一眼认题：八枚阵印，一颗响应钉

[机读词典](c5-audiovisual-lexicon.json) 的八行按 `examId → windowId` 联 [C3 时窗](c3-interactive-windows.json) 和 [C4 关位](c4-48-exams-and-fixes.json)。给 Wave 3：**开场告诉玩家“这一关看什么”，开窗告诉他“现在动什么”，盖印只说“刚才真正发生了什么”。** 配置是 V15 提案，非已挂载 UI 或真人可读率。

| 题 | 开场印 / 该看哪里 | 前摇 → 可响应区间¹ | 钉上动词 / 命中才给的回执 | 开窗一声 |
|---|---|---|---|---|
| Q1 密群 | 百川合；三股水脉进一口 | 72 → [72,192) | 合击 / 合中三敌 | 低砾聚声 |
| Q2 后排 | 断远弦；斜线越过前垛指后垛 | 80 → [80,176) | 切后列 / 远诀已断 | 斜切轻磬 |
| Q3 重盾 | 破甲门；厚盾中间一条缝 | 84 → [84,192) | 击缝 / 空门已开 | 钝石薄裂 |
| Q4 突袭 | 却影锋；锁线定住，两侧留门 | 72 → [72,168) | 截影 / 突袭已断 | 擦锋戛止 |
| Q5 孤王 | 候两相；背对的两弯月只亮当相一侧 | 96 → [96,240) | 贴隙 / 本相已中 | 有腹短磬 |
| Q6 部件 | 拆法柱；斜凿只落在指定一柱 | 72 → [72,168) | 拆柱截法 / 此处已拆 | 凿石双材 |
| Q7 续命 | 断灯芯；认芯接到的施法源 | 64 → [64,148) | 断灯 / 灯诀已止 | 细灯落盏 |
| Q8 弹幕 | 还珠入核；看懂来珠与折回的菱核 | 60 → [60,132) | 截珠返核 / 还珠触核 | 一击玉棱 |

¹ 单位 120Hz 逻辑刻，0 是**此次威胁**的起点，不是进场时间。开场小印另走遭遇 [0,120)，无声、无全屏遮罩；首个可执行威胁从进场第 120 刻或更晚开始；UI 不因导览重播或迟帧把真实读条往后挪。单个开窗结束才收圈，不延到下一个 rAF 算有效输入。

## 画法与在场信息

- **拿得到几何才能画。** 每个 `opening.primitives` 列的是 64×64 局部 `Path2D(d)` 和线宽；两笔合绘，印章配常规中文字体回退。暗纸 `#092023`，主线用鎏金 `#F1CA83`、青玉 `#93FFDF`、朱砂 `#FF957B`、幽紫 `#D4A5E5`；字用 `#FFF9DE`。以不透明底计算，最低对比约 7.92:1；不能假设叠在发光爆炸上也有此值。开场 0/18/96/120 刻的 alpha 与 scale 写在 JSON。场上用当前相位和实体投影，HUD 印、字与倒数不旋转。
- **不靠红绿认时机。** 预告虚线、空菱、倒数弧渐满；可响应时双实线留口、实齿与动词，弧从满到空；结果用勾印或断横，停弧 36 刻。每题开口形状可辨，图标用几何矢量，不依赖字符字体。减动时开场即静印，不摇、不缩放、不飞粒；弧改三根固定短划减为二、一，字仍在。静音、灰度、单指仍保留同一信息。
- **不同坐标不可混用。** towerInk 宽场半径范围是 `±15.6, ±9.6` 世界单位；经典场 `±9.15, ±5.20`。800×480 是景别设计面，竖屏为 480×800；接 `view.projection(portrait,cam)` 的 `px/py` 及当帧 layout，不将宽场硬乘成满画布，不用旧 `bossHazards` 的半径/秒数做实战判定。390×844 下复用 C3 的 **48×48 CSS px** 响应钉：单击或桌面 KeyT 发同一命令，圈本身不接指针。DPR 不改变热区或碰撞；键盘焦点见同一动词。
- **保留原有危险优先权。** 活塔 `src/components/towerInk/clock.ts::DRAW_CAPS/PaintBudget` 对应 112 剑体 / 40 特效 / 32 标签 / 96 墨粒，和 `CombatEngine.ts` 四常量一致。C5 每帧最多加 0/2/1/0，必须在扣额成功后绘制；不抢既有预警、来弹。满额时省装饰，原有响应钉保留对象、动作、状态和截止提示。窄屏已有粒子帽 32，减动为 0；LeanInk 还可再低。不开第二粒子池。多根同帧时，功能描边、响应钉、动作字和提示音绑定 C3 的同一已锁定目标，不得各选最近的怪；仅非交互装饰可依截止、castUID、partUID 排序。
- **盖章不是点击回执。** 用 attempt、phase、cast、原根、部件关联权威后件；按钮按下、特效播完、到时、单个弹体消失都不是命中证据。Q4 只认真身：打中可断的活施法者并取消同一冲袭才盖章，影子不能受击或造根；普通侧闪可以安全过，不算反断。Q6 拆掉一柱只给该柱结果，显示“已拆 x/y”；王身免断不亮全断。Q8 真接珠后只显示在途，实际碰核才盖勾；仅到 closeTick 不得把在途写成失败。换波、死目标、撤招或缺观测时静默收圈，不伪造错过。Auto 达到同一结果显示同一回执，不给 Manual 专享分。UI 无权改根票、发奖、回能或写存档。

## 接音与验收

真实入口是 `src/audio/inkSynth.ts::inkSynth.playInk(name, interval, notes)`，返回 void；**本表没有新增八个同名方法**。每题三份非旋律性短音：预告轻刷、开窗本题金石质感、真实命中单次回响；错过/撤招/开场都不添声。tuple 为 `[tone,fromHz,toHz,seconds,peak,delaySec?]`，`interval` 也是秒。`voices.ts::oldInk` 把稳频 triangle / sine 分别投石、玉共振，brush 投带限气音；不是开三角振荡器持续鸣响。用 `acoustics.ts::Score.render` 现有模态衰减，首缘最多 2.5ms、尾缘最多 22ms 的 smoothstep。各声不超过两成分、峰值参数和 ≤0.045，无处夺取主音量；不把数值当听力安全或实机感知结论。

`BattleScore.listen` 当前按完成的逻辑刻观察；拟增适配器只读 C3 相位/后件，不从 rAF 粒子反推动作。**每个逻辑刻且每个呈现帧最多一声**，合并优先：开窗 > 实证命中 > 预告；同刻再按最近截止和施法 ID 稳排。再设全局 12 刻、同 name 至少 0.12 秒。同因果同质旧命中与新音择一，不改独立威胁的警示。丢掉的声不排队补响；暂停、隐藏、未获可信手势或 effects=0 一律无声。恢复时从当前阶段继续，不因静音时未听到补播。旧 `soundscape.play` 只能按 name 限流，不负责跨名同刻择一。`InkRenderer.ts::drawHazard/drawHazardLabel` 与 `bossHazards.ts::BOSS_SKILLS` 供形状参考；本次未接入或修改这些代码。

**实测边界。** 以下在基线 Node 24.24.0 直接调用既有干声合成，不开设备、不保存音频。8 题 × 3 状态 × 2 采样率 × 3 种子=144 个 PCM，均非空、首尾零、干峰最大 0.0359010（满幅=1）。这是单声部干声测试；双端截图、真人灰度辨题、功放后的响度/延迟、实机满载与远端生产接入待 Wave 3，不冒称通过。

```sh
# 仓库根目录，Node 24；只给已有 TS 相对导入补后缀。
node --input-type=module - <<'JS'
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { registerHooks } from 'node:module';
registerHooks({resolve(s,c,next){return next(s==='./acoustics' && c.parentURL?.endsWith('/src/audio/voices.ts')?'./acoustics.ts':s,c)}});
const {cueScore}=await import('./src/audio/voices.ts');
const {cues}=JSON.parse(fs.readFileSync('docs/design/v15-combat/c5-audiovisual-lexicon.json'));
let n=0,max=0; const names=new Set();
for(const c of cues) for(const phase of ['telegraph','open','accepted']){
 const a=c.audio[phase]; assert(!names.has(a.name)); names.add(a.name);
 for(const rate of [44100,48000]) for(const seed of [17,42,73]){
  const x=cueScore({kind:'ink',name:a.name,interval:a.intervalSeconds,notes:a.notes}).render(rate,seed);
  const peak=x.reduce((m,v)=>Math.max(m,Math.abs(v)),0); assert(x.length && peak>0 && peak<.1 && x[0]===0 && x.at(-1)===0);
  max=Math.max(max,peak); n++;
 }}
assert.equal(n,144); console.log(n,names.size,max.toFixed(7));
JS
```
