// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { createInitialState } from '../../engine/saveEngine';
import { useWorldStore } from '../../store/worldStore';
import SwordDeck from './SwordDeck';

vi.mock('./SwordTutorial', () => ({
  SwordTutorial: (props: Record<string, () => void>) =>
    ['onComplete', 'onSkip', 'onExit'].map(id => <button key={id} data-sword={id} onClick={props[id]} />),
}));

it('全部玩法首次进演练，通关、跳过和退出都回主殿，重开不再强制演练', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
  const exit = vi.fn();
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const find = (id: string) => host.querySelector<HTMLButtonElement>('[data-sword="' + id + '"]');
  const click = (id: string) => act(() => find(id)!.click());
  const open = () => act(() => root.render(<SwordDeck mode="tomb" startTutorial onExit={exit}/>));
  const previous = useWorldStore.getState();
  try {
    useWorldStore.setState({ ...createInitialState(10), realmIndex: 1 });
    open();
    expect(host.textContent).toContain('寒潭初问剑');
    click('tutorial');
    click('onComplete');
    expect(find('shallow')?.disabled).toBe(false);
    act(() => root.render(null));
    open();
    for (const id of ['onSkip','onExit']) {
      expect(find('prologue')).toBeNull();
      click('rehearse');
      click('read');
      click(id);
      expect(find('puzzles')?.disabled).toBe(false);
    }
    expect(exit).not.toHaveBeenCalled();
    click('exit');
    expect(exit).toHaveBeenCalledOnce();
  } finally {
    act(() => root.unmount());
    host.remove();
    useWorldStore.setState(previous);
    vi.unstubAllGlobals();
  }
});
