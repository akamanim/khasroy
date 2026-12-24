import {cues as cast} from './voices/cues.js'

// Times are in the original audio files. A character's voice travels with
// their avatar, and lip motion follows the player ID (seats can be reused).
const cues={call:[.08,.66],check:[1.28,.63],raise:[2.48,.76],fold:[3.68,.71],allin:[4.88,.84],bet:[6.08,.69],your:[7.28,.92],flop:[8.48,.78],turn:[9.68,.67],river:[10.88,.64],show:[12.08,1.10],win:[13.28,.90]}
let ctx,enabled=true,lia=true,people=true,step=0,previewId=0,seated=[]
const samples=new Map(),sources=new Set()
const playerFile=n=>'voices/'+n
function load(file){
 if(!samples.has(file))samples.set(file,fetch('/poker/'+file+'.mp3')
  .then(r=>{if(!r.ok)throw Error('Audio unavailable');return r.arrayBuffer()})
  .then(b=>ctx.decodeAudioData(b))
  .catch(()=>{samples.delete(file);return null}))
 return samples.get(file)
}
function warm(){
 if(!enabled||!ctx||!people)return
 for(const n of seated)if(cast[n])load(playerFile(n))
}
export function seatVoices(players=[]){
 const next=players.map(p=>p.avatar)
 if(next.join()===seated.join())return
 seated=next;warm()
}
function unlock(){
 if(!enabled)return
 try{
  if(!ctx){
   ctx=new (window.AudioContext||window.webkitAudioContext)()
   for(const file of ['lia','deal','bet','gather','shuffle','flick'])load(file)
   warm()
  }
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
 }catch{}
}
for(const e of ['pointerdown','keydown','touchend','click'])document.addEventListener(e,unlock,{capture:true,passive:true})
function stopIf(test){
 for(const s of sources)if(test(s)){
  sources.delete(s)
  try{s.stop()}catch{}
 }
}
function audible(kind){
 return enabled&&!document.hidden&&(kind==='lia'?lia:kind==='player'?people:true)
}
export function configure(sound,dealer,players=true){
 enabled=sound;lia=dealer;people=players
 stopIf(s=>!audible(s.kind))
 if(enabled&&navigator.userActivation?.hasBeenActive){unlock();warm()}
}
export function stopPreview(){
 previewId++;stopIf(s=>s.kind==='preview')
}
export function resetAudio(){
 step++;stopIf(s=>s.kind!=='preview')
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){resetAudio();stopPreview()}})
async function play(file,clip,kind,id,delay,level){
 if(!ctx||!audible(kind))return false
 const sample=kind==='preview',group=sample?previewId:step,begin=ctx.currentTime+delay
 const buf=await load(file)
 if(!buf||!audible(kind)||group!==(sample?previewId:step)||(!sample&&ctx.currentTime-begin>.8))return false
 if(!sample&&clip&&[...sources].some(s=>s.kind==='preview'))return false
 const a=ctx.createBufferSource(),vol=ctx.createGain()
 a.buffer=buf;vol.gain.value=level
 a.kind=kind;a.speaker=id;a.name=file;a.when=Math.max(ctx.currentTime,begin);a.clip=clip
 a.connect(vol);vol.connect(ctx.destination)
 sources.add(a);a.onended=()=>{sources.delete(a);a.disconnect();vol.disconnect()}
 a.start(a.when,clip?.[0]||0,clip?.[1]||buf.duration)
 return true
}
export function fx(name,delay=0,level=.5){
 const clip=cues[name],file=clip?'lia':name==='chips'?'bet':name
 return play(file,clip,clip?'lia':'effect','@lia',delay,level)
}
function say(p,name,delay=0){
 const clip=cast[p?.avatar]?.[name]
 if(clip)return play(playerFile(p.avatar),clip,'player',p.id,delay,.68)
}
export function reactVoice(p,reaction){
 if(!p||!people||!enabled||[...sources].some(s=>s.clip))return
 if(reaction===6||reaction===8)say(p,reaction===6?'respect':'wave')
}
export function previewVoice(index,name='wave'){
 stopPreview()
 const clip=cast[index]?.[name]
 if(!clip||!enabled)return false
 unlock()
 stopIf(s=>s.clip)
 return play(playerFile(index),clip,'preview','@preview',0,.68)
}
// Read the playing speech waveform only. Folds, chips or a second player
// with the same avatar cannot move anyone else's mouth.
export function speech(id='@lia'){
 if(!enabled||ctx?.state!=='running')return 0
 for(const a of sources){
  if(!a.clip||a.speaker!==id)continue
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
 stopIf(s=>s.name==='shuffle'||s.name==='gather')
}
export function announce(prev,g,id,spatial=false,online=false){
 if(!g||!prev)return
 if(g.hand!==prev.hand){resetAudio();if(!spatial)fx('deal');if(g.legal&&(!spatial||online))fx('your',.65);return}
 const event=g.event
 const changed=event&&(prev.event?.at!==event.at||prev.event?.id!==event.id||prev.event?.action!==event.action)
 if(changed){
  step++
  stopIf(s=>s.clip&&s.kind!=='preview')
  say(g.players.find(p=>p.id===event.id),event.action)
  if(!spatial&&!['fold','check'].includes(event.action))fx('chips',.03,.35)
 }
 if(!spatial&&g.board.length>prev.board.length)fx('deal',.22,.33)
 if(g.phase==='end'&&prev.phase!=='end'){
  const winner=g.players.filter(p=>p.win&&!p.folded).sort((a,b)=>b.win-a.win)[0]
  const showdown=!!g.showdown
  const finish=spatial&&showdown&&g.players.some(p=>p.total>prev.players.find(q=>q.id===p.id)?.total)?.74:0
  if(showdown)fx('show',1.03+finish,.56)
  if(winner)say(winner,'win',showdown?(g.board.length>prev.board.length?2.87:2.19)+finish:1.04)
  fx('chips',1.26+finish,.47)
 }else if(g.phase!==prev.phase)fx(g.phase,.98,.54)
 else if(g.legal&&!prev.legal)fx('your',1,.52)
}
