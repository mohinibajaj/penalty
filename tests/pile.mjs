import assert from 'node:assert/strict'
import {deal,play,view,targets,tick,reveal,givePenalty,endGame,pileTargets} from '../lib/game.ts'
import {previewPlacement} from '../lib/interaction.ts'

const seats=Array.from({length:4},(_,i)=>({name:'Seat '+i,avatar:i,bot:false}))
function setup(mode='room'){
  const g=deal(seats,mode,0,Array.from({length:52},(_,i)=>i))
  if(g.ready)reveal(g,1)
  // The king of diamonds opens. Six of spades can go to either five.
  g.players[3].pile=[39,5]
  g.players[3].hand=[9,10,11]
  g.players[0].pile=[4]
  g.players[0].hand=[8,1]
  g.players[1].pile=[17]
  g.players[1].hand=[7,2]
  return g
}
const cards=g=>g.players.reduce((n,p)=>n+p.hand.length+p.pile.length,0)+g.center.flat().length
for(const mode of ['pass','quick','room']){
  const g=setup(mode)
  const count=cards(g)
  assert.deepEqual(pileTargets(g),['p0','p1'])
  assert.deepEqual(view(g,1).pileTargets,[])
  assert.equal(play(g,'territory:p2',5),false)
  const b=view(g,3)
  assert.equal(previewPlacement(b,'territory:p2'),b)
  const optimistic=previewPlacement(b,'territory:p1')
  assert.equal(optimistic.players[1].top,5)
  assert.equal(optimistic.face,9)
  assert.equal(play(g,'territory:p1',10),true)
  assert.equal(g.players[1].pile.at(-1),5)
  assert.equal(g.turn,3)
  assert.equal(g.deadline,30010)
  assert.equal(view(g,0).face,undefined)
  assert.deepEqual(pileTargets(g),['s3'])
  assert.ok(play(g,'territory:s3',20))
  assert.equal(view(g,3).face,9)
  assert.equal(cards(g),count)
  assert.ok(play(g,'p3',30))
  assert.equal(g.missedPile,undefined)
  assert.equal(givePenalty(g,0,35),false)
}
for(const mode of ['room','pass']){
 for(const timeout of [false,true]){
  const g=setup(mode)
  const count=cards(g)
  if(timeout)assert.ok(tick(g,g.deadline))
  else assert.ok(play(g,'p3',100))
  assert.equal(g.turn,0)
  assert.equal(g.missedPile,3)
  assert.equal(g.players[3].penalties,0)
  assert.equal(givePenalty(g,3,30001),false)
  assert.equal(givePenalty(g,8,30001),false)
  const deadline=g.deadline
  const from=mode==='pass'?0:1
  const card=g.players[from].hand.at(-1)
  assert.ok(givePenalty(g,from,30002))
  assert.equal(givePenalty(g,2,30003),false)
  assert.equal(g.players[3].penalties,1)
  assert.equal(g.players[3].hand.at(-1),card)
  assert.equal(g.deadline,deadline)
  assert.equal(g.turn,0)
  if(g.ready)reveal(g,30002)
  assert.equal(view(g,0).face,8)
  assert.equal(view(g,3).face,undefined)
  assert.equal(cards(g),count)
 }
}
const center=setup()
center.players[3].pile=[39]
center.players[3].hand=[5,9]
assert.deepEqual(targets(center),[])
assert.equal(play(center,'p0',3),false)
assert.ok(play(center,'p3',4))
assert.equal(center.missedPile,3)
assert.equal(center.players[3].penalties,0)
assert.ok(givePenalty(center,0,5))
assert.equal(center.players[3].penalties,1)

const both=setup()
both.players[3].pile=[39]
both.players[3].hand=[12,9]
assert.ok(play(both,'s0',1))
assert.equal(both.missedPile,undefined)
assert.ok(play(both,'p3',2))
assert.equal(both.missedPile,3)
assert.equal(givePenalty(both,1,both.deadline),false)
assert.ok(play(both,'p0',5))
assert.equal(givePenalty(both,1,6),false)

const early=setup()
play(early,'p3',2)
endGame(early)
assert.equal(givePenalty(early,0,3),false)
const last=setup()
last.players[0].hand=[8]
last.players[0].pile=[]
play(last,'p3',1)
assert.ok(givePenalty(last,0,2))
assert.deepEqual(last.order,[0])
assert.equal(last.turn,1)
const bot=setup('quick')
bot.players[0].bot=true
play(bot,'p3',1)
tick(bot,bot.deadline)
assert.equal(bot.players[3].penalties,1)
console.log('Pile destinations, hand privacy, priority, claims, expiry, bots and final-card transfers passed')
