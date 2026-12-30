import { getItemIdentity } from '../engine/itemCatalog';
import type { previewArenaVictory, previewCuratedOption } from '../engine/treasurePreview';

import type { encounterReceipt } from '../engine/battleRewards/encounter23';
export type Receipt = ReturnType<typeof encounterReceipt>;

export function creditedLines({ledger, detail, standing, entry}: Receipt) {
  const lines = new Set<string>();
  for (const {kind,id,delta} of ledger.amounts) {
    const name = getItemIdentity(kind,id)?.name;
    if (name && delta > 0) lines.add(name+' +'+delta);
  }
  if (standing.prestigeDelta) lines.add('永久威望 +'+standing.prestigeDelta);
  for (const {kind,id,after} of ledger.collection) {
    if (after && kind !== 'codex') {
      const name = getItemIdentity(kind,id)?.name;
      if (name) lines.add(name);
    }
  }
  for (const item of [detail.fixedGrant, detail.additionalGrant]) {
    if (!item) continue;
    const name = getItemIdentity(item.kind,item.itemId)?.name;
    if (name) lines.add(name+' '+item.toStar+'星');
  }
  if (entry.openNewChoice) lines.add('新得择宝匣');
  if (entry.oldHead) lines.add('旧匣保留');
  return [...lines];
}
export type Choice = NonNullable<ReturnType<typeof previewCuratedOption>>;
// Only the live head has proof of origin. No association by candidate names or saved IDs.
export const headOrigin = new WeakMap<object, string>();

export function rewardLines(prize: NonNullable<ReturnType<typeof previewArenaVictory>>['fixed'], includeBalances = true) {
  const equip = prize.equipmentGrant;
  return [
    ...Object.entries(includeBalances ? prize.resources : {}).filter(([,n])=>n>0).map(([id,n])=>
      (getItemIdentity('resource',id)?.name ?? '洗练石')+' +'+n),
    ...(prize.prestige ? ['永久威望 +'+prize.prestige] : []),
    ...prize.starCoresAdded.map(id=>getItemIdentity('star-core',id)?.name),
    ...prize.spiritFiresAdded.map(id=>getItemIdentity('spirit-fire',id)?.name),
    ...prize.blueprints.map(b=>getItemIdentity('blueprint',b.id)?.name),
    ...(equip ? [getItemIdentity(equip.kind,equip.itemId)?.name+' '+equip.toStar+'星'] : []),
  ].filter((v):v is string=>!!v);
}
