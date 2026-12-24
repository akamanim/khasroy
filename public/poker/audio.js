// Time ranges in the prerecorded dealer track. All sounds are local recordings.
const cues={call:[.08,.66],check:[1.28,.63],raise:[2.48,.76],fold:[3.68,.71],allin:[4.88,.84],bet:[6.08,.69],your:[7.28,.92],flop:[8.48,.78],turn:[9.68,.67],river:[10.88,.64],show:[12.08,1.10],win:[13.28,.90]}
let ctx,enabled=true,armed=false,voices=true,step=0
const samples={},sources=new Set()
const unlock=()=>{
 if(!enabled)return
 try{
  ctx??=new (window.AudioContext||window.webkitAudioContext)()
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
  if(armed)return
  armed=true
  for(const file of ['lia','deal','bet','gather','shuffle','flick']){
   samples[file]=fetch('/poker/'+file+'.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).catch(()=>null)
  }
 }catch{}
}
for(const e of ['pointerdown','keydown','touchend','click'])document.addEventListener(e,unlock,{capture:true,passive:true})
export function configure(sound,voice){
 enabled=sound;voices=voice
 if(!enabled||!voices)for(const s of sources)if(!enabled||s.spoken){try{s.stop()}catch{}}
 if(enabled&&navigator.userActivation?.hasBeenActive)unlock()
}
export async function fx(name,delay=0,level=.5){
 const clip=cues[name],file=clip?'lia':name==='chips'?'bet':name
 if(!ctx||!enabled||document.hidden||clip&&!voices)return
 const group=step,begin=ctx.currentTime+delay
 const buf=await samples[file]
 if(!buf||!enabled||group!==step||document.hidden||(clip&&!voices)||ctx.currentTime-begin>.8)return
 const a=ctx.createBufferSource(),vol=ctx.createGain()
 a.spoken=!!clip;a.buffer=buf;vol.gain.value=level
 a.name=file;a.when=Math.max(ctx.currentTime,begin);a.clip=clip
 a.connect(vol);vol.connect(ctx.destination)
 sources.add(a);a.onended=()=>{sources.delete(a);a.disconnect();vol.disconnect()}
 a.start(a.when,clip?.[0]||0,clip?.[1]||buf.duration)
}
// Use the actual local speech envelope. Muted, cancelled or scheduled clips
// never animate Lia's mouth, and dealing noises have no effect on her face.
export function speech(){
 if(!enabled||!voices||ctx?.state!=='running')return 0
 for(const a of sources){
  if(!a.spoken)continue
  const t=ctx.currentTime-a.when
  if(t<0||t>=a.clip[1])continue
  const wave=a.buffer.getChannelData(0),hz=a.buffer.sampleRate
  const i=Math.floor((a.clip[0]+t)*hz),end=Math.min(wave.length,i+Math.ceil(hz*.047))
  let power=0
  for(let k=i;k<end;k+=4)power+=wave[k]**2
  return Math.min(1,Math.sqrt(power*4/Math.max(1,end-i))*6)
 }
 return 0
}
export function stopShuffle(){
 for(const a of sources)if(a.name==='shuffle'||a.name==='gather')try{a.stop()}catch{}
}
export function announce(prev,g,id,spatial=false,online=false){
 if(!g||!prev)return
 if(g.hand!==prev.hand){step++;if(!spatial)fx('deal');if(g.legal&&(!spatial||online))fx('your',.65);return}
 const event=g.event
 const changed=event&&(prev.event?.at!==event.at||prev.event?.id!==event.id||prev.event?.action!==event.action)
 if(changed){
  step++
  for(const s of sources)if(s.spoken)try{s.stop()}catch{}
  fx(event.action,0,.68)
  if(!['fold','check'].includes(event.action))fx('chips',.03,.35)
 }
 if(!spatial&&g.board.length>prev.board.length)fx('deal',.22,.33)
 if(g.phase==='end'&&prev.phase!=='end'){
  if(g.players.some(p=>p.id===id&&p.win))fx('win',.99,.7)
  else if(g.players.filter(p=>!p.folded).length>1)fx('show',.96,.6)
  fx('chips',1.26,.47)
 }else if(g.phase!==prev.phase)fx(g.phase,.86,.54)
 else if(g.legal&&!prev.legal)fx('your',.87,.52)
}
