// Time ranges in the prerecorded dealer track. All sounds are local recordings.
const cues={call:[.53,.79],check:[2.58,.66],raise:[4.35,.77],fold:[6.5,.76],allin:[8.4,.92],bet:[10.67,.61],your:[12.42,.93],flop:[14.64,.7],turn:[16.56,.77],river:[18.62,.76],show:[20.38,1],win:[22.4,.99]}
let ctx,enabled=true,armed=false,voices=true,step=0
const samples={},sources=new Set()
const unlock=()=>{
 if(!enabled)return
 try{
  ctx??=new (window.AudioContext||window.webkitAudioContext)()
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
  if(armed)return
  armed=true
  for(const file of ['dealer','deal','bet']){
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
 const clip=cues[name],file=clip?'dealer':name==='chips'?'bet':name
 if(!ctx||!enabled||document.hidden||clip&&!voices)return
 const group=step,begin=ctx.currentTime+delay
 const buf=await samples[file]
 if(!buf||!enabled||group!==step||document.hidden||(clip&&!voices)||ctx.currentTime-begin>.8)return
 const a=ctx.createBufferSource(),vol=ctx.createGain()
 a.spoken=!!clip;a.buffer=buf;vol.gain.value=level
 a.connect(vol);vol.connect(ctx.destination)
 sources.add(a);a.onended=()=>{sources.delete(a);a.disconnect();vol.disconnect()}
 a.start(Math.max(ctx.currentTime,begin),clip?.[0]||0,clip?.[1]||buf.duration)
}
export function announce(prev,g,id){
 if(!g||!prev)return
 if(g.hand!==prev.hand){step++;fx('deal');if(g.legal)fx('your',.65);return}
 const event=g.event
 const changed=event&&(prev.event?.at!==event.at||prev.event?.id!==event.id||prev.event?.action!==event.action)
 if(changed){
  step++
  for(const s of sources)if(s.spoken)try{s.stop()}catch{}
  fx(event.action,0,.68)
  if(!['fold','check'].includes(event.action))fx('chips',.03,.35)
 }
 if(g.board.length>prev.board.length)fx('deal',.22,.33)
 if(g.phase==='end'&&prev.phase!=='end'){
  if(g.players.some(p=>p.id===id&&p.win))fx('win',.99,.7)
  else if(g.players.filter(p=>!p.folded).length>1)fx('show',.96,.6)
  fx('chips',1.26,.47)
 }else if(g.phase!==prev.phase)fx(g.phase,.86,.54)
 else if(g.legal&&!prev.legal)fx('your',.87,.52)
}
