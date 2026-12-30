// Exercise the actual native event handlers without depending on device hardware.
import assert from 'node:assert/strict'
import {bindCardDrag} from '../lib/gesture.ts'
class MockCard extends EventTarget {
  constructor(source,pile,x,y){
    super()
    this.dataset={source,pile}
    this.x=x;this.y=y;this.isConnected=true
    this.style={removeProperty(k){delete this[k]}}
    this.classList={add(){},remove(){}}
  }
  closest(){return this.dataset.source?this:null}
  querySelector(){return this}
  getBoundingClientRect(){return {left:this.x,right:this.x+60,top:this.y,bottom:this.y+85,width:60,height:85}}
  setPointerCapture(id){this.id=id}
  hasPointerCapture(id){return id===this.id}
  releasePointerCapture(){this.id=null}
}
const hand=new MockCard('hand',undefined,100,400)
const own=new MockCard('territory','p1',210,400)
const center=new MockCard(undefined,'s3',250,200)
const other=new MockCard(undefined,'p0',205,80)
const zones=[own,center,other]
globalThis.Element=MockCard
globalThis.document=Object.assign(new EventTarget(),{
 querySelectorAll:()=>zones,
 querySelector:(s)=>zones.find(z=>s.includes(z.dataset.pile))
})
globalThis.window=new EventTarget()
function emit(name,target,x,y,id=5){
 const e=new Event(name,{cancelable:true})
 Object.defineProperty(e,'target',{value:target})
 const point={identifier:id,clientX:x,clientY:y}
 Object.assign(e,{touches:name==='touchend'?[]:[point],changedTouches:[point],isPrimary:true,pointerId:id,pointerType:'touch',button:0,...point})
 window.dispatchEvent(e)
 return e.defaultPrevented
}
const plays=[]
const off=bindCardDrag(1,(...item)=>plays.push(item))
// Touch-only Safari. A fast release can arrive before the first move callback.
assert.ok(emit('touchstart',hand,126,431))
emit('touchend',hand,246,459)
assert.deepEqual(plays.pop(),['hand','p1',false])
// Combined touch and pointer events should commit exactly once.
emit('pointerdown',own,237,450)
emit('touchstart',own,237,450)
emit('pointercancel',own,237,450)
assert.ok(emit('touchmove',own,268,250))
assert.ok(own.style.transform)
emit('touchend',own,268,250)
emit('pointerup',own,268,250)
assert.deepEqual(plays.splice(0),[['territory','s3',false]])
assert.equal(own.style.transform,undefined)
emit('touchstart',hand,126,441)
emit('touchcancel',hand,213,110)
emit('touchend',hand,213,110)
assert.equal(plays.length,0)
emit('pointerdown',hand,126,441)
emit('pointermove',hand,217,107)
emit('pointerup',hand,217,107)
assert.deepEqual(plays.pop(),['hand','p0',false])
emit('touchstart',own,229,424)
emit('touchend',own,230,425)
assert.deepEqual(plays.pop(),['territory',undefined,true])
emit('touchstart',hand,126,441)
off()
emit('touchend',hand,213,110)
assert.equal(plays.length,0)
console.log('Native gesture handlers passed touch, pointer, fast release, cancellation, tap and teardown checks')
// A small amount of finger drift must still select the top card.
const dispose=bindCardDrag(2,(...args)=>plays.push(args))
emit('touchstart',own,230,425)
emit('touchmove',own,238,430)
emit('touchend',own,238,430)
assert.deepEqual(plays.splice(0),[['territory',undefined,true]])
emit('touchstart',own,230,425)
emit('touchend',own,216,97)
assert.deepEqual(plays.splice(0),[['territory','p0',false]])
dispose()
