import assert from 'node:assert/strict'
import {deal,view,reveal,play,targets,territoryTarget,endGame,tick} from '../lib/game.ts'

const seats=Array.from({length:4},(_,i)=>({name:'Seat '+i,avatar:i,bot:false}))
const wire=(game,i)=>JSON.parse(JSON.stringify(view(game,i)))
function hidden(board){
  assert.ok(!('face' in board))
  assert.deepEqual(board.targets,[])
  assert.deepEqual(board.pileTargets,[])
  assert.equal(board.territoryTarget,null)
  for(const player of board.players){
    for(const k of ['hand','pile','key'])assert.ok(!(k in player))
  }
}
function check(game){
  const current=game.players[game.turn]
  const complete=game.order.length===game.players.length
  for(let i=0;i<game.players.length;i++){
    const data=wire(game,i)
    if(i===game.turn&&!current.bot&&!game.ready&&!complete){
      assert.equal(data.face,current.hand[0])
      assert.deepEqual(data.targets,targets(game))
      assert.equal(data.territoryTarget,territoryTarget(game))
    }else{
      hidden(data)
      // Switching two unplayed cards must not change anything a bystander receives.
      if(current.hand.length>1){
        const copy=structuredClone(game)
        const hand=copy.players[game.turn].hand
        ;[hand[0],hand[1]]=[hand[1],hand[0]]
        assert.deepEqual(wire(copy,i),data)
      }
    }
    game.players.forEach((p,j)=>assert.equal(data.players[j].top,p.pile.at(-1)))
    game.center.forEach((p,j)=>assert.equal(data.center[j].top,p.at(-1)))
  }
  hidden(wire(game,-1))
}
for(const n of [2,3,4]){
 const g=deal(seats.slice(0,n),'room',0)
 check(g)
 let steps=0
 while(g.order.length<n&&steps++<1200){
   const to=territoryTarget(g)?'territory':targets(g)[0]
   assert.ok(play(g,to,steps))
   check(g)
 }
 assert.equal(g.order.length,n)
}
// Moving a card off the territory must never expose the untouched facing card.
const deck=Array.from({length:52},(_,i)=>i)
const g=deal(seats,'room',0,deck)
g.players[3].pile=[39]
g.players[3].hand=[40,41,42]
check(g)
assert.ok(play(g,'territory',50))
check(g)
assert.equal(wire(g,0).center[3].top,39)
assert.equal(wire(g,3).face,40)
assert.ok(play(g,'s3',60))
assert.equal(wire(g,1).center[3].top,40)
assert.equal(wire(g,3).face,41)
check(g)
tick(g,g.deadline)
check(g)
assert.equal(wire(g,2).players[3].top,41)
endGame(g)
check(g)
const pass=deal(seats,'pass',100)
check(pass)
reveal(pass,200)
check(pass)
play(pass,'p'+pass.turn,300)
check(pass)
const quick=deal([seats[0],{...seats[1],bot:true}],'quick',0)
check(quick)
console.log('Facing card privacy passed for 2–4 players, bots, shared-device handoff, timeout, consecutive plays and early finish')
