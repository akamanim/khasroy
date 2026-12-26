import assert from 'node:assert/strict'
import {Car,road,angle,clamp,end} from '../public/nordrift/physics.js'
const dt=1/120
const idle={go:0,back:0,right:0,left:0,hand:0}
function run(car,seconds,keys={},opts={}){
  for(let i=0;i<Math.round(seconds/dt);i++)car.step(dt,{...idle,...keys},opts)
  return car
}
let c=run(new Car(),2,{go:1})
assert(c.speed>7&&c.speed<10)
const initialSpeed=c.speed
run(c,.5,{back:1});assert(c.speed<initialSpeed-2)
run(c,1.5,{back:1});assert(c.gear===-1&&c.u<0)
run(c,2,{go:1});assert(c.gear===1&&c.u>0)
let coast=run(new Car(),3,{go:1})
const speed=coast.speed
run(coast,.5);assert(coast.speed>speed*.9)
for (let grip of [.55,1,1.4]){
  c=new Car();c.x=7.4
  run(c,4,{go:1,left:1},{grip})
  assert(c.l<6.1,'Should be able to pull away from the snowbank')
}
function turn(hand){
  let c=run(new Car(),3.35,{go:1})
  run(c,.61,{go:1,left:1})
  return run(c,.5,{go:1,left:1,hand})
}
let drift=turn(1),normal=turn(0)
assert(drift.v>normal.v*2&&drift.slip>.7&&drift.heading<normal.heading)
run(drift,1,{right:1})
assert(drift.slip<.2,'Countersteering must recover grip')
assert(run(new Car(),2,{go:1},{grip:.6}).speed<initialSpeed)
console.log('Passed drive, brake, reverse, coast, snowbank, handbrake, recovery and grip checks.')
// A virtual driver aims down the road and slows for bends.
c=new Car()
let maxDeviation=0,i=0
for(;i<36000&&c.s<end;i++){
  const p=road(c.s+10+c.speed*.58)
  const steer=clamp(3.4*angle(Math.atan2(p.x-c.x,p.d-c.d)-c.heading)-.26*c.w,-1,1)
  const curve=Math.max(...[10,20,40,60].map(k=>Math.abs(road(c.s+k).a-c.a)/k))
  const target=clamp(Math.sqrt(4/(curve+.00001)),13,31)
  c.step(dt,{go:Number(c.u<target),back:Number(c.u>target+2),left:Math.max(-steer,0),right:Math.max(steer,0),hand:0})
  maxDeviation=Math.max(maxDeviation,Math.abs(c.l))
}
assert(c.s>=end&&maxDeviation<4)
console.log('Finish in',i*dt,'seconds. Largest deviation from centerline',maxDeviation,'m.')
