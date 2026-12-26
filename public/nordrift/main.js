import {hud,$,notify,clock} from "./hud.js"
import {effects} from "./effects.js"
import {sound} from "./sound.js"
import * as T from '../poker/three/three.js'
import {cockpit} from './cockpit.js'
import {loadTextures} from './art.js'
import {bindDriving,fitDisplay} from './input.js'
import {world} from './world.js'
import {vehicle} from './car.js'
import {Car,angle,clamp,mix,height,smooth,end} from './physics.js'

let renderer
try{
  renderer=new T.WebGLRenderer({canvas:document.querySelector('#stage'),antialias:true,alpha:false})
}catch(e){
  $('#loading').remove();$('#overlay').hidden=false
  $('section').innerHTML='<h1>NORDRIFT</h1>Для игры нужен WebGL 2. Откройте страницу в современном браузере с включённым аппаратным ускорением.'
  throw e
}
const camera=new T.PerspectiveCamera(51,1,.07,1100),scene=new T.Scene()
scene.add(new T.HemisphereLight(0xfff5ff,0xb1b7ed,1.94))
let sun=new T.DirectionalLight(0xffd1a5,2.2);sun.position.set(3,5,-6);scene.add(sun)
let rim=new T.DirectionalLight(0xf0edff,1.25);rim.position.set(-6,4,3);scene.add(rim)
const textures=await loadTextures().catch(err=>{
  $('#loading').textContent='Не удалось загрузить трассу. Обновите страницу.'
  throw err
})
const moveWorld=world(scene,textures),model=vehicle(scene),cabin=cockpit(textures.dashboard)
let car=new Car(),resolution=1
const resize=fitDisplay((w,h)=>{
  camera.aspect=w/h
  cabin.resize(w,h)
  const ratio=Math.min(devicePixelRatio,1.75)*resolution
  if(renderer.domElement.width!==Math.floor(w*ratio)||renderer.domElement.height!==Math.floor(h*ratio))renderer.setDrawingBufferSize(w,h,ratio)
})
let fx=effects(scene),audio=sound()
fx.reset(car)
let elapsed=0,started=false,screen='',muted=true,view=0,camYaw=-.365,camTilt=0
const key={left:0,right:0,go:0,back:0,hand:0}
const {set,clear}=bindDriving(key,()=>!screen)
const config={grip:1,assist:.72,sensitivity:1}
function read(k,def){
  try{return localStorage.getItem('nordrift.'+k)??def}catch{return def}
}
function save(k,v){
  try{localStorage.setItem('nordrift.'+k,v)}catch{}
}
for(let k in config){
  const el=$('#'+k)
  el.value=read(k,el.defaultValue)
  el.oninput=()=>{
    el.previousElementSibling.textContent=el.value+' %'
    config[k]=el.value/100
    save(k,el.value)
  }
  el.oninput()
}
$('#defaults').onclick=()=>{
  for(let k in config){
    let e=$('#'+k);e.value=e.defaultValue;e.oninput()
  }
}
function reset(full){
  clear()
  lastHud=-1
  if(full){
    elapsed=0;started=false
    camTilt=0
  }
  car=new Car(full?0:clamp(car.s,0,end-1))
  fx.reset(car)
  camYaw=started?car.heading:-.365
  if(!full)notify('Машина на трассе')
}
function show(mode){
  clear()
  screen=mode
  $('#overlay').hidden=!mode
  $('#hud').style.visibility=mode?'hidden':'visible'
  const done=mode==='finish',tune=mode==='settings'
  $('#title').textContent=done?'Финиш!':tune?'Настройки':'Пауза'
  $('#resume').textContent=done?'Ещё заезд':tune?'К заезду':'Продолжить'
  $('#instructions').hidden=mode!=='pause'
  $('#setup').hidden=!tune
  $('#tuning').hidden=mode!=='pause'
  $('#restart').hidden=done
  $('#closeBtn').hidden=done
  $('#results').hidden=!done
  if(done){
    const best=Math.min(Number(read('best',Infinity)),elapsed)
    save('best',best)
    $('#results').innerHTML='Ваше время <b>'+clock(elapsed)+'</b><br>Личный рекорд <b>'+clock(best)+'</b>'
  }
  audio.update(car,!muted&&!screen)
}
function resume(){
  if(screen==='finish')reset(true)
  show('')
}
function pause(){
  if(screen)resume()
  else show('pause')
}
function cycle(){
  view=(view+1)%4
  document.body.classList.toggle('driver',view===0)
  notify(['Из салона','Камера сзади','Дальний вид','Вид с капота'][view])
}
function toggleSound(){
  muted=!muted
  if(!muted)audio.activate()
  $('#audio use').setAttribute('href',muted?'#mute':'#volume')
  $('#audio').setAttribute('aria-pressed',String(!muted))
  audio.update(car,!muted&&!screen)
}
$('#audio').onclick=toggleSound
$('#settings').onclick=$('#tuning').onclick=()=>show('settings')
$('#resume').onclick=$('#closeBtn').onclick=resume
$('#pauseBtn').onclick=pause
$('#restart').onclick=()=>{reset(true);show('')}
$('#reset').onclick=()=>reset(false)
$('#camera').onclick=cycle
const bindings={KeyW:'go',ArrowUp:'go',KeyS:'back',ArrowDown:'back',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'hand'}
addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  if(['Escape','KeyP'].includes(e.code)&&!e.repeat){pause();return}
  if(screen)return
  const k=bindings[e.code]
  if(k){
    e.preventDefault()
    if(!e.repeat){set(e.code,k)}
    return
  }
  if(e.repeat)return
  if(e.code==='KeyC')cycle()
  if(e.code==='KeyR')reset(false)
  if(e.code==='KeyM')toggleSound()
})
addEventListener('keyup',e=>{set(e.code)})
oncontextmenu=e=>e.preventDefault()
function suspend(){
  clear()
  if(started&&!screen)show('pause')
}
onblur=suspend
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})

