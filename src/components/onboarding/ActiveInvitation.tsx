import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { InvitationId } from '../../data/progressionEconomy/invitations';
import { isBattleActive } from '../../engine/combat/battleActivity';
import { invitationTarget } from '../../engine/tutorialDirector';
import { useWorldStore as store } from '../../store/worldStore';
import type { StoryPortrait } from '../../data/storyScript';
import { portraitFile } from '../chronicle/InkAvgBlocking';
import { useSceneUi } from '../layout/SceneUi';
import { Action, SilkScroll, VoiceStrip } from '../system';
import '../../styles/scenes/homecoming.css';

interface InvitationScript {
  title: string;
  speaker: string;
  portrait?: StoryPortrait;
  line: string;
  note?: string;
}

const invitations: Record<InvitationId, InvitationScript> = {
  core_tower_cultivation: {
    title: '去试第一关？',
    speaker: '门内人',
    portrait: 'keeper',
    line: '冷就进来。塔门在背后，先看一眼。',
    note: '只到塔前，何时出手由你。',
  },
  star_call_altar: {
    title: '去请星台看看？',
    speaker: '台边纸条',
    line: '风大。十枚请星令，我拿砚台压着了。',
    note: '先看首礼位置，何时领、请谁来都由你定。',
  },
  gear_form_compare: {
    title: '两把兵，哪把顺手？',
    speaker: '兵架旁',
    portrait: 'keeper',
    line: '试试分量。手里趁不趁，比我说得准。',
  },
  world_boss_1: {
    title: '去看一眼镇世碑？',
    speaker: '守碑人',
    portrait: 'lantern-keeper',
    line: '石上这道裂，可不是我凿的。来看？',
    note: '先看旧敌招式与讨伐代价，不会直接用令。',
  },
  nascent_clones: {
    title: '让分身走哪条路？',
    speaker: '崖边另一个你',
    portrait: 'traveler',
    line: '咱俩，总得有一个肯下山吧。',
    note: '只去看看空席和差事，不代派。',
  },
  mahayana_ascension: {
    title: '仙门已开，去照心镜？',
    speaker: '镜前人',
    portrait: 'ferryman-guest',
    line: '临走前，再看看你舍不得的东西。',
    note: '先看留下什么、如何应劫。你点了头，才动身。',
  },
};

export function ActiveInvitation({ blocked }: { blocked: boolean }) {
  const { followGuide, navigateTo, openSheet } = useSceneUi();
  const id = store((s) => s.invitations?.visible);
  const epoch = store((s) => s.saveEpoch);
  const life = store((s) => s.reincarnationCount);
  const occupied = useRef(blocked);
  useLayoutEffect(() => {
    occupied.current = blocked;
  }, [blocked]);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    let busy = false;
    let timer = 0;
    // Presentation waits for quiet. The invitation clock still observes every real input.
    let quietAfter = 0;
    const held = new Set<string>();
    const free = () =>
      live &&
      !occupied.current &&
      performance.now() >= quietAfter &&
      !document.querySelector('[data-v16-whisper], [data-practice-active="true"]') &&
      !held.size &&
      !isBattleActive() &&
      !document.querySelector('dialog[open], [role="dialog"]:not([hidden])') &&
      !document.activeElement?.matches('input,textarea,select,[contenteditable="true"]');

    function sample() {
      const ticket = store.getState().observeInvitation(false, busy || !free());
      if (!ticket) return;
      busy = true;
      void store.getState().presentInvitation(ticket, free).finally(() => {
        busy = false;
      });
    }

    // Count genuine input immediately, but let the resulting navigation, dialog or fight take priority.
    function activity(event: KeyboardEvent | PointerEvent | WheelEvent) {
      if (!event.isTrusted || ('repeat' in event && event.repeat)) return;
      const key = 'code' in event ? event.code : 'pointerId' in event ? String(event.pointerId) : '';
      if (event.type.endsWith('down')) held.add(key);
      else held.delete(key);
      if (!event.type.endsWith('up') && event.type !== 'pointercancel') {
        store.getState().observeInvitation(true, true);
      }
      window.clearTimeout(timer);
      quietAfter = performance.now() + 3600;
      timer = window.setTimeout(sample, 3650);
    }

    function reset() {
      held.clear();
      window.clearTimeout(timer);
      store.getState().observeInvitation(false, true);
    }

    const inputs = ['pointerdown', 'pointerup', 'pointercancel', 'keydown', 'keyup', 'wheel'] as const;
    inputs.forEach((name) => window.addEventListener(name, activity, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', reset);
    window.addEventListener('blur', reset);
    reset();
    const clock = window.setInterval(sample, 10_000);
    return () => {
      live = false;
      inputs.forEach((name) => window.removeEventListener(name, activity, true));
      document.removeEventListener('visibilitychange', reset);
      window.removeEventListener('blur', reset);
      window.clearInterval(clock);
      window.clearTimeout(timer);
    };
  }, [epoch, life]);

  if (!id || blocked) return null;
  const script = invitations[id];
  const portraitPath = script.portrait && portraitFile(script.portrait)
    ? `${import.meta.env.BASE_URL}${portraitFile(script.portrait)}`
    : undefined;

  function answer(targetId: InvitationId, skip: boolean) {
    const s = store.getState();
    const target = !skip && invitationTarget(s, targetId, Date.now());
    if (!s.answerInvitation({ id: targetId, epoch, life }, skip)) {
      setError('没能保存，先别关掉这一页，稍后再试。');
      return;
    }
    setError('');
    if (!target) return;
    switch (target.id) {
      case 'core_tower_cultivation':
        return navigateTo('combat');
      case 'star_call_altar':
        return followGuide({ system: 'talents', anchor: 'read-first-ten', hint: '请星首礼' });
      case 'gear_form_compare':
        return target.offer ? openSheet('shell:curated') : navigateTo('gear');
      case 'world_boss_1':
        return openSheet('shell:world-boss');
      case 'nascent_clones':
        return followGuide({ system: 'clones', anchor: 'clone-job-' + target.slot, hint: '选择差事' });
      case 'mahayana_ascension':
        return followGuide({ system: 'prestige', anchor: 'ascend-start', hint: '查看仙门' });
    }
  }

  const skip = () => answer(id, true);

  return (
    <SilkScroll
      title={script.title}
      eyebrow="山中来邀"
      purpose="choice"
      onClose={skip}
      actions={
        <div className="wd-invite-actions">
          <div className="wd-invite-dismiss-group">
            <Action
              tone="secondary"
              size="compact"
              verb="略过"
              ariaLabel="略过，往后不再邀这件事"
              testId="invite-dismiss"
              onIntent={skip}
            />
            <span className="wd-invite-dismiss-hint">往后不再邀这件事</span>
          </div>
          <Action
            tone="battle"
            size="compact"
            verb="去看看"
            testId="invite-accept"
            onIntent={() => answer(id, false)}
          />
        </div>
      }
    >
      <section className="wd-invite-body" data-testid="active-invite" data-node-id={id}>
        <VoiceStrip
          className="wd-invite-voice"
          speaker={script.speaker}
          portrait={portraitPath}
          eventKey={`invite-${id}-${epoch}`}
          line={script.line}
        />
        {script.note && <p className="wd-invite-note">{script.note}</p>}
        {error && (
          <p role="alert" className="wd-t2" style={{ color: 'var(--wd-loss)' }}>
            {error}
          </p>
        )}
      </section>
    </SilkScroll>
  );
}
