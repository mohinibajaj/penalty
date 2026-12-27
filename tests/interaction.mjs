import assert from 'node:assert/strict'
import {hitTest,previewPlacement,seatName} from '../lib/interaction.ts'
import {deal,play,view} from '../lib/game.ts'

assert.equal(seatName(' ',2),'Guest 3')
assert.equal(seatName(' Ana ',0),'Ana')
const zones=[{to:'s1',left:108,right:182,top:207,bottom:311},{to:'s2',left:195,right:269,top:207,bottom:311},{to:'p1',left:215,right:289,top:395,bottom:499}]
assert.equal(hitTest(zones,237,264,14),'s2')
assert.equal(hitTest(zones,182,244,14),'s1')
assert.equal(hitTest(zones,191,250,14),'s2')
assert.equal(hitTest(zones,275,505,14),'p1')
assert.equal(hitTest(zones,30,420,14),undefined)

// Screenshot regression: K starts the center, 9 clubs and 4 hearts are
// on the territories, and the active player is holding 8 diamonds.
const g=deal([0,1].map(i=>({name:'Guest '+(i+1),avatar:i,bot:false})),'room',0)
const rest=Array.from({length:52},(_,i)=>i).filter(n=>![12,38,34,16,46].includes(n))
g.start=12
g.center=[[12],[],[38],[]]
g.players[0].hand=rest.splice(0,12)
g.players[0].pile=[...rest.splice(0,13),34]
g.players[1].hand=[46,...rest.splice(0,9)]
g.players[1].pile=[...rest,16]
const b=view(g,g.turn)
assert.equal(b.turn,1)
assert.equal(b.face,46)
assert.equal(b.players[1].size,14)
assert.deepEqual(b.targets,['p1'])
assert.equal(b.territoryTarget,null)
const projected=previewPlacement(b,'p1')
assert.equal(projected.players[1].top,46)
assert.equal(projected.face,undefined)
assert.equal(b.players[1].top,16)
assert.equal(b.face,46)
assert.equal(previewPlacement(b,'s3'),b)
assert.equal(play(g,'p1',500),true)
assert.equal(g.turn,0)
assert.deepEqual(projected.players,view(g,g.turn).players)
assert.equal(g.players[1].penalties,0)

const seats=[0,1,2,3].map(i=>({name:'Guest '+i,avatar:i,bot:false}))
let checked=0
for(let k=0;k<50;k++){
 const game=deal(seats,'room',0)
 while(game.order.length!==4 && game.step<1000){
   const before=view(game,game.turn)
   const target=before.territoryTarget?'territory':before.targets[0]
   const projected=previewPlacement(before,target)
   assert.ok(play(game,target,game.step))
   assert.equal(projected.last,game.last)
   assert.equal(projected.lastCard,game.lastCard)
   assert.deepEqual(projected.center,view(game,game.turn).center)
   checked++
 }
 assert.equal(game.order.length,4)
}
console.log('Screenshot scenario, phone drop zones, guest names and',checked,'predicted placements passed')
