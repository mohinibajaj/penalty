import {useEffect,useState} from 'react'

export function useOffline() {
  const [connected,setConnected]=useState(()=>navigator.onLine)
  const [offlineReady,setOfflineReady]=useState(false)
  const [offlineError,setOfflineError]=useState(false)
  useEffect(()=>{
    let mounted=true
    const update=()=>setConnected(navigator.onLine)
    window.addEventListener('online',update)
    window.addEventListener('offline',update)
    if('serviceWorker' in navigator && import.meta.env.PROD){
      // Registration resolves before installation. Only report ready once the
      // complete, versioned cache has installed and a worker controls the page.
      navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(async registration=>{
        await navigator.serviceWorker.ready
        if(mounted && registration.active)setOfflineReady(true)
      }).catch(()=>{if(mounted)setOfflineError(true)})
    } else setOfflineError(true)
    return ()=>{
      mounted=false
      window.removeEventListener('online',update)
      window.removeEventListener('offline',update)
    }
  },[])
  return {connected,offlineReady,offlineError}
}
