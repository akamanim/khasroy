// node tests/kort-layout.mjs
import assert from 'node:assert/strict'
import {handRows,handLayout} from '../public/kort/hand.js'
import {orbitControls} from '../public/kort/scene.js'
import {PerspectiveCamera} from '../public/poker/three/three.js'

const example='AC JC TC 5C AS QS 9S KH 6H 2H TD 9D'.split(' ')
const flush=Array.from('AKQJT98765432',r=>r+'D')
const sizes=[[306,150],[376,175],[416,193],[295,110],[439,133],[770,320]]
for(const hand of [example,[...example,'AD'],flush]){
  for(let i=1;i<=hand.length;i++){
    const cards=hand.slice(0,i)
    const groups=handRows(cards)
    assert.deepEqual(groups.flat().sort(),[...cards].sort())
    assert.ok(groups.length<=2 && groups.every(row=>row.length<=7))
    for(const [w,h] of sizes){
      const {width,height,dx,dy,top}=handLayout(w,h,groups)
      assert.ok(width>=36 && height>=40)
      assert.ok(dx>=width+4 && dy>=height+9)
      assert.ok(top>=8 && top+height+(groups.length-1)*dy<=h-3)
      for(const row of groups)assert.ok(width+dx*(row.length-1)<=w-8)
    }
  }
}
assert.deepEqual(handRows([]),[])

const handlers=new Map()
const orbit=orbitControls({
  style:{},clientWidth:390,
  addEventListener:(name,fn)=>handlers.set(name,fn),
  removeEventListener:name=>handlers.delete(name)
})
function finger(type,x,y,id=1){
  handlers.get('pointer'+type)({pointerId:id,isPrimary:id===1,pointerType:'touch',button:0,clientX:x,clientY:y})
}
const camera=new PerspectiveCamera()
function sample(){
  orbit.placement(camera,390,690)
  return [...camera.position.toArray(),camera.fov]
}
const home=sample()
finger('down',120,200)
finger('move',125,204)
assert.deepEqual(sample(),home)
finger('move',220,200)
finger('up',220,200)
assert.notEqual(sample()[0],home[0])
for(let i=0;i<128;i++){
  orbit.orbit(Math.PI/64)
  const [,y,,fov]=sample()
  assert.equal(y,home[1])
  assert.equal(fov,home[3])
}
orbit.reset()
finger('down',100,100)
finger('down',180,100,2)
finger('move',230,100,2)
assert.ok(sample()[3]<home[3])
finger('up',230,100,2)
const pinched=sample()
finger('move',50,55)
assert.deepEqual(sample(),pinched)
finger('cancel',50,55)
orbit.reset()
finger('move',12,66)
assert.deepEqual(sample(),home)
orbit.remove()
assert.equal(handlers.size,0)
console.log('PASS Kort hand spacing, stable orbit, pinch, cancellation and reset')
