// A card is suit * 13 + rank. The first element of a hand and the last
// element of a territory are the respective top cards.
export const CARD_MS = 30_000
export const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K']
export const suits = ['♠','♥','♣','♦']
export const label = (n:number) => ranks[n%13]+suits[Math.floor(n/13)]
export type Seat = {name:string,avatar:number,bot:boolean}
export type Player = Seat & {hand:number[],pile:number[],penalties:number}
export type Mode = 'quick'|'pass'|'room'
export type Game = {
  endedEarly?:boolean, players:Player[], mode:Mode, turn:number, start:number, center:number[][], order:number[],
  deadline:number, step:number, history:string[], ready:boolean, last:string, lastCard:number,started:boolean
}
export function shuffled() {
  const deck = Array.from({length:52},(_,i)=>i)
  for(let i=51;i>0;i--){
    const j=Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*(i+1))
    ;[deck[i],deck[j]]=[deck[j],deck[i]]
  }
  return deck
}
function log(g:Game,line:string){
  g.history.unshift(line)
  g.history.length=Math.min(60,g.history.length)
}
export function deal(seats:Seat[],mode:Mode,now:number,deck=shuffled()):Game {
  const players=seats.map(({name,avatar,bot}):Player=>({name,avatar,bot,hand:[],pile:[],penalties:0}))
  deck.forEach((c,i)=>players[i%players.length].hand.push(c))
  const turn=51%seats.length, opener=players[turn].hand.pop()!
  const g:Game={players,mode,turn,start:opener%13,center:[[],[],[],[]],order:[],deadline:0,step:1,history:[],ready:false,last:'s'+Math.floor(opener/13),lastCard:opener,started:false}
  g.center[Math.floor(opener/13)].push(opener)
  log(g,players[turn].name+' opened with '+label(opener))
  begin(g,now,true,true)
  return g
}
function begin(g:Game,now:number,changed:boolean,first=false) {
  const bot=g.players[g.turn].bot
  g.ready=!bot && (g.mode==='pass' && changed || g.mode==='quick' && changed && !g.started)
  const spectatorsOnly=g.mode==='quick' && g.order.includes(0)
  const botTime=spectatorsOnly?340:first?1550:1050
  g.deadline=g.ready?0:now+(bot?botTime:CARD_MS)
}
export function reveal(g:Game,now:number){
  if(!g.ready)return
  g.ready=false; g.started=true
  g.deadline=now+CARD_MS
  g.step++
}
function centerFor(g:Game,id:number|undefined) {
  if(id===undefined)return null
  const suit=Math.floor(id/13),stack=g.center[suit]
  return stack.length<13 && (g.start+stack.length)%13===id%13?'s'+suit:null
}
export function territoryTarget(g:Game){
  if(g.ready||g.order.length===g.players.length)return null
  return centerFor(g,g.players[g.turn].pile.at(-1))
}
export function targets(g:Game) {
  if(g.order.length===g.players.length)return []
  const id=g.players[g.turn].hand[0],rank=id%13
  const center=centerFor(g,id)
  if(center)return [center]
  const others=g.players.flatMap((p,i)=>i!==g.turn && p.pile.length && (p.pile[p.pile.length-1]+1)%13===rank?['p'+i]:[])
  return others.length?others:['p'+g.turn]
}
function refill(g:Game,i:number){
  const p=g.players[i]
  if(p.hand.length || g.order.includes(i))return
  if(p.pile.length){
    p.hand=p.pile.reverse()
    p.pile=[]
    log(g,p.name+' picked up their territory')
  }else{
    g.order.push(i)
    log(g,p.name+' finished #'+g.order.length)
  }
}
function next(g:Game){
  for(let n=1;n<=g.players.length;n++){
    const i=(g.turn+n)%g.players.length
    if(!g.order.includes(i))return i
  }
  return g.turn
}
export function play(g:Game,to:string,now:number) {
  if(g.ready || g.order.length===g.players.length)return false
  const i=g.turn, p=g.players[i], own='p'+i
  if(to==='territory'){
    const destination=territoryTarget(g)
    if(!destination)return false
    const c=p.pile.pop()!
    g.center[+destination[1]].push(c)
    log(g,p.name+' moved '+label(c)+' from their territory to the center')
    g.last=destination
    g.lastCard=c
    g.step++
    begin(g,now,false)
    return true
  }
  const valid=targets(g), timeout=to==='time'
  if(timeout)to=own
  if(!valid.includes(to) && to!==own)return false
  const c=p.hand.shift()!, dest=+to[1], table=to[0]==='s'
  const missed=to===own && !valid.includes(own)
  if(table) g.center[dest].push(c)
  else g.players[dest].pile.push(c)
  if(missed){
    const j=next(g),donor=g.players[j]
    p.hand.push(donor.hand.shift()!)
    p.penalties++
    refill(g,j)
  }
  const action=missed?'missed '+label(c)+' • +1 penalty':timeout?'timed out • '+label(c):table?'played '+label(c)+' to the center':to===own?'kept '+label(c):'sent '+label(c)+' to '+g.players[dest].name
  refill(g,i)
  log(g,p.name+' '+action)
  g.last=to
  g.lastCard=c
  g.step++
  if(g.order.length>=g.players.length-1){
    if(g.order.length===g.players.length-1)g.order.push(next(g))
    g.deadline=0
    return true
  }
  if(to===own || g.order.includes(i))g.turn=next(g)
  begin(g,now,g.turn!==i)
  return true
}
export function endGame(g:Game){
  if(g.order.length===g.players.length)return
  const left=(i:number)=>g.players[i].hand.length+g.players[i].pile.length
  const remaining=g.players.map((_,i)=>i).filter(i=>!g.order.includes(i))
  g.order.push(...remaining.sort((a,b)=>left(a)-left(b)))
  g.endedEarly=true
  g.ready=false
  g.deadline=0
  g.step++
  log(g,'Game ended early')
}
export function tick(g:Game,now:number) {
  if(g.deadline && now>=g.deadline) {
    return play(g,g.players[g.turn].bot?(territoryTarget(g)?'territory':targets(g)[0]):'time',now)
  }
  return false
}
// Explicit public fields keep unplayed cards and private move hints out
// of every other player's response. The room handler supplies the seat index.
export function view(g:Game,viewer:number) {
  const canSee=viewer===g.turn&&!g.players[g.turn].bot&&!g.ready&&g.order.length<g.players.length
  return {
    mode:g.mode,turn:g.turn,start:g.start,order:g.order,endedEarly:g.endedEarly,
    deadline:g.deadline,step:g.step,history:g.history,ready:g.ready,last:g.last,lastCard:g.lastCard,
    players:g.players.map(({name,avatar,bot,hand,pile,penalties})=>({
      name,avatar,bot,penalties,count:hand.length,size:pile.length,top:pile.at(-1)
    })),
    center:g.center.map(s=>({top:s.at(-1),size:s.length})),
    face:canSee?g.players[g.turn].hand[0]:undefined,
    territoryTarget:canSee?territoryTarget(g):null,
    targets:canSee?targets(g):[]
  }
}
export type Board=ReturnType<typeof view>

// Finished players retain their positions. Unfinished players can share a place.
export function placeAt(b:Board,index:number){
  if(!b.endedEarly)return index+1
  const left=(i:number)=>b.players[i].count+b.players[i].size
  const cards=left(b.order[index])
  return cards===0?index+1:b.order.findIndex(i=>left(i)===cards)+1
}
