// node tests/club-hints.mjs — no database, GPU, or browser required.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {hint} from '../public/poker/hints.js'
import {score} from '../public/poker/training.js'
import {items,accessory} from '../public/poker/three/boutique.js'
import {software} from '../public/poker/three/soft.js'
import * as T from '../public/poker/three/three.js'

const inspect=(pocket,board='')=>hint(pocket.split(' '),board?board.split(' '):[])
assert.equal(hint([],['Js','Jh','Jd']),null)
assert.equal(hint(undefined,[]),null)
assert.equal(hint(['9d'],[]),null)
assert.equal(hint(['As','Kh','Qh'],[]),null)
for(const [hand,board,detail,core,shared=false] of [
 ['Th 3c','','Старшая карта 10','T'],
 ['Ah Ac','','Пара · A','AA'],
 ['Th 5d','Tc Ks 2d','Пара · 10','TT'],
 ['Td 5s','Ts 5c Ad 9s 9d','Две пары · 10 и 9','TT99'],
 ['8d 8s','8h Kh 3c Qs 9d','Тройка · 8','888'],
 ['As 5d','4c 2d 3h','Стрит до 5','5432A'],
 ['As 5d','4c 2d 3h 6c','Стрит до 6','65432'],
 ['As 5d','4c 2d 3h 6c 7h','Стрит до 7','76543'],
 ['Td Js','Ac Kd Qc 3d 2h','Стрит до A','AKQJT'],
 ['2d Ad','4d 6d 8d Qd Kd','Флеш до A','AKQ86'],
 ['Ac 2c','As 2s 2d 3h Jh','Фулл-хаус · 2 / A','222AA'],
 ['8h Kd','Ks Kh 8s 8c 2d','Фулл-хаус · K / 8','KKK88'],
 ['Td Tc','Th Ts 4s 8c 9c','Каре · 10','TTTT'],
 ['5d Ad','4d 2d 3d Qc Ah','Стрит-флеш до 5','5432A'],
 ['Ac 5d','4d 2d 3d 6d 7d','Стрит-флеш до 7','76543'],
 ['Ts As','Ks Js Qs Kh Qc','Роял-флеш','AKQJT'],
 ['8d 9c','Th Jd Qs Kh As','Стрит до A','AKQJT',true],
 ['5d Ac','2h 3s 4c 5h Ah','Стрит до 5','5432A',true],
 ['Ks 2c','Qd Qs Qc Qh As','Каре · Q','QQQQ',true],
 ['Ks 2c','Qd Qs Qc Qh 5s','Каре · Q','QQQQ'],
 ['As Qd','3h 3c Kh Kc Ks','Фулл-хаус · K / 3','KKK33',true],
 ['5c 4h','Ts Js Qs Ks As','Роял-флеш','AKQJT',true]
]){
 const h=inspect(hand,board)
 assert.equal(h.detail,detail,hand+' '+board)
 assert.equal(h.core.map(c=>c[0]).join(''),core)
 assert.equal(h.boardOnly,shared,hand+' '+board)
 const layout=Array(7).fill(null)
 if(board)layout.splice(0,board.split(' ').length,...board.split(' '))
 layout.splice(5,2,...hand.split(' '))
 assert.deepEqual(layout.filter((_,i)=>h.marks&(1<<i)).sort(),[...h.core].sort())
}
console.log('PASS Pocket pairs, all categories, ten notation, wheel, two trips, kickers and playing the board')

for(const [hand,board,...draws] of [
 ['7h 8h','9h Th 2s','До флеша одна карта','До стрита не хватает 6 или J'],
 ['As 2d','3h 4s Qd','До стрита не хватает 5'],
 ['2c 3s','4d 5h 7c','До стрита не хватает A или 6'],
 ['Kh Qd','Jc As 8d 2c','До стрита не хватает 10'],
 ['Ts Qd','Kh Jc 2h 5s','До стрита не хватает 9 или A'],
 ['As Ah','Kc Qs Jd Tc'],
 ['Ac Kc','Qc Jc 5c'],
 ['9s 9d','9h 7c 4s 2s'],
 ['6s 7s','8s 9s Th','До флеша одна карта'],
 ['5d 6d','7s 9s 6s Jc','До стрита не хватает 8'],
 ['7h 8h','9h Th 2s 3c 4d'],
 ['As 2d','3h 4s Qd 7d 9h'],
 ['Ts Js',''],
 ['Ah 2s','3d Kc Qh']
])assert.deepEqual(inspect(hand,board).draws,draws,hand+' '+board)
console.log('PASS Flush, inside and open straights, combined draws, no wraps, no draws on the river')

