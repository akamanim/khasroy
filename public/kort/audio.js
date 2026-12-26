// Recorded Russian calls, one preloaded mono track. Each pair is [start, length]
// in seconds. Use alternate performances at their original pitch and tempo.
const voiceFile='/kort/voice-ru.mp3?v=1'
const lines={
  S:[[.10,1.46]],H:[[4.16,1.54]],D:[[8.29,1.56]],C:[[11.67,1.46]],
  tsar:[[1.66,.93]],trop:[[2.69,.76],[9.95,.70]],kar:[[3.55,.51],[10.75,.82]],
  seven:[[5.80,1.32],[13.23,1.32]],bavan:[[7.22,.97],[14.65,1.10]],
  wave:[[15.85,1.58],[21.59,1.48]],win:[[17.53,1.50],[23.17,1.23]],
  kort:[[19.13,1.10]],atkort:[[20.33,1.16]]
}
const available=new Map(),voices=new Set(),takes=new Map()
let envelope
let ctx, muted=false, active=false, bed, background, serial=0
let speech=true, previewIndex=0, tune, music=true
try{
  muted=localStorage.kortSilent==='1'
  music=localStorage.kortMusicOff!=='1'
  speech=localStorage.kortVoiceOff!=='1'
}catch{}
export const voiceOn=()=>speech
export function toggleVoice(){
  speech=!speech
  try{localStorage.kortVoiceOff=speech?'0':'1'}catch{}
  if(!speech)stopSpeech()
  else preloadVoice()
}
export const musicOn=()=>music
export function toggleMusic(){
  music=!music
  try{localStorage.kortMusicOff=music?'0':'1'}catch{}
  atmosphere()
}
export const silent=()=>muted
function clip(path){
  if(!ctx)return Promise.resolve(null)
  if(!available.has(path)){
    available.set(path,fetch(path).then(r=>{
      if(!r.ok)throw Error('audio')
      return r.arrayBuffer()
    }).then(bytes=>ctx.decodeAudioData(bytes)).catch(()=>{available.delete(path);return null}))
  }
  return available.get(path)
}
function play(buffer,volume,rate=1,loop=false){
  if(!buffer||!ctx||muted||document.hidden)return
  const gain=ctx.createGain(),source=ctx.createBufferSource()
  source.buffer=buffer;source.playbackRate.value=rate;source.loop=loop
  source.connect(gain).connect(loop?background:ctx.destination)
  gain.gain.value=volume
  source.start()
  return source
}
function duck(value){
  if(background)background.gain.setTargetAtTime(value ? .28 : 1,ctx.currentTime,value ? .022 : .16)
}
function stopSpeech(){
  serial++
  for(const {source} of voices){
    source.onended=null
    try{source.stop()}catch{}
    source.disconnect()
  }
  voices.clear()
  duck(false)
}
function atmosphere(){
  // The context pauses when the page is hidden. Leave loops at their
  // playback positions so coming back doesn't replay the first bar.
  const playing=()=>active&&!muted
  if(!playing()&&bed){bed.stop();bed=null}
  if((!playing()||!music)&&tune){tune.stop();tune=null}
  if(!playing()||!ctx||document.hidden)return
  if(!bed)clip('/kort/teahouse.mp3').then(buffer=>{
    if(playing()&&!bed)bed=play(buffer,.16,1,true)
  })
  if(music&&!tune)clip('/kort/dutar.mp3').then(buffer=>{
    if(playing()&&music&&!tune)tune=play(buffer,.27,1,true)
  })
}
export function inGame(value){
  if(!value||!active)stopSpeech()
  active=value
  atmosphere()
}
export function toggle(){
  muted=!muted
  try{localStorage.kortSilent=muted?'1':'0'}catch{}
  if(muted){stopSpeech();atmosphere();ctx?.suspend().catch(()=>{})}
  else{unlock();sound('flick');atmosphere()}
}
export function unlock(){
  if(muted)return
  try{
    if(!ctx){
      ctx=new (window.AudioContext||window.webkitAudioContext)()
      background=ctx.createGain()
      background.connect(ctx.destination)
      preloadVoice()
      for(const name of ['deal','flick','shuffle','gather'])clip('/poker/'+name+'.mp3')
      atmosphere()
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
  }catch{}
}
export function preloadVoice(){
  if(ctx&&!muted&&speech)clip(voiceFile).then(prepareLevels)
}
// Capture a compact envelope once before Web Audio takes ownership of the
// PCM. Avoid reading back the whole recording on the first frame of each call.
function prepareLevels(buffer){
  if(!buffer||envelope)return
  const pcm=buffer.getChannelData(0),step=buffer.sampleRate/50
  envelope=new Float32Array(Math.ceil(pcm.length/step))
  for(let frame=0;frame<envelope.length;frame++){
    const start=Math.round(frame*step),end=Math.min(start+step,pcm.length)
    let sum=0,count=0
    for(let i=start;i<end;i+=12){sum+=pcm[i]*pcm[i];count++}
    envelope[frame]=Math.min(.9,Math.sqrt(sum/(count||1))*4.5)
  }
}
export async function sound(name,volume=.65){
  if(!ctx||muted||document.hidden)return
  const start=performance.now(),file=await clip('/poker/'+name+'.mp3')
  if(performance.now()-start<420)play(file,volume,.94+Math.random()*.12)
}
async function line(seat,key,preview=false){
  const variants=lines[key]
  if(!ctx||muted||document.hidden||!variants||(!preview&&(!active||!speech)))return
  if(preview)stopSpeech()
  const request=serial,at=performance.now()
  const buffer=await clip(voiceFile)
  if(!buffer||serial!==request||document.hidden||performance.now()-at>1500)return
  prepareLevels(buffer)
  const now=ctx.currentTime
  // Keep a quick reply clear of the preceding word, without accumulating
  // old calls after a network stall. Never cut a suit name in half.
  let start=now
  for(const v of voices)start=Math.max(start,v.end+.045)
  if(start-now>1.65)return
  const n=takes.get(key)||0
  const [offset,duration]=variants[n]
  takes.set(key,(n+1)%variants.length)
  const source=ctx.createBufferSource()
  source.buffer=buffer
  source.connect(ctx.destination)
  const v={source,seat,start,end:start+duration,offset}
  voices.add(v)
  source.onended=()=>{
    source.disconnect()
    if(voices.delete(v)&&!voices.size)duck(false)
  }
  duck(true)
  source.start(start,offset,duration)
}
export function reaction(seat,key){
  return line(seat,key)
}
export function previewVoice(){
  const examples=['S','tsar','trop','kar','wave','seven','bavan','kort','atkort','win','H','D','C']
  return line(-1,examples[previewIndex++%examples.length],true)
}
export function announce(text,seat,cue){
  if(text)return line(seat,cue)
}
// Sample the actual syllable at the audio clock, even between rendered frames.
export function voiceLevel(seat){
  if(!voices.size||ctx.state!=='running')return 0
  const now=ctx.currentTime
  for(const v of voices){
    if(v.seat!==seat||now<v.start||now>=v.end)continue
    const i=Math.floor((now-v.start+v.offset)*50)
    return ((envelope[i-1]||0)+2*(envelope[i]||0)+(envelope[i+1]||0))*.25
  }
  return 0
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){stopSpeech();ctx?.suspend().catch(()=>{})}
  else if(ctx&&!muted)ctx.resume().catch(()=>{})
  atmosphere()
})
