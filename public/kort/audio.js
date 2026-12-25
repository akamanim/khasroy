// The card sounds are shared with the site's poker table. Russian calls
// are spoken locally when a system voice is available.
const buffers = {}
let ctx, muted = false
try {muted = localStorage.kortSilent==='1'} catch {}
export const silent = () => muted
export function toggle() {
  muted = !muted
  try {localStorage.kortSilent=muted?'1':'0'}catch{}
  if(muted){window.speechSynthesis?.cancel();ctx?.suspend()}
  else {unlock();sound('flick')}
}
export function unlock(){
  if(muted) return
  try {
    if(!ctx){
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      for(const name of ['deal','flick','shuffle','gather']){
        fetch('/poker/'+name+'.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(b=>buffers[name]=b).catch(()=>{})
      }
      window.speechSynthesis?.getVoices()
    }
    if(ctx.state==='suspended') ctx.resume().catch(()=>{})
  }catch{}
}
export function sound(name,volume=.65){
  if(!ctx || muted || !buffers[name] || document.hidden) return
  const gain=ctx.createGain(),src=ctx.createBufferSource()
  src.buffer=buffers[name]
  src.playbackRate.value=.91+Math.random()*.16
  gain.gain.value=volume
  src.connect(gain).connect(ctx.destination)
  src.start()
}
export function announce(text,avatar){
  if(muted || !window.speechSynthesis || document.hidden) return
  try{
    const synth=window.speechSynthesis
    const voices=synth.getVoices().filter(v=>v.lang.toLowerCase().startsWith('ru'))
    const male=voices.filter(v=>/yuri|юрий|maxim|pavel|максим|дмитрий|filipp|dmitry|alexander|пётр|николай|aleksandr/i.test(v.name))
    const u=new SpeechSynthesisUtterance(text)
    if(male.length)u.voice=male[avatar%male.length]
    else if(voices.length)u.voice=voices[avatar%voices.length]
    u.lang='ru-RU'
    u.pitch=.69+(avatar%6)*.045
    u.rate=.94+(avatar%4)*.06
    u.volume=.85
    synth.cancel()
    synth.speak(u)
  }catch{}
}
