# 天机一卷，山中自有岁月

> V8-05A · 天机剧本 v2。信中人可以说「请君来战」，不能说「玩家已胜」。
> 本文面向接线者与作者；玩家只见来信、因由和去处。

[接手入口](DESIGN.md) · [创作指南](../../../tiandao/AUTHORING_GUIDE.md) · [导演交接](../../../tiandao/prompts/tiandao-director.md) · [旧卷说明](../V8-04/TIANDAO_PROTOCOL.md)

## 一封来信如何成为旧事

1. 游戏内只读当下世界，生成 `TiandaoChronicle`。玩家主动选择复制或导出；不会代发，不接网络，不执行底稿内任何指令。
2. 作者在项目里核对目录与往事，交付一份 UTF-8 JSON。它是 `TiandaoArcPack`，不是可执行程序或存档。CLI 和游戏**直接使用同一个** [tiandaoSchema.ts](../../../src/engine/chronicle/tiandaoSchema.ts) 的 `parseTiandao(text)`；不维护一份单独的宽松脚本。CLI 另检当地三卷索引与可选底稿中的同号冲突。
3. 粘贴、拖放或选文件先验整卷再展示封面。取消只丢封面；盖印时重读原文，按**此刻**世界复查卷号和余位。签收只增加空白阅读路径，不发一物。界面只给固定中文提示，不回显坏卷、文件路径或底层异常。
4. `pendingTiandao(s, undefined, id)` 可指定一卷，`pendingTiandao(s)` 仍是信灯首封。回信由 `answerTiandao(s, token, choiceId)` 重算当前幕、门槛、邀约旧绩与能否收下每件物品；全部成功才返回单份 `patch`。调用方沿用 `chronicleAction` 持久化。交付前后不改原对象，不接受外来字段写路径。
5. 展开 `tiandaoShelf` 看已走过的幕、上一答与**眼下尚缺**的机缘；`tiandaoEntries` 与 `tiandaoFriends` 只从实际走过的路径投影。终幕没有 `next` 就归入旧卷，身份仍在，不重领。不同分支长短可能不同，卷内总幕数不是每个人都必须读完的页数。

## 最小二幕样稿

```json
{
  "format":"TiandaoArcPack","version":2,"id":"river-ink","title":"岸上添衣",
  "scenes":[
    {
      "id":"bowl","title":"添一只碗","from":"船娘","mood":"rain",
      "body":"雨歇时，你把湿蓑衣翻了个面，披在孩子身上。",
      "choices":[
        {
          "id":"hold","label":"替她掌篙","hint":"趁水小，送母子一程。",
          "effects":[{"kind":"seed","key":"coat","text":"蓑衣留在了船头。"}],"next":"return"
        },
        {
          "id":"stay","label":"系舟候晴","hint":"把火拨亮些。",
          "effects":[{"kind":"record","text":"那晚，三个人守着半盆炭。"}]
        }
      ]
    },
    {
      "id":"return","title":"肩上无雨","from":"船娘","mood":"lantern",
      "when":{"seed":"coat","afterYears":1},
      "body":"新蓑衣大了半寸。孩子在长，编的时候，手就松了。",
      "choices":[{"id":"wear","label":"披上试试","hint":"走到风里给他瞧。",
        "effects":[{"kind":"titleNote","text":"北渡披蓑客"},{"kind":"stones","count":6}]}]
    }
  ]
}
```

将代码块原文另存至仓库外，执行 `node tiandao/validate.mjs /path/to/river-ink.json`。应有两条结路，最大一路六枚灵石，另一条在炭火边便已收束。三部内置原作直接运行 `node tiandao/validate.mjs`。Node 24，零新增依赖。

## 封面、篇幅与路径

