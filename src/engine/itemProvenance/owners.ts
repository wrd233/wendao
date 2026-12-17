import type {GameState} from '../../types/game';
/** V21 does not assign an owner UID to ordinary inventory. Only the recorded gift is individually identified. */
export function genuineRelicOwners(s:GameState,id:string) {
  return {inInventory:s.ownedRelics.includes(id), loanedTo:Object.entries(s.sectTeaching).filter(([,x])=>x.relicId===id).map(([n])=>Number(n)),
    disciples:(s.lives?.students??[]).flatMap(p=>p.gift?.id===id?[{student:p.id,uid:p.gift.uid,life:s.reincarnationCount+1}]:[]),
    // Evidence about a former life only: not a present holder, duplicate lock or UID for a later inventory copy.
    archivedGiftRecords:(s.lives?.history??[]).flatMap(leaf=>leaf.students.flatMap(p=>p.gift?.id===id?[{
      asOf:'archived-life' as const,life:leaf.life,ending:leaf.ending,student:p.id,uid:p.gift.uid,
      starsAtGift:p.gift.stars,refinementAtGift:p.gift.refinement,currentHolderKnown:false,
    }]:[])),
    historical:s.historicalRelics.includes(id),inventoryUid:null,recordedFind:s.ownedRelics.includes(id)&&s.lives?.finds?.[id]?{...s.lives.finds[id]}:null};
}
