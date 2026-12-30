import {useEffect,useState} from 'react';
import {
  Compass, Flame, Gem, Grid2X2, Landmark, Leaf, Mountain, RotateCcw, ScrollText,
  Shield, Sparkles, Star, Sword, UsersRound, Wind, Zap, type LucideIcon,
} from 'lucide-react';
import { SCENE_LORE, type LoreIcon } from '../../data/lore';
import { sceneCopy } from '../../engine/deepCopyCatalog';
import type { SceneIntroId } from '../../types/game';
import { StoryDescCard, StoryRichText } from '../gameUi';
import { SCENE_ART, useSceneUi } from '../layout/SceneUi';
import { RichRuleText } from '../glossary/RichRuleText';
import type {SpotlightRequest} from '../layout/useSpotlight';
import { InkSheet } from './InkSheet';

const ICONS: Record<LoreIcon, LucideIcon> = {
  wind: Wind, spark: Sparkles, sword: Sword, shield: Shield, leaf: Leaf, grid: Grid2X2,
  flame: Flame, gem: Gem, route: Compass, people: UsersRound, peak: Mountain,
  lightning: Zap, star: Star, cycle: RotateCcw, gate: Landmark, scroll: ScrollText,
};

const STEP_NUMS = ['壹', '贰', '叁'] as const;

// The first visit and the “?” guide teach the same three gestures. Never
// send a newcomer looking for a button that a later rank has yet to reveal.
type Lesson = readonly [first: string, second: string, third: string, ...tips: string[]];
const LESSONS: Record<SceneIntroId, Lesson> = {
  gear: [
    '点下方行囊格对比攻势，点【换上此兵】即可佩戴。',
    '消耗灵石点击【强化】，每星解锁 20 级强化。',
    '强化满重后主钮自动变为【升星突破】，跨入下一星阶。',
    '1~5 星对应 20/40/60/80/100 级；化神期开 150 级破限，大乘/飞升开 200 级。',
    '器魄可去仙山「铸剑炉」炼化闲置兵刃，或斩杀锁妖塔妖王所得。'
  ],
  forge: [
    '在【炼魄】一键将闲置旧兵熔为「器魄」，供藏剑阁升星破限。',
    '切【铸兵】耗灵石与灵草另铸新坯，寻觅更高先天词质。',
    '已穿戴、已投入或锁定的兵刃自动受护，不会误炼。',
    '筑基后可启「定向锻造」，精准追寻心仪先天词质。'
  ],
  annals: [
    '在【前尘履历】回看兵刃来历、历战纪要并亲笔题名。',
    '切【本命立契】与趁手兵刃立下道契，解锁本命祭炼。',
    '切【传家器谱】锁定珍品防误化，筹备跨世传承。',
    '立契需修至筑基且携该兵刃实际出战过一次。'
  ],
  meridian: [
    '点丹田【吐纳】攒灵气。',
    '点穴位看好处，再点一次冲开。',
    '灵气满了，用多出的灵气【淬体】。',
    '底部选一种：聚气更快、飞剑更狠，或神识恢复更快。',
    '点【细看】找下一处穴位。想练习改道守神，可进【绝境六试】。',
    '脉道 1 阶、炼气圆满后能通正经。筑基且脉道 2 阶后能通奇经。'
  ],
  talents: [
    '点【一炁开天】，看这颗星能带来什么。',
    '点【参悟点亮】，沿亮线再选下一颗。',
    '轻拨星盘换宫，点中央【观兆】试一局。',
    '看准了再点：分岔只能选一边，本世首次洗点免费。',
    '燃念悟道会耗尽当前神识。星道 1 阶后能安放星核、点亮星宿。'
  ],
  laws: [
    '拨盘选一道法则，先看它能帮你什么。',
    '有空位就点【领悟并织入】，没位置可先【只领悟】。',
    '按提示用它实战。练成真法，才算破境进度。',
    '道韵不够，点【道韵来处】。可从塔中、洞天或宗门积攒。',
    '合体时能装 2 道，大乘能装 3 道，飞升后能装 4 道。'
  ],
  combat: [
    '点登塔开战。想改招式或托管，先展开塔前选项。',
    '红弧快合拢就闪，白尖快碰到你时化解。',
    '每过 5 层可歇脚，过 10 层得换命签。',
    '推左下摇杆亲自走位，点【交给神识】自动打。',
    '战备丹只护当层。幻境里拿到的东西不能带出塔。'
  ],
  cave: [
    '点空地选建筑。确认放下才花灵石。',
    '灵田成熟会自动收。要改种，先选种子，再点田。',
    '点【观阵】看谁帮谁，拖动建筑能换位置。',
    '实线相生，断线相克，金线共鸣。点建筑查邻居带来的好处。',
    '相生首尾连成环能多聚气。阵道 2 阶可扩到 6×6。'
  ],
  market: [
    '看中就【购入】，灵石不够先【锁定】。',
    '去【问剑寻宝】花寻仙令找法宝。',
    '点【道心】选喜好，想要的货更常见。',
    '锁下的黑市奇货，闭关回来还在。奇匣验真后能半价买。',
    '十连寻宝必有玄品，重复拿到会自动升星。'
  ],
  alchemy: [
    '空炉先选火候再投药。温炉点【接火】，沿用原药。',
    '炉心变金时点【压炉】，争取炼出上品。',
    '点【玉瓶】服丹。丹道 1 阶可用两味草试药。',
    '自动续炉会用掉药草，改为手炼不用重投本炉的药。',
    '战备丹在开战时用掉。丹道 2 阶能带 2 种，还能引入异火。'
  ],
  clones: [
    '点分身，让他扫塔、守炉或出门游历。',
    '有信来就点【信札】，替他拿主意。',
    '攒够残片，点【拼合】做出巡天道印。',
    '守炉要花你的神识。神识不够，分身就没法帮你压炉。',
    '拍卖时施压能半价拿货，但会增加 35 心魔。收到求援记得救场。'
  ],
  sect: [
    '进【弟子】招人，再给每人分派差事。',
    '点灵脉亲自出征，占下后就有香火。',
    '选一位亲传护法，让他跟你一起出战。',
    '攻山时可从几座山峰一起派兵。输了不扣东西。',
    '宗道 2 阶能授业赐宝，3 阶能打大比，4 阶起可让学成的弟子留碑。'
  ],
  refining: [
    '点法宝，选一道雷劫。',
    '引雷前选花灵石，或借业障。',
    '护住法宝扛过 9 道雷，铭文就能生效。',
    '器灵越强，法宝越耐打。借业障会让雷更重，离场也不会停。',
    '本命 9 雷都亲手护过，才能升剑道 6 阶。'
  ],
  prestige: [
    '先收拾【轮回行囊】，挑好下世要带的宝物。',
    '选好试炼，再决定是否【兵解重修】。',
    '用道果换取永久好处。大乘圆满后也可选飞升。',
    '先换自动冲穴和复原洞府，下世就能少忙一些。',
    '带走的法宝会化成虚影，修到相应境界才能再用。'
  ],
  school: [
    '点牌匾看条件，合适就【拜入】。',
    '先领完上一阶的奖励，再【登台考校】。',
    '过 3 阶秘试留下道印，6 阶再战法相。',
    '每世只能拜一门。下世改拜别家，旧道印也不会消失。'
  ],
  arena: [
    '在【江湖三榜】挑一位对手，点【登台论道】。',
    '先闪开重招，等对手露出破绽再还手。',
    '打赢后试试【论道连斩】，连胜 5 轮夺星核。',
    '连斩时气血和怒气会带到下一轮，血少先选护盾或回血。',
    '挑战带称雄印的宿敌，至少带 1 条血契才能拿齐奖励。'
  ],
  codex: [
    '点【未录】，看缺的那件东西从哪来。',
    '打开【里程碑】领道果。',
    '商道 1 阶后，把同组奇珍放上博古架。',
    '点【羁绊】看哪些东西能凑成一组。收录的图鉴不会随重修消失。',
    '商道 2 阶能合炼奇珍，缺材料可到仙坊预约。'
  ],
};

