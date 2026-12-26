// Run with node tests/nordrift-input.mjs. Mock only the browser input surface.
import assert from 'node:assert/strict'
import {bindDriving,fitDisplay} from '../public/nordrift/input.js'

const listeners = new Map()
const controls = ['go','left','right','back','hand'].map(key => ({
  dataset:{key}, classList:{toggle(){}}, closest(){return this},
}))
const display = {style:{}}
const viewport = {width:422,height:195,scale:2,offsetLeft:72,offsetTop:54,addEventListener(){}}
globalThis.window = {visualViewport:viewport,addEventListener(){}}
globalThis.document = {
  querySelectorAll:()=>controls,querySelector:()=>display,
  addEventListener:(type,listener)=>listeners.set(type,listener),
  elementFromPoint:x=>controls[x],
}
const keys = {}
const {clear,set} = bindDriving(keys,()=>true)
const finger = (identifier,index)=>({identifier,target:controls[index],clientX:index,clientY:0})
const pedal=finger(0,0), left=finger(7,1), right=finger(42,2)
function touch(type,changedTouches,touches,expected){
  let prevented=false
  listeners.get(type)({type,changedTouches,touches,cancelable:true,preventDefault(){prevented=true}})
  assert(prevented)
  assert.deepEqual(Object.keys(keys).filter(k=>keys[k]).sort(),expected)
}
touch('touchstart',[pedal],[pedal],['go'])
touch('touchstart',[left],[pedal,left],['go','left'])
touch('touchmove',[{...left,clientX:2}],[pedal,left],['go','right'])
touch('touchend',[left],[pedal],['go'])
touch('touchcancel',[pedal],[],[])
touch('touchstart',[right],[right],['right'])
touch('touchstart',[pedal],[right,pedal],['go','right'])
touch('touchend',[pedal],[right],['right'])
set('KeyW','go')
touch('touchend',[right],[],['go'])
clear()
assert(!Object.values(keys).some(Boolean))

let size
const fit=fitDisplay((w,h)=>{size=[w,h]})
assert.deepEqual(size,[844,390])
assert.equal(display.style.transform,'translate(72px,54px) scale(0.5)')
Object.assign(viewport,{width:390,height:844,scale:1,offsetLeft:0,offsetTop:0})
fit()
assert.deepEqual(size,[390,844])
assert.equal(display.style.transform,'translate(0px,0px) scale(1)')
console.log('Passed independent touch, slide, release, cancel, mixed input, zoom and rotation checks.')