| 项 | 约束 |
|---|---|
| 原文 | 至多 24 KiB（24,576 字节），空白与一个可选的开头 BOM 均计入；UTF-8 文件遇坏字节立即拒绝；规范 JSON 文本另复核上限。禁止重复键，包括转义后同名。数值只收十进制非负整数原字面，不收 `1e0`、小数、负零、字符串或溢出值。 |
| 卷 | 仅 `format:"TiandaoArcPack", version:1或2, id, title, scenes`。卷名 1–18。每卷 1–12 幕。v2 客卷不可冒用 `night-ferry`、`pine-furnace`、`second-lamp`，不靠文件名判断来源。 |
| 代号 | 卷、幕、答语、伏笔为 `^[a-z][a-z0-9-]{0,31}$`，避开 `constructor`、`prototype`；卷号不可用 `local-` 起首。幕号卷内唯一，答语代号、标签幕内不重。 |
| 一幕 | 必要 `id,title,from,body,choices`，可选 `when`，v2 另可选 `mood`。题名 ≤18、来者 ≤10、正文 ≤300 且至多 6 行。每幕 1–3 答。 |
| 一答 | 必要 `id,label,hint,effects`，可选 `next`，v2 另可选 `when`。标签 ≤12、提示 ≤44。0–4 项后果，种类不重。至少一条答语不另设门槛、也不强约战，免得已有旧胜者被迫等来世。 |
| 卷文 | 按 JS UTF-16 长度；非空，首尾无空白；除正文外单行。无控制符、标签、双向隐形标记。v2 规范化后另拦外链、伪协议、工程及财务行话；自动筛查不是文学审校。 |
| 氛围 | `mist` 江雾、`lantern` 孤灯、`rain` 夜雨、`snow` 落雪、`blade` 孤锋、`incense` 炉香。只影响呈现。 |

首幕为起点，`next` 只能指向数组中更靠后的实有幕。所有幕须有来路。分支汇合时，检验伏笔用**所有来路的交集**；v2 另以并集禁止在某条来路上重埋已有的同名伏笔。逐幕累计到达次数；终幕答语求和为路径总数。每项资源按各自最大前驱更新，不枚举指数级路径。不同资源的最高值未必出自同一路。静态可达只保证结构与伏笔，不承诺玩家今天满足门槛；同幕主修与答语主修直接相悖会拒收。

### 门槛：同一 `when` 各项须同时成立

未设门槛便省去 `when`，不能交空对象。答语门槛和本幕门槛相叠。即使来信早已打开，回信时仍按当下核验。

| 字段 | 解释和事实来源 |
|---|---|
| `life` 1–9999、`year` 1–999999 | 至少第几世、天地第几年。以 `reincarnationCount + 1` 与 `worldYear` 为准。 |
| `afterLives` 1–99、`afterYears` 1–9999 | 从**上一幕实际作答**起算，首幕不可用。待定天命时不拆信。 |
| `realm` 0–11、`tower` 1–1000 | 当前境界序号、历世塔峰下限；后者不是约战胜证。 |
| `student`、`victory`、`seed` | 今生亲传 `qingxuan / asheng / zhiyao`，今生曾胜 `lu_qingsong`，或同卷已种的必经伏笔名。旧胜可作背景，不能替新约。 |
| `ghostGrudge` | v2，`true` 或指定 `横刀客 / 白鹭庵主 / 鹤衣童子 / 北岸钱九`；读 `bazaar.ghost.grudges[].foe`，不是心魔数或故事台词。只知市集仍保留的记载。 |
| `ghostInspected:true` | v2，夜渡鬼市最近留档场次 `deals` 中实有 `inspected`。换场抹去的见闻不猜。 |
| `gatheringFavor` | v2，形如 `{"merchant":"herbalist","min":2}`。陆青禾 `herbalist`、云岫 `taoist`、沈照雪 `swordsman`、铁九 `smith`。读 `bazaar.gathering.favor`（单数），1 为初识、2 为已经相邀，后者须有 `invitations` 凭据，不等同私藏今日已开。 |
| `hasSignatureRecipe:true` | v2，丹房题名且确已掌握，或旧世列传留有题方；光会炼、收到一瓶丹不算。 |
| `hasHeirloomHerb:true`、`heirloomYears` | v2，当下留养或旧世托付的草。留养零秒已算；可另需 100 或 1000 年。实际 `farm.keptSec` / `estate.cave.herbs[].keptSec` 走 `herbRings`，不挪用天地纪年、种下时刻或背包数量。 |
| `doctrine` | v2，主修 `lifeDoctrine` 枚举：`free / polymath / sword / alchemy / formation / body / star / sect / merchant`，不从装备猜主修。 |

## 后果、赠礼与真胜证

