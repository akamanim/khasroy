// node tests/kort-layout.mjs
import assert from 'node:assert/strict'
import {handRows,handLayout} from '../public/kort/hand.js'
import {orbitControls} from '../public/kort/scene.js'
import {PerspectiveCamera} from '../public/poker/three/three.js'

const example='AC JC TC 5C AS QS 9S KH 6H 2H TD 9D'.split(' ')
const flush=Array.from('AKQJT98765432',r=>r+'D')
const sizes=[[306,170],[376,207],[416,280],[295,110],[439,133],[770,320]]
assert.deepEqual(handRows(example),[
 ['AC','JC','TC','5C'],['AS','QS','9S'],['KH','6H','2H'],['TD','9D']
])
for(const hand of [example,[...example,'AD'],flush,[...flush.slice(0,10),'AC','KH','QS']]){
  for(let i=1;i<=hand.length;i++){
    const cards=hand.slice(0,i)
    const groups=handRows(cards)
    assert.deepEqual(groups.flat().sort(),[...cards].sort())
    assert.equal(groups.length,new Set(cards.map(c=>c[1])).size)
    for(const row of groups)assert.ok(row.every(c=>c[1]===row[0][1]))
    for(const [w,h] of sizes){
      const {width,height,dx,dy,top,narrow,wide,lift}=handLayout(w,h,groups)
      assert.ok(width>=30 && height>=17)
      assert.ok(top>=lift && top+height+(groups.length-1)*dy<=h-3)
      // Right and lower edges of the rank/suit in the 250-unit card artwork.
      const right=narrow?106:wide?155:201
      const bottom=narrow?183:wide?94:124
      for(const row of groups){
        assert.ok(width+dx*(row.length-1)<=w-29)
        if(row.length>1)assert.ok(Math.floor(dx)>=width*right/250)
      }
      if(groups.length>1)assert.ok(dy-lift>=width*bottom/250)
    }
  }
}
assert.deepEqual(handRows(example.slice(0,4)),[example.slice(0,4)])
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
// One finger can move from near eye level all the way to an overhead
// view. A horizontal swipe must leave the chosen height alone.
finger('down',120,240)
finger('move',120,85)
const low=sample()
assert.ok(low[1]>0 && low[1]<1.1 && home[1]-low[1]>1.6)
finger('move',305,85)
assert.equal(sample()[1],low[1])
finger('move',305,440)
const high=sample()
assert.ok(high[1]>home[1]+2)
finger('up',305,440)
assert.deepEqual(sample(),high)
orbit.reset()
assert.deepEqual(sample(),home)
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
