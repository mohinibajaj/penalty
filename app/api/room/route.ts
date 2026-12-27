import { env } from 'cloudflare:workers'
import {deal,endGame,givePenalty,play,tick,view,type Game,type Seat} from '../../../lib/game'

type Room={members:(Seat & {key:string})[],game?:Game}
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n%32]).join('')
const reply=(data:object)=>Response.json(data,{headers:{'Cache-Control':'no-store'}})
export async function POST(request:Request) {
  const received=Date.now()
  const db=env.DB!
  const input=await request.json() as Record<string,unknown>
  const {op,key,step,to}=input
  const name=String(input.name||'').trim().slice(0,16)||'Guest'
  const avatar=[0,1,2,3].includes(Number(input.avatar))?Number(input.avatar):0
  if(typeof key!=='string'||!/^[a-f0-9-]{36}$/.test(key))return reply({error:'Please reload to reconnect.'})
  const seat={name,avatar,bot:false,key}
  const code=op==='create'?newCode():String(input.code)
  if(!/^[A-Z2-9]{6}$/.test(code))return reply({error:'Enter a six-character code.'})
  const cutoff=Date.now()-24*3600000
  if(op==='create'){
    await db.prepare('DELETE FROM games WHERE updated < ?').bind(cutoff).run()
    await db.prepare('INSERT INTO games VALUES (?, ?, 0, ?)').bind(code,JSON.stringify({members:[seat]}),Date.now()).run()
  }
  for(let attempt=0;attempt<5;attempt++){
    const row=await db.prepare('SELECT state,revision FROM games WHERE code=? AND updated>=?').bind(code,cutoff).first<{state:string,revision:number}>()
    if(!row)return reply({error:'Room closed or code not found.',closed:true})
    const r:Room=JSON.parse(row.state)
    let me=r.members.findIndex(p=>p.key===key)
    if(op==='join' && me<0){
      if(r.game)return reply({error:'This game has already started.'})
      if(r.members.length>=4)return reply({error:'This room is full.'})
      let suffix=2
      while(r.members.some(m=>m.name===seat.name)){
        seat.name=name==='Player 1'?'Player '+suffix:name.slice(0,13)+' '+suffix
        suffix++
      }
      while(r.members.some(m=>m.avatar===seat.avatar))seat.avatar=(seat.avatar+1)%4
      me=r.members.push(seat)-1
    }
    if(me<0)return reply({error:'You are no longer in this room.',closed:true})
    const now=Date.now()
    if(op==='poll'&&input.revision===row.revision&&(!r.game?.deadline||r.game.deadline>now)){
      return reply({unchanged:true,received,now:Date.now(),revision:row.revision})
    }
    if(op==='leave'){
      if(!r.game) r.members.splice(me,1)
      else {
        r.members[me].bot=true
        r.members[me].key=''
        r.game.players[me].bot=true
        if(r.game.turn===me && r.game.deadline)r.game.deadline=Math.min(r.game.deadline,now+1050)
      }
      if(!r.members.some(m=>!m.bot)){
        const gone=await db.prepare('DELETE FROM games WHERE code=? AND revision=?').bind(code,row.revision).run()
        if(!gone.meta.changes)continue
        return reply({closed:true})
      }
    }
    const host=r.members.findIndex(m=>!m.bot)
    if(op==='start'&&me===host&&r.members.length>=2&&!r.game){
      r.game=deal(r.members,'room',now)
    }else if(op==='end'&&me===host&&r.game){
      endGame(r.game)
    }else if(op==='again' &&me===host&&r.game?.order.length===r.members.length){
      r.members=r.members.filter(m=>!m.bot)
      me=0
      delete r.game
    }else if(r.game){
      const g=r.game
      // Every player sees the same server clock. Reject stale and out-of-turn inputs.
      if(!tick(g,now)&&g.step===step){
        if(op==='penalty')givePenalty(g,me,now)
        else if(op==='move'&&g.turn===me&&typeof to==='string'&&/^(territory|(?:territory:)?[ps][0-3])$/.test(to)){
          play(g,to,now)
        }
      }
    }
    const state=JSON.stringify(r)
    if(state!==row.state){
      const result=await db.prepare('UPDATE games SET state=?,revision=revision+1,updated=? WHERE code=? AND revision=?').bind(state,now,code,row.revision).run()
      if(!result.meta.changes)continue
    }
    return reply({code,me,host:r.members.findIndex(m=>!m.bot),members:r.members.map(({avatar,name,bot})=>({avatar,name,bot})),board:r.game?view(r.game,me):null,received,now:Date.now(),revision:row.revision+Number(state!==row.state)})
  }
  return reply({error:'Table busy. Please try again.'})
}
