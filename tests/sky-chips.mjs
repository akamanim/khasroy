// Offline, deterministic tests. No network, audio output, WebGL or clock needed.
import assert from 'node:assert/strict'
import * as T from '../public/poker/three/three.js'
import {actor} from '../public/poker/three/actors.js'
import {seats} from '../public/poker/three/loft.js'
import {placing,rackChips,updateChips} from '../public/poker/three/chip-motion.js'

const gradient={addColorStop(){}}
const ctx=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]||(()=>{})})
globalThis.document={querySelectorAll:()=>[],createElement:()=>({getContext:()=>ctx})}
globalThis.Path2D=class{}
const clock=13
for(let avatar=0;avatar<16;avatar++){
 const u=actor(avatar,0,avatar%5)
 for(const [action,style] of [['call','carry'],['allin','push'],['raise','throw']]){
  let mobile=avatar%2===1
  const sounds=[]
  const pos=avatar%6,id='a'
  const player={pos,id,stack:5000,avatar,total:50,bet:50}
  Object.defineProperty(player,'cards',{get(){throw Error('Hands are private')}})
  const game={hand:3-avatar%3,phase:'preflop',event:{id,action}}
  const mount=(p,b,first=false,reframe=false,time=clock)=>{
   u.seat=seats(mobile)[pos]
   rackChips({u,p,b,g:game,time,first,reframe,mobile,rack:new T.Group(),ground:new T.Group()})
  }
  mount(player,null,true)
  const draw=(t,reduced=false)=>{
   const chips=updateChips(u,clock+t,reduced,name=>sounds.push(name))
   u.update({time:clock+t,dt:.03,chips})
   u.root.updateMatrixWorld()
   u.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
   return chips
  }
  draw(-.01)
  assert.equal(u.wallet.placed.length,1)
  assert.deepEqual(sounds,[])
  const allIn=action==='allin',amount=allIn?5000:150
  const next={...player,total:50+amount,stack:5000-amount,bet:50+amount,allIn}
  mount(next,player)
  const a=u.wallet.latest
  assert.equal(a.style,style)
  assert.equal(u.wallet.placed.length,2)
  const source=a.meshes[0].obj
  const g0=draw(.1)
  assert(Math.abs(source.position.z-g0.z)<1e-6)
  const original=source.position.clone()
  for(const t of [.25,.32,.385,.448,.52]){
   const g=draw(t)
   const hand=u.root.getObjectByName(g.side>0?'Left hand':'Right hand')
   const size=hand.scale.x
   // Compare the animated wrist in the rendered model against actual disc
   // geometry. No finger scale, frame interpolation or seat may break contact.
   const socket=allIn?new T.Vector3(0,-.026*size,.188*size+.051):
    new T.Vector3(-g.side*.005*size,-.075*size-Math.max(0,g.height*.5-.016),.098*size)
   socket.applyQuaternion(hand.quaternion).add(hand.position)
   if(t>=.32){
    if(allIn){
     assert(Math.abs(socket.z-source.position.z)<1e-6)
    }else{
     const center=new T.Vector3(0,g.height*.5,0).applyQuaternion(source.quaternion).add(source.position)
     assert(socket.distanceTo(center)<1e-6)
    }
   }
  }
  if(allIn)assert(source.position.z>original.z)
  else assert(source.position.y>original.y+.025)
  // Another player's action and an orientation change mid-flight must
  // preserve the packet, its time origin and its single contact sound.
  mount(next,next,false,false,clock+.53)
  mobile=!mobile
  mount(next,next,false,true,clock+.56)
  assert.equal(u.wallet.latest,a)
  assert.equal(u.wallet.placed.length,allIn?1:2) // shove clears the blind
  assert.equal(a.start,clock)
  for(const t of [.567,.62,.7,.788,.9,.946,1,1.167,1.256])draw(t)
  assert.deepEqual(sounds,['chips'])
  for(const {obj} of a.meshes){
   assert(obj.position.z>1)
   assert(Math.abs(obj.position.y-.003)<1e-6)
   assert(obj.visible)
  }
  if(style==='throw')for(const m of a.meshes)for(const n of a.meshes)
   if(m!==n)assert(m.obj.position.distanceTo(n.obj.position)>.106)
  const closed={...next,bet:0}
  mount(closed,next,false,false,clock+1.26)
  draw(1.3)
  draw(1.73)
  assert(a.meshes.every(m=>!m.obj.visible&&!m.shadow.visible))
  assert.deepEqual(sounds,['chips'])
  assert(!placing(closed,next))
  // The last call is visible even when the server has reset the bet.
  assert(placing(closed,player))
  mount(player,null,true)
  mount(closed,player)
  assert(draw(.47))
  const last=u.wallet.latest
  draw(.595);draw(.95);draw(1.25);draw(1.72)
  assert(last.meshes.every(m=>!m.obj.visible))
  assert.deepEqual(sounds,['chips','chips'])
  mount(player,null,true)
  mount(closed,player)
  assert.equal(draw(.001,true),null)
  assert.deepEqual(sounds,['chips','chips','chips'])
 }
}
// A short stack must leave visible chips until the actual all-in.
const u={seat:seats(false)[0]},g={hand:9,phase:'turn',event:{id:1,action:'call'}}
let previous
for(let i=0;i<=6;i++){
 const p={id:1,pos:0,stack:(6-i)*10,total:i*10,bet:i*10,avatar:0}
 rackChips({u,p,b:previous,g,time:2*i,first:i===0,rack:new T.Group(),ground:new T.Group(),mobile:false})
 updateChips(u,2*i+1.32,false)
 assert(u.wallet.placed.filter(a=>a.clearAt==null).length<=2)
 assert.equal(u.wallet.supply.some(Boolean),i<6)
 if(i===6)assert.equal(u.wallet.latest.style,'push')
 previous=p
}
console.log('Passed all chip transfer, grip, landing, reflow and street tests for 16 avatars.')
