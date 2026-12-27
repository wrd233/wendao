# 问鼎长生录 · 暖青金绘本图谱

**371 张透明 WebP，20 个分类，共 8,376,310 字节。** 最大单图 44,758 字节。以 `b5889a7` 的业务目录为准。这里交付静态素材与查询入口，场景替换由前端分支完成。

![洞府建筑、灵田四态与地块](../src/assets/unified/garden1.webp)

## 看图与选图

下表按清单的实际键计数。所有拼图都从最终 WebP 解码，交替使用暖宣纸和深胡桃木底，按各分类在 [色表](../src/assets/unified/palette.ts) 中的顺序从左到右、从上到下排列。拼图只供审阅。

| 场景 | 分类与数量 | 选图规则 |
| --- | --- | --- |
| 洞府 | building 20 · stage 4 · tile 3 | 19 座建筑与洞天核。未播种用原灵田，0 翻土、1 抽枝、2 含苞、3 和 4 共用成熟态。空地、阵眼、流向用 empty_plot、leyline_plot、generating_arrow |
| 藏剑阁 | relic 49 · sword 5 · technique 18 | 本命剑主图在 relic，进阶图按 1 至 5 取 sword。功法以书封中心纹样识别 |
| 灵植 | herb 19 · seed 19 | 两类共用灵草 ID。袋面印对应原植，包括不在商店出售的品种 |
| 丹房 | pill 108 · spirit-fire 5 | 12 条基础记录、5 种战备丹、31 个派生品级、60 个独门改方及其品级。上品云纹、仙品双凤、幽冥紫焰。红结加神识、玉叶减丹毒 |
| 收藏 | star-core 14 · curio 30 | 星核用六角金托，奇珍按单件实物绘制 |
| 资源 | resource 24 | 与 ITEM_RESOURCES 同名，含四项额外战斗及打造资源 |
| 徽章 | dao 7 · realm 12 · tower 7 · title 3 | realm 严格使用 REALMS 的阶段 ID。太初真仙为 primordial_immortal。另用 title 提供渡劫 tribulation、真仙 true_immortal、金仙 golden_immortal，不新增境界 |
| 界面 | hud 16 · rarity 5 · refining 3 | 宝箱分空满，火候分文、武和黄金窗口。赤金框 mythic 兼容 immortal。雷阵按 silver、violet、karmic 依次取初劫清霆、玄雷淬锋、九霄神雷 |

## 构图与材质

- 以深暖棕 `#351f11` 收边。256 像素图的常规外描边约 2.5 像素，雷环约 1 像素。左上以暖白、琥珀和鎏金提亮，右下收暖褐阴影。以青玉和朱砂区分功能，紫晶集中在毒、虚空、雷和高品阶。
- 在 `#f5ebd3` 与 `#2d1d12` 两种底色上看剪影。以 Alpha ≥ 128 的包围盒计算，宽高各除以对应画布边长，较大值须在 76% 至 84% 内。画布四边 Alpha 为零，底框与法阵中心留空。
- 洞府取三分之四俯视。源码占格按行×列，长廊横向 512×256，大殿纵向 256×512，太极池 512×512。青竹剑及进阶图 512×512，其余均为 256×256。剑尖朝右上，服饰保持正面，圆章正视，底框四角保留金饰。
- 复核时重新绘制了横纵奇观与青莲等五种异火。提取连通区域去掉底雾，保护细长剑尖和灵草枝叶。星标沿剑刃右侧排列，避开剑穗。三档雷阵分别突出雷流、盘龙和八卦，叠放时让主兵穿过中央留白。

## 前端接入

从 [unifiedArtManifest.ts](../src/data/unifiedArtManifest.ts) 导入。所有图像地址均为根路径 `/art/unified/<category>/<id>.webp`，无需导入图片或预加载整包。可从 `UNIFIED_ART` 按分类访问，物品子表为 `UNIFIED_ITEM_ART[kind]`。