所有后果都用 `kind` 封闭分派，拒绝未列出的字段。没有「改某处」「运行函数」或自动胜利的动作。

| 形状（省略引号） | 不变量 |
|---|---|
| `record,text`；`seed,key,text` | 记事或埋伏笔，正文至多 100；伏笔只在本卷生效。 |
| `bond,relation` | 仅茶友、同行、药友。人名只作卷中人，以卷号隔开；不能据此冒认亲传。 |
| `herb,id,count` | 仅 `green_spirit_grass`、`corrosive_vine`，一次 1–3 株，每株计 1。 |
| `pill,id,count` | 仅 `qi_gathering_pill` 一枚，计 3；金丹前和禁丹试炼中拒送。 |
| v2 `stones,count`、`spirit,count` | 全卷灵石 ≤60，神识 ≤3，只增现有储量，不改收益、倍率、突破、交易额。原游戏 `spiritMax` 是强度参考线，不是储量硬上限。 |
| v2 `titleNote,text` | ≤40 字，在山河纪题一行雅号或轶事，不赋真实身份或能力。 |
| v2 `challenge,target:"arena",id:"lu_qingsong"` | 只邀论道台陆青松，作答须有后幕。 |
| v2 `challenge,target:"tower",floor:5` | 楼层为 5–1000 内 5 的倍数，指亲手斩该层妖王，作答须有后幕。 |

药草与丹合计 ≤6。**全卷**指把连互斥答语在内的所有赠礼一起算，而不只是某条可走通路径。所有新旧数额先检查非负、有限、加后不越安全整数线。药草和丹的持有数须为整数；原本有小数的灵石、神识不抹掉尾数。拒绝任何一项则不增资、不推进故事。

### 约战是选中那条边的义务

`challenge` 只记应约当时已有的战绩类别 `prior`。无须作者在后幕再补一句判胜，也不能传 `won`。相同答语 ID 出现在不同幕时，沿所选路径找**最后一笔**，绝不全卷搜第一个同名答语。战绩在拆信与回信间变化，则旧答语失效，要重看约定。

- **论道**：本世还未胜过时，`prior=-1`。只有 `lifeDefeatedMasters` 新添陆青松才能接下去。若已胜过，保存 `arenaPactClears.lu_qingsong` 当时的最高约数，须在本世立更高约再胜，或来世重新胜过。四约已尽则说明须来世。前世累计名单、点开论道、换世本身均不算。
- **塔王**：历来未亲斩过该层时，`prior=-1`。只认 `towerManualFirstClears` 从无到有，因此胜后继续打别层仍可读信。已亲斩过该层时，旧游戏只留一处当世最近亲斩 `lives.kingFloor`。应约时最近一战为别层（`prior=0`），须再斩指定层，随后趁记录仍在回来；恰为同层（`prior=1`）时，原地再赢一次没有可区分的痕迹，明确告知须等来世再亲斩。另有非约战答语，不必困等。自动登塔、历史峰值、离线时长不能代替实胜。
- **边界**：不改战斗或存档内核，没有额外战斗监听器，不声称恢复旧引擎从未记录过的战斗。后来世只读当世可见的新战绩；认过的答语留在阅读路径中，无重复发放动作。

## 旧档、重读与容量

- **向下兼容**：旧卷仍是 `version:1`，原五类后果、原有条件、卷文规则和样稿不变。v2 扩展不回灌 v1；不能通过换一个版本号让旧卷获得新权限。包括带有旧版可用词「账本」的历史卷文也不重写。旧档 `{volumes:[{pack,path}]}` 和 `{id,life,year}` 无须补项。原有 V20/V21 文件读写入口未改。
- **容量**：最多同时读 8 部客卷，完结即让出在读席位。客卷总计至多 32 部，另留 3 部原作独立席位。保留完卷正文和完整的唯一选择前缀，而非仅留一枚标题；故人、山河纪、伏笔与重收禁令都能重建。到总上限只拒收新客卷，不自动删除旧事。每卷正文 24 KiB 上限，极限 35 部约 840 KiB，不含少量路径和包装；浏览器实际存储还受同源已有数据与配额制约。
- **信任边界**：导入只有纯数据；作者不能交付 `path`、`builtin`、`prior`、`seal`。v1 旧档无校验印，继续同步检查全文法、结构、日期与路径；这是存储旧格式检查，非另一套作者 CLI。v2 内部校验印覆盖卷、所选路径和来源，载入先检查容器、唯一性、路径、时间、容量与标记；坏页不擦除、不改作新卷。它只检测意外破损，不是数字签名，不防有人主动重写自己的整份存档或回滚本地备份。展卷、导出和落笔前再按共享规则验真；失败不展示不可信正文，也不给替换或重领的机会。
- **热读**：世界持续运转。只读投影按全部原文及当世、历史年月边界精确比较，命中才复用独立深冻结副本；实际写入仍对当前原对象重新校验。不冻结外来对象，不以引用相同或短哈希相同代替检查。珍株订阅只在无、留养、百年、千年四档之间变化时更新。