// Select only a currently visible control. Some panels replace the stage while fighting.
const practice: Partial<Record<SceneIntroId, [string, string]>> = {
  gear: ['.zz .main:enabled, [data-guide="gear-inspect"]', '看清这件器物的用途与花费，确认前都可以收手。'],
  prestige: ['[data-guide=prestige-rebirth], [data-guide=ascend-start], .ferry-stage button:enabled', '先看此世能留下什么，再决定去留。'],
  meridian: ['[data-inner-act=unseal]:enabled, .sea-core', '灵气够就冲开一穴，差一点就点丹田吐纳。'],
  combat: ['.vt-enter, [data-try-relic], [data-tower=rematch]', '看清对手再登塔。打完能试装，也能再战。'],
  arena: ['.arena-challenge-btn', '看过对手和加约风险，再决定要不要出战。'],
  school: ['[data-school-id], [data-seal]', '先看门规与所长，再决定拜入哪一门。'],
  talents: ['button[data-palace]:enabled', '选一宫，看星位怎样相连。'],
  cave: ['[data-guide=cave-grid] .cave-tile-action:enabled', '点一格看它与邻格如何相生。'],
  alchemy: ['.hearth', '先辨炉火，看炉心提示再出手。'],
  sect: ['.singularity-stamp, [data-guide=sect-found] button:enabled, [data-sect-dock=contest]', '点宗道阶碑，看看还差哪一条立宗凭证。'],
  clones: ['.clone-tile, [data-guide=journey-wait]', '点开分身看差事，信札里能查去向。'],
  market: ['button[data-guide=market-night]:enabled, [data-market-slot]:enabled', '点夜渡鬼市看货。先查价格，想留到下次就锁住。'],
  refining: ['.altar-relic', '点法宝可更换承雷之物，确认后才开炼。'],
  laws: ['[data-law-open]', '点开法则，看看织入要多少道韵。'],
  codex: ['[data-guide=codex-collection] .tile-grid button:enabled, .codex-volume-pill', '点一件藏品，看看从哪里寻来。'],
};

