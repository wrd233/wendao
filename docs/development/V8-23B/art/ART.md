# 器物视觉交接（不由图认定物权）

## 总控可直接接

在装备、收藏或择宝面板已打开后按需导入，不从程序入口、存档、通用素材表或首屏预取。图册不接触随机、账户、背包、资格或战斗。正式前端仍无新控件。

~~~ts
const { getOriginalPlate, getLifetimeItemPlate, loadLifetimePlate } =
  await import('../../data/natalCraft/lifetimeArt');
const real = getOriginalPlate(row, 24); // 正式器物列表里的一件 Original23
const card = getLifetimeItemPlate({kind:'relic',id:'relic_shennian_mask'}, 48);
const url = await loadLifetimePlate(real);
if (url && real) {
  image.src = url;
  image.alt = [real.fullName, real.personalName, real.originalId].filter(Boolean).join(' · ');
}
~~~

getLifetimeItemPlate(ref,px) 走 569 行真实目录、实售或待择匣；目录不宣称已获得，不给候选生成先天。getOriginalPlate(original,px) 逐个读真实 id/species/form/phase/innate/name，不从器种、题名、境界或渡劫次数猜物权。只有该形制本体显示已确认先天；幻影、复刻、改形不复用真品罕见外观；未单绘的非竹先天返回 innate、unresolvedAppearance:true，无假图。

返回 fullName（可访问器种全名）、personalName、originalId、nativeSlot、visualClass、glyph、rareMark、kindQualifier、nameRequired、shortNameNeeded、minRecommendedPx；glyph 是允许的逻辑图键，不从用户文字拼路径。小于 48px、同型原物、未开匣或类别图同显名称；种子若目录名称未自带“种子”，前端依 kindQualifier 标注种/药。出售、熔解、改契等不可逆操作至少显示完整名和点名的原物标识；读屏标签不要和同一按钮正文重复。资源累计字段不是货币。措辞、短名与朗读句留总控。loadLifetimePlate 只取一张外链 SVG 地址，不预取邻项。不可信 ID 或无效像素返回 null。普通目录查询不写档。

## 原图、真实误判与保留策略

- CuratedPickModal.tsx 为法宝调用 relicGlyph；InkGlyph.tsx 按流派兜底，神傀面属剑系就画成剑，而雷甲与火衣取通用符。旧 21B 原物肖像本身有脸、肩甲和袖口。前端应对这三个真实 ID 调用本入口。图标不等于已领或可穿。紫霄雷甲/火浣霞衣是法衣（armor），神傀面是佩饰（ornament），不是主兵或头部槽。筑基三件均锁实位，金丹可穿甲和霞衣仍不可戴面，元婴三件解位；由 previewLoadout 等正式接口给资格。基点 loadoutPreview.test.ts 的三件三境真实领取/穿戴回归保留。
- 本轮只刻 22 对光学源件（44 个文件）：三宝、3 籽 1 药、太虚破境丹母方及 8 个真实品级/改方组合、青竹同形 5 种已证先天（含普通）、独立长春留样。其余走原解析及旧真名，不改冻结 ID、旧画或普通抽取。stout/swift/storm-knot/twin 是先天，不等于雷炼，不是第二把剑。双生竹节小像是一把剑两处节环；仅正确青竹本体返回 rareMark: twin-node。原物名与编号不能省略；四态度劫图不作达成凭证。
- 16/24px 用微刻；32 到 96px 用常规版。三件原反馈法宝在 48+ **回用既有精细原肖像**，不把更平的小图无限放大；32 用简化过渡，48/96 单测会落到旧真图。loadMatureBambooStudy(16…192) 只在明确选择候选形态时才可看，不从 9 道经历推断长春、深炼或占满机会。
- 蚀骨藤种的一卷反钩、冥莲的斜开壳、沿梗而列的蕨孢；赤芝画有层次的菌托，不拿兰花苞改色。破境丹用破纹棱面，聚气丹留温润圆形。改方与品质仍是同一母方，不承诺极小像素内辨出暖玉/清露。16px 必附名；器物推荐不低于 32px，资源不低于 24px，大图细缝用 192px 或以上详情。
- 素竹、九劫无雷、只取一雷、深炼雷枝、竹镜五份确从 22B 原包找回，原包 SHA-256 为 f468751024681730aef762d2c4fab2c88a015aff0e9c791f8baf96de5b38b27e，不是伪称新画或声称已审定。新增长春、竹镜回澜各两轮透明 PNG；同角度与原件麻缠、裂口、旧修。原画 ZIP 独立包含五原件、新初稿/复修、历史未选样、深浅底与局部拼版、每件 SHA、透明边缘与真实 Chromium 审看截图。16px 时不辨每道焦痕。主创可逐件不采用。

