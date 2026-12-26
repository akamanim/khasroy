import {tau} from './art.js'
import {road,clamp,end} from './physics.js'
export const $=q=>document.querySelector(q)
const time=$('#time'),speed=$('#speed'),gear=$('#gear'),distance=$('#distance'),tips=$('#tips')
const dial=$('#dial canvas').getContext('2d'),map=$('#map canvas').getContext('2d')
const white='#fff',accent='#ff4237'
function line(ctx,color,w,points,close=false){
  ctx.beginPath()
  for(let [x,y] of points)ctx.lineTo(x,y)
  if(close)ctx.closePath()
  ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke()
}
let rings=document.createElement('canvas')
rings.width=rings.height=500
let m=rings.getContext('2d')
for(let r=15;r<620;r+=16){
  let p=[]
  for(let i=0;i<=160;i++){
    let a=i*tau/160,d=r*(1+.16*Math.sin(a*3+r*.007)+.12*Math.cos(a*6-r*.003))
    p.push([d*Math.cos(a)+73,d*Math.sin(a)+303])
  }
  line(m,'#fff2',2,p)
}
function mini(car){
  const c=map
  c.clearRect(0,0,500,500)
  c.drawImage(rings,0,0)
  c.save();c.translate(250,275)
  c.rotate(-car.a)
  let path=[]
  for(let s=Math.floor(car.s)-280;s<=Math.min(car.s+300,end);s+=2){
    let p=road(s)
    path.push([(p.x-car.x)*1.29,(car.d-p.d)*1.29])
  }
  c.lineJoin='round';line(c,'#10182c99',28,path)
  line(c,'#ffffffed',18,path)
  line(c,'#b2b9cc',18,path.slice(0,141))
  if(end-car.s<175){
    const [x,y]=path.at(-1)
    c.fillStyle=accent;c.fillRect(x-22,y-22,44,44)
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)if((i+j)%2==0){c.fillStyle='white';c.fillRect(x-22+i*11,y-22+j*11,11,11)}
  }
  c.rotate(car.heading)
  c.shadowBlur=12;c.shadowColor='#0815309e'
  line(c,white,7,[[0,-42],[31,32],[0,19],[-31,32]],true)
  c.fillStyle=accent;c.fill()
  c.restore()
  c.beginPath();c.strokeStyle='#fff7';c.lineWidth=2;c.setLineDash([2,23.34]);c.arc(250,250,242,0,tau);c.stroke();c.setLineDash([])
}
function tach(rpm){
  let c=dial
  c.clearRect(0,0,600,600)
  c.save();c.translate(300,300)
  let a=t=>Math.PI*(.77+t*1.46)
  let pos=(t,r)=>[Math.cos(a(t))*r,Math.sin(a(t))*r]
  const arc=(from,to,r,color,w)=>{
    c.beginPath();c.arc(0,0,r,a(from),a(to));c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  arc(0,1,251,'#1f24386b',17)
  arc(0,.8125,251,'#ffffff7a',13)
  arc(.815,1,251,accent,13)
  let rev=clamp(rpm/8000,0,1)
  arc(0,rev,251,white,14)
  c.textAlign='center';c.textBaseline='middle';c.font='italic 700 34px Barlow'
  for(let i=0;i<=40;i++){
    let t=i/40,color=i>32?'#ff4b3f':'#fff'
    line(c,color,i%5?3:5,[pos(t,i%5?223:210),pos(t,235)])
    if(!(i%5)){
      c.fillStyle=color;c.fillText(i/5,...pos(t,182))
    }
  }
  line(c,accent,8,[pos(rev,205),pos(rev,269)])
  c.restore()
}
export function clock(sec){
  const pad=x=>String(Math.floor(x)).padStart(2,'0')
  return pad(sec/60)+':'+pad(sec%60)+'.'+pad(sec*100%100)
}
let last=-1
export function hud(car,elapsed){
  time.textContent=clock(elapsed)
  speed.textContent=String(Math.round(car.speed*3.6)).padStart(3,'0')
  gear.textContent=car.gear<0?'R':car.gear
  distance.textContent=(clamp(car.s,0,end)/1000).toFixed(2).replace('.',',')
  tips.style.opacity=elapsed>3.6?0:1
  if(last!==car.s||elapsed===0||car.speed>.05)mini(car)
  last=car.s
  if(!document.body.classList.contains("driver"))tach(car.rpm)
}
let id
export function notify(text){
  let toast=$('#notice')
  clearTimeout(id);toast.textContent=text
  toast.style.opacity=1;id=setTimeout(()=>toast.style.opacity=0,1350)
}
