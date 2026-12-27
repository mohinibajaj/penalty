import {useEffect,useState} from 'react'
import {CARD_MS} from '../lib/game'

export default function Clock({deadline,offset,paused,title}:{deadline:number,offset:{current:number},paused:number,title:string}){
 const [,redraw]=useState(0)
 useEffect(()=>{
   if(!deadline||paused)return
   const timer=setInterval(()=>redraw(n=>n+1),200)
   return ()=>clearInterval(timer)
 },[deadline,paused])
 const remaining=Math.max(0,Math.min(CARD_MS,deadline-(paused||Date.now()+offset.current)))
 return <>
  <strong title={title}><span>{title}</span>{!!deadline&&<em>{Math.ceil(remaining/1000)}s</em>}</strong>
  {!!deadline&&<div className="progress"><div style={{width:remaining*100/CARD_MS+'%',background:remaining<=5000?'#ff785f':''}}/></div>}
 </>
}
