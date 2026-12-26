import assert from 'node:assert/strict'
import {seatRadius, collect, landing, pileAt, width} from '../public/kort/tricks.js'
import {trickTime} from '../public/kort/dealing.js'

// All 13 possible captures, including a solitary sweep during Bavan.
// The four sheets remain distinct through a half turn, landing back up.
const piles=[]
for(let n=0;n<13;n++){
  const slot=pileAt(n)
  assert.ok(Math.abs(slot.x)+width/2<.59)
  assert.ok(seatRadius-slot.z+.7*width<1.05)
  assert.ok(seatRadius-slot.z-.7*width>.6)
  for(const placed of piles){
    assert.ok(Math.abs(placed.x-slot.x)>width||Math.abs(placed.z-slot.z)>width*1.4)
  }
  piles.push(slot)
  const start=collect(0,slot),end=collect(landing,slot)
  assert.equal(start.sweep,0)
  assert.equal(end.flip,1)
  assert.ok(Math.abs(end.size-width)<1e-6)
  for(const k of ['x','y','z'])assert.ok(Math.abs(slot[k]-end[k])<1e-6)
  const home=collect(1,slot)
  assert.ok(home.wrist.every((value,i)=>Math.abs(value-start.wrist[i])<1e-6))
  let last=0
  for(let ms=0;ms<=trickTime;ms+=5){
    const p=collect(ms/trickTime,slot)
    assert.ok(p.flip>=last&&p.flip<=1)
    last=p.flip
    assert.ok(p.y>Math.abs(Math.sin(Math.PI*p.flip))*p.size/2)
    if(p.pinch>.8)assert.ok(Math.hypot(p.wrist[0]-p.x,p.wrist[1]-p.y,p.wrist[2]-p.z)<.14)
  }
}
console.log("PASS Kort: 13 packet positions, grip, flip, clearance and landing")
