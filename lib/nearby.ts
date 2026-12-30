import {deal,endGame,givePenalty,play,tick,view,type Board,type Game,type Seat} from './game'

export type RoomInput = {
 op:string; key:string; name:string; avatar:number; code:string; to?:string; step?:number; revision?:number
}
export type RoomReply = {
 code:string;me:number;host:number;members:Seat[];board:Board|null;now:number;revision:number
 received?:number;closed?:boolean;error?:string;unchanged?:boolean
}
export type RoomResult = Partial<RoomReply>
type Member=Seat & {key:string}

// The host phone is the authoritative game engine. Guests receive exactly the same
// redacted Board used by internet rooms; the full deck never leaves the host.
export class NearbyRoom {
 readonly code=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('')
 private members:Member[]=[]
 private game?:Game
 private revision=0
 private closed=false
 handle(input:RoomInput,now=Date.now()):RoomResult{
   const {op,key,step,to}=input
   if(this.closed)return {closed:true,error:'The host closed this nearby room.'}
   let me=this.members.findIndex(m=>m.key===key)
   const before=JSON.stringify([this.members,this.game])
   if((op==='create'&&!this.members.length || op==='join'&&me<0)){
     if(this.game)return {error:'This game has already started.'}
     if(this.members.length>=4)return {error:'This room is full.'}
     const name=String(input.name||'').trim().slice(0,16)||'Guest'
     const seat:Member={key,name,avatar:[0,1,2,3].includes(input.avatar)?input.avatar:0,bot:false}
     let suffix=2
     while(this.members.some(m=>m.name===seat.name))seat.name=name.slice(0,13)+' '+suffix++
     while(this.members.some(m=>m.avatar===seat.avatar))seat.avatar=(seat.avatar+1)%4
     me=this.members.push(seat)-1
   }
   if(me<0)return {error:'Not connected to this room.',closed:true}
   if(op==='leave'){
     if(me===0){this.closed=true;return {closed:true}}
     if(!this.game)this.members.splice(me,1)
     else{
       this.members[me].bot=true;this.members[me].key=''
       this.game.players[me].bot=true
       if(this.game.turn===me&&this.game.deadline)this.game.deadline=Math.min(this.game.deadline,now+1050)
     }
     this.revision++
     return {closed:true}
   }
   if(op==='start'&&me===0&&this.members.length>=2&&!this.game)this.game=deal(this.members,'room',now)
   else if(op==='end'&&me===0&&this.game)endGame(this.game)
   else if(op==='again'&&me===0&&this.game?.order.length===this.members.length){
     this.members=this.members.filter(m=>!m.bot);this.game=undefined
   }else if(this.game){
     const g=this.game
     if(!tick(g,now)&&g.step===step){
       if(op==='penalty')givePenalty(g,me,now)
       else if(op==='move'&&g.turn===me&&typeof to==='string'&&/^(territory|(?:territory:)?[ps][0-3])$/.test(to))play(g,to,now)
     }
   }
   if(JSON.stringify([this.members,this.game])!==before)this.revision++
   if(op==='poll'&&input.revision===this.revision)return {unchanged:true,revision:this.revision,now,received:now}
   return {code:this.code,me,host:0,members:this.members.map(({name,avatar,bot})=>({name,avatar,bot})),board:this.game?view(this.game,me):null,revision:this.revision,now,received:now}
 }
}

