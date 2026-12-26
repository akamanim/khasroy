// node tests/kort-voice.mjs
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const bytes=await readFile(new URL('../public/kort/voice-ru.mp3',import.meta.url))
assert.ok(bytes.length>100000&&bytes.length<400000)
const events=[],requests=[],levels=[]
let visibility,ctx,reads=0
globalThis.document={hidden:false,addEventListener(name,fn){if(name==='visibilitychange')visibility=fn}}
globalThis.localStorage={}
globalThis.fetch=async path=>{
  requests.push(path)
  return {ok:true,arrayBuffer:async()=>path}
}
class AudioContext {
  constructor(){ctx=this;this.currentTime=0;this.state='running';this.destination={}}
  async decodeAudioData(path){
    return {path,sampleRate:48000,getChannelData(){
      reads++
      return new Float32Array(24.5*48000).fill(.15)
    }}
  }
  createGain(){
    return {gain:{setTargetAtTime(value){levels.push(value)}},connect(target){return target}}
  }
  createBufferSource(){
    return {playbackRate:{value:1},connect(node){return node},disconnect(){},
      start(at,offset,duration){if(duration)events.push({node:this,at,offset,duration})},
      stop(){this.stopped=true}}
  }
  async resume(){this.state='running'}
  async suspend(){this.state='suspended'}
}
globalThis.window={AudioContext}
const audio=await import('../public/kort/audio.js')
const call=(key,seat=0)=>audio.announce(key,seat,key)
function finish(){
  const {node,at,duration}=events.at(-1)
  ctx.currentTime=at+duration
  node.onended()
}
audio.unlock()
await audio.previewVoice()
assert.equal(events.length,1)
audio.inGame(true)
assert.equal(events[0].node.stopped,true)
await call('S',1)
assert.equal(events.at(-1).offset,.10)
assert.equal(levels.at(-1),.28)
ctx.currentTime+=.12
assert.ok(audio.voiceLevel(1)>0)
assert.equal(audio.voiceLevel(0),0)
await call('tsar')
const [first,second]=events.slice(-2)
assert.ok(second.at>=first.at+first.duration)
first.node.onended()
assert.equal(levels.at(-1),.28)
finish()
assert.equal(levels.at(-1),1)
assert.equal(audio.voiceLevel(0),0)
const keys=['S','H','D','C','kar','trop','tsar','seven','bavan','wave','kort','atkort','win']
const offsets=new Set()
for(const key of keys){
  const start=events.length
  const n=['kar','trop','seven','bavan','wave','win'].includes(key)?2:1
  for(let i=0;i<n;i++){
    if(['wave','win','kort','atkort'].includes(key))await audio.reaction(1,key)
    else await call(key)
    assert.equal(events.length,start+i+1)
    const {offset,duration,node}=events.at(-1)
    assert.match(node.buffer.path,/^\/kort\/voice-ru\.mp3/)
    assert.ok(offset>0&&offset+duration<24.5&&duration>.4)
    assert.equal(node.playbackRate.value,1)
    offsets.add(offset)
    finish()
  }
}
assert.equal(offsets.size,19)
assert.equal(reads,1)
assert.equal(requests.filter(p=>p.includes('voice-ru')).length,1)
assert.ok(!requests.some(p=>p.includes('/poker/voices/')))
await call('kar')
const count=events.length
audio.toggleVoice()
assert.equal(localStorage.kortVoiceOff,'1')
assert.equal(events.at(-1).node.stopped,true)
await call('trop')
assert.equal(audio.musicOn(),true)
assert.equal(audio.silent(),false)
audio.toggleVoice()
const pending=call('S')
document.hidden=true
visibility()
await pending
await call('C')
document.hidden=false
visibility()
audio.toggle()
await call('H')
audio.toggle()
audio.inGame(false)
await call('D')
assert.equal(events.length,count)
assert.equal(audio.voiceLevel(0),0)
console.log('PASS Kort RU calls, 19 cuts, timing, animation, mix, mute, exit and hidden tab')
