// An opted-in player acts only after a real actionable clue. No synthetic damage/proof/grants.
import assert from 'node:assert/strict'
export function fulfillRite(g, tick) {
  const s=g.store.getState, before=s(),record=[]
  if(s().pendingOfflineSummary)s().dismissOfflineSummary()
  assert.equal(s().attemptBreakthrough(),'ascension','lives.law.ready-for-gate')
  if(!s().ascensionMirrorCleared){
    const duel=s().createCultivationDuel('mirror');assert(duel,'lives.law.real-mirror')
    g.setBattleActive(duel,true);let n=0,w=0
    for(;n<18000&&!duel.getHud().result;n++){
      const q=n/117;duel.setPointerTarget({x:470+250*Math.cos(q),y:260+150*Math.sin(q)})
      if(n%48===0){duel.castUltimate();duel.triggerDash()}if(n%63===0)duel.castStyleSkill();if(n%68===0)duel.triggerParry()
      duel.step();if((n+1)%120===0&&!duel.getHud().result){tick(120*g.DUEL_STEP*1000);w=n+1}
    }
    g.setBattleActive(duel,false);if(n>w)tick((n-w)*g.DUEL_STEP*1000)
    assert.equal(duel.getHud().result,'victory','lives.law.real-mirror-result');record.push({mirrorTicks:n,result:'victory'})
  }
  assert(s().beginAscension(),'lives.law.begin-consented')
  let steps=0
  while(s().ascensionTrial){
    assert(++steps<=260,'lives.law.rite-bounded');const trial=s().ascensionTrial
    if(trial.strikeTimeLeft<=.5&&!trial.guard){
      const pick=trial.strike>5&&trial.relicCharges?'relic':trial.strike>3&&trial.lawCharges?'law':'spirit'
      s().defendAscension(pick);record.push({strike:trial.strike,guard:pick})
    }
    tick((trial.strikeTimeLeft>.50000001?trial.strikeTimeLeft-.45:.25)*1000)
  }
  assert.equal(s().realmIndex,11,'lives.law.real-ascension');assert.equal(s().reincarnationCount,before.reincarnationCount)
  assert.equal(s().ascensionCount,before.ascensionCount+1)
  return {action:'acknowledged-ascension',life:s().reincarnationCount+1,realm:s().realmIndex,age:s().ascensionCount,actual:record}
}