// QR codes are only for exchanging WebRTC signaling, not credentials or cards.
// No external STUN/TURN servers or signaling endpoints are used.
type Signal={v:1;kind:'offer'|'answer';code:string;sdp:string}
export function encodeSignal(kind:Signal['kind'],code:string,sdp:string){
 return 'PEN1.'+btoa(JSON.stringify({v:1,kind,code,sdp}))
}
export function decodeSignal(text:string,kind:Signal['kind']):Signal{
 try{
   if(!text.startsWith('PEN1.'))throw Error()
   const data=JSON.parse(atob(text.trim().slice(5))) as Signal
   if(data.v!==1||data.kind!==kind||!/^[A-Z2-9]{6}$/.test(data.code)||typeof data.sdp!=='string'||!data.sdp.startsWith('v=0')||data.sdp.length>15000)throw Error()
   return data
 }catch{throw Error('Invalid '+kind+' code. Scan the other phone’s Penalty QR.')}
}
function waitIce(pc:RTCPeerConnection){
 return new Promise<void>((resolve,reject)=>{
   if(pc.iceGatheringState==='complete'){resolve();return}
   const finish=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);resolve()}
   const check=()=>{if(pc.iceGatheringState==='complete')finish()}
   const timer=setTimeout(finish,7000)
   pc.addEventListener('icegatheringstatechange',check)
 }).then(()=>{
   if(!pc.localDescription?.sdp.includes('a=candidate:'))throw Error('No local connection found. Use QR turns or connect both phones to the same hotspot.')
 })
}
function waitOpen(channel:RTCDataChannel){
 return new Promise<void>((resolve,reject)=>{
   if(channel.readyState==='open'){resolve();return}
   const finish=(ok:boolean)=>{clearTimeout(timer);channel.removeEventListener('open',opened);channel.removeEventListener('close',closed);if(ok)resolve();else reject(Error('Could not connect. Check the hotspot or try Pass & play.'))}
   const opened=()=>finish(true),closed=()=>finish(false)
   const timer=setTimeout(closed,18000)
   channel.addEventListener('open',opened,{once:true});channel.addEventListener('close',closed,{once:true})
 })
}
export type NearbyTransport={code:string;host:boolean;request:(input:RoomInput)=>Promise<RoomResult>;close:()=>void}
export class NearbyHost implements NearbyTransport {
 readonly host=true
 readonly room=new NearbyRoom()
 readonly code=this.room.code
 private peers=new Set<RTCPeerConnection>()
 private pending?:RTCPeerConnection
 async request(input:RoomInput){return this.room.handle(input)}
 async invite(){
   this.cancelInvite()
   const pc=new RTCPeerConnection({iceServers:[]})
   this.pending=pc
   const channel=pc.createDataChannel('penalty')
   const seatKey=crypto.randomUUID()
   let joined=false
   channel.onmessage=event=>{
     try{
       const {id,input}=JSON.parse(event.data) as {id:number;input:RoomInput}
       if(typeof id!=='number'||!input||typeof input.key!=='string')return
       if(!joined&&input.op!=='join')return
       if(!['poll','join','move','penalty','leave'].includes(input.op))return
       const result=this.room.handle({...input,key:seatKey})
       if(input.op==='join'&&!result.error)joined=true
       if(input.op==='leave')joined=false
       channel.send(JSON.stringify({id,result}))
     }catch{}
   }
   channel.onclose=()=>{
     if(joined)this.room.handle({op:'leave',key:seatKey,name:'',avatar:0,code:this.code})
     pc.close();this.peers.delete(pc)
   }
   await pc.setLocalDescription(await pc.createOffer())
   await waitIce(pc)
   return encodeSignal('offer',this.code,pc.localDescription!.sdp)
 }
 async accept(text:string){
   const answer=decodeSignal(text,'answer')
   if(answer.code!==this.code||!this.pending)throw Error('That answer is not for this invitation.')
   const pc=this.pending
   await pc.setRemoteDescription({type:'answer',sdp:answer.sdp})
   this.peers.add(pc);this.pending=undefined
   // Guest join is confirmed by the host's room polling.
 }
 cancelInvite(){this.pending?.close();this.pending=undefined}
 close(){this.cancelInvite();for(const pc of this.peers)pc.close();this.peers.clear()}
}
export class NearbyGuest implements NearbyTransport {
 readonly host=false
 private pc=new RTCPeerConnection({iceServers:[]})
 private channel?:RTCDataChannel
 private nextId=0
 private requests=new Map<number,{resolve:(value:RoomResult)=>void;reject:(reason:Error)=>void;timer:ReturnType<typeof setTimeout>}>()
 private channelReady:Promise<RTCDataChannel>
 constructor(readonly code:string){
   this.channelReady=new Promise(resolve=>{this.pc.ondatachannel=event=>{
     const c=event.channel;this.channel=c
     c.onmessage=event=>{
       try{
         const {id,result}=JSON.parse(event.data)
         const pending=this.requests.get(id)
         if(pending){clearTimeout(pending.timer);this.requests.delete(id);pending.resolve(result)}
       }catch{}
     }
     resolve(c)
   }})
 }
 async answer(offer:Signal){
   await this.pc.setRemoteDescription({type:'offer',sdp:offer.sdp})
   await this.pc.setLocalDescription(await this.pc.createAnswer())
   await waitIce(this.pc)
   return encodeSignal('answer',this.code,this.pc.localDescription!.sdp)
 }
 async connected(){
   let timer:ReturnType<typeof setTimeout>|undefined
   try{
     const channel=await Promise.race([this.channelReady,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('Host did not connect. Check the hotspot and scan again.')),60000)})])
     await waitOpen(channel)
   }finally{clearTimeout(timer)}
 }
 async request(input:RoomInput):Promise<RoomResult>{
   if(this.channel?.readyState!=='open')throw Error('Nearby connection lost.')
   const id=++this.nextId
   return new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>{this.requests.delete(id);reject(Error('Nearby connection lost.'))},5000)
     this.requests.set(id,{resolve,reject,timer})
     this.channel!.send(JSON.stringify({id,input}))
   })
 }
 close(){
   for(const pending of this.requests.values()){clearTimeout(pending.timer);pending.reject(Error('Nearby room closed.'))}
   this.requests.clear();this.pc.close()
 }
}