// Compare every highlighted five with the best available score. Fixed seed for reproducibility.
const deck=[...'23456789TJQKA'].flatMap(r=>[...'shdc'].map(s=>r+s))
let seed=2001
for(let i=0;i<3000;i++){
 for(let j=0;j<7;j++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const k=j+seed%(52-j)
  ;[deck[j],deck[k]]=[deck[k],deck[j]]
 }
 const pocket=Object.freeze(deck.slice(0,2)),board=Object.freeze(deck.slice(2,5+i%3))
 const h=hint(pocket,board)
 const selected=board.filter((_,k)=>h.marks&(1<<k)).concat(pocket.filter((_,k)=>h.marks&(32<<k)))
 assert.deepEqual(selected.sort(),[...h.core].sort())
 assert.equal(selected.length,[1,2,4,3,5,5,5,4,5][h.category])
 const value=score([...pocket,...board])
 assert.equal(h.best.length,5)
 assert.equal(new Set(h.best).size,5)
 assert(h.best.every(c=>pocket.includes(c)||board.includes(c)))
 assert(h.core.every(c=>h.best.includes(c)))
 assert.equal(score(h.best),value)
 assert.equal(h.boardOnly,board.length===5&&score(board)===value)
}
console.log('PASS 3,000 deterministic flops, turns and rivers with immutable inputs')

const prices=[1000,1500,2000,3000,4000,5000,6000,7500,10000,12500,15000,20000,25000,35000,50000,75000,100000,150000,200000,300000,500000,750000,1000000,2000000]
const file=(path,encoding)=>readFile(new URL('../'+path,import.meta.url),encoding)
const sql=await file('supabase/migrations/20261224144500_sky_hourly_bonus.sql','utf8')
const server=sql.match(/prices\s+integer\[\]\s*:=\s*array\[([\s\d,]+)\]/i)
assert(server)
assert.deepEqual(server[1].split(',').map(Number),prices)
assert.deepEqual(items.map(i=>i.price),prices)
assert(prices.every((value,i)=>i===0||prices[i-1]<value))
assert.equal(new Set(items.map(i=>i.name)).size,24)
assert.equal(new Set(items.map(i=>i.group)).size,4)
assert.equal(new Set(items.map(i=>i.position)).size,24)
assert.equal(items[5].name,'Сигара')
for(const invalid of [0,-1,25,null,'1',2.1,undefined])assert.equal(accessory(invalid).children.length,0)
const atlas=await file('public/poker/three/boutique.webp')
assert.equal(atlas.toString('ascii',8,12),'WEBP')
const scene=new T.Scene(),camera=new T.PerspectiveCamera(25,1,.05,12)
const canvas={width:96,height:96,getContext(){return {
 createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
 putImageData({data}){canvas.data=data}
}}}
const renderer=await software(canvas,await file('public/poker/three/render.wasm'))
const thumbnails=new Set()
for(const [index,item] of items.entries()){
 assert.equal(item.id,index+1)
 const a=accessory(item.id),b=accessory(item.id)
 assert(a.isGroup&&a.children.length>0&&a.children.length<=2)
 assert.notEqual(a,b)
 assert.notEqual(a.children[0],b.children[0])
 assert.equal(a.children[0].geometry,b.children[0].geometry)
 const box=new T.Box3().setFromObject(a,true)
 const size=box.getSize(new T.Vector3())
 assert(size.x<=.32&&size.z<=.30&&size.y<=.31)
 assert(Math.abs(box.min.y)<.00001)
 assert(Math.abs(box.min.x+box.max.x)+Math.abs(box.min.z+box.max.z)<.00001)
 let triangles=0
 a.traverse(o=>{
  if(!o.isMesh)return
  for(const attr of Object.values(o.geometry.attributes))assert(attr.array.every(Number.isFinite))
  const g=o.geometry
  if(g.index)assert(g.index.array.every(i=>i<g.attributes.position.count))
  triangles+=(g.index?.count??g.attributes.position.count)/3
 })
 assert(triangles>0&&triangles<3000)
 scene.clear();scene.add(a)
 camera.position.set(.22,.55,.96)
 camera.lookAt(0,size.y/2,0)
 renderer.render(scene,camera)
 assert(canvas.data.filter((v,j)=>j%4===3&&v>0).length>350,item.name)
 thumbnails.add(Buffer.from(canvas.data).toString('base64'))
}
assert.equal(thumbnails.size,24)
console.log('PASS 24 unique accessories with server prices, dimensions, reusable geometry and CPU rendering')
