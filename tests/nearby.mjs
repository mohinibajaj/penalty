import assert from 'node:assert/strict'
import {NearbyRoom,encodeSignal,decodeSignal} from '../lib/nearby.ts'
import {CARD_MS} from '../lib/game.ts'
const room=new NearbyRoom(), t=100000
const send=(key,op,fields={},now=t)=>room.handle({key,op,name:'Guest',avatar:0,code:room.code,...fields},now)
assert.equal(send('host','create').members.length,1)
assert.equal(send('guest','join').members.length,2)
assert.equal(send('third','join').members.length,3)
assert.equal(send('fourth','join').members.length,4)
assert.ok(send('fifth','join').error)
assert.equal(send('guest','start').board,null)
const board=send('host','start').board
assert.equal(board.players.length,4)
const keys=['host','guest','third','fourth']
for(let i=0;i<4;i++){
 const other=send(keys[i],'poll').board
 assert.equal(other.face!==undefined, i===board.turn)
 assert.ok(!('hand' in other.players[0]))
 assert.ok(!('pile' in other.players[0]))
}
const active=keys[board.turn], activeBoard=send(active,'poll').board
assert.equal(send(keys[(board.turn+1)%4],'move',{step:board.step,to:activeBoard.targets[0]}).board.step,board.step)
assert.equal(send(active,'move',{step:board.step+100,to:activeBoard.targets[0]}).board.step,board.step)
const moved=send(active,'move',{step:board.step,to:activeBoard.targets[0]}).board
assert.ok(moved.step>board.step)
const timeout=send('host','poll',{},t+CARD_MS+1).board
assert.ok(timeout.step>moved.step)
const ended=send('host','end').board
assert.equal(ended.order.length,4)
assert.equal(send('host','again').board,null)
assert.equal(send('guest','leave').closed,true)
assert.equal(send('host','poll').members.length,3)
assert.equal(send('host','leave').closed,true)
assert.equal(send('third','poll').closed,true)
const text=encodeSignal('offer',room.code,'v=0\r\n')
assert.equal(decodeSignal(text,'offer').code,room.code)
assert.throws(()=>decodeSignal(text,'answer'))
console.log('Nearby authoritative room, private views, four seats, game rules, timeout, host permissions and signaling passed')
