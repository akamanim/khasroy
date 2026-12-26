import {cues} from '../poker/voices/cues.js'

// Voice reactions belong to the same nine actors as in Poker. Only greetings,
// wins and compliments are reused. The vocabulary of a hand is specific to Kort.
const available=new Map()
let ctx, muted=false, active=false, bed, speaking, serial=0, wake=false
let tune, music=true
try{muted=localStorage.kortSilent==='1';music=localStorage.kortMusicOff!=='1'}catch{}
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
function play(buffer,volume,rate=1,loop=false,offset=0,duration){
  if(!buffer||!ctx||muted||document.hidden)return
  const gain=ctx.createGain(),source=ctx.createBufferSource()
  source.buffer=buffer;source.playbackRate.value=rate;source.loop=loop
  source.connect(gain).connect(ctx.destination)
  gain.gain.value=volume
  if(duration){
    const end=ctx.currentTime+duration/rate
    gain.gain.setValueAtTime(volume,end-.027)
    gain.gain.linearRampToValueAtTime(0,end)
    source.start(0,offset,duration)
  }else source.start()
  return source
}
function stopSpeech(){
  serial++
  if(speaking){try{speaking.stop()}catch{}speaking=null}
  window.speechSynthesis?.cancel()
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
  active=value
  if(!value)stopSpeech()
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
      for(const name of ['deal','flick','shuffle','gather'])clip('/poker/'+name+'.mp3')
      atmosphere()
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
    // Some iOS browsers require the first voice utterance inside a tap.
    if(!wake&&window.speechSynthesis&&window.SpeechSynthesisUtterance){
      wake=true
      const blank=new SpeechSynthesisUtterance(' ')
      blank.lang='ru-RU';blank.volume=0
      window.speechSynthesis.getVoices()
      window.speechSynthesis.speak(blank)
    }
  }catch{}
}
const path=id=>'/poker/voices/'+id+'.mp3'
export function preloadCast(players){
  if(ctx&&!muted)for(const p of players)if(p)clip(path(p.avatar))
}
export async function sound(name,volume=.65){
  if(!ctx||muted||document.hidden)return
  const start=performance.now(),file=await clip('/poker/'+name+'.mp3')
  if(performance.now()-start<420)play(file,volume,.94+Math.random()*.12)
}
export async function reaction(id,event='wave',preview=false){
  const cue=cues[id]?.[event]
  if(!ctx||muted||document.hidden||!cue)return
  stopSpeech()
  const request=serial,buffer=await clip(path(id))
  if(serial!==request||!preview&&!active)return
  speaking=play(buffer,.84,1,false,...cue)
}
// Prefer an installed, high-quality Russian male voice. Artificially
// lowering every avatar by several semitones distorts short consonants.
export function selectVoice(voices){
  const male=/\b(?:yur[iy]y?|maxim|maksim|pavel|philipp?|filipp|dmitr[iy]y?|alexander|aleksandr|p[ey]otr|nikolai|nikolay|ivan|andrei|andrey|male)\b|юрий|максим|павел|дмитрий|филипп|п[её]тр|николай|иван|александр(?!а)|мужской/i
  const score=v=>(male.test(v.name)?100:0)+
    (/premium|премиум|neural|natural/i.test(v.name)?20:/enhanced|улучш/i.test(v.name)?12:0)+
    (v.localService?4:0)+(v.default?1:0)
  return voices.filter(v=>/^ru([-_]|$)/i.test(v.lang)).sort((a,b)=>score(b)-score(a))[0]
}
export function announce(text,avatar,cue){
  if(muted||document.hidden||!window.speechSynthesis)return
  stopSpeech()
  try{
    const synth=window.speechSynthesis
    const voice=selectVoice(synth.getVoices())
    const u=new SpeechSynthesisUtterance(text)
    if(voice)u.voice=voice
    u.lang='ru-RU'
    const [pitch,rate]={kar:[1.06,.94],tsar:[1.03,.94],trop:[1.06,1.04],seven:[1.02,.99],bavan:[1.04,.98]}[cue]||[1,1.03]
    u.pitch=pitch;u.rate=rate;u.volume=1
    synth.speak(u)
  }catch{}
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){stopSpeech();ctx?.suspend().catch(()=>{})}
  else if(ctx&&!muted)ctx.resume().catch(()=>{})
  atmosphere()
})
