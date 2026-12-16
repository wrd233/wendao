# 从信笺到戏台 · 图证索引

图均为生产预览的 Chromium 页面直出 JPEG（CSS 像素，质量 90），未拼贴、调色或重排文字。手机在 Chromium 中以 390×844、DPR 2、触屏方式运行；桌面为 1280×800、DPR 1。额外横竖图为同一触屏会话转屏后的 844×390、320×568。演员设计稿见[角色选角页](portrait-casting.jpg)，不是游玩截图。

**先看这四组**：起心签的孤字、船浮在空中、手机里被裁的头顶、转横屏后遮去两张脸的选项。每组前后是相同动作与相同剧本，不用原版无剧场的画面充作一轮精修。

|场次与动作|首轮|二轮|
|---|---|---|
|山门初雪 · 空卷|[手机](round1/phone-opening-snow.jpg) / [桌面](round1/desktop-opening-snow.jpg)|[手机](final/phone-opening-snow.jpg) / [桌面](final/desktop-opening-snow.jpg)|
|守卷人问初衷 · 三签|[手机](round1/phone-opening-intent.jpg) / [桌面](round1/desktop-opening-intent.jpg)|[手机](final/phone-opening-intent.jpg) / [桌面](final/desktop-opening-intent.jpg)|
|夜渡 · 斗笠客接话|[手机](round1/phone-opening-night.jpg) / [桌面](round1/desktop-opening-night.jpg)|[手机](final/phone-opening-night.jpg) / [桌面](final/desktop-opening-night.jpg)|
|夜渡 · 柳听潮回答|[手机](round1/phone-opening-boat-answer.jpg) / [桌面](round1/desktop-opening-boat-answer.jpg)|[手机](final/phone-opening-boat-answer.jpg) / [桌面](final/desktop-opening-boat-answer.jpg)|
|十张船票 · 一签可答、两签有待|[手机](round1/phone-opening-choices.jpg) / [桌面](round1/desktop-opening-choices.jpg)|[手机](final/phone-opening-choices.jpg) / [桌面](final/desktop-opening-choices.jpg)|
|票背 · 跳至抉择|[手机](round1/phone-opening-paper-choices.jpg) / [桌面](round1/desktop-opening-paper-choices.jpg)|[手机](final/phone-opening-paper-choices.jpg) / [桌面](final/desktop-opening-paper-choices.jpg)|
|松炉 · 采药翁借火|[手机](round1/phone-gallery-pine-furnace.jpg) / [桌面](round1/desktop-gallery-pine-furnace.jpg)|[手机](final/phone-gallery-pine-furnace.jpg) / [桌面](final/desktop-gallery-pine-furnace.jpg)|
|清玄上山|[手机](round1/phone-pupil-guest.jpg) / [桌面](round1/desktop-pupil-guest.jpg)|[手机](final/phone-pupil-guest.jpg) / [桌面](final/desktop-pupil-guest.jpg)|
|客卷 · 72 字长拍|[横屏](supplement/phone-margins-landscape.jpg) / [窄屏](supplement/phone-margins-narrow.jpg)|[横屏](final/phone-margins-landscape.jpg) / [窄屏](final/phone-margins-narrow.jpg)|
|客卷 · 两枚抉择签|[横屏](supplement/phone-margins-landscape-choice.jpg) / [窄屏](supplement/phone-margins-narrow-choice.jpg)|[横屏](final/phone-margins-landscape-choice.jpg) / [窄屏](final/phone-margins-narrow-choice.jpg)|

## 另外两种比较

- 同一基点的旧版：[直接入山](base/phone-opening-mountain.jpg)、[长生录](base/desktop-opening-book.jpg)、[夜渡旧债](base/phone-opening-night.jpg)、[旧来书](base/desktop-legacy-letter.jpg)、[拜师](base/phone-pupil-guest.jpg)。原版没有序章。
- 终版走一遍：[守卷人](final/phone-opening-keeper.jpg) → [旅人](final/desktop-opening-traveler.jpg) → [卷首题记](final/phone-opening-book.jpg) → [夜渡回看](final/phone-opening-history.jpg) → [茶局](final/desktop-opening-ending.jpg) → [山河纪](final/phone-opening-lands.jpg)。
- [隔世一灯](final/phone-gallery-second-lamp.jpg) · [亲传来信](final/desktop-pupil-letter.jpg) · [外来 v1](final/phone-legacy-letter.jpg) · [旧藏 v2](final/phone-old-v2-letter.jpg)。
- 另有[亲传跨世](../pupils/README.md)补验。场景实测方式、基点合成档来路与完整复跑命令见 [QA.md](../QA.md)。

## 机器记录

[基点](base/report.json) · [首轮](round1/report.json) · [首轮补测](supplement/report.json) · [终版](final/report.json) · [主验收图与记录校验清单](SHA256SUMS)。

各轮的 `distribution.sha256` 指向该轮**生产包内**相对路径，便于区分代码版本；同一程序跑出的首轮主线与横屏补测使用相同摘要。报告中的 `archived: true` 表示本目录实际交付的图片，其他保留拍摄记录与原始摘要。立绘总览、其他专项试验不计入本目录主验收数。
