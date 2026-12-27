import assert from 'node:assert/strict'
import {deal,play,targets,tick,reveal,view,territoryTarget,endGame,placeAt} from '../lib/game.ts'
const seats=Array.from({length:4},(_,i)=>({name:'Player '+i,avatar:i,bot:false}))
const deck=Array.from({length:52},(_,i)=>i)
const g=deal(seats,'pass',0,deck)
assert.equal(g.turn,3)
assert.equal(g.start,12)
assert.deepEqual(g.center[3],[51])
assert.equal(view(g,g.turn).face,undefined)
reveal(g,500)
g.players[3].hand=[39,1]
g.players[1].pile=[12]
assert.deepEqual(targets(g),['s3'])
assert.equal(play(g,'p1',501),false)
assert.equal(tick(g,30499),false)
assert.equal(tick(g,30500),true)
assert.equal(g.players[3].penalties,1)
assert.deepEqual(g.players[3].hand,[1,0])
assert.equal(g.turn,0)
assert.equal(g.ready,true)
reveal(g,31000)
g.players[0].hand=[2]
g.players[0].pile=[4,6]
play(g,'p0',31010)
assert.deepEqual(g.players[0].hand,[2,6,4])
let longest=0,stuck=0
for (const n of [2,3,4]){
 for(let i=0;i<150;i++){
  const g=deal(seats.slice(0,n),'room',0)
  assert.equal(g.turn,51%n)
  while(g.order.length<n&&g.step<5000){
    assert.ok(play(g,territoryTarget(g)?"territory":targets(g)[0],g.step))
    const all=[...g.center.flat(),...g.players.flatMap(p=>[...p.hand,...p.pile])]
    assert.equal(all.length,52)
    assert.equal(new Set(all).size,52)
  }
  if(g.step===5000)stuck++
  longest=Math.max(longest,g.step)
 }
}
console.log({longest,stuck})
assert.equal(stuck,0)
const other=deal(seats,'room',0,deck)
other.players[3].hand=[5,6]
other.players[0].pile=[4]
other.players[2].pile=[17]
assert.deepEqual(targets(other),['p0','p2'])
play(other,'p2',5)
assert.equal(other.turn,3)
assert.equal(other.deadline,30005)
play(other,'p2',25)
assert.deepEqual(other.order,[3])
assert.equal(other.turn,0)
assert.equal(other.players[2].pile.at(-1),6)
const final=deal(seats.slice(0,2),'room',0,deck)
final.players[1].hand=[12]
assert.ok(play(final,'s0',100))
assert.deepEqual(final.order,[1,0])
assert.equal(final.deadline,0)

// Human deadlines restart at the move time, including consecutive cards.
for(const mode of ['pass','quick','room']){
 const game=deal(seats,mode,100,deck)
 if(mode!=='room')reveal(game,100)
 assert.equal(game.deadline,30100)
 game.players[3].hand=[39,40,21,9]
 assert.equal(play(game,'s3',110),true)
 assert.equal(game.turn,3)
 assert.equal(view(game,game.turn).face,40)
 assert.equal(game.deadline,30110)
 assert.equal(tick(game,5200),false)
 assert.equal(play(game,'s3',5600),true)
 assert.equal(view(game,game.turn).face,21)
 assert.equal(game.deadline,35600)
 assert.equal(play(game,'p3',5601),true)
 assert.equal(game.players[3].pile.at(-1),21)
 assert.equal(game.players[3].penalties,0)
 assert.equal(game.turn,0)
 if(mode==='pass'){
   assert.equal(game.deadline,0)
   reveal(game,5700)
   assert.equal(game.deadline,35700)
 }else assert.equal(game.deadline,35601)
}
const missed=deal(seats,'room',10,deck)
missed.players[3].hand=[39,2]
assert.equal(play(missed,'p3',11),true)
assert.equal(missed.turn,0)
assert.equal(missed.players[3].penalties,1)
assert.equal(missed.deadline,30011)
// Play a territory Ace on the King, then its two, without consuming the hand.
for(const mode of ['room','quick','pass']){
 const game=deal(seats,mode,0,deck)
 if(mode!=='room')reveal(game,100)
 const p=game.players[3], prior=[...p.hand]
 p.pile=[26,40,39]
 assert.equal(view(game,game.turn).territoryTarget,'s3')
 assert.equal(play(game,'territory',300),true)
 assert.equal(game.deadline,30300)
 assert.equal(game.turn,3)
 assert.equal(view(game,game.turn).players[3].top,40)
 assert.equal(play(game,'territory',800),true)
 assert.deepEqual(p.hand,prior)
 assert.deepEqual(game.center[3],[51,39,40])
 assert.equal(play(game,'territory',900),false)
 assert.equal(game.deadline,30800)
 assert.deepEqual(p.pile,[26])
 p.pile=[12]
 assert.equal(territoryTarget(game),'s0')
 assert.equal(play(game,'territory',950),true)
 assert.equal(play(game,'territory',990),false)
 assert.equal(p.pile.length,0)
 assert.deepEqual(game.center[0],[12])
 endGame(game)
 assert.equal(tick(game,1e6),false)
 assert.equal(play(game,'territory',1000),false)
 assert.equal(play(game,'p3',1000),false)
 assert.equal(game.order.length,4)
 assert.equal(game.deadline,0)
 assert.equal(view(game,game.turn).face,undefined)
}
const early=deal(seats,'room',0,deck)
early.order=[2]
early.players[2].hand=[]
early.players[0].hand=[1,2]
early.players[1].hand=[3]
early.players[1].pile=[9]
early.players[3].hand=[4,5,6]
endGame(early)
assert.deepEqual(early.order,[2,0,1,3])
assert.deepEqual(early.order.map((_,i)=>placeAt(view(early,early.turn),i)),[1,2,2,4])
const tie=deal(seats,'room',0,deck)
tie.players[3].pile=[0]
endGame(tie)
assert.equal(placeAt(view(tie,tie.turn),1),1)
console.log('Timer, instant placement, territory plays and early scoring passed')
