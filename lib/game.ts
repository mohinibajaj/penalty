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
  missedPile?:number, endedEarly?:boolean, players:Player[], mode:Mode, turn:number, start:number, center:number[][], order:number[],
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
function destinations(g:Game,card:number|undefined){
  if(card===undefined||g.order.length===g.players.length)return []
  const center=centerFor(g,card)
  if(center)return [center]
  return g.players.flatMap((p,i)=>i!==g.turn && p.pile.length && (p.pile.at(-1)!+1)%13===card%13?['p'+i]:[])
}
export function pileTargets(g:Game){
  if(g.ready)return []
  const p=g.players[g.turn]
  const moves=destinations(g,p.pile.at(-1))
  return moves[0]?.startsWith('p')&&centerFor(g,p.hand[0])?[]:moves
}
export function territoryTarget(g:Game){
  return pileTargets(g)[0]??null
}
export function targets(g:Game):string[] {
  if(g.order.length===g.players.length)return []
  const p=g.players[g.turn]
  const moves=destinations(g,p.hand[0])
  if(moves[0]?.startsWith('p')&&centerFor(g,p.pile.at(-1)))return []
  return moves.length?moves:['p'+g.turn]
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
function complete(g:Game){
  if(g.order.length<g.players.length-1)return false
  if(g.order.length===g.players.length-1)g.order.push(next(g))
  delete g.missedPile
  g.ready=false
  g.deadline=0
  return true
}
export function givePenalty(g:Game,from:number,now:number) {
  if(g.deadline && now>=g.deadline)return false
  return transferPenalty(g,from,now)
}
function transferPenalty(g:Game,from:number,now:number){
  const offender=g.missedPile, donor=g.players[from]
  if(offender===undefined||from===offender||!donor?.hand.length||g.order.includes(from)||
    g.order.includes(offender))return false
  delete g.missedPile
  const player=g.players[offender]
  // Give from the back so a player keeps the facing card already on screen.
  player.hand.push(donor.hand.pop()!)
  player.penalties++
  log(g,donor.name+' gave '+player.name+' a penalty for a missed pile move')
  refill(g,from)
  g.step++
  if(!complete(g)&&g.order.includes(g.turn)){
    g.turn=next(g)
    begin(g,now,true)
  }
  return true
}
export function play(g:Game,to:string,now:number) {
  if(g.ready || g.order.length===g.players.length)return false
  const i=g.turn, p=g.players[i], own='p'+i
  const moves=pileTargets(g)
  if(to==='territory'||to.startsWith('territory:')){
    const destination=to==='territory'?moves[0]:to.slice('territory:'.length)
    if(!moves.includes(destination))return false
    delete g.missedPile
    const c=p.pile.pop()!, dest=+destination[1], center=destination[0]==='s'
    if(center)g.center[dest].push(c)
    else g.players[dest].pile.push(c)
    log(g,p.name+' moved '+label(c)+' from their pile to '+(center?'the center':g.players[dest].name))
    g.last=destination
    g.lastCard=c
    g.step++
    begin(g,now,false)
    return true
  }
  const valid=targets(g), timeout=to==='time'
  if(timeout)to=own
  if(!valid.includes(to) && to!==own)return false
  delete g.missedPile
  // Decide before covering the pile or recycling the last card of the hand.
  if(to===own&&moves.length)g.missedPile=i
  const c=p.hand.shift()!, dest=+to[1], table=to[0]==='s'
  const missed=to===own && !valid.includes(own) && g.missedPile===undefined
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
  if(complete(g))return true
  if(to===own || g.order.includes(i))g.turn=next(g)
  begin(g,now,g.turn!==i)
  return true
}
export function endGame(g:Game){
  if(g.order.length===g.players.length)return
  const left=(i:number)=>g.players[i].hand.length+g.players[i].pile.length
  const remaining=g.players.map((_,i)=>i).filter(i=>!g.order.includes(i))
  g.order.push(...remaining.sort((a,b)=>left(a)-left(b)))
  delete g.missedPile
  g.endedEarly=true
  g.ready=false
  g.deadline=0
  g.step++
  log(g,'Game ended early')
}
export function tick(g:Game,now:number) {
  if(g.deadline && now>=g.deadline) {
    if(g.players[g.turn].bot&&g.missedPile!==undefined){
      const turn=g.turn
      transferPenalty(g,turn,now)
      if(g.turn!==turn||!g.deadline)return true
    }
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
    missedPile:g.missedPile,
    pileTargets:canSee?pileTargets(g):[],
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