function cameraMove(dt){
  const {heading:h,a,s,speed}=car
  let boost=smooth(speed/44)
  let slope=(height(s+3)-height(s-3))/6*Math.cos(a-h)
  const driver=view===0,far=view===2,hood=view===3
  model.mount.visible=!driver
  let slip=clamp(Math.atan2(car.v,Math.max(4,car.u)),-.93,.93)
  let target=started?h+.56*slip:h-.365
  camYaw+=angle(target-camYaw)*(1-Math.exp(-dt*(started?5.7:3)))
  camTilt=mix(camTilt,slope,1-Math.exp(-6*dt))
  let yaw=driver?h+slip*.21+car.w*.075:hood?h:camYaw
  let portrait=clamp(1.35-camera.aspect,0,1)
  let dist=driver?-.19:hood?-1.12:(far?10.7:7.56)+.83*boost+portrait*2.45
  let y=driver?1.39:hood?1.22:far?4.5:2.42
  let vibration=car.impact*.09*Math.sin(elapsed*112)
  camera.position.set(car.x-dist*Math.sin(yaw),car.y+y-camTilt*dist+vibration,-car.d+dist*Math.cos(yaw))
  if(driver){
    camera.position.x-=.32*Math.cos(h)
    camera.position.z-=.32*Math.sin(h)
    camera.position.y+=.006*Math.sin(s*1.9)*smooth(speed/8)
  }
  camera.rotation.order='YXZ'
  const pitch=driver?-.167-.185*portrait+car.ax*.0025:(hood?-.075:far?-.206:-.092)-portrait*.064
  camera.rotation.set(pitch+camTilt,-yaw,car.ay*(driver?.003:.0017))
  camera.fov=driver?clamp(62+(1.65-camera.aspect)*22,50,91)+boost*4:51+Math.max(0,1.31-camera.aspect)*22+boost*10+(hood?15:0)
  camera.updateProjectionMatrix()
}
let accumulator=0,prev=performance.now(),slowFrames=0,lastHud=-1
const fixed=1/120
function render(now){
  requestAnimationFrame(render)
  const dt=clamp((now-prev)*.001,0,.12)
  prev=now
  if(screen)return
  if(key.go||key.back)started=true
  if(started){
    // On slow GPUs reduce only the 3D buffer, keeping the HUD at full resolution.
    slowFrames=dt>.042?slowFrames+1:Math.max(0,slowFrames-2)
    if(slowFrames>=24&&resolution>.7){
      resolution=Math.max(.7,resolution-.15)
      resize()
      slowFrames=0
    }
    accumulator+=dt
    while(accumulator>=fixed){
      accumulator-=fixed
      car.step(fixed,key,config)
      elapsed+=fixed
      if(car.s< -56){reset(false);break}
      if(car.s>=end){show('finish');break}
    }
  }
  cameraMove(dt)
  model.update(car,dt)
  fx.update(dt,car)
  moveWorld(camera,car)
  audio.update(car,!muted&&!screen)
  renderer.render(scene,camera)
  if(view===0)cabin.draw(renderer,car)
  if(lastHud<0||Math.abs(elapsed-lastHud)>=.03||dt===0){
    hud(car,elapsed)
    lastHud=elapsed
  }
}
requestAnimationFrame(render)

$('#loading').remove()
document.fonts.ready.then(()=>{lastHud=-1})