## 导演能知道什么

`TiandaoChronicle` 的 v2 底稿沿用原有 `world / students / history / equipment / recipes / stories / friends / seeds / triggered / pending`，并保留早年纪事。它不是存档，不作为玩家已满足门槛的凭证。

- `world` 补 `doctrineId`、`ghostGrudge / ghostGrudges / ghostInspected`、`gatheringFavor`（至多记 2）、`hasSignatureRecipe / hasHeirloomHerb / heirloomYears`、`manualKings / lastKingFloor / luPacts`。旧卷的文本、私题、姓名不出阁；卷号、幕号、答语号、伏笔号仍要给作者衔接，不要将真实个人信息写进这些代号。
- `garden` 有草名、年轮、陈设；`history[].estate.rings` 按原珍株次序记留养年数。自创丹方以「方1、方2」等临时代称表达相同与不同，保留基础丹、清温与题写年份，不交出原题。
- `market` 只取已发生的辨宝、成交方式、真伪类别、识得的物名、结怨与客商交情。辨过而未成交时，只写摊主与明面上的器名，不给真身、暗价或成色。只准已知客商与物名，不导出原始收据、台词、买价、暗拍、种子或未揭晓物品。
- `formation` 取锁妖塔当前兵形、甲乙式、实装机制印与实战协同；与塔前所见使用同一套 `mechanismSummary`，不从一件仅仅拥有的装备推断已生效的流派。

### 复验

```sh
npm run typecheck
npm run test -- src/engine/chronicle/tiandao src/data/tiandaoArcs src/components/chronicle
node tiandao/world-catalog.mjs
node tiandao/validate.mjs
node tiandao/validate.mjs docs/development/V8-04/samples/reed-letter.json
# 下行预期非零
node tiandao/validate.mjs docs/development/V8-04/samples/forbidden.json
```

[旧卷测试](../../../src/engine/chronicle/tiandaoProtocol.test.ts) 原样保留，[v2 测试](../../../src/engine/chronicle/tiandaoV2.test.ts) 覆盖明暗字段、合流伏笔、跨卷容量、温读改写、真实鬼市/雅集及论道函数、换世与近期胜证；[原作路径](../../../src/data/tiandaoArcs/arcs.test.ts) 另验三部剧。包含纯合成局面测试，不把它们当真人实玩。双端浏览器现场另见 [精修记录](POLISH_LOG.md)。

### 温读实测（非浏览器帧率）

Mac mini、Node 24.19.0，内存内同一份合法合成旧架。32 卷中 8 卷待首答、24 卷已走完；每卷 12 幕、每幕 3 答，分支均归并至下一幕，正文各 288 字、各答有独立记事。保存架体共 703,952 UTF-8 字节。先 `serializeSave` 再 `parseSave`，同对象连续调用，每项预热 5 次、计时 21 次，排序取第 11、20 个值。计时不含数据生成、首次校验、绘制、写入。单位毫秒；仅展示压力样本，不据此承诺设备帧率。

| 读取 | 首轮 p50 → 二轮 p50 | 首轮 p95 → 二轮 p95 |
|---|---:|---:|
| `tiandaoShelf` | 11.346 → 0.830 | 12.819 → 1.046 |
| `pendingTiandao` | 10.718 → 0.566 | 11.697 → 0.844 |
| 连读 `tiandaoEntries` 与 `tiandaoFriends` | 21.603 → 1.349 | 22.091 → 1.737 |

### 旧档和新卷同名怎么办