export function SceneIntroSheet({ scene, firstVisit = false, onClose }: {
  scene: SceneIntroId;
  firstVisit?: boolean;
  onClose: () => void;
}) {
  const { followGuide } = useSceneUi();
  const lessonTarget = practice[scene];
  const [canShow,enable]=useState(false);
  useEffect(()=>{
    if (!lessonTarget) return;
    const root=document.querySelector<HTMLElement>(`.game-scene[data-scene="${scene}"]`);
    if (!root) return;
    const update=()=>enable(Array.from(root.querySelectorAll<HTMLElement>(lessonTarget[0]))
      .some(el=>!!el.offsetWidth&&!el.closest('dialog')&&!el.matches(':disabled')));
    const watch=new MutationObserver(update);
    watch.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','hidden']});
    update();
    return ()=>watch.disconnect();
  },[scene,lessonTarget]);
  function learn(course: SpotlightRequest['course']) {
    onClose();
    const route={system:scene,anchor:'practice',course,hint:'随我试一次'};
    followGuide(route);
  }
  const lore = SCENE_LORE[scene];
  const lesson = LESSONS[scene];
  const paper = { border: 0, background: 'none', boxShadow: 'none' };

  return (
    <InkSheet id={`${scene}:intro`} title={lore.name} onClose={onClose}>
      {firstVisit && (
        <figure className="scene-intro-art" style={{ border: 0 }}>
          <img src={SCENE_ART[scene]} alt="" aria-hidden="true" className="scene-intro-bg" />
          <div className="scene-intro-vignette" aria-hidden="true" />
          <figcaption style={{ color: '#bdd0cb', fontWeight: 400, fontSize: '.84rem' }}>{lore.verse}</figcaption>
        </figure>
      )}
      {sceneCopy[scene] && (
        <StoryDescCard surface="parchment" title="一语识境" badge={lore.name}>
          <p className="sb-desc-para">
            <StoryRichText text={sceneCopy[scene]} />
          </p>
        </StoryDescCard>
      )}
      {lore.openingLines && lore.openingLines.length > 0 && (
        <div className="scene-intro-dialogue" role="region" aria-label={`${lore.name}引路小剧情`}>
          {lore.openingLines.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      )}
      <ol className="scene-intro-steps" aria-label="三步上手">
        {lore.steps.map(([icon], index) => {
          const Icon = ICONS[icon];
          return (
            <li key={index} style={{ ...paper, padding: '.62rem .1rem' }}>
              <span className="scene-intro-step-icon" aria-hidden="true" style={paper}><Icon size={20} /></span>
              <span style={{ fontSize: '.94rem', lineHeight: 1.75 }}><RichRuleText text={lesson[index]} /></span>
              <em className="scene-intro-step-num" aria-hidden="true">{STEP_NUMS[index]}</em>
            </li>
          );
        })}
      </ol>
      {!firstVisit && (
        <details className="practice-note">
          <summary style={{ cursor: 'pointer', minHeight: 44, paddingBlock: '.65rem' }}>再多看一点</summary>
          <ul className="sheet-list scene-guide-tips">
            {lesson.slice(3).map(tip => (
              <li key={tip} style={{ ...paper, padding: '.36rem .15rem' }}><RichRuleText text={tip} /></li>
            ))}
            {lore.keyboard && <li style={paper} className="scene-guide-keys">{lore.keyboard}</li>}
          </ul>
        </details>
      )}
      {scene==='gear'&&<div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        <button className="ink-action" data-course="grow" onClick={()=>learn('grow')}>温养一重</button>
        <button className="ink-action" data-course="contract" onClick={()=>learn('contract')}>初立本命</button>
        <button className="ink-action" data-course="forge" onClick={()=>learn('forge')}>改招试演</button>
      </div>}
      {scene==='cave'&&<button className="ink-action" data-course="observe" onClick={()=>{
        onClose();
        const route={system:scene,anchor:'practice',selector:'[data-cave-tool=study]',hint:'观阵',stepHint:'点观阵，查看哪些建筑彼此相生。'};
        followGuide(route);
      }}>阵道 · 观阵</button>}
      {scene==='meridian'&&<button className="ink-action" data-course="breakthrough" onClick={()=>learn('breakthrough')}>试着破境</button>}
      {canShow && lessonTarget && <button type="button" className="ink-primary scene-intro-enter" onClick={() => {
        if(scene==='cave'||scene==='alchemy'||scene==='arena')return learn(scene);
        onClose();
        const route = { system: scene, anchor: 'practice', selector: lessonTarget[0], hint: lessonTarget[1] };
        followGuide(route);
      }}>在画面上指给我看</button>}
      <button type="button" className={canShow ? 'ink-action' : 'ink-primary scene-intro-enter'} style={{ minHeight: 44 }} onClick={onClose}>
        {firstVisit ? '踏入此境' : '收卷'}
      </button>
    </InkSheet>
  );
}