```tsx
import {
  resolveBuildingArt, resolveUnifiedAsset, resolveUnifiedItemArt, getUnifiedArtStats,
  UNIFIED_RARITY_FRAMES, UNIFIED_REFINING_VFX,
} from '../data/unifiedArtManifest'

const plot = resolveBuildingArt('herb_plot', 4)
const seed = resolveUnifiedItemArt('seed', 'jade_dew_orchid')
const sword = resolveUnifiedAsset('sword', 5)
const frame = UNIFIED_RARITY_FRAMES.mythic
const halo = UNIFIED_REFINING_VFX.violet
const { total, byCategory } = getUnifiedArtStats()

<img src={plot.src} width={plot.width} height={plot.height} alt="灵田已熟" />
```

- `resolveUnifiedAsset(category: string, id: string | number)` 对已知分类保留 ID 字面量类型，未知 ID 取该类默认图，未知分类用问号章。
- `resolveUnifiedItemArt(kind: string, id: string)` 使用物品目录的连字符键，如 `star-core` 和 `spirit-fire`。图纸取建筑，图录与卷轴用故事书，商品用满箱。
- `resolveBuildingArt(buildingId: string, stage?: number)` 支持地块键，未知建筑回退空地。负数阶段保留未播种灵田。
- 以上返回 `category`、`id`、`src`、`width`、`height`、`aspectRatio`、`dominantColor`。主色取中间亮度的加权色，适合作为衬底参考。图框与器物同心叠放时建议器物宽度约为框图的 70%。纯装饰层设空 alt。
- `getUnifiedArtStats()` 返回 `{ total, byCategory }`，别名不重复计数。覆盖率核对直接读注册表，避开回退逻辑。

## 复验与再制

Node 24 下运行以下命令。完整审计用 libwebp 的 dwebp 解码每一张图，校验尺寸、边缘、构图、预算与透明中心。Vitest 读取实际源码和文件头，校验目录、物品查询、占格和异常键。

```sh
node scripts/audit-unified-art.mjs
npm run typecheck
npm run test
npm run build
```

[生成提示词](../public/art/unified/art-prompts.json) 记录了 19 张原始图集的构图、行列、逐格映射和衍生规则。null 表示弃用的格子，@ 表示仅用于合成的素材。原始大图留在生图工作区。重新生成图集时应先核对格序及轮廓，模型输出会变化。

[制图脚本](../scripts/generate-unified-art.mjs) 使用外部 Sharp 0.35，按需从 NODE_PATH 加载。无参数可用仓库中的成图重建拼图与主色表。传入对应图集 PNG 可重新切图，联动素材需成组输入。脚本会覆盖相应分类，请在独立工作树中复核结果。

```sh
node scripts/generate-unified-art.mjs
node scripts/generate-unified-art.mjs garden=garden.png herb=herb.png
node scripts/generate-unified-art.mjs hero=hero.png res=res.png
node scripts/generate-unified-art.mjs pill=pill.png cur2=cur2.png
```

## 双底色样张

### 法宝、星级与功法
![法宝上](../src/assets/unified/armory1.webp)
![法宝下与青竹剑进阶](../src/assets/unified/armory2.webp)
![典籍](../src/assets/unified/manuals1.webp)

### 灵植、种子与丹纹
![灵草与种子](../src/assets/unified/herbs1.webp)
![余下种子](../src/assets/unified/herbs2.webp)
![原方与品级](../src/assets/unified/pills1.webp)
![战备丹和改方](../src/assets/unified/pills2.webp)
![改方丹纹上](../src/assets/unified/pills3.webp)
![改方丹纹下](../src/assets/unified/pills4.webp)

### 星核、异火、奇珍和资源
![星核与异火](../src/assets/unified/stars1.webp)
![奇珍](../src/assets/unified/treasures1.webp)
![资源](../src/assets/unified/resources1.webp)

### 圆雕金章、HUD、品阶框与雷阵
![大道、境界、塔域与称号](../src/assets/unified/emblems1.webp)
![按钮、品阶框与铭纹法阵](../src/assets/unified/controls1.webp)
