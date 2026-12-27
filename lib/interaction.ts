import type {Board} from './game'

export type DropZone={to:string,left:number,right:number,top:number,bottom:number}

// Measure against the fixed piles, independent of the lifted card and browser hit-testing.
export function hitTest(zones:DropZone[],x:number,y:number,padding:number){
  let best=Infinity, target:string|undefined
  for(const z of zones){
    const dx=Math.max(z.left-x,0,x-z.right)
    const dy=Math.max(z.top-y,0,y-z.bottom)
    const distance=dx*dx+dy*dy
    if(distance<=padding*padding && distance<best){
      best=distance
      target=z.to
    }
  }
  return target
}

// Only project information visible on the current board. The server alone reveals
// a new card, transfers a penalty, recycles a pile and advances the turn.
export function previewPlacement(board:Board,to:string):Board {
  const i=board.turn
  const territory=to==='territory'||to.startsWith('territory:')
  const dest=to==='territory'?board.territoryTarget:territory?to.slice('territory:'.length):to
  if(territory&&(!dest||!board.pileTargets.includes(dest)))return board
  const card=territory?board.players[i].top:board.face
  if(!dest || card===undefined || (!territory&&!board.targets.includes(to)&&to!=='p'+i))return board
  const players=board.players.map(p=>({...p}))
  const center=board.center.map(s=>({...s}))
  const me=players[i]
  if(territory){me.size--;me.top=undefined}
  else me.count--
  const target=dest[0]==='p'?players[+dest[1]]:center[+dest[1]]
  target.top=card
  target.size++
  return {...board,players,center,face:territory?board.face:undefined,last:dest,lastCard:card,
    missedPile:undefined,pileTargets:[],targets:[],territoryTarget:null}
}

export function seatName(input:string,index:number){
  return input.trim().slice(0,16)||'Guest '+(index+1)
}
