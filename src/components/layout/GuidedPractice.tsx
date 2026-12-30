import { useLayoutEffect, useRef, useState } from 'react';
import { useWorldStore } from '../../store/worldStore';
import { evaluateGameCave } from '../../engine/caveGrid';
import { getRealmByIndex } from '../../data/realms';
import { PILL_MAP } from '../../data/pills';
import { SpotlightCoach } from '../swordDeck/SpotlightCoach';
import { useSceneUi } from './SceneUi';
import { listenForLesson } from './lessonBridge';
import { lessons, mountLesson } from './lessonProof';
import type { SpotlightRequest } from './useSpotlight';

const read = useWorldStore.getState;

export function GuidedPractice({ request, title }: { request: SpotlightRequest; title: string }) {
  const { dismissGuide, sheet, tracking } = useSceneUi();
  const task = request.course!;
  function close() {
    origin.current
      ?.closest('.game-scene')
      ?.querySelector<HTMLButtonElement>('.scene-info-btn')
      ?.focus({ preventScroll: true });
    dismissGuide();
  }
  const started = useRef(tracking);
  useLayoutEffect(() => {
    if (started.current !== tracking) dismissGuide();
  }, [tracking, dismissGuide]);
  const [step, setStep] = useState<string>();
  const [message, setMessage] = useState<{ text: string; ok: boolean }>();
  const origin = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const scene = origin.current!.closest<HTMLElement>('.game-scene')!;
    if (sheet) return;
    if (message) {
      const escape = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          close();
        }
      };
      document.addEventListener('keydown', escape, true);
      return () => document.removeEventListener('keydown', escape, true);
    }
    const query = (selector: string) =>
      Array.from(scene.querySelectorAll<HTMLElement>(selector)).find(
        (n) => n.offsetWidth && !n.closest('dialog,[inert]'),
      );
    const item = query('.zz')?.dataset.relicId;
    let live = true,
      placed = '',
      chosen = false,
      last: HTMLElement | undefined,
      lastText = '',
      pending = false;
    const done = (text: string, ok = false) => setMessage({ text, ok });
    const point = (target: HTMLElement | undefined, hint: string) => {
      if (last === target && lastText === hint) return;
      if (last !== target) {
        last?.classList.remove('guide-spotlight');
        if (target) {
          target.classList.add('guide-spotlight');
          target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          target.focus({ preventScroll: true });
        }
      }
      last = target;
      lastText = hint;
      setStep(target ? hint : undefined);
    };
    function reveal() {
      if (!live || pending || document.hidden || !scene.isConnected) return;
      const go = (selector: string, hint: string) => point(query(selector), hint);
      if (task === 'arena')
        return go('[data-guide=arena-ladder]', '选定对手再登台。看清起手，避过重招再还击。');
      if (task === 'breakthrough')
        return go(
          '[data-guide=breakthrough]',
          query('[data-guide=breakthrough]')?.dataset.ready === 'true'
            ? '准备妥当再冲关。遇雷劫，继续亲手护住道心。'
            : '点开破境，看还差哪一步。满足条件后再回来。',
        );
      if (task === 'alchemy') {
        const node = query('.hearth');
        const hint = {
          warm: '轻点接火，停下续炉。沿用炉中药，火候重新算。',
          start: '先选火候。点炉心才投药，稳妥起见可用文火。',
          short: '点炉心核对缺药。备齐药草再回来。',
          wait: '守住炉火，等金窗亮起。现在先别动。',
          early: '现在出手是早压。等火线进入金窗。',
          low: '金窗已开，神识不足。下炉前先回神。',
          press: '就是现在，点炉心压炉。会消耗神识。',
        }[node?.dataset.kilnStep ?? ''];
        return point(node, hint ?? '看炉心的提示，先辨火候。');
      }
      if (task === 'cave') {
        if (placed) {
          if (query('[data-cave-tool=study][aria-pressed=true]')) {
            const [row, col] = placed.split(':')[0].split(',').map(Number);
            const adjacent = evaluateGameCave(read()).relations.find(
              (x) => x.kind === 'generate' && [x.from, x.to].some((p) => p.row === row && p.col === col),
            );
            return adjacent
              ? done(
                  '相生已成。循实线看第 ' +
                    (adjacent.from.row + 1) +
                    ' 行 ' +
                    (adjacent.from.col + 1) +
                    ' 列如何滋养邻格。',
                  true,
                )
              : done('已落位，邻格还没有相生。换到带相生提示的空地再看。');
          }
          return go('[data-cave-tool=study]', '落位已成。点观阵，找从新建筑伸出的实线。');
        }
        const confirm = query('.plot-decision .ink-primary');
        if (confirm)
          return point(
            confirm,
            confirm.matches(':disabled')
              ? '看落位条件。可撤选另寻空地，或稍后再来。'
              : '先核对相生和花费。确认落位才会扣款。',
          );
        if (query('[data-cave-tool=build][aria-pressed=false]'))
          return go('[data-cave-tool=build]', '点营造，看哪块空地能和邻居相生。');
        const best = query('[data-study-link] .cave-tile-action');
        return point(
          best ?? query('.cave-tile-action[aria-label*=空地]') ?? query('[data-cave-tool=build]'),
          best ? '试试这块相生地。点一下看预估，不会扣款。' : '先选空地和建筑。相邻的水能养木。',
        );
      }
      const hall = query('.zz');
      if (!hall) return;
      if (hall.dataset.relicId !== item) return done('已换器物。在问号里重新选择本课。');
      const page = task === 'grow' ? '温养' : task === 'contract' ? '立契' : '自由炼器';
      if (hall.dataset.deal === 'true') {
        const quoted = hall.dataset.quoted;
        if (task === 'grow' && quoted === 'enhance' || task === 'contract' && (quoted === 'bind' || quoted === 'renew'))
          return go('[data-relic-confirm]', '再看一眼印记与花费。确认才生效，也可以取消。');
        return go('[data-cancel]', '这份报价与本课无关。暂留原样，再继续。');
      }
      if (hall.dataset.page !== page) {
        const tab =
          query('[data-relic-tab="' + page + '"]') ??
          (task === 'grow' && hall.dataset.page === '归鞘' ? query('.zz .main') : undefined);
        return tab
          ? point(tab, '点「' + page + '」，先看手中这件器物。')
          : done('这件器物不能' + page + '，换一件自持真品再试。');
      }
      if (task === 'forge') {
        const preset = query('[data-forge-preset="1"]') ?? query('[data-forge-preset]');
        if (!chosen && preset) return point(preset, '选一招当起点，随手改动剑路。');
        return go('[data-try-shape]', '先同敌试演。看得失后再决定是否落锤。');
      }
      const button = query(task === 'grow' ? '[data-relic-grow]' : '[data-relic-bind]');
      if (!button || button.matches(':disabled') || (task === 'contract' && read().relicLifetime?.contract))
        return done(
          task === 'grow'
            ? '暂不可强化。看温养条件，备妥材料再来。'
            : '先筑基并带它参战。已有本命就无需再立契。',
        );
      return point(button, task === 'grow' ? '先看强化一重的代价。' : '看清要结契的真身。这里只是预览。');
    }
    const stop = listenForLesson((action, id, perform) => {
      if (
        document.hidden ||
        !action ||
        !(action === task || (task === 'alchemy' && action === 'press')) ||
        (item && id !== item)
      )
        return perform();
      const s = read();
      const t =
        action === 'grow' || action === 'forge' || action === 'press'
          ? undefined
          : mountLesson(action, id || undefined);
      let result: ReturnType<typeof perform> | undefined;
      const run = () => (result = perform());
      const proof = t ? lessons.observe(t, { verb: t.verb, entity: id || undefined }, run) : (run(), null);
      const b = read();
      if (s.saveEpoch !== b.saveEpoch) return result!;
      if (action === 'press') {
        const gain = Object.keys(b.pills).find((k) => (b.pills[k] ?? 0) > (s.pills[k] ?? 0));
        const pill = gain && PILL_MAP[gain];
        if (s.alchemy.batch && !b.alchemy.batch && pill && !pill.isWaste)
          done(pill.name + '已出炉。去玉瓶看这炉的成色。', true);
        else done('未核实成丹。下次等金窗亮起再出手。');
      } else if (action === 'grow') {
        const level = (v: typeof s) => v.relicLifetime?.items.find((x) => x.id === id)?.enhance ?? 0;
        if (level(b) > level(s) && result && typeof result === 'object' && 'ok' in result && result.ok)
          done('温养已成 · 强化至 ' + level(b) + ' 重。', true);
        else done('未核实强化。重新查看器物与花费。');
      } else if (action === 'forge') {
        if (result === true && chosen) done('试演已成。切换原装与草稿，看同一敌人的变化。', true);
        else done('试选一招，核对承载与雷源后再演。');
      } else if (action === 'alchemy') {
        if (!b.alchemy.batch || b.alchemy.batch.autoWarm || (!s.alchemy.batch && proof !== 'confirmed'))
          done('未核实开炉，先查看丹方和余药。');
      } else if (proof === 'confirmed') {
        if (action === 'cave') placed = id;
        else
          done(
            action === 'contract'
              ? '本命已定。往后同渡，再看剑上的痕。'
              : b.tribulation
                ? '天劫已至，接下来亲手护道。'
                : b.realmIndex > s.realmIndex ? '已入' + getRealmByIndex(b.realmIndex).name + '。' : '冲关已成。',
            true,
          );
      } else done('未核实本次进展。查看条件，稍后再试。');
      return result!;
    });
    const click = (e: Event) => {
      if (!(e.target instanceof Element)) return;
      if (e.target.closest('[data-forge-preset]')) chosen = true;
      if (task === 'arena' && e.target.closest('[data-guide=arena-ladder]')) {
        pending = true;
        point(undefined, '');
      }
      queueMicrotask(reveal);
    };
    const cancel = () => {
      if (document.hidden) {
        lessons.background();
        dismissGuide();
      }
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    const observer = new MutationObserver(reveal);
    observer.observe(scene, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'disabled',
        'data-kiln-step',
        'data-page',
        'aria-pressed',
        'data-deal',
        'data-relic-id',
      ],
    });
    scene.addEventListener('click', click, true);
    document.addEventListener('visibilitychange', cancel);
    document.addEventListener('keydown', key, true);
    reveal();
    return () => {
      live = false;
      observer.disconnect();
      stop();
      last?.classList.remove('guide-spotlight');
      scene.removeEventListener('click', click, true);
      document.removeEventListener('visibilitychange', cancel);
      document.removeEventListener('keydown', key, true);
      lessons.skip();
    };
  }, [request, task, message, sheet, tracking, dismissGuide]);
  return (
    <>
      <span hidden ref={origin} />
      {!sheet &&
        (message ? (
          <button
            className="lesson-result"
            type="button"
            aria-live="polite"
            data-lesson-outcome={message.ok ? 'confirmed' : 'retry'}
            onClick={close}
          >
            {message.text}　收起
          </button>
        ) : (
          step && (
            <SpotlightCoach
              passive
              step={'scene-' + task}
              title={title}
              selector=".guide-spotlight"
              hint={step}
              onSkip={close}
            />
          )
        ))}
    </>
  );
}
