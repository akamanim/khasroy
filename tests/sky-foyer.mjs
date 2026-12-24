import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {items,packages,bonusState,styles} from '../public/poker/catalog.js'
import {actor} from '../public/poker/three/actors.js'

assert.deepEqual(packages,[10_000,20_000,100_000,1_000_000])
assert.equal(items.length,24)
assert.equal(items[0].price,1000)
assert.equal(items.at(-1).price,2_000_000)
assert.ok(items.every((p,i)=>p.id===i+1&&(!i||items[i-1].price<p.price)))
const status=(balance,reserved,delta=0)=>bonusState({me:{bonusAt:9999+delta,balance},reserved},9999)
assert.equal(status(999,0).ready,true)
assert.equal(status(999,1).ready,false)
assert.equal(status(1000,0).ready,false)
assert.equal(status(0,0,1).ready,false)
assert.equal(status(0,0,3600000).timer,'60:00')
assert.equal(status(0,0,1001).timer,'0:02')
assert.equal(status(1000,0,-1).ready,false)
assert.equal(status(499,500,-1).ready,true)
const html=readFileSync(new URL('../public/poker/index.html',import.meta.url),'utf8')
const ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1])
assert.equal(ids.length,new Set(ids).size)
for(const key of ['welcome','train','findGame','hostGame','wardrobe','doorShop','doorWallet','loungeView','doorLogin','doorJoin'])assert(ids.includes(key))
assert.equal(styles.length,5)
for(let index=0;index<16;index++){
 const designs=new Set()
 for(let skin=0;skin<styles.length;skin++){
  const a=actor(index,0,skin)
  a.update({time:2,dt:.05,action:'win',elapsed:.3})
  a.root.updateMatrixWorld(true)
  let n=0
  a.root.traverse(o=>{
   if(!o.isMesh)return
   assert.ok(o.matrixWorld.elements.every(Number.isFinite))
   n+=o.geometry.attributes.position.count
  })
  designs.add(n)
 }
 assert.equal(designs.size,styles.length,'Expected five different outfits on avatar '+index)
}
console.log('PASS Entrance, 24 increasing prices, bonus thresholds and clocks, 16 characters × 5 outfits')
