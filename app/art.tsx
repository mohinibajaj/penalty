import {ranks,suits} from '../lib/game'
const paths=[
'M50 2 C39 20 3 37 3 61 C3 84 30 93 45 73 Q44 88 32 98 H68 Q56 88 55 73 C70 93 97 84 97 61 C97 37 61 20 50 2Z',
'M50 96C38 80 2 57 2 32C2 1 38 -3 50 21C62 -3 98 1 98 32C98 57 62 80 50 96Z',
'M50 2 A24 24 0 0 0 36 46 A23 23 0 1 0 45 74 Q44 88 32 98H68 Q56 88 55 74 A23 23 0 1 0 64 46 A24 24 0 0 0 50 2Z',
'M50 0 L91 50 50 100 9 50Z']
export function Suit({i,className=''}:{i:number,className?:string}){
 return <svg aria-hidden="true" className={className} viewBox="0 0 100 100"><path fill="currentColor" d={paths[i]}/></svg>
}
const ink='#101e23', red='#ec463b', gold='#ffc536', paper='#fff9e7'
function Royal({queen=false}:{queen?:boolean}){
 return <g stroke={ink} strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round">
 <path fill={red} d="M16 207V150Q19 116 74 115Q128 116 134 150V207Z"/>
 <path fill={gold} d="M20 132L74 184L126 132L133 146L74 204L16 146Z"/>
 <path fill={queen?gold:ink} d="M40 133 Q21 125 30 105 Q21 93 35 79 Q29 50 56 39 L100 42 Q119 50 116 81 Q136 95 120 108 Q128 124 111 134L84 140Z"/>
 <path fill="#ffd7a0" d="M49 62L104 58L108 89L104 112L78 137L48 109Z"/>
 {queen?<><path fill={gold} d="M92 54Q75 88 46 91Q49 111 36 122Q56 128 53 146Q21 148 26 118Q13 110 25 95Q19 68 45 60ZM92 54Q93 82 112 88Q107 108 122 120L111 139Q137 138 131 109Q142 95 126 81L113 60Z"/>
 <path d="M58 90l6 3h6m19 0h7l4-4M82 92l-3 9h5" fill="none"/>
 <path d="M72 110Q78 106 81 109Q85 106 90 110Q84 121 72 110" stroke={red} fill={red} strokeWidth="2"/>
 <circle cx="48" cy="109" r="6" fill={red}/><circle cx="114" cy="109" r="6" fill={red}/>
 <path fill={paper} d="M47 126L78 139L108 123L79 163Z"/><path fill={red} d="M78 128L89 140L78 152L68 140Z"/></>:<>
 <path fill={ink} d="M44 84Q54 99 58 105L97 105Q106 93 109 81L117 109Q122 122 108 128Q110 140 94 141L75 155L57 141Q42 142 42 129Q28 122 39 110Z"/>
 <path d="M58 80l12 2m18 0l12-3M66 87v3m28-3v3m-14-6l-4 14h7" fill="none"/>
 <path fill={paper} d="M78 105Q67 97 57 108Q49 114 43 109Q53 135 78 115Q100 132 112 109Q101 114 95 107Q87 98 78 105Z"/>
 <path d="M62 126l6 8m12-10v14m14-12l-4 6" stroke={paper} strokeWidth="2"/></>}
 <path fill={gold} d="M43 68L28 23L55 39L73 12L92 38L122 19L107 68Z"/>
 <path fill={red} d="M74 32L82 44L74 54L65 44Z"/>
 <path strokeWidth="4" d="M42 59H109"/><path d="M44 45l4 5m57-5l-5 5"/>
 </g>
}
export function Hero(){
 return <svg viewBox="0 0 660 385" className="hero" aria-label="Penalty" role="img">
 <defs>
 <path id="arc" d="M52 349Q330 285 608 349"/>
 <path id="bolt" d="M95 122L123 170L98 162L132 221L51 144L78 151L55 116Z"/>
 <path id="shine" d="M0 -20Q2 -2 15 0Q2 2 0 20Q-2 2 -15 0Q-2 -2 0 -20"/>
 <rect id="base" width="157" height="220" rx="14"/>
 <clipPath id="cut"><rect x="9" y="9" width="139" height="202" rx="8"/></clipPath>
 </defs>
 {[false,true].map((rev,i)=><g key={i} transform={rev?'translate(660 0) scale(-1 1)':''}>
 <g transform="rotate(-6 90 163)" stroke={ink} strokeWidth="8" strokeLinejoin="round"><use href="#bolt" fill="#f38c20" y="6"/><use href="#bolt" fill={gold}/><path d="M62 123L93 128L103 145" stroke="#fff394" fill="none" strokeWidth="4"/></g>
 <path stroke={gold} strokeWidth="6" strokeLinecap="round" d="M154 65L139 42M137 78L113 68M100 225L74 215"/>
 </g>)}
 {[[74,79,1],[534,26,.8],[596,198,.62],[216,23,.5],[568,100,.44],[37,211,.65],[41,289,.62],[624,310,.85],[128,363,.5],[489,361,.6]].map(([x,y,s],i)=><use key={i} href="#shine" transform={`translate(${x} ${y}) scale(${s})`} fill={i%3===0?gold:paper}/>)}
 {['K','Q','A'].map((r,i)=><g key={r} transform={['translate(119 87) rotate(-24 78 110)','translate(384 87) rotate(24 78 110)','translate(251 29) rotate(-4 78 110)'][i]}>
 <use href="#base" fill={ink} y="8" stroke={ink} strokeWidth="9"/>
 <use href="#base" fill="#e1c896" y="4" stroke={ink} strokeWidth="7"/>
 <use href="#base" fill={paper} stroke={ink} strokeWidth="6"/>
 <g clipPath="url(#cut)">
 {i<2?<g transform={i===0?'translate(10 21) scale(.89)':'translate(12 21) scale(.89)'}><Royal queen={i===1}/></g>:<>
 <path transform="translate(24 55) scale(1.09)" d={paths[0]} fill={ink}/>
 <use href="#shine" transform="translate(77 114) scale(1.07)" fill={gold}/>
 <path d="M92 119Q92 111 100 111Q92 111 92 101Q92 111 85 111Q92 111 92 119" fill={paper}/>
 </>}
 </g>
 <g fill={i===2?ink:red} transform={i===1?'translate(115 0)':'translate(4 0)'}><text x="19" y="38" textAnchor="middle" fontFamily="Lilita" fontSize="35">{r}</text><path transform="translate(7 43) scale(.24)" d={paths[[1,3,0][i]]}/></g>
 </g>)}
 <g fontFamily="Lilita" fontSize="150" strokeLinejoin="round" textAnchor="middle">
 {[[19,ink,23],[11,'#e98121',8],[7,gold,5],[0,ink,11],[0,paper,0]].map(([y,color,w],i)=><text key={i} transform={'translate(0 '+y+')'} fill={String(color)} stroke={String(color)} strokeWidth={w} textLength="551" lengthAdjust="spacingAndGlyphs"><textPath href="#arc" startOffset="50%" textLength="551" lengthAdjust="spacingAndGlyphs">PENALTY</textPath></text>)}
 </g>
 </svg>
}
const pips=[
 [],[[50,14],[50,86]],[[50,14],[50,50],[50,86]],
 [[24,14],[76,14],[24,86],[76,86]],
 [[24,14],[76,14],[50,50],[24,86],[76,86]],
 [[24,14],[76,14],[24,50],[76,50],[24,86],[76,86]]
]
pips.push([...pips[5],[50,32]],[...pips[5],[50,32],[50,68]])
const eight=[[24,11],[76,11],[24,37],[76,37],[24,63],[76,63],[24,89],[76,89]]
pips.push([...eight,[50,50]],[...eight,[50,24],[50,76]])
export function Card({n}:{n:number}){
 const rank=n%13,suit=Math.floor(n/13)
 return <span className={'card '+(suit%2?'red':'')} aria-label={ranks[rank]+suits[suit]}>
 {[0,1].map(i=><span key={i} className="corner">{ranks[rank]}<Suit i={suit}/></span>)}
 {rank===0?<Suit i={suit} className="ace"/>:rank<10?<span className="pips">{pips[rank].map(([x,y],i)=><span key={i} style={{left:x+'%',top:y+'%',rotate:y>50?'180deg':'0deg'}}><Suit i={suit}/></span>)}</span>:<svg className="court" viewBox="0 0 150 176"><Royal queen={rank===11}/></svg>}
 </span>
}
export function Avatar({id}:{id:number}){
 const k=id%4, fur=['#f4913c','#555063','#ffcd54','#9d7160'][k], bg=['#ffd75a','#b6a6f6','#78d3ce','#ff928a'][k]
 return <svg className="avatar" viewBox="0 0 80 80" aria-hidden="true">
 <circle cx="40" cy="40" r="40" fill={bg}/>
 <g stroke={ink} strokeLinejoin="round" strokeWidth="3" fill={fur}>
 {[0,1].map(i=><g key={i} transform={i?'translate(80 0) scale(-1 1)':''}>
 {k%2?<circle cx="19" cy="24" r="12"/>:<path d="M13 39L12 10Q20 9 33 23"/>}</g>)}
 <path d="M12 44Q13 21 40 19Q67 21 68 44L72 51Q65 68 40 70Q15 68 8 51Z"/>
 <path fill={paper} stroke="none" d="M12 48Q25 40 40 53Q55 40 68 48Q66 63 40 68Q14 65 12 48"/>
 <path d="M27 39V43M53 39V43M37 51H43L40 54Z" strokeWidth="5.5" fill={ink} strokeLinecap="round"/>
 <path d="M33 57Q36 61 40 56Q44 61 47 57" fill="none" strokeWidth="2.3" strokeLinecap="round"/>
 </g></svg>
}
