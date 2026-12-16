# 一叶舟能否让人安心松手

2026-12-17 · 旧版 → 首轮生产候选 → 二轮生产复验。桌面 1280×800、触屏模拟 390×844 均走完整个首世与九雷；另做短屏专项。图中只有合成角色。数值与复跑入口见 [渡口验收](REBIRTH_FLOW_AUDIT.md)。

## 第一眼，玩家在怕什么

旧台中央是一枚漂亮的玉佩，但几个去向和「兵解重修」平铺在它下面。最想知道的是“刚练好的剑怎么办”，旧台先让我认识了一串名词。把术语挪到下层只是第一步。真正有用的是能先看本世、亲手试装一件、看清不会带走的另一件，再决定要不要离岸。

| 旧版 → 终版 | 桌面 | 触屏模拟 |
| --- | --- | --- |
| 同一份首世元婴档 | [旧](screens/before/desktop-first.jpg) / [新](screens/after/desktop-first.jpg) | [旧](screens/before/phone-first.jpg) / [新](screens/after/phone-first.jpg) |
| 托付，不是直接重开 | [旧](screens/before/desktop-farewell.jpg) / [新](screens/after/desktop-destinations.jpg) | [旧](screens/before/phone-farewell.jpg) / [新](screens/after/phone-destinations.jpg) |
| 初入新世，同组三签 | [旧](screens/before/desktop-destiny.jpg) / [新](screens/after/desktop-destiny.jpg) | [旧](screens/before/phone-destiny.jpg) / [新](screens/after/phone-destiny.jpg) |
| 九霄落雷，观察已经变成操作 | [旧](screens/before/desktop-trial.jpg) / [新](screens/after/desktop-trial.jpg) | [旧](screens/before/phone-trial.jpg) / [新](screens/after/phone-trial.jpg) |

## 第一稿已经能玩，为什么还要改

1. **试完星核，旁白还在叫我再装一次。** [首稿](screens/round1/phone-guide-2.jpg)按钮已经是「取出星核」，底下注释还说「试把一枚星核从尘世带走」。头顶也能看见第二串「轮回问津」。[终稿](screens/after/phone-guide-2.jpg)随试选替换成星核占一格、道果不占位，压暗背后的标题。四步可回头重选，重开回到第一步。
2. **只写“1 件陈设”，不像将要离开住过的家。** [初稿](screens/round1/desktop-destinations.jpg)把天机铜权拆在两行，洞府只有数量。现在[三处托付](screens/after/desktop-destinations.jpg)点出茶席、折云霜锋与收剑人，把「前世道忆」的 36 枚花费放在能看到的地方。390 宽不是把三列硬挤成三张小卡，三段顺读、末尾才听送行。
3. **最后一个“继续”，不应成为第一个“确认”。** [第一稿](screens/round1/phone-confirm.jpg)收在一枚孤立的确认键上。继续看戏的手指还没离开，后果已经变了。改为[重看托付和确认并列](screens/after/phone-confirm.jpg)，默认焦点在前者；每条正式完整及跳过路径都检查了焦点。清玄到最后才说「那……您倒松一松手。」先把人放在画面里，不必用一段劝告解释舍不得。[桌面](screens/after/desktop-sleeve.jpg) · [触屏](screens/after/phone-sleeve.jpg)
4. **有按钮不等于第一眼能找到它。** 主尺寸第一轮未发生整页裁切，不能把更小窗口的问题写成 390 宽的故障。另测 [320×568 星签](screens/round1/320-signs.jpg)原本内纸 588 高、可用 505；844×390 为 393/322。重排后分别是 [505/505](screens/after/320-signs.jpg) 与 322/322，两端首屏中心命中均由 3/6 提到 6/6。[短横问津](screens/round1/844-guide2.jpg)四步只有 1 步完整亮框、无一整条提示可见；[改后](screens/after/844-guide2.jpg)两项均 4/4。390 宽则重点修复效果数字与数值被拆开的读法。[对比](screens/round1/phone-destiny.jpg) → [成稿](screens/after/phone-destiny.jpg)
5. **钦定页第一眼像要我多付一次。** 三签中原本能直接选的命格，不应和额外指定同价。终稿把原三枚标成「择此签 · 不费道果」，另选才扣 15。预复测时又抓到释义词只有 27×18；点击区域虽未被遮挡，触屏仍容易误点。改回完整的原数值纯文本，不在句子中插入三个小入口。
6. **第五雷按下法则，第六雷键盘就失灵。** 纯点击与触屏原本都能渡过。桌面改用键盘 1 后，点击过的按钮已禁用，焦点转向页面，下一道神识没有接到。[实际失败](screens/round1/desktop-keyboard-failed.jpg)不是把血量设低拍出来的。修正开启中的窗口对失焦的处理，保留输入框、组合键和其他弹窗的边界；再按原路线逐雷核对，四档动效均能接住第六道雷。手机另抓第三雷余光，最初雷弧[穿过「照心劫」三字](screens/round1/phone-bolt.jpg)，后将弧线[挪开左上读字区](screens/after/phone-bolt.jpg)。这对为单独配对拍摄，不与主流程的第四雷失血帧混记。
7. **冷启已轻，停一会儿却又多下一份。** 首稿冷启动降 265 B，空闲预取多出一个 479 B 共用羽翎图标块，全盘反而增 5 B。问津入口改用本地画出的折舟，复核不只看入口大小，还等候空闲预取。详情与原始数值见验收表。

## 没有粉饰的地方

- 首测神识“多了”是核验方法的问题：世界照常产出，不能拿两帧神识直接相减。现在先按档中实际经过的秒数重算自然恢复，再查守护实耗；每次神识恰扣 48，法宝、法则各走自己的次数。约定未放宽。
- 原山门全局「存档与设置」仍是 36×36 的旧入口，此次没有越界改它。44×44 的检查针对渡口与相关弹层，不拿它代表全站。
- 图集不证明动作的先后。翻签先后、护法扣数、原地读档、按键和残影宽度另有运行记录。未作真人阅读速度测试，问津「约 60 秒」是节奏参考，不是强制倒计时。
