import assert from 'node:assert/strict';
import { MAIN_QUEST, type MainQuestProgress } from '../../../src/data/mainQuest';
import { REALMS } from '../../../src/data/realms';
import { storyGoalProgress } from '../../../src/engine/questEngine';
import { createInitialState, parseSave, SAVE_KEY } from '../../../src/engine/saveEngine';
import { useWorldStore } from '../../../src/store/worldStore';
import { saveSession } from '../../../src/store/saveSession';

const now = 1_790_000_000_000;
const disk = new Map<string, string>();
Object.defineProperties(globalThis, {
  window: { configurable: true, value: {} },
  localStorage: { configurable: true, value: {
    getItem: (key: string) => disk.get(key) ?? null,
    setItem: (key: string, value: string) => { disk.set(key, value); },
  } },
});
Date.now = () => now;
saveSession.load();
const quest: MainQuestProgress = {};
for (const { id } of MAIN_QUEST) {
  if (id === 'dispatch_clone') break;
  quest[id] = 'claimed';
}
const store = useWorldStore;
store.setState({ ...createInitialState(now, () => 0.5), realmIndex: 5, unlockedSystems: REALMS[5].unlocksSystems, mainQuest: quest, soundEnabled: false });
const state = store.getState;
const step = () => storyGoalProgress(state(), 'dispatch_clone');
const target = { kind: 'fixed', id: 'dispatch_clone' } as const;
const trace = [step()];
state().assignCloneJob(0, 'travel');
trace.push(step());
assert.deepEqual(trace[1], [1, 2], 'clone.first-assignment.early-credit');
assert.equal((await state().settleQuestReward(target)).ok, false, 'clone.first-assignment.early-payment');
state().assignCloneJob(1, 'travel');
trace.push(step());
assert.deepEqual(trace[2], [1, 2], 'clone.repeated-role.early-credit');
state().assignCloneJob(0, 'idle');
state().assignCloneJob(1, 'idle');
trace.push(step());
assert.deepEqual(trace[3], [0, 2], 'clone.withdrawal.progress');
state().assignCloneJob(0, 'travel');
state().assignCloneJob(1, 'tower');
assert.equal(state().mainQuest.dispatch_clone, 'complete', 'clone.two-roles.missing-proof');
const snapshot = disk.get(SAVE_KEY);
assert(snapshot);
const imported = parseSave(snapshot, now);
assert(imported);
store.setState(imported);
const before = state().spiritStones;
const receipt = await state().settleQuestReward(target);
const replay = await state().settleQuestReward(target);
assert.equal(receipt.ok, true);
assert.equal(replay.reason, 'already-claimed');
assert.equal(state().spiritStones - before, 100);
console.log(JSON.stringify({ setup:'controlled realm plus earlier claimed quests', trace, roles:state().clones.slots,
  receipt, replay, paid:state().spiritStones-before }));
