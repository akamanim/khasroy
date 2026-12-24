// Node-only checks for game audio routing. No network, microphone or sound device.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {cues} from '../public/poker/voices/cues.js'
const files=await Promise.all(Array.from({length:16},(_,i)=>readFile(new URL('../public/poker/voices/'+i+'.mp3',import.meta.url))))
assert.equal(cues.length,16)
const actions=['call','check','raise','fold','allin','bet','win','respect','wave']
for(const [i,clips] of cues.entries()){
 const ranges=actions.map(k=>clips[k]).sort((a,b)=>a[0]-b[0])
 assert(!files.slice(0,i).some(x=>files[i].equals(x)))
 for(const [j,[at,duration]] of ranges.entries()){
  assert(at>=0&&duration>.1&&duration<3)
  if(j)assert(ranges[j-1][0]+ranges[j-1][1]<=at+.002)
 }
}
const events={},played=[]
let context
globalThis.document={hidden:false,addEventListener:(event,fn)=>{events[event]=fn}}
globalThis.fetch=async file=>({ok:true,arrayBuffer:async()=>file})
globalThis.window={AudioContext:class{
 constructor(){context=this;this.currentTime=0;this.state='running'}
 decodeAudioData(file){return {file,sampleRate:8000,duration:15,getChannelData:()=>new Float32Array(160000).fill(.11)}}
 createBufferSource(){return {connect(){},disconnect(){},start(...args){this.args=args;played.push(this)},stop(){this.stopped=true;this.onended()}}}
 createGain(){return {gain:{},connect(){},disconnect(){}}}
}}
const {resetAudio,seatVoices,configure,announce,speech,previewVoice,stopPreview,reactVoice}=await import('../public/poker/audio.js')
const tick=()=>new Promise(resolve=>setImmediate(resolve))
const players=[{id:'a',avatar:0},{id:'b',avatar:0}]
seatVoices(players);events.pointerdown()
const prev={hand:1,board:[],phase:'flop',players}
let at=0
for(let i=0;i<16;i++){
 players[0].avatar=players[1].avatar=i
 seatVoices(players)
 for(const action of actions.slice(0,6)){
  const cur={...prev,event:{id:'b',at:++at,action}}
  announce(prev,cur,'a')
  await tick()
  const voice=played.findLast(a=>a.kind==='player')
  assert.equal(voice.buffer.file,'/poker/voices/'+i+'.mp3')
  assert.deepEqual(voice.args.slice(1),cues[i][action])
  assert(speech('b')>0)
  assert.equal(speech('a'),0)
  assert.equal(speech(),0)
  const n=played.length
  announce(cur,cur,'a')
  await tick()
  assert.equal(played.length,n)
 }
 resetAudio()
 for(const [reaction,key] of [[6,'respect'],[8,'wave']]){
  reactVoice(players[0],reaction);await tick()
  assert.deepEqual(played.at(-1).args.slice(1),cues[i][key])
  assert(speech('a')>0)
  resetAudio()
 }
 const end={...prev,phase:'end',players:[players[0],{...players[1],win:100}]}
 announce(prev,end,'a');await tick()
 const victor=played.findLast(a=>a.kind==='player')
 assert.deepEqual(victor.args.slice(1),cues[i].win)
 assert.equal(victor.speaker,'b')
 assert.equal(speech('b'),0)
 context.currentTime=victor.when+.01
 assert(speech('b')>0)
 resetAudio()
 assert(await previewVoice(i))
 assert.equal(played.at(-1).speaker,'@preview')
 assert(speech('@preview')>0);assert.equal(speech('b'),0)
 stopPreview()
 assert.equal(speech('@preview'),0)
}
configure(true,true,false)
const count=played.length
announce(prev,{...prev,event:{id:'b',at:++at,action:'check'}},'a')
await tick();assert.equal(played.length,count)
configure(false,true,true)
assert(!(await previewVoice(1)))
configure(true,false,true)
announce(prev,{...prev,event:{id:'b',at:++at,action:'call'},legal:{}},'a')
await tick();assert(speech('b')>0)
assert(!played.slice(count).some(a=>a.kind==='lia'))
document.hidden=true;events.visibilitychange();assert.equal(speech('b'),0)
console.log('PASS 16 distinct tracks, 144 clips, action, win, response, preview, lip sync, identical avatars, duplicate polls, mute and hiding')