## 真实 Chromium 图路复验

桌面 1280×800 (DPR 1)，手机 390×844 (DPR 2、真实触摸事件模拟，不是物理手机)。每端每轮用鼠标/触摸在隔离 Vite 生产审图消费者里切暗底、低亮、去色，选三组题材，记录请求、错误、时序、CSS 实际盒宽、SVG 解码及 alpha，对 **全部 460** 个旧 SVG 做检测，不仅是截图。每轮另从真实 569 行 × 5 尺寸实际解析；旧、新 API 的显式调用区别于正式 UI 的引用。终稿 source-to-callers.csv 逐图给 SHA、字节、消费者、尺寸及未选原因。旧六个研究小像不计为物品，商店商品不计为第二件原物。几何重叠不是玩家辨认率。

| 固定 16px 两图轮廓交并比，越小仅表示外轮廓越不同 | 基点 | 终稿 |
| --- | ---: | ---: |
| 冥莲种 / 蚀骨藤种 | .84848 | .41905 |
| 冥莲种 / 星露蕨种 | .84783 | .31915 |
| 虚空兰 / 雷纹赤芝 | .71134 | .49565 |
| 聚气丹 / 太虚破境丹 | .93204 | .79630 |
| 紫霄雷甲 / 青冥剑衣 | .79808 | .71930 |

终轮旧源 460 个中 420 个进当前目录或商品、14 个仅显式类目/研究调用，26 个被本次有针对性的替换覆盖但旧读取器仍可访问。新增 44 个源中 32 个进目录、12 个仅指名原物或候选，无未用新源。五组相同 URL 的去重别名在映射摘要披露，不能把浏览器一次下载算作五份独立作品。

基点每端 460×5=2,300 光栅样本；首轮 502×5=2,510；修后每端 504×5=2,520（旧 2,300、新 220），暗底/低亮/去色各算可见像素。首轮问题与修正：

1. 面具两端的结绳在 16px 侵到两侧外缘（两像素），低亮的眼留白也过细。终稿面部缩至九成、保留双眼透孔，阈值下全部 504×5 零触边。三件精细原画在 96px 更好，48+ 保留旧原肖像。
2. 首轮桌面 flex 收缩到 15.31/…/91.89px，手机最右只显示 55.67×60，不冒称它为 96px 实拍。终稿禁止缩放，手机把 96 放独立一行；两端 getBoundingClientRect 现在正好五种规定尺寸。保留第一轮和修后实拍。
3. 初版用原先的通用青竹，普通与双生像两套不同时间画的剑。终稿给五种已证先天同角度同柄的微刻。未确定特征不冒认。原画的长春叶与回澜镜分别提高叶背/反折水纹的明暗，保留弱初稿对照。

打开空审台 0 张 SVG，载入代码 0，查元数据 0，只拿单件 URL 0；设置图片源才解码。只把本项叠在固定树上隔离生产构建，冷首屏 HTML、同步 JS+CSS 的原始/gzip/Brotli 均 **增加 0 字节**；无产品首屏图路。完整分支以总控冷网对照为准。未改掉率、前端文案、入口或站点。

~~~bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
node docs/development/V8-23B/art/verify.mjs
# 应失败：只在内存中向真实面具微刻源插入外部位图，走同一个 SVG 规则检查器
node docs/development/V8-23B/art/verify.mjs --negative
npx --no-install vitest run src/data/natalCraft/lifetimeArt/plates.test.ts src/data/natalCraft/art.test.ts src/engine/loadoutPreview.test.ts
# Python Playwright、Chromium、Node 24、已 npm ci 的 checkout；全部输出须在仓外
export CHROME=/absolute/path/to/chromium
python3 docs/development/V8-23B/art/audit.py /absolute/fixed-base /tmp/23-opt-base baseline
python3 docs/development/V8-23B/art/audit.py "$PWD" /tmp/23-opt-final candidate
python3 docs/development/V8-23B/art/reconcile.py /tmp/23-opt-final /tmp/23-opt-map
~~~

安全停用：不导入新解析器即回到旧图路；不注册交易或永久状态，不须删除 V21 记录。纯美术回退不能被用作旧客户端覆盖含新权益档的理由。
