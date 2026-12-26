// node tests/kort-flight.mjs
import assert from 'node:assert/strict'
import {trajectory,launch} from '../public/kort/flight.js'

const start={x:72,y:575,width:74,height:88,roll:-.08}
const target={x:160,y:295,width:40,height:52,roll:.76,pitch:.97,perspective:510}
const center=f=>f.transform.match(/translate3d\(([-.\de+]+)px,([-.\de+]+)px/).slice(1).map(Number)
for(const end of [target,{...target,roll:-1.33,pitch:1.45},{...target,pitch:0,y:142,x:522}]){
  const slow=trajectory(start,end)
  const quick=trajectory(start,end,2)
  assert.ok(quick.duration<slow.duration)
  for(const {frames,duration} of [quick,slow]){
    assert.ok(duration>=180 && duration<=350)
    assert.deepEqual(center(frames[0]),[start.x,start.y])
    assert.deepEqual(center(frames.at(-1)),[end.x,end.y])
    assert.equal(frames.at(-1).offset,1)
    assert.ok(center(frames[1])[1]<start.y-10)
    assert.ok(center(frames[18])[1]<end.y)
    assert.ok(Math.abs(center(frames.at(-2))[1]-end.y)<3)
    for(const [i,frame] of frames.entries()){
      assert.doesNotMatch(frame.transform,/NaN|Infinity/)
      assert.ok(i===0||frame.offset>frames[i-1].offset)
      assert.equal(frame.opacity,undefined)
    }
  }
}
const stationary=launch({},null,target,1,true,()=>assert.fail('Unexpected animation'))
assert.equal(stationary.ready,true)
stationary.land()
console.log('PASS Kort release speed, continuous visible flight, final slot and reduced motion')
