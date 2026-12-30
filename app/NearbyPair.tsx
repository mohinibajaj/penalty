import {useEffect,useRef,useState} from 'react'
import QRCode from 'qrcode'
import jsQR from 'jsqr'

export default function NearbyPair({outgoing,receive,label,busy}:{outgoing:string;receive?:((code:string)=>void);label:string;busy:boolean}){
 const [qr,setQR]=useState('')
 const [scan,setScan]=useState(false)
 const [manual,setManual]=useState('')
 const [error,setError]=useState('')
 const video=useRef<HTMLVideoElement>(null)
 const onReceive=useRef(receive);onReceive.current=receive
 useEffect(()=>{
   let cancelled=false
   setQR('')
   if(outgoing)QRCode.toDataURL(outgoing,{scale:6,margin:4,errorCorrectionLevel:'L'}).then(s=>{if(!cancelled)setQR(s)}).catch(()=>{if(!cancelled)setError('QR too large. Use the copyable connection code instead.')})
   return ()=>{cancelled=true}
 },[outgoing])
 useEffect(()=>{
   if(!scan||busy)return
   let stopped=false, stream:MediaStream|undefined,frame=0
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})!
   async function start(){
     try{
       stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
       if(stopped){stream.getTracks().forEach(t=>t.stop());return}
       const v=video.current!
       v.srcObject=stream;await v.play()
       function read(){
         if(stopped)return
         if(v.readyState>=2&&v.videoWidth){
           canvas.width=Math.min(720,v.videoWidth);canvas.height=Math.round(canvas.width*v.videoHeight/v.videoWidth)
           ctx.drawImage(v,0,0,canvas.width,canvas.height)
           const data=ctx.getImageData(0,0,canvas.width,canvas.height)
           const result=jsQR(data.data,data.width,data.height,{inversionAttempts:'dontInvert'})
           if(result&&/^(PEN1|TURN1)\./.test(result.data)){setScan(false);onReceive.current?.(result.data);return}
         }
         frame=requestAnimationFrame(read)
       }
       frame=requestAnimationFrame(read)
     }catch{if(!stopped){setError('Camera unavailable. Paste the connection code instead.');setScan(false)}}
   }
   void start()
   return ()=>{stopped=true;cancelAnimationFrame(frame);stream?.getTracks().forEach(t=>t.stop())}
 },[scan,busy])
 return <div className="nearby-pair">
   {!!outgoing&&!scan&&<>{qr&&<img className="pair-code" src={qr} alt="Scan this local connection QR code"/>}<details><summary>Copy connection code</summary><textarea aria-label="Your connection code" readOnly value={outgoing} onFocus={e=>e.target.select()}/></details></>}
   {receive&&<>{scan?<><video ref={video} muted playsInline className="pair-video"/><button className="link" onClick={()=>setScan(false)}>Stop camera</button></>:<button className="cta small" disabled={busy} onClick={()=>{setError('');setScan(true)}}>{label}</button>}
   <details><summary>Enter code manually</summary><textarea value={manual} onChange={e=>setManual(e.target.value)} aria-label="Other phone's connection code" placeholder="Paste code from the other phone"/><button className="link" disabled={!manual.trim()||busy} onClick={()=>{receive?.(manual.trim());setManual('')}}>Connect using code</button></details></>}
   {error&&<p className="error">{error}</p>}
 </div>
}
