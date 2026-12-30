import {label,type Game} from './game'

// A handoff is a portable save for a trusted table. Only generate it between
// turns, never with a visible facing card or a timer running.
export function encodeTurn(g:Game,id:string){
 if(g.mode!=='pass'||!g.ready||g.deadline)throw Error('Finish your turn first.')
 const data=[id,g.step,g.turn,g.start,g.center,g.order,g.last,g.lastCard,g.missedPile??null,
  g.players.map(p=>[p.name,p.avatar,p.hand,p.pile,p.penalties]),g.history[0]]
 const bytes=new TextEncoder().encode(JSON.stringify(data))
 return 'TURN1.'+btoa(String.fromCharCode(...bytes))
}
const integer=(n:unknown,max:number)=>Number.isInteger(n)&&Number(n)>=0&&Number(n)<=max
export function decodeTurn(text:string,expected?:{id:string;step:number}){
 try{
   if(!text.startsWith('TURN1.')||text.length>3000)throw Error()
   const raw=Uint8Array.from(atob(text.slice(6)),c=>c.charCodeAt(0))
   const [id,step,turn,start,center,order,last,lastCard,missed,seats,line]=JSON.parse(new TextDecoder().decode(raw))
   if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id)||!integer(step,1e7)||!integer(start,12)||
     !Array.isArray(seats)||seats.length<2||seats.length>4||!integer(turn,seats.length-1)||
     !Array.isArray(center)||center.length!==4||!Array.isArray(order)||new Set(order).size!==order.length||
     order.some(i=>!integer(i,seats.length-1))||order.includes(turn)||order.length>=seats.length-1||
     typeof last!=='string'||!(/^[ps][0-3]$/).test(last)||!integer(lastCard,51)||
     (missed!==null&&!integer(missed,seats.length-1))||typeof line!=='string'||line.length>160)throw Error()
   const players=seats.map(([name,avatar,hand,pile,penalties],i)=>{
     if(typeof name!=='string'||name.length>16||!integer(avatar,3)||!Array.isArray(hand)||!Array.isArray(pile)||
       !integer(penalties,step)||(!hand.length)!==order.includes(i)||(order.includes(i)&&pile.length))throw Error()
     return {name,avatar,hand,pile,penalties,bot:false}
   })
   if(center.some((stack,i)=>!Array.isArray(stack)||stack.length>13||stack.some((v,j)=>v!==13*i+(start+j)%13)))throw Error()
   const cards=[...center.flat(),...players.flatMap(p=>[...p.hand,...p.pile])]
   if(cards.length!==52||new Set(cards).size!==52||cards.some(c=>!integer(c,51)))throw Error()
   if(expected&&(expected.id!==id||expected.step>=step))throw Error('stale')
   const game:Game={mode:'pass',ready:true,started:true,deadline:0,turn,start,players,center,order,step,
     last,lastCard,history:[line||'Last move '+label(lastCard)],missedPile:missed??undefined}
   return {game,id}
 }catch(e){
   if(e instanceof Error&&e.message==='stale')throw Error('Scan a newer turn from this game.')
   throw Error('Scan a Penalty turn QR from the other phone.')
 }
}