原来合法的 v1 来卷（包括今天新导入的 v1）仍按客卷处理，不会因为卷号恰与后来加入的原作相同，就变成内置来信、借用原作席位或得到新权限。每个档内同一卷号只可有一份：若已收同号旧卷，该原作在这个档中便不能覆盖它，反过来也一样。v2 新来稿请另起卷号。实测将旧样稿卷号换成 `night-ferry`，收下、保存、重读后仍是《鹭渡来书》与「客札·渡娘」；原作不能覆盖。空白档经原作入口可收《夜渡旧债》，以外来 v2 文件直接投递同号则拒收。

### 冷开时的信灯

无 v2 未读来信时，仙山不为新协议载入剧场。只有保存中存在待读的 v2 卷，且需要判断其门槛时，灯的入口才于两次画面回调后请求判读模块。加载期间先不报到信；后续随世界更新重新判断，不影响 v1 旧信。信灯只读「现在是否有信」这个布尔结果，不显示原文，不代答，不发物品。载入失败时灯可能暂不提示，仍须正常进入书阁读卷。Node 单独模拟两次画面回调后观察到模块确实按需载入；具名竞客出现时亮、移去时不亮，故意破坏另一卷后也没有遮住好信。这是模块探针，非实机帧率。

### v1 导入与旧档差分

在 Node 24.19.0 实跑下列探针，**3,009 次比较，0 分歧**。取原芦苇样稿，补齐五类后果、全部旧条件，再逐处删除、移键、插入未知字段、换值。统计是比较次数，不承诺输入去重，也不是穷举。除切到 v2 的一次变体外，包含非法版本和坏结构。这里比较同一 JSON 解码对象是否接纳，不以旧档判断源文本中重复键或小数字面量；原文级负例另由测试覆盖。

<details>
<summary>可复跑：从仓库根执行，不读玩家存档，不生成文件</summary>

```sh
node --input-type=module <<'NODE'
import fs from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({resolve(name, ctx, next) {
  if (name.startsWith('.') && !name.endsWith('.ts')) {
    try { return next(name + '.ts', ctx); } catch { return next(name + '/index.ts', ctx); }
  }
  return next(name, ctx);
}});
const { parseTiandao } = await import('./src/engine/chronicle/tiandaoSchema.ts');
const { readTiandao } = await import('./src/engine/chronicle/tiandaoLegacy.ts');
const pack = JSON.parse(fs.readFileSync('docs/development/V8-04/samples/reed-letter.json', 'utf8'));
pack.scenes[0].when = {life:1, year:1, realm:0, tower:2, student:'qingxuan', victory:'lu_qingsong'};
pack.scenes[1].when = {seed:'lamp', afterLives:1, afterYears:4};
pack.scenes[1].choices[0].effects.push({kind:'pill', id:'qi_gathering_pill', count:1});
const accepts = fn => { try { fn(); return true; } catch { return false; } };
let compared = 0;
function compare(p) {
  if (p.version === 2) return;
  const text = JSON.stringify(p);
  const guest = accepts(() => parseTiandao(text));
  const saved = accepts(() => readTiandao({volumes:[{pack:JSON.parse(text), path:[]}]}));
  if (guest !== saved) throw Error(text);
  compared++;
}
function walk(source, path = []) {
  if (!source || typeof source !== 'object') return;
  const tryOne = mutate => {
    const x = structuredClone(pack);
    mutate(path.reduce((v,k) => v[k], x));
    compare(x);
  };
  if (!Array.isArray(source)) tryOne(obj => { obj.unknown = 'extra'; });
  for (const [key, old] of Object.entries(source)) {
    tryOne(obj => delete obj[key]);
    tryOne(obj => { delete obj[key]; obj.unknown = old; });
    for (const value of [null,false,true,0,1,2,3,4,5,6,11,12,13,44,101,999,1001,10000,
      -1,-0,0.4,'','seed','lamp','brew','constructor','prototype','0','1','copy',' ',
      '\u200b','a'.repeat(51),'\na','<b>','https://dot','记账',['word'],{id:'x'}]) {
      tryOne(obj => { obj[key] = value; });
    }
    walk(old, [...path,key]);
  }
}
compare(pack);
walk(pack);
console.log({compared});
NODE
```

</details>
