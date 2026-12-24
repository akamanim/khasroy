// Run with "node tests/sky-3d.mjs". No network or graphical display needed.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from '../public/poker/three/three.js'
import {actor} from '../public/poker/three/actors.js'
import {seats} from '../public/poker/three/loft.js'
import {software} from '../public/poker/three/soft.js'
const actions=['idle','check','bet','fold','win','lose','talk','clap','laugh','cool','think','wow','fire','respect','angry','peek','call','raise','allin','wave','shrug','heart','shush','facepalm','salute','kiss','point','doubt','pray','bow','disco','victory','despair']
let variants=0
for(let index=0;index<16;index++){
 for(let color=0;color<6;color++){
  const player=actor(index,color)
  let meshes=0
  player.root.traverse(o=>{
   if(!o.isMesh)return
   meshes++
   for(const a of Object.values(o.geometry.attributes))assert(a.array.every(Number.isFinite))
   const id=o.geometry.index
   if(id)assert(id.array.every(i=>i<o.geometry.attributes.position.count))
  })
  assert(meshes>5&&meshes<=40)
  const poses=new Set()
  for(const action of actions){
   for(let i=0;i<12;i++){
    player.update({time:4+i*.1,dt:.1,focus:true,folded:action==='fold',action,elapsed:i*.1,look:0})
    player.root.updateMatrixWorld()
   }
   const state=[]
   player.root.traverse(o=>{
    assert(o.matrixWorld.elements.every(Number.isFinite))
    if(o.isMesh)state.push(...o.matrixWorld.elements.map(t=>t.toFixed(3)))
   })
   poses.add(state.join(','))
  }
  assert(poses.size>=29)
  variants++
 }
}
for(const portrait of [false,true]){
 const [rx,rz]=portrait?[1.32,2.64]:[2.24,1.38]
 const chairs=seats(portrait)
 assert.equal(chairs.length,6)
 for(const seat of chairs){
  const edge=seat.point(0,0,.407)
  assert(Math.abs((edge.x/rx)**2+(edge.z/rz)**2-1)<.00001)
 }
}
const wasm=await readFile(new URL('../public/poker/three/render.wasm',import.meta.url))
const scene=new T.Scene(),cam=new T.PerspectiveCamera(44,1,.05,12)
cam.position.z=4
const canvas={width:140,height:140,getContext(){return {
 createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
 putImageData({data}){canvas.data=data}
}}}
const render=await software(canvas,wasm)
const cube=color=>new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color}))
const far=cube(0xff0011),near=cube(0x00ff11)
near.position.z=.7
scene.add(near,far)
render.render(scene,cam)
const px=(70*140+70)*4
assert(canvas.data[px+1]>245&&canvas.data[px]<6)
near.visible=false
render.render(scene,cam)
assert(canvas.data[px]>245&&canvas.data[px+1]<6)
console.log('PASS',variants,'outfits ×',actions.length,'actions, head and joint transforms, table geometry, WASM visibility & depth')
