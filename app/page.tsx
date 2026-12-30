'use client'
import {useEffect,useRef,useState} from 'react'
import {BookOpen,Users,Play,Volume2,VolumeX,Settings,ChevronLeft,Pencil,Plus,X,Copy,Check,Globe,Smartphone,Timer,Layers,History,Lightbulb,Pause,LogOut,RotateCcw,Trophy,Hand,Spade,WifiOff,QrCode} from 'lucide-react'
import {givePenalty,endGame,placeAt,CARD_MS,type Game,type Board,type Seat,deal,view,tick,reveal,play,ranks,suits,label} from '../lib/game'
import {useCardDrag} from './useCardDrag'
import Clock from './Clock'
import {useOffline} from './useOffline'
import {encodeTurn,decodeTurn} from '../lib/turnCode'
import NearbyPair from './NearbyPair'
import {NearbyHost,NearbyGuest,decodeSignal,type NearbyTransport,type RoomInput} from '../lib/nearby'
import {previewPlacement,seatName} from '../lib/interaction'
import {Hero,Avatar,Suit,Card} from './art'

type Panel='turn'|'offline'|'nearbyHost'|'nearbyJoin'|'identity'|'end'|'friends'|'pass'|'create'|'join'|'lobby'|'settings'|'rules'|'profile'|'pause'|'history'|'leave'|''
type Room={code:string,me:number,host:number,members:Seat[],board:Board|null,now:number,revision:number}
const botNames=['Milo','Luna','Bruno']
const titles:Record<Panel,string>={'':'',turn:'QR turns',offline:'Play offline',nearbyHost:'Connect a nearby player',nearbyJoin:'Join nearby room',identity:"Who’s playing?",end:'End game?',friends:'Play with friends',pass:'Pass & play',create:'Create room',join:'Join room',lobby:'Waiting room',settings:'Settings',rules:'How to play',profile:'Your profile',pause:'Game paused',history:'Move history',leave:'Leave the game?'}
const defaultPrefs={name:'',avatar:0,sound:true,count:4,hints:false}
let audio:AudioContext|undefined
function sound(kind='tap'){
 try{
  audio??=new AudioContext()
  void audio.resume()
  const wave=audio.createOscillator(),vol=audio.createGain(),t=audio.currentTime
  wave.type='sine'
  wave.frequency.setValueAtTime(kind==='bad'?240:kind==='good'?520:390,t)
  wave.frequency.exponentialRampToValueAtTime(kind==='bad'?88:kind==='good'?800:280,t+.08)
  vol.gain.setValueAtTime(.07,t)
  vol.gain.exponentialRampToValueAtTime(.0001,t+.15)
  wave.connect(vol).connect(audio.destination)
  wave.start(t);wave.stop(t+.16)
 }catch{}
}
function Picker({value,set}:{value:number,set:(n:number)=>void}){
 return <div className="picker">{[2,3,4].map(n=><button key={n} aria-pressed={n===value} onClick={()=>set(n)}>{n}</button>)}</div>
}
export default function Home(){
 const {connected,offlineReady,offlineError}=useOffline()
 const [prefs,setPrefs]=useState(defaultPrefs)
 const [person,setPerson]=useState({name:'',avatar:0})
 const [panel,setPanel]=useState<Panel>('')
 const [local,setLocal]=useState<Game|null>(null)
 const [count,setCount]=useState(2)
 const [names,setNames]=useState<string[]>([])
 const [room,setRoom]=useState<Room|null>(null)
 const nearby=useRef<NearbyTransport|null>(null)
 const [nearbyMode,setNearbyMode]=useState(false)
 const [turnId,setTurnId]=useState('')
 const [pairCode,setPairCode]=useState('')
 const [pairBusy,setPairBusy]=useState(false)
 const [pairError,setPairError]=useState('')
 const pairGeneration=useRef(0)
 const [code,setCode]=useState('')
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [copied,setCopied]=useState(false)
 const [intent,setIntent]=useState<'quick'|'friends'|'offline'>('quick')
 const [alias,setAlias]=useState('')
 const [pending,setPending]=useState<{step:number,to:string}|null>(null)
 const sending=useRef<number|null>(null)
 const lastSample=useRef({rtt:Infinity,at:0})
 const [pileStep,setPileStep]=useState<number|null>(null)
 const [hint,setHint]=useState(false)
 const [message,setMessage]=useState('')
 const prev=useRef<Panel>('')
 const pauseAt=useRef(0)
 const id=useRef('')
 const live=useRef<Room|null>(null)
 const offset=useRef(0)
 const generation=useRef(0)
 const banner=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 const actual=room?.board || (local?view(local,local.mode==='pass'?local.turn:0):null)
 const placing=!!pending&&pending.step===actual?.step
 const b=actual&&pending&&placing?previewPlacement(actual,pending.to):actual
 const done=b && b.order.length===b.players.length
 const mine=b?.mode==='pass'?b.turn:room?.me??0
 const active=!!b && !done && mine===b.turn && !b.ready && !placing
 const pileSelected=active&&pileStep===b?.step
 const destinations=b?.pileTargets??[]
 const offender=b?.missedPile
 const canClaim=!!b&&!done&&!placing&&offender!==undefined&&offender!==mine&&!b.order.includes(mine)
 const player=b?.players[b.turn]
 const online=!!room
 const canPause=!!local && !done
 function change(p:Partial<typeof prefs>){
   const x={...prefs,...p}
   setPrefs(x)
   try{localStorage.setItem('penalty.prefs',JSON.stringify(x))}catch{}
 }
 function beep(k?:string){if(prefs.sound)sound(k)}
 function flash(msg:string){
   clearTimeout(banner.current);setMessage(msg)
   banner.current=setTimeout(()=>setMessage(''),1800)
 }
 function open(p:Panel){
   setError('');setMessage('');setCopied(false)
   if(canPause&&!panel&&p)pauseAt.current=Date.now()
   if(p==='rules'||p==='settings'||p==='history'||p==='leave'||p==='end')prev.current=panel
   if(!p&&canPause&&pauseAt.current){
     const now=Date.now(),spent=now-pauseAt.current
     pauseAt.current=0
     setLocal(x=>x&&x.deadline?{...x,deadline:x.deadline+spent}:x)
   }
   setPanel(p)
 }
 function close(){
   if(panel==='turn'&&!local){open('offline');return}
   if(panel==='nearbyHost'){pairGeneration.current++;(nearby.current as NearbyHost)?.cancelInvite();setPairCode('');setPairBusy(false);open('lobby');return}
   if(panel==='nearbyJoin'){pairGeneration.current++;nearby.current?.close();nearby.current=null;setNearbyMode(false);setPairCode('');setPairBusy(false);open('offline');return}
   if(panel==='lobby'){open('leave');return}
   if(['pass','join','create'].includes(panel)){open(panel==='pass'&&intent!=='friends'?'offline':'friends');return}
   if(['rules','settings','history','leave','end'].includes(panel)&&prev.current){
     const p=prev.current;prev.current='';open(p);return
   }
   open('')
 }
 function enterOffline(){
   const name=prefs.name||'Guest'
   generation.current++;setBusy(false)
   setIntent('offline');setAlias(name);setNames([name==='Guest'?'':name]);open('offline')
 }
 function enter(next:'quick'|'friends'){
   setIntent(next)
   setPerson({name:prefs.name,avatar:prefs.avatar})
   open('identity')
 }
 function identify(guest:boolean){
   const name=guest?'Guest':person.name.trim()
   if(!name)return
   if(!guest)change({name,avatar:person.avatar})
   else change({avatar:person.avatar})
   setAlias(name)
   if(intent==='quick')start(false,name,person.avatar)
   else open('friends')
 }
 function receiveTurn(text:string){
   try{
     const {game,id}=decodeTurn(text,local&&turnId?{id:turnId,step:local.step}:undefined)
     generation.current++;setBusy(false)
     pauseAt.current=0;offset.current=0;prev.current=''
     setNames(game.players.map(p=>p.name));setCount(game.players.length)
     setTurnId(id);setLocal(game);setHint(false);open('')
   }catch(e){setError(e instanceof Error?e.message:'Invalid turn code.')}
 }
 function start(pass=false,name=alias,avatar=prefs.avatar){
   generation.current++;setBusy(false)
   const seats=Array.from({length:pass?count:prefs.count},(_,i)=>({
     name:pass?seatName(names[i]||'',i):i?botNames[i-1]===name?botNames[i-1]+' Bot':botNames[i-1]:name,
     avatar:(avatar+i)%4,bot:!pass&&i>0
   }))
   pauseAt.current=0;offset.current=0
   setTurnId(pass?crypto.randomUUID():'')
   setLocal(deal(seats,pass?'pass':'quick',Date.now()))
   setPanel('');setHint(false);setMessage('');setError('')
 }
 function reset(){
   setTurnId('');pairGeneration.current++;nearby.current?.close();nearby.current=null;setNearbyMode(false);setPairCode('');setPairBusy(false)
   generation.current++;sending.current=null;setPending(null);lastSample.current={rtt:Infinity,at:0};live.current=null;setRoom(null);setLocal(null);setPanel('')
   setError('');setCode('');setBusy(false);setMessage('');setHint(false);offset.current=0
   try{sessionStorage.removeItem('penalty.room')}catch{}
 }
 async function request(op:string,roomCode=live.current?.code||code,to?:string,step?:number){
   const gen=generation.current
   if(op!=='poll'&&op!=='move')setBusy(true)
   const start=Date.now()
   try{
     const input:RoomInput={op,key:id.current,name:alias||prefs.name||'Guest',avatar:prefs.avatar,code:roomCode,to,step,revision:op==='poll'?live.current?.revision:undefined}
     let result
     if(nearby.current)result=await nearby.current.request(input)
     else{
       const res=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(8500)})
       if(!res.ok)throw Error()
       result=await res.json()
     }
     const data=result as Room & {closed?:boolean,error?:string,unchanged?:boolean,received?:number}
     if(gen!==generation.current)return false
     if(data.closed){reset();if(data.error)flash(data.error);return false}
     if(data.error){setError(data.error);return false}
     if(live.current&&live.current.revision>data.revision)return
     const before=live.current
     const arrived=Date.now(),received=data.received??data.now
     const rtt=Math.max(0,arrived-start-(data.now-received))
     // Prefer short round trips. A slow poll should not shift a running clock.
     if(rtt<=lastSample.current.rtt||arrived-lastSample.current.at>30000){
       offset.current=((received-start)+(data.now-arrived))/2
       lastSample.current={rtt,at:arrived}
     }
     setError('')
     if(data.unchanged)return true
     if(data.board?.step!==before?.board?.step||op==='move'){
       sending.current=null;setPending(null)
     }
     if(before?.revision===data.revision&&op==='poll')return
     live.current=data;setRoom(data)
     if(!data.board && (!before||before.board))setPanel('lobby')
     if(data.board && (!before?.board||data.board.order.length===data.members.length && before.board.order.length!==data.members.length))setPanel('')
     try{if(nearby.current)sessionStorage.removeItem('penalty.room');else sessionStorage.setItem('penalty.room',data.code)}catch{}
     return true
   }catch{if(gen===generation.current){if(op==='leave'&&nearby.current)reset();else setError(nearby.current?'Nearby connection lost. Keep the host open and check your hotspot.':op==='poll'?'Reconnecting…':'Connection lost. Please try again.')}}
   finally{
     if(gen===generation.current&&op==='move'&&sending.current===step){
       sending.current=null;setPending(null)
     }
     if(gen===generation.current&&op!=='poll'&&op!=='move')setBusy(false)
   }
 }
 function createNearby(){
   if(!('RTCPeerConnection' in window)){setError('Nearby connections are not supported by this browser. Use Pass & play.');return}
   generation.current++;setBusy(false)
   const kit=new NearbyHost()
   nearby.current=kit;setNearbyMode(true)
   void request('create',kit.code)
 }
 async function inviteNearby(){
   const kit=nearby.current
   if(!(kit instanceof NearbyHost))return
   const gen=++pairGeneration.current
   setPairCode('');setPairError('');setPairBusy(true);open('nearbyHost')
   try{const code=await kit.invite();if(gen===pairGeneration.current)setPairCode(code)}
   catch(e){if(gen===pairGeneration.current)setPairError(e instanceof Error?e.message:'Could not prepare invitation.')}
   finally{if(gen===pairGeneration.current)setPairBusy(false)}
 }
 async function acceptNearby(code:string){
   const kit=nearby.current
   if(!(kit instanceof NearbyHost)||pairBusy)return
   const gen=pairGeneration.current
   setPairBusy(true);setPairError('')
   try{await kit.accept(code);if(gen===pairGeneration.current){setPairCode('');open('lobby')}}
   catch(e){if(gen===pairGeneration.current)setPairError(e instanceof Error?e.message:'Could not pair.')}
   finally{if(gen===pairGeneration.current)setPairBusy(false)}
 }
 async function joinNearby(text:string){
   if(pairBusy)return
   const gen=++pairGeneration.current
   setPairBusy(true);setPairError('')
   try{
     generation.current++;setBusy(false)
     const offer=decodeSignal(text,'offer')
     const kit=new NearbyGuest(offer.code)
     nearby.current?.close();nearby.current=kit;setNearbyMode(true)
     const answer=await kit.answer(offer)
     if(gen!==pairGeneration.current){kit.close();return}
     setPairCode(answer)
     await kit.connected()
     if(gen!==pairGeneration.current){kit.close();return}
     if(!await request('join',kit.code))throw Error('Unable to join the room. Ask the host for a new invitation.')
   }catch(e){if(gen===pairGeneration.current){nearby.current?.close();nearby.current=null;setNearbyMode(false);setPairCode('');setPairError(e instanceof Error?e.message:'Could not join. Try again.')}} 
   finally{if(gen===pairGeneration.current)setPairBusy(false)}
 }
 useEffect(()=>{
   id.current=crypto.randomUUID()
   try{
     const p=localStorage.getItem('penalty.prefs')
     if(p){
       const saved=JSON.parse(p)
       setPrefs({...defaultPrefs,...saved,name:saved.name==='Player 1'?'':saved.name||''})
     }
     const key=sessionStorage.getItem('penalty.key')
     if(key)id.current=key
     else sessionStorage.setItem('penalty.key',id.current)
     const c=sessionStorage.getItem('penalty.room')
     if(c && navigator.onLine)void request('resume',c)
   }catch{}
 },[])
 useEffect(()=>{
   if(!online)return
   let stopped=false,running=false,t:ReturnType<typeof setTimeout>
   async function ping(){
     if(stopped||running)return
     clearTimeout(t)
     running=true
     if(document.visibilityState!=='hidden'&&sending.current===null)await request('poll')
     running=false
     const game=live.current?.board
     const waiting=game&&game.turn!==live.current?.me&&game.order.length<game.players.length
     if(!stopped)t=setTimeout(ping,waiting?260:game?650:850)
   }
   function wake(){if(!document.hidden){lastSample.current.at=0;void ping()}}
   document.addEventListener('visibilitychange',wake)
   window.addEventListener('online',wake)
   t=setTimeout(ping,250)
   return ()=>{stopped=true;clearTimeout(t);document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake)}
 },[online])
 useEffect(()=>{
   if(!local||!local.deadline||panel)return
   const t=setTimeout(()=>{
     setLocal(old=>{
       if(!old||old.step!==local.step)return old
       const game=structuredClone(old)
       tick(game,Date.now())
       return game
     })
   },Math.max(0,local.deadline-Date.now()+1))
   return ()=>clearTimeout(t)
 },[local,panel])
 useEffect(()=>{
   setHint(false);setMessage('');setPileStep(null)
   if(b && b.step>1&&!b.ready)beep(b.history[0].includes('penalty')?'bad':active?'good':'tap')
 },[b?.step])
 useEffect(()=>{
   function keydown(e:KeyboardEvent){
     if(e.key==='Escape'){
       if(panel)close()
       else if(canPause)open('pause')
     }
   }
   window.addEventListener('keydown',keydown)
   return ()=>window.removeEventListener('keydown',keydown)
 })
 function finish(){
   if(room){void request('end');return}
   if(!local)return
   const g=structuredClone(local)
   endGame(g)
   pauseAt.current=0;prev.current=''
   setLocal(g);setPanel('')
 }
 function claim(){
   if(!canClaim||busy||!b||panel)return
   if(room){void request('penalty',room.code,undefined,b.step);return}
   if(!local)return
   const g=structuredClone(local), now=Date.now()
   if(!tick(g,now))givePenalty(g,mine,now)
   setLocal(g)
 }
 function tapPile(){
   if(!b||!active||panel)return
   // A tap on a card always picks up that card. It must never discard the hand.
   if(!destinations.length){
     flash(b.targets[0]?.startsWith('s')?'Play your facing card to the center first.':'No move for this pile card.')
     return
   }
   setMessage('');setPileStep(pileSelected?null:b.step)
 }
 function playTop(){
   if(destinations.length===1&&!pileSelected)choose('territory:'+destinations[0])
   else tapPile()
 }
 function choose(to:string){
   if(!b||!active||panel)return
   if(to.startsWith('territory:')){
     if(!destinations.includes(to.slice('territory:'.length))){
       flash(destinations[0]?.startsWith('s')?'Move your pile card to the center first.':'That pile card doesn’t fit there.');return
     }
   }else if(!b.targets.includes(to)&&to!=='p'+mine){
     beep('bad');flash(!b.targets.length?'Move your pile card to the center first.':b.targets[0].startsWith('s')?'Center takes priority':'That pile doesn’t match');return
   }
   setPileStep(null)
   if(room){
     if(sending.current!==null)return
     sending.current=b.step
     setPending({step:b.step,to})
     void request('move',room.code,to,b.step)
   }
   else if(local){
     const game=structuredClone(local),now=Date.now()
     if(!tick(game,now))play(game,to,now)
     setLocal(game)
   }
 }
 useCardDrag(active&&!panel,b?.step??0,(source,to,tap)=>{
   if(source==='territory'){
     if(tap)tapPile()
     else if(to)choose('territory:'+to)
     else if(destinations.length)setPileStep(b!.step)
   }else if(to)choose(to)
   else if(tap){setPileStep(null);flash('Tap the pile where you want to play.')}
 })
 function leave(){if(room && (nearby.current||connected))void request('leave');else reset()}
 function pile(to:string,n:number|undefined,placeholder:React.ReactNode,title:string){
   const ownCard=to==='p'+mine&&n!==undefined
   const canMove=ownCard&&active&&destinations.length>0
   const guide=active&&(pileSelected?destinations.includes(to):canMove||(hint||prefs.hints)&&(b?.targets.includes(to)||destinations.includes(to)))
   const tap=()=>{
     if(ownCard){tapPile();return}
     const usePile=pileSelected||(destinations.includes(to)&&!b?.targets.includes(to))
     choose(usePile?'territory:'+to:to)
   }
   return <button data-pile={to} aria-pressed={ownCard?pileSelected:undefined} className={'slot '+(ownCard&&pileSelected?'selectedPile ':'')+(guide?'guide ':'')+(ownCard&&active?'movable ':'')+(b?.last===to?'recent':'')}
     data-source={ownCard&&active?'territory':undefined} onClick={tap} disabled={!active}
     aria-label={title+(n===undefined?' empty':' '+label(n))+(canMove?' • Play pile card':'')} key={to+':'+n}>
     {n===undefined?placeholder:<Card n={n}/>}
   </button>
 }
 const soundButton=<button className="icon" title={prefs.sound?'Mute sound':'Enable sound'} onClick={()=>{if(!prefs.sound)sound();change({sound:!prefs.sound})}}>{prefs.sound?<Volume2/>:<VolumeX/>}</button>
 const profile=()=>{setPerson({name:prefs.name,avatar:prefs.avatar});open('profile')}
 return <main className={b?'playing':'home'} onClickCapture={e=>{if((e.target as Element).closest('button')&&!b)beep()}}>
 <div className="texture"/>
 {!b?<><div className="rays"/><div className="scattered">{[[9,23,-22,0,7],[26,9,15,3,4],[86,26,20,1,8],[72,10,-18,2,4],[16,53,17,3,5],[81,57,-18,2,6],[4,75,-19,1,6],[24,85,21,2,7],[93,80,17,0,8],[74,91,-21,3,5]].map(([x,y,r,s,w],i)=><div key={i} style={{left:x+'%',top:y+'%',rotate:r+'deg',width:w+'vmin'}}><Suit i={s}/></div>)}</div>
 <header><button className="profile" onClick={profile}><Avatar id={prefs.avatar}/><strong>{prefs.name||'Guest'}</strong><Pencil size={16}/></button>
 <div className="tools">{soundButton}<button className="icon" aria-label="Settings" onClick={()=>open('settings')}><Settings/></button></div></header>
 <section className="welcome"><Hero/>
 <div className="meta"><Users/>2–4 Players <i/><Timer/>{CARD_MS/1000}s per card</div>
 <div className="choices">
 <button className="cta" onClick={()=>enter('quick')}><Play fill="currentColor"/>Quick Play</button>
 <button className="cta alt" onClick={()=>enter('friends')}><Users fill="currentColor"/>Play with Friends</button>
 <button className="cta offline" onClick={enterOffline}><WifiOff/>Play Offline</button>
 </div>
 <p className="offline-status" role="status">{offlineReady?<><Check size={15}/> Ready for offline play</>:offlineError?<><WifiOff size={15}/> Offline launch unavailable in this browser</>:<>Preparing game for offline play…</>}</p>
 <button className="how" onClick={()=>open('rules')}><BookOpen/>How to play</button>
 </section></>:<>
 <header className="gameHead">
 <button className="brand" onClick={()=>done?leave():open('leave')}><Spade fill="currentColor"/>PENALTY</button>
 <div className="tools">
 {(!room||room.host===mine)&&!done&&<button className="endGame" onClick={()=>open('end')}>End game</button>}
 <button className="icon" title="How to play"  onClick={()=>open('rules')}><BookOpen/></button><button className="icon" title="Move history" onClick={()=>open('history')}><History/></button>{soundButton}
 {online?<button className="icon" title="Leave game" onClick={()=>open('leave')}><LogOut/></button>:<button className="icon" title="Pause" onClick={()=>open('pause')}><Pause fill="currentColor"/></button>}</div>
 </header>
 <div className="table">
 <div className="opponents">
 {b.players.map((p,i)=>i===mine?null:<div key={i} className={'seat '+(i===b.turn?'current':'')}>
 <div className="info"><Avatar id={p.avatar}/><div><strong>{p.name}</strong><small>{b.order.includes(i)?'#'+(b.order.indexOf(i)+1):p.count+' in hand'}</small></div></div>
 <div className="pairs"><div className="remoteHand">{p.count>0?<div className="back" role="img" aria-label="Face-down hand"/>:null}</div>
 {pile('p'+i,p.top,<Layers/>,p.name+' territory')}</div>
 <span className="caption">Pile {p.size}{p.penalties>0&&<> · {p.penalties} {p.penalties===1?'penalty':'penalties'}</>}</span>
 </div>)}
 </div>
 <section className="central"><h2>Central table <i/> Starts at {ranks[b.start]}</h2>
 <div className="suits">{b.center.map((s,i)=>pile('s'+i,s.top,<Suit i={i}/>,suits[i]+' center'))}</div></section>
 <div className={'status'+(canClaim?' challenge':'')} aria-live="polite">
 {canClaim&&offender!==undefined?<><span>{error||b.players[offender].name+' missed a pile move'}</span>
 <button disabled={busy} onClick={claim}>{busy?'Checking…':'Give penalty'}</button></>:
 message||error||(placing?'Placing card…':pileSelected?'Pick a highlighted destination for '+label(b.players[mine].top!):b.history[0])}</div>
 <section className="yours">
 <div className="who"><div className="info"><Avatar id={b.players[mine].avatar}/><div><strong>{b.players[mine].name}</strong><small>{b.players[mine].count} in hand</small></div></div><span>{b.players[mine].penalties} {b.players[mine].penalties===1?'penalty':'penalties'}</span></div>
 <div className="face"><div className="pairs">
 <div className="position">{mine===b.turn&&b.face!==undefined?<div className={'flip'+(active?' movable':'')} key={b.face} data-source={active?'hand':undefined}><Card n={b.face}/></div>:<div className="back"/>}
 <span className="caption">{active||b.ready?'Facing card':'Your hand'}</span></div>
 <div className="position">{pile('p'+mine,b.players[mine].top,<Hand/>,'Your territory')}
 {active&&b.territoryTarget?<button className="caption playTop" onClick={playTop}>{pileSelected?'Cancel':b.territoryTarget.startsWith('s')?'To center':destinations.length===1?'Play pile':'Pick pile'}</button>:<span className="caption">My pile · {b.players[mine].size}</span>}</div>
 </div></div>
 <div className="action">
 {b.ready?<><strong>{player?.name}’s turn</strong><button className="cta small" onClick={()=>{const g=structuredClone(local!);const now=Date.now();reveal(g,now);setLocal(g)}}>Flip card</button>{b.mode==='pass'&&<button className="hint" onClick={()=>open('turn')}>Show turn QR</button>}</>:<>
 <Clock title={placing?'Placing…':active?'Your turn':player?.name+'’s turn'} deadline={player?.bot||placing?0:b.deadline} offset={offset} paused={panel&&local?pauseAt.current:0}/>
 {placing?<small>Confirming move…</small>:active?<><button className="cta small place"  title="Place this card in your territory and end your turn" onClick={()=>choose('p'+mine)}>Place &amp; end turn</button>
 <button className="hint" onClick={()=>setHint(!hint)}><Lightbulb size={17}/>{hint?'Hide hint':'Show hint'}</button></>:<small>{b.order.includes(mine)?'Finished #'+(b.order.indexOf(mine)+1):'Watching the table'}</small>}
 </>}
 </div>
 </section>
 <div className="foot">{canClaim?'Give one card from your hand before the next play, or let it pass.':b.ready?b.mode==='pass'?'Pass the phone or show the QR to the next player. Flip to start the timer.':'Flip your first card to start the timer.':active?pileSelected?'Tap a highlighted destination or tap your pile to cancel.':b.territoryTarget?'Tap your highlighted pile card or drag it to a matching spot.':'Tap a pile or drag your card. Place & end turn adds it to your pile.':placing?'':'Facing cards stay private until played.'}</div>
 </div>
 </>}
 {!b&&(message||error&&!panel)&&<div className="toast">{message||error}</div>}
 {(panel||done)&&<div className="overlay" onMouseDown={e=>{if(panel&&panel!=='lobby'&&e.target===e.currentTarget)close()}}>
 <section className="dialog" role="dialog" aria-modal="true" aria-label={panel?titles[panel]:'Game over'}>
 {panel&&panel!=='lobby'&&<button className="dismiss" aria-label="Close" onClick={close}>{['pass','join','create'].includes(panel)?<ChevronLeft/>:<X/>}</button>}
 {panel&&<h1>{titles[panel]}</h1>}
 {panel==='identity'&&<form onSubmit={e=>{e.preventDefault();identify(false)}}>
 <div className="avatars">{[0,1,2,3].map(i=><button key={i} type="button" aria-label={'Avatar '+(i+1)} aria-pressed={person.avatar===i} onClick={()=>setPerson({...person,avatar:i})}><Avatar id={i}/></button>)}</div>
 <label>Display name<input maxLength={16} autoComplete="nickname" enterKeyHint="go" placeholder="Enter your name" value={person.name} onChange={e=>setPerson({...person,name:e.target.value})}/></label>
 <button type="submit" disabled={!person.name.trim()} className="cta small">{intent==='quick'?'Start game':'Continue'}</button>
 <button type="button" className="link guest" onClick={()=>identify(true)}>Play as guest</button>
 </form>}
 {panel==='friends'&&<>
 <button className="asName" onClick={()=>enter('friends')}><Avatar id={prefs.avatar}/>Playing as {alias}<Pencil size={15}/></button>
 <button className="option" onClick={()=>{setNames([alias==='Guest'?'':alias]);open('pass')}}><Smartphone/><span>Pass & play<small>Share one device · No internet needed</small></span></button>
 <button className="option" onClick={()=>request('create')} disabled={busy||!connected}><Plus/><span>Create room<small>Get a code for online play</small></span></button>
 <button className="option" disabled={!connected} onClick={()=>{setCode('');open('join')}}><Globe/><span>Join room<small>Enter a friend’s code</small></span></button>
 <p className="note">{connected?'Online rooms need internet. For offline games, choose Pass & play.':'No network detected. Pass & play still works.'}</p></>}
 {panel==='offline'&&<>
 <button className="option" onClick={()=>open('pass')}><Smartphone/><span>Same phone<small>Pass & play · Works in airplane mode</small></span></button>
 <button className="option" onClick={()=>open('turn')}><QrCode/><span>QR turns<small>Separate phones · No Wi-Fi or hotspot</small></span></button>
 <button className="option" onClick={createNearby} disabled={busy}><Plus/><span>Host nearby room<small>Separate phones · Personal hotspot or local Wi-Fi</small></span></button>
 <button className="option" onClick={()=>{setPairCode('');setPairError('');open('nearbyJoin')}}><Users/><span>Join nearby room<small>Scan the host’s QR · No internet needed</small></span></button>
 <p className="note">Use QR turns without a network. For live updates, connect all phones to one hotspot or local Wi-Fi.</p>
 <p className="note">Open Penalty once with internet on each phone and wait for “Ready for offline play”. Add to your home screen for easy access.</p>
 </>}
 {panel==='turn'&&<>
 {local?.ready?<><p>Show this QR to <b>{local.players[local.turn].name}</b>. They can open Play Offline → QR turns and scan it. Leave this screen open until your next turn.</p></>:<>
 <p>Play on separate phones without a network. One player deals, then each player scans the previous phone at the start of their turn.</p>
 <button className="option" onClick={()=>open('pass')}><Layers/><span>Start a game<small>Enter everyone’s names in seating order</small></span></button></>}
 <NearbyPair outgoing={local?.ready?encodeTurn(local,turnId):''} receive={receiveTurn} label={local?'Scan my next turn':'Scan a turn'} busy={false}/>
 <p className="note">Only share with trusted players. Each QR carries the deck and current scores. Only the scanning phone advances the game. Show the final result to everyone.</p>
 </>}
 {panel==='nearbyHost'&&<>
 <p>Have your friend open Penalty, choose Play Offline → Join nearby room and scan this QR. Then scan their answer.</p>
 {pairBusy&&!pairCode&&<p>Creating local invitation…</p>}
 {pairCode?<NearbyPair outgoing={pairCode} receive={acceptNearby} label="Scan friend's answer" busy={pairBusy}/>:<button className="cta small" onClick={inviteNearby} disabled={pairBusy}>Generate invitation</button>}
 {pairError&&<p className="error">{pairError}</p>}
 <button className="link" onClick={close}>Back to room</button></>}
 {panel==='nearbyJoin'&&<>
 <p>{pairCode?'Show this answer QR to the host. Keep this screen open while the connection is established.':'Connect to the same local hotspot as your friend, then scan their invitation QR.'}</p>
 {pairBusy&&!pairCode?<p>Preparing answer…</p>:<NearbyPair outgoing={pairCode} receive={pairCode?undefined:joinNearby} label="Scan host's invitation" busy={pairBusy}/>}
 {pairCode&&<p className="note">Waiting for the host to scan…</p>}
 {pairError&&<p className="error">{pairError}</p>}
 <button className="link" onClick={close}>Cancel</button></>}
 {panel==='pass'&&<><p>Pass this phone or show a turn QR to the next player. Facing cards stay hidden until they flip.</p><label>Number of players</label><Picker value={count} set={setCount}/>
 {Array.from({length:count},(_,i)=><label className="line" key={i}><Avatar id={(prefs.avatar+i)%4}/><input maxLength={16} aria-label={'Player '+(i+1)} value={names[i]||''} placeholder={'Guest '+(i+1)} onChange={e=>{const a=[...names];a[i]=e.target.value;setNames(a)}}/></label>)}
 <p className="note">Leave a name blank to play as a guest. {offlineReady?'The game is saved for offline launch.':'Open Penalty once online and wait for “Ready for offline play” before disconnecting.'}</p>
 <button className="cta small" onClick={()=>start(true)}>Deal cards</button></>}
 {panel==='join'&&<form onSubmit={e=>{e.preventDefault();request('join')}}><input autoFocus className="roomcode" aria-label="Room code" maxLength={6} placeholder="ABC123" value={code} onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''))}/><button className="cta small" disabled={code.length!==6||busy||!connected}>Join game</button></form>}
 {panel==='lobby'&&room&&<>
 {!nearbyMode?<><p>Share this code with your friends</p><button className="code" onClick={async()=>{try{await navigator.clipboard.writeText(room.code);setCopied(true)}catch{setError('Copy the code above manually.')}}}>{room.code} {copied?<Check/>:<Copy/>}</button></>:<p>Nearby room · Keep Penalty open on the host phone.</p>}
 {room.members.map((m,i)=><div className="line" key={i}><Avatar id={m.avatar}/>{m.name} {i===room.me?'(you)':''} {i===room.host&&<small>Host</small>}</div>)}
 {nearbyMode&&room.me===room.host&&room.members.length<4&&<button className="option" onClick={inviteNearby} disabled={pairBusy}><Plus/><span>Add nearby player<small>Pair one phone at a time with QR codes</small></span></button>}
 {room.me===room.host?<button className="cta small" disabled={room.members.length<2||busy} onClick={()=>request('start')}>{room.members.length<2?'Waiting for players…':'Start game'}</button>:<p>Waiting for the host to start…</p>}
 <button className="link" onClick={()=>open('leave')}>Leave room</button></>}
 {panel==='settings'&&<><label>Quick Play players, including you</label><Picker value={prefs.count} set={count=>change({count})}/>
 {(['sound','hints'] as const).map(k=><button className="switch" key={k} role="switch" aria-checked={prefs[k]} onClick={()=>change({[k]:!prefs[k]})}>{k==='sound'?'Sound effects':'Highlight valid moves'}<i/></button>)}
 <button className="cta small" onClick={close}>Done</button></>}
 {panel==='profile'&&<form onSubmit={e=>{e.preventDefault();change({...person,name:person.name.trim()});close()}}>
 <div className="avatars">{[0,1,2,3].map(i=><button key={i} type="button" aria-label={'Avatar '+(i+1)} aria-pressed={person.avatar===i} onClick={()=>setPerson({...person,avatar:i})}><Avatar id={i}/></button>)}</div>
 <label>Display name<input maxLength={16} value={person.name} onChange={e=>setPerson({...person,name:e.target.value})}/></label>
 <button className="cta small">Save profile</button></form>}
 {panel==='rules'&&<div className="rules">
 <p>Empty your hand and territory first. All 52 cards are dealt. The last card dealt opens the center and sets the starting rank for every suit. Its owner plays first.</p>
 <p>Only you can see your facing card. Other players see it once you play it. Everyone can see the top card of each territory and center pile.</p>
 <h3>Find a home in {CARD_MS/1000} seconds</h3>
 <p>Tap a pile or drag your facing card onto it. Each play takes effect immediately. Follow this order.</p>
 <ol><li><b>Center first.</b> Match the suit and play the next rank. Empty suits need the starting rank. After K comes A. Each suit takes 13 cards.</li>
 <li><b>Another player’s territory.</b> Play one rank higher than their top card, in any suit. Choose any qualifying pile.</li>
 <li><b>Your territory.</b> If neither works, drag the facing card to your pile or choose <b>Place &amp; end turn</b> to pass immediately.</li></ol>
 <p>Playing your facing card to the center or an opponent gives you another card and a fresh timer.</p>
 <h3>Play from your territory</h3>
 <p>Your top pile card can go to the center or onto another player’s pile one rank below it. Center moves come first. Tap the highlighted card, then tap a highlighted destination. Or drag the card straight there. You keep your facing card, get another 30 seconds and can play the newly exposed top card too.</p>
 <h3>Penalties &amp; recycling</h3>
 <p>End your turn or run out of time with a playable pile card? Any opponent still playing can tap <b>Give penalty</b> before the next move. The first to claim gives you one card from the back of their hand. In Pass &amp; Play the next player makes the call. Bots claim on their turn.</p>
 <p>If you miss only a facing card move, the next player gives you a card automatically. A missed turn costs at most one card.</p>
 <p>When your hand runs out, pick up your territory top card first. If both are empty, you finish. Everyone else plays on for places.</p>
 {online&&<p>The room clock keeps running while you read.</p>}
 <button className="cta small" onClick={close}>Got it</button></div>}
 {panel==='pause'&&<>
 <button className="cta small" onClick={close}><Play fill="currentColor"/>Resume</button>
 <button className="link" onClick={()=>open('settings')}><Settings/>Settings</button>
 <button className="link" onClick={()=>open('rules')}><BookOpen/>How to play</button>
 <button className="link" onClick={()=>open('end')}><Trophy/>End game</button>
 <button className="link" onClick={()=>open('leave')}><LogOut/>Leave game</button></>}
 {panel==='history'&&b&&<div className="rules">{b.history.map((s,i)=><p key={i}>{s}</p>)}</div>}
 {panel==='end'&&<>
 <p>{online?'This ends the game for everyone. ':''}Players who finished keep their places. Everyone else ranks by fewest cards left in hand and territory combined. Equal totals tie.</p>
 <button className="cta small" disabled={busy} onClick={finish}>{online?'End for everyone':'End & see results'}</button>
 <button className="link" onClick={close}>Keep playing</button></>}
 {panel==='leave'&&<><p>{nearbyMode&&room?.me===room?.host?'Leaving closes the nearby room for everyone.':online?b?'A bot will take your seat.':'You’ll leave this room.':'Progress in this game will be lost.'}</p>
 <button className="cta small" onClick={close}>Stay</button><button className="link" disabled={busy} onClick={leave}>Leave</button></>}
 {!panel&&done&&b&&<><Trophy size={52} color="#ffcc42"/><h1>{placeAt(b,1)===1?'It’s a tie!':b.players[b.order[0]].name+' wins!'}</h1>
 {b.endedEarly&&<p>Game ended early</p>}
 {b.order.map((idx,i)=><div className="line" key={idx}>#{placeAt(b,i)}<Avatar id={b.players[idx].avatar}/>{b.players[idx].name}<small>{b.endedEarly?b.players[idx].count+b.players[idx].size+' left':b.players[idx].penalties+(b.players[idx].penalties===1?' penalty':' penalties')}</small></div>)}
 {(!room||room.me===room.host)&&<button className="cta small" onClick={()=>room?request('again'):start(b.mode==='pass')}><RotateCcw/>Play again</button>}
 <button className="link" onClick={leave}>Main menu</button></>}
 {error&&<p className="error">{error}</p>}
 </section></div>}
 </main>
}

