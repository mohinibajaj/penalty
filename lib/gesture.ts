import {hitTest,type DropZone} from './interaction'
type Source='hand'|'territory'
type Point={clientX:number,clientY:number}
type Session={
  id:number,kind:'touch'|'pointer',source:Source,el:HTMLElement,
  x:number,y:number,touch:boolean,zones:DropZone[],step:number,
  lifted:boolean,card:HTMLElement,over?:HTMLElement|null,dx:number,dy:number
}

export type DropHandler=(source:Source,to?:string,tap?:boolean)=>void
export function bindCardDrag(step:number,drop:DropHandler){
   const drag:{current:Session|null}={current:null}
   // Let an ordinary pointer tap reach the button's accessible click handler.
   // Swallow the compatibility click immediately following a completed drag.
   let dragEndedAt=-Infinity
   function suppressClick(e:MouseEvent){
     if(e.detail && performance.now()-dragEndedAt<450){
       e.preventDefault();e.stopImmediatePropagation();dragEndedAt=-Infinity
     }
   }
   function reset(){
     const d=drag.current
     if(!d)return
     drag.current=null
     d.card.style.removeProperty('transform')
     d.el.classList.remove('lifted')
     d.over?.classList.remove('dropOver')
     if(d.kind==='pointer'&&d.el.hasPointerCapture?.(d.id))d.el.releasePointerCapture(d.id)
   }
   function begin(target:EventTarget|null,pt:Point,id:number,kind:Session['kind'],touch:boolean){
     if(!(target instanceof Element))return
     const el=target.closest<HTMLElement>('[data-source]')
     const card=el?.querySelector<HTMLElement>('.card')
     if(!el||!card)return
     if(drag.current){
       // On Safari touchstart can follow pointerdown. Use the native touch stream.
       if(kind!=='touch'||drag.current.kind==='touch')return
       reset()
     }
     const zones=Array.from(document.querySelectorAll<HTMLElement>('[data-pile]'))
       .filter(p=>p!==el).map(p=>{
         const {left,top,right,bottom}=p.getBoundingClientRect()
         return {to:p.dataset.pile!,left,top,right,bottom}
       })
     const r=el.getBoundingClientRect()
     drag.current={kind,id,touch,source:el.dataset.source as Source,el,card,step,
       x:pt.clientX,y:pt.clientY,dx:r.left+r.width/2-pt.clientX,dy:r.top+r.height/2-pt.clientY,
       lifted:false,zones}
     if(kind==='pointer')try{el.setPointerCapture(id)}catch{/* Window listeners still receive the gesture. */}
   }
   function location(d:Session,p:Point){
     const x=p.clientX,y=p.clientY
     return hitTest(d.zones,x,y,d.touch?14:5)??hitTest(d.zones,x+d.dx,y+d.dy,d.touch?13:4)
   }
   function move(d:Session,p:Point){
     const x=p.clientX-d.x,y=p.clientY-d.y
     if(!d.lifted&&Math.hypot(x,y)<(d.touch?12:5))return
     if(!d.lifted){d.lifted=true;d.el.classList.add('lifted')}
     d.card.style.transform='translate3d('+x+'px,'+y+'px,0) scale(1.04)'
     const to=location(d,p)
     if(to!==d.over?.dataset.pile){
       d.over?.classList.remove('dropOver')
       d.over=to?document.querySelector<HTMLElement>('[data-pile="'+to+'"]'):null
       d.over?.classList.add('dropOver')
     }
   }
   function end(d:Session,p:Point){
     const tap=!d.lifted&&Math.hypot(p.clientX-d.x,p.clientY-d.y)<(d.touch?13:8)
     const target=tap?undefined:location(d,p)
     reset()
     if(d.kind==='pointer'&&tap&&d.source==='territory')return
     if(d.kind==='pointer'&&!tap)dragEndedAt=performance.now()
     if(d.step===step&&d.el.isConnected)drop(d.source,target,tap)
   }
   function pointerStart(e:PointerEvent){
     dragEndedAt=-Infinity
     if(e.isPrimary&&e.button===0)begin(e.target,e,e.pointerId,'pointer',e.pointerType==='touch')
   }
   function pointerMove(e:PointerEvent){
     const d=drag.current
     if(d?.kind==='pointer'&&d.id===e.pointerId)move(d,e)
   }
   function pointerEnd(e:PointerEvent){
     const d=drag.current
     if(d?.kind==='pointer'&&d.id===e.pointerId)end(d,e)
   }
   function cancel(e:PointerEvent){
     if(drag.current?.kind==='pointer'&&drag.current.id===e.pointerId)reset()
   }
   function touchStart(e:TouchEvent){
     if(e.touches.length!==1){reset();return}
     const p=e.changedTouches[0]
     if(!p)return
     begin(e.target,p,p.identifier,'touch',true)
     if(drag.current?.kind==='touch'&&e.cancelable)e.preventDefault()
   }
   function touchChange(e:TouchEvent){
     const d=drag.current
     if(d?.kind!=='touch')return
     const p=Array.from(e.changedTouches).find(t=>t.identifier===d.id)
     if(!p)return
     if(e.cancelable)e.preventDefault()
     if(e.type==='touchend')end(d,p)
     else move(d,p)
   }
   const c=new AbortController()
   const opts={capture:true,passive:false,signal:c.signal}
   window.addEventListener('click',suppressClick,opts)
   window.addEventListener('pointerdown',pointerStart,opts)
   window.addEventListener('pointermove',pointerMove,opts)
   window.addEventListener('pointerup',pointerEnd,opts)
   window.addEventListener('pointercancel',cancel,opts)
   window.addEventListener('touchstart',touchStart,opts)
   window.addEventListener('touchmove',touchChange,opts)
   window.addEventListener('touchend',touchChange,opts)
   window.addEventListener('touchcancel',reset,opts)
   window.addEventListener('blur',reset,opts)
   window.addEventListener('orientationchange',reset,opts)
   document.addEventListener('visibilitychange',reset,opts)
   return ()=>{c.abort();reset()}
}
