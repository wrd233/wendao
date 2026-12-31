import { it,expect } from 'vitest'
import { LIVE } from '../../data/v15Combat'
import { combatFixture } from './combatFixtures'
import { startVolley, divert } from './chemistry'
import { advanceTactics, tactics, profileFor } from './tactics'
import { crossProjectile, defendPlayer, guardianHit, trackCasts } from './primitives'
import type { Shot } from './types'

for(const node of LIVE.nodes.filter(n=>n.nodeKey==='G0')) for(const good of [true,false])
  it(node.primitiveId+(good?' 裸卡原生后件':' 单条件反证'),()=>{
    const id=node.guardianId
    const ally=id==='chen_yi'?'bo_qing':'chen_yi'
    const {s,rows}=combatFixture([id,ally])
    s.tick=108
    s.obstacles=[]
    Object.assign(s.player,{x:0,y:0,hp:1000,maxHp:1000})
    const [g,m]=s.guardians!
    Object.assign(g,{x:0,y:0,hp:60,shield:0})
    Object.assign(m,{x:1,y:0,cdSkill:48,energy:60})
    const d=tactics(s)
    expect(d.nodes.get(id)?.nodeKey).toBe('G0')
    const [e,f,h]=s.enemies=Array.from({length:3},(_,i)=>({...s.enemies[0],hp:1000,role:'追' as const,
      x:1+i*.5,y:0,id:i+1,spawnTick:0,poise:0,openUntil:228}))
    const shot:Shot={x:.5,y:0,vx:.1,vy:0,until:288,source:1,damage:1}
    s.shots=[shot]
    switch(id) {
      case 'long_gong': case 'bai_ningbing': case 'qihai_laozu': case 'hong_lian': {
        if(id==='hong_lian') {
          s.player.x=2
          s.player.dashUntil=120
          shot.x=1.4
          if(good)d.footprint={x:0,y:0,tick:1}
        } else if(id==='qihai_laozu') d.core={enemy:e,uid:'core',until:198,received:0}
        else shot.blockable=good
        if(id==="long_gong"||id==="qihai_laozu")g.x=1
        const removed=crossProjectile(s,shot,{x:.4,y:0},e)
        if(id==='long_gong') expect(removed).toBe(good)
        if(id==='bai_ningbing') expect(shot.frozenUntil).toBe(good?156:undefined)
        if(id==='qihai_laozu') {
          if(!good)d.core=undefined
          s.tick=132
          advanceTactics(s)
          expect(d.core?.received??0).toBe(Number(good))
        }
        break
      }
      case 'chen_yi':
        m.x=2.4
        guardianHit(s,m,good?m.hp:1,e)
        expect(m.reviveProgress).toBe(good?54:0)
        break
      case 'chu_du':
        guardianHit(s,g,good?70:50,e)
        expect(g.hp).toBe(good?1:60)
        break
      case 'lu_weiyin':
        s.obstacles=[{id:1,kind:'earth_wall',hp:2,maxHp:2,radius:.25,ownerId:id,x:.5,y:0,until:240,color:''}]
        expect(defendPlayer(s,e,good?300:249)).toBe(good?150:249)
        break
      case 'zi_shan':
        s.hazards=[{start:44,end:good?144:157,source:1,white:true,sequence:1,shape:'line',from:e,to:s.player,radius:1,damage:1,name:'读条'}]
        trackCasts(s)
        expect(s.hazards).toHaveLength(good?0:1)
        break
      default: {
        if(id==='feng_jiuge'&&!good)m.cdSkill=23
        if(id==='wu_yong'){e.x=0; s.player.aim={x:0,y:0}; f.x=1.6;h.x=1.9;if(!good)Object.assign(h,{role:'王'})}
        if(id==='hei_loulan') {f.x=.6;f.y=.2;if(!good)Object.assign(f,{role:'王'})}
        if(id==='dongfang_changfan'&&good)s.pickups=[{id:1,kind:'star_orb',x:.1,y:0,power:1,color:'',until:180}]
        if(id==='xing_su'||id==='you_hun') s.zones=[{id:2,kind:id==='xing_su'?'star_chess':'black_hole',x:0,y:0,
          radius:3,ownerId:id,until:id==='xing_su'&&!good?108:240,color:'',power:1,swallowedShots:0}]
        const v=startVolley(s,'劈',[e],{x:1,y:0})!
        divert(s,v,100,id==='hei_loulan'||id==='bo_qing'&&good,id==='you_hun'&&good?20:0,(a,b)=>a.hp-=b)
        if(id==='feng_jiuge')expect(m.cdSkill).toBe(good?24:23)
        if(id==='wu_yong')expect(f.x).toBeCloseTo(good?.4:1.6)
        if(id==='you_hun')expect(f.hp).toBe(good?980:1000)
      }
    }
    const paid=rows.filter(r=>r.type==='ticket'&&r.accepted)
    expect(paid).toHaveLength(good||id==='qihai_laozu'?1:0)
    const changes=rows.filter(r=>r.accepted&&r.type===node.observationType)
    expect(changes.length>0).toBe(good)
    for(const c of changes) expect(c).toMatchObject({origin:'derived',parentID:paid[0].rootEventID,terminal:true})
  })

it('105 个节点各自按当世有效转数与养成选一套参数，拒绝封印',()=>{
  const {s}=combatFixture(['long_gong'])
  for(const n of LIVE.nodes.filter(n=>n.nodeKey!=='G0')) {
    const g={...s.guardians![0],id:n.guardianId,guLevel:30,apertureCount:9,engraveLevel:60,rank:n.unlockRealmIdx}
    expect(profileFor(g,n.nodeKey)).toMatchObject({...n,operation:{kind:'variant'}})
    expect(profileFor({...g,rank:g.rank-1},n.nodeKey).nodeKey).toBe('G0')
    expect(profileFor({...g,guLevel:0,apertureCount:0,engraveLevel:0},n.nodeKey).nodeKey).toBe('G0')
  }
})
