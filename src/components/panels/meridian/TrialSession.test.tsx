import { renderToStaticMarkup as draw } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FORCE, STRATEGIES } from '../../../engine/meridianDao/strategies';
import { createTrial, replayTrial, type TrialState } from '../../../engine/meridianDao/trial';
import { TrialFlow } from './TrialFlow';
import { pendingStory, TrialResult, TrialSession } from './TrialSession';

function verdict(trial: TrialState) {
  return draw(<TrialResult trial={trial} story={pendingStory(trial, {})}
    onNext={() => {}} onRetry={() => {}} />);
}

describe('守神六试 · 拨闸与落墨', () => {
  it('未择气闸不让手势连着花掉下一息，初试没有徒脉', () => {
    const initial = draw(<TrialSession trial={createTrial(1)} onMove={() => false} />);
    expect(initial.match(/<button[^>]*data-pulse-verb[^>]*disabled/g)).toHaveLength(4);
    expect(initial).not.toContain('data-pulse-point="student"');
    expect(initial).not.toContain('data-pulse-gate="student"');
  });

  it('惯路封住时不把气画到眉心，改走左脉才到，断口与去向都能读出', () => {
    const trial = createTrial(1);
    const map = draw(<TrialFlow trial={trial} picked="main" verb={null} onGate={() => {}} />);
    const detour = draw(<TrialFlow trial={trial} picked="mind" verb="rest" onGate={() => {}} />);
    expect(map).toContain('任督受阻');
    expect(map).toContain('data-pulse-link="main-mind" data-flow="no"');
    expect(detour).toContain('丹田、左脉、识海');
    expect(detour).toContain('data-pulse-link="left-mind" data-flow="yes"');
  });

  it('同是破封，未施法与燃血贯冲不能画成同样的路', () => {
    const trial = replayTrial(2, STRATEGIES[2].slice(0, 1))!;
    const view = (rush: boolean) => draw(<TrialFlow trial={trial} picked="break" verb={rush ? 'rush' : null} onGate={() => {}} />);
    expect(view(false)).toContain('data-pulse-link="lung-main" data-flow="no"');
    expect(view(true)).toContain('data-pulse-link="lung-main" data-flow="yes"');
  });

  it('渡徒不忘自身，只有真有余气才画出左脉回流', () => {
    const trial = createTrial(4);
    const lending = draw(<TrialFlow trial={trial} picked="student" verb="seal" onGate={() => {}} />);
    const short = draw(<TrialFlow trial={trial} picked="student" verb="rest" onGate={() => {}} />);
    expect(lending).toContain('data-pulse-link="right-student" data-flow="yes"');
    expect(lending).toContain('data-pulse-link="left-mind" data-flow="yes"');
    expect(short).toContain('data-pulse-link="left-mind" data-flow="no"');
  });

  it('首试失守不给题名；已有初折抉择，重入同试不再索取', () => {
    const loss = replayTrial(1, Array(2).fill({ gate: 'main', verb: 'rest' }))!;
    expect(loss.status).toBe('lost');
    expect(verdict(loss)).not.toContain('题名');
    expect(verdict(loss)).toContain('回看六试');
    const win = replayTrial(1, STRATEGIES[1])!;
    expect(verdict(win)).toContain('题名 · 寒潭一缕');
    expect(pendingStory(win, { 1: 'lend' })).toBeUndefined();
  });

  it('回看只逐日重演真经历，守神七日和燃血三日各自如实记述', () => {
    const calm = verdict(replayTrial(3, STRATEGIES[3])!);
    const force = verdict(replayTrial(3, FORCE)!);
    expect(calm.match(/<li>/g)).toHaveLength(7);
    expect(force.match(/<li>/g)).toHaveLength(3);
    expect(calm).toContain('守神亲证');
    expect(force).toContain('燃血破关');
    expect(force).not.toContain('守神亲证');
  });
});
