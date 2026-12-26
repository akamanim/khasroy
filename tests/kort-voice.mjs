// node tests/kort-voice.mjs
import assert from 'node:assert/strict'

const spoken=[]
const fallback={name:'Default',lang:'ru-RU',default:true}
const base={name:'Yuri',lang:'ru-RU',localService:true}
const rich={name:'Yuri (Enhanced)',lang:'ru-RU',localService:true}
const other={name:'Pavel Premium',lang:'cs-CZ'}
globalThis.document={hidden:false,addEventListener(){}}
globalThis.window={speechSynthesis:{
  getVoices:()=>[other,fallback,base,rich],
  cancel(){},speak(msg){spoken.push(msg)}
}}
globalThis.SpeechSynthesisUtterance=class {constructor(text){this.text=text}}
const {selectVoice,announce}=await import('../public/kort/audio.js')
assert.equal(selectVoice([other]),undefined)
assert.equal(selectVoice([other,fallback]),fallback)
assert.equal(selectVoice([other,fallback,base]),base)
assert.equal(selectVoice([base,rich]),rich)
for(const [text,cue] of [['Царь!','tsar'],['Троп!','trop'],['Козырь — пики!','S']]){
  announce(text,2,cue)
  assert.equal(spoken.at(-1).voice,rich)
  assert.equal(spoken.at(-1).text,text)
  assert.equal(spoken.at(-1).lang,'ru-RU')
  assert.ok(spoken.at(-1).pitch>=.95)
}
document.hidden=true
announce('Царь!',2,'tsar')
assert.equal(spoken.length,3)
console.log('PASS Kort native voice preference, short declarations and hidden tab')
