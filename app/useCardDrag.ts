import {useLayoutEffect,useRef} from 'react'
import {bindCardDrag,type DropHandler} from '../lib/gesture'

export function useCardDrag(enabled:boolean,step:number,drop:DropHandler){
 const latest=useRef(drop)
 useLayoutEffect(()=>{latest.current=drop})
 useLayoutEffect(()=>{
   if(enabled)return bindCardDrag(step,(...args)=>latest.current(...args))
 },[enabled,step])
}
