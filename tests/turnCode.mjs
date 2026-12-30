import assert from 'node:assert/strict'
import {deal,play,reveal,view,territoryTarget,targets} from '../lib/game.ts'
import {encodeTurn,decodeTurn} from '../lib/turnCode.ts'
for(const n of [2,3,4]){
 const id=crypto.randomUUID()
 const seats=Array.from({length:n},(_,i)=>({name:'आशा 😊 '+i,avatar:i,bot:false}))
 let game=deal(seats,'pass',0)
 for(let i=1;i<1300&&game.order.length<n;i++){
   if(game.ready){
     const code=encodeTurn(game,id)
     const {game:copy}=decodeTurn(code)
     assert.deepEqual(copy.players,game.players)
     assert.equal(view(copy,copy.turn).face,undefined)
     assert.deepEqual(copy.center,game.center)
     assert.equal(copy.missedPile,game.missedPile)
     assert.throws(()=>decodeTurn(code,{id,step:game.step}))
     assert.throws(()=>decodeTurn(code,{id:crypto.randomUUID(),step:0}))
     game=copy
     reveal(game,i)
   }
   assert.throws(()=>encodeTurn(game,id))
   assert.ok(play(game,territoryTarget(game)?'territory':targets(game)[0],i))
 }
 assert.equal(game.order.length,n)
}
assert.throws(()=>decodeTurn('TURN1.abcdef'))
console.log('Network-free QR handoffs passed for complete 2–4 player games, including private cards and stale codes')
