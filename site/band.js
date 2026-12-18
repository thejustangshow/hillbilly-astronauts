(()=>{
const v=document.querySelector('#stage video'), button=document.querySelector('#startBand'), status=document.querySelector('#bandStatus')
const times=[0.0, 10.0, 21.41667, 29.5, 36.0, 45.29167, 56.70833, 65.5, 73.0, 81.83333, 91.83333, 99.58333, 109.41667, 117.5, 127.0, 137.79167, 145.0, 153.875, 164.79167, 172.0, 181.125, 189.0, 198.45833, 207.0, 217.875, 226.70833, 235.95833, 243.83333, 252.79167, 261.91667, 272.0, 280.33333, 288.33333, 297.45833, 305.0],mime='video/mp4; codecs="avc1.64001f, mp4a.40.2"'
let failed=false
function fallback(){
 if(failed)return
 failed=true
 status.innerHTML='<a href="https://drive.google.com/file/d/1OWD2rpMq_--MzzqEqfNMPtv3hMOaXVJS/view" target="_blank" rel="noopener">Playback interrupted · Watch on Drive ↗</a>'
}
v.onerror=fallback
v.onplaying=()=>{if(!failed)status.textContent=''}
async function bytes(path){
 for(let n=0;n<2;n++){
  try{const r=await fetch(path);if(r.ok)return await r.arrayBuffer()}catch{}
 }
 throw Error('Missing segment')
}
function stream(){
 const source=new MediaSource()
 source.addEventListener('sourceopen',async()=>{
 try{
 const buf=source.addSourceBuffer(mime)
 function update(action){return new Promise((resolve,reject)=>{
 buf.addEventListener('updateend',resolve,{once:true})
 buf.onerror=reject
 action()
 })}
 const init=await bytes('init.mp4')
 await update(()=>buf.appendBuffer(init))
 source.duration=305
 let busy=false
 async function pump(){
 if(busy||failed||v.ended)return
 busy=true
 try{
 while(!failed){
 const t=v.currentTime
 let i=times.findIndex((s,k)=>s<=t&&times[k+1]>t)
 if(i<0)return
 function loaded(j){
 const mid=(times[j]+times[j+1])/2
 for(let k=0;k<buf.buffered.length;k++)if(buf.buffered.start(k)<=mid&&buf.buffered.end(k)>mid)return true
 return false
 }
 while(i<times.length-1&&loaded(i))i++
 if(i>=times.length-1){if(source.readyState==='open'&&t>265)source.endOfStream();return}
 if(times[i]>t+29)return
 const data=await bytes('radio'+String(i).padStart(2,'0')+'.m4s')
 if(t>45&&buf.buffered.length&&buf.buffered.start(0)<t-40)await update(()=>buf.remove(0,t-35))
 await update(()=>buf.appendBuffer(data))
 }
 }catch{fallback()}finally{busy=false}
 }
 v.ontimeupdate=v.onseeking=v.onwaiting=v.onplay=pump
 pump()
 }catch{fallback()}
 },{once:true})
 v.src=URL.createObjectURL(source)
}
button.onclick=()=>{
 button.hidden=true
 v.controls=true
 status.textContent='Tuning in…'
 if(v.canPlayType('application/vnd.apple.mpegurl'))v.src='radio.m3u8'
 else if(window.MediaSource&&MediaSource.isTypeSupported(mime))stream()
 else return fallback()
 v.play().catch(e=>{if(e.name==='NotAllowedError')status.textContent='Press play to start';else fallback()})
}
})()