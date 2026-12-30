export type StarHallTabId = 'chart' | 'call' | 'roster' | 'reflection';

let pendingStarTab: StarHallTabId | null = null;

/** 供仙山/锁妖塔跳转至问道星盘时指定首落分页（如直达请星台） */
export function requestStarHallTab(tab: StarHallTabId) {
  pendingStarTab = tab;
}

export function consumeStarHallTab(): StarHallTabId | null {
  const next = pendingStarTab;
  pendingStarTab = null;
  return next;
}
