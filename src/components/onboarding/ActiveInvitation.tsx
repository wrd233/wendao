import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { InvitationId } from '../../data/progressionEconomy/invitations';
import { isBattleActive } from '../../engine/combat/battleActivity';
import { invitationTarget } from '../../engine/tutorialDirector';
import { useWorldStore as store } from '../../store/worldStore';
import { InkDialog } from '../modals/InkDialog';
import { useSceneUi } from '../layout/SceneUi';

const invitations: Record<InvitationId, [string, string]> = {
  core_tower_cultivation: ['去试第一关？', '到塔前看看，准备好再亲自入塔。'],
  star_call_altar: ['去请星台看看？', '台上留了十枚请星令。何时领、请谁来，由你作主。'],
  gear_form_compare: ['两把兵，哪把顺手？', '看一看两种兵形，再决定用哪一把。'],
  world_boss_1: ['去看一眼镇世碑？', '已有讨伐令，可以先看首领的招式和讨伐代价。'],
  nascent_clones: ['让分身走哪条路？', '有一位分身闲着，去看看能派什么差事。'],
  mahayana_ascension: ['仙门已开，去照心镜？', '先看传承与应劫条件，亲自确认才动身。'],
};

export function ActiveInvitation({ blocked }: { blocked: boolean }) {
  const { followGuide, navigateTo, openSheet } = useSceneUi();
  const id = store(s => s.invitations?.visible);
  const epoch = store(s => s.saveEpoch);
  const life = store(s => s.reincarnationCount);
  const occupied = useRef(blocked);
  useLayoutEffect(() => { occupied.current = blocked; }, [blocked]);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true, busy = false, timer = 0;
    const held = new Set<string>();
    const free = () => live && !occupied.current && !held.size && !isBattleActive() &&
      !document.querySelector('dialog[open], [role="dialog"]:not([hidden])') &&
      !document.activeElement?.matches('input,textarea,select,[contenteditable="true"]');
    function sample() {
      const ticket = store.getState().observeInvitation(false, busy || !free());
      if (!ticket) return;
      busy = true;
      void store.getState().presentInvitation(ticket, free).finally(() => { busy = false; });
    }
    // Count genuine input immediately, but let the resulting navigation, dialog or fight take priority.
    function activity(event: KeyboardEvent | PointerEvent | WheelEvent) {
      if (!event.isTrusted || ('repeat' in event && event.repeat)) return;
      const key = 'code' in event ? event.code : 'pointerId' in event ? String(event.pointerId) : '';
      if (event.type.endsWith('down')) held.add(key);
      else held.delete(key);
      if (!event.type.endsWith('up') && event.type !== 'pointercancel') store.getState().observeInvitation(true, true);
      window.clearTimeout(timer);
      timer = window.setTimeout(sample, 550);
    }
    function reset() {
      held.clear();
      window.clearTimeout(timer);
      store.getState().observeInvitation(false, true);
    }
    const inputs = ['pointerdown','pointerup','pointercancel','keydown','keyup','wheel'] as const;
    inputs.forEach(name => window.addEventListener(name, activity, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', reset);
    window.addEventListener('blur', reset);
    reset();
    const clock = window.setInterval(sample, 10_000);
    return () => {
      live = false;
      inputs.forEach(name => window.removeEventListener(name, activity, true));
      document.removeEventListener('visibilitychange', reset);
      window.removeEventListener('blur', reset);
      window.clearInterval(clock);
      window.clearTimeout(timer);
    };
  }, [epoch, life]);

  if (!id || blocked) return null;
  const [title, detail] = invitations[id];
  function answer(id: InvitationId, skip: boolean) {
    const s = store.getState();
    const target = !skip && invitationTarget(s, id, Date.now());
    if (!s.answerInvitation({ id, epoch, life }, skip)) {
      setError('未能保存选择，请稍后再试。');
      return;
    }
    setError('');
    if (!target) return;
    switch (target.id) {
      case 'core_tower_cultivation': return navigateTo('combat');
      case 'star_call_altar': return followGuide({ system: 'talents', anchor: 'read-first-ten', hint: '请星首礼' });
      case 'gear_form_compare': return target.offer ? openSheet('shell:curated') : navigateTo('gear');
      case 'world_boss_1': return openSheet('shell:world-boss');
      case 'nascent_clones': return followGuide({ system: 'clones', anchor: 'clone-job-' + target.slot, hint: '选择差事' });
      case 'mahayana_ascension': return followGuide({ system: 'prestige', anchor: 'ascend-start', hint: '查看仙门' });
    }
  }
  const skip = () => answer(id, true);
  return <InkDialog title={title} eyebrow="山中来邀" onClose={skip}>
    <section className="v15-invite" data-testid="active-invite" data-node-id={id}>
      <p>{detail}</p>
      {error && <p role="alert">{error}</p>}
      <div className="v15-invite-actions">
        <button type="button" className="ink-action" data-testid="invite-dismiss" onClick={skip}>略过，不再提醒</button>
        <button type="button" className="ink-primary" data-testid="invite-accept" onClick={() => answer(id, false)}>去看看</button>
      </div>
    </section>
  </InkDialog>;
}
