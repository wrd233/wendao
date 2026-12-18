import { getItemIdentity } from '../engine/itemCatalog';
import type { arenaVictoryReceipt, previewArenaVictory, previewCuratedOption } from '../engine/treasurePreview';

export type Receipt = NonNullable<ReturnType<typeof arenaVictoryReceipt>>;
export type Choice = NonNullable<ReturnType<typeof previewCuratedOption>>;
// Only the live head has proof of origin. No association by candidate names or saved IDs.
export const headOrigin = new WeakMap<object, string>();

export function rewardLines(prize: NonNullable<ReturnType<typeof previewArenaVictory>>['fixed']) {
  const equip = prize.equipmentGrant;
  return [
    ...Object.entries(prize.resources).filter(([,n])=>n>0).map(([id,n])=>
      (getItemIdentity('resource',id)?.name ?? '洗练石')+' +'+n),
    ...(prize.prestige ? ['永久威望 +'+prize.prestige] : []),
    ...prize.starCoresAdded.map(id=>getItemIdentity('star-core',id)?.name),
    ...prize.spiritFiresAdded.map(id=>getItemIdentity('spirit-fire',id)?.name),
    ...prize.blueprints.map(b=>getItemIdentity('blueprint',b.id)?.name),
    ...(equip ? [getItemIdentity(equip.kind,equip.itemId)?.name+' '+equip.toStar+'星'] : []),
  ].filter((v):v is string=>!!v);
}
