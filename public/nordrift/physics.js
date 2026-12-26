// SI units. World coordinates are (x, d), with d pointing down the valley.
export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=t=>clamp(t,0,1)**2*(3-2*clamp(t,0,1))
export const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const end=3200, width=6.1
const turns=[[0,0],[10,0],[69,-.66],[92,-.66],[164,.48],[270,.72],[354,-.4],[426,-.6],[508,.6],[577,.28],[660,-.88],[780,-.42],[852,.91],[940,.62],[996,-.54],[1090,-.75],[1240,.18],[1320,-.13],[1430,.65],[1510,-.54],[1550,-.65],[1650,.73],[1760,.17],[1840,-.87],[1930,.14],[2150,.57],[2240,-.63],[2340,.62],[2410,-.22],[2530,-.73],[2680,.69],[2770,.72],[2870,-.9],[2970,-.2],[3040,.78],[3140,0],[end+200,0]]
let X=[],D=[],A=[]
let x=-0,d=-180,i=0
for(let s=-180;s<=end+180;s++){
  if(s>turns[i+1][0]) i++
  const [s0,a]=turns[i], [s1,b]=turns[i+1]
  let h=mix(a,b,smooth((s-s0)/(s1-s0)))
  X.push(x); D.push(d); A.push(h)
  x+=Math.sin(h);d+=Math.cos(h)
}
export function road(s,l=0){
  const n=clamp(s+180,0,X.length-1.0001),j=n|0,t=n-j
  let a=mix(A[j],A[j+1],t)
  return {s,a,x:mix(X[j],X[j+1],t)+Math.cos(a)*l,d:mix(D[j],D[j+1],t)-Math.sin(a)*l,y:height(s)}
}
export function height(s){return 2.9*(Math.cos(s*.022)-1)+1.3*Math.sin(s*.034)+4.8*Math.cos(s*.013)-4.8}
export function nearest(x,d,s){
  let p
  for(let i=0;i<4;i++){
    p=road(s)
    let ds=(x-p.x)*Math.sin(p.a)+(d-p.d)*Math.cos(p.a)
    if(Math.abs(ds)<.001)break
    s=clamp(s+ds,-120,end+100)
  }
  return {...p,l:(x-p.x)*Math.cos(p.a)-(d-p.d)*Math.sin(p.a)}
}
export class Car{
  constructor(s=0){
    const p=road(s)
    Object.assign(this,{...p,l:0,heading:p.a,u:0,v:0,w:0,steer:0,gas:0,brake:0,lock:0,speed:0,rpm:900,gear:1,shift:0,ax:0,ay:0,slip:0,impact:0,reverseTime:0})
  }
  step(dt,key,{grip=1,assist=.72,sensitivity=1}={}){
    const {u,v,w,heading}=this, speed=Math.abs(u)
    const approach=(x,y,k)=>mix(x,y,1-Math.exp(-k*dt))
    let input=key.right-key.left
    const maxSteer=(.52/(1+speed*.085))*sensitivity
    this.steer=approach(this.steer,input*maxSteer,input?5.4:8.8)
    this.lock=approach(this.lock,key.hand,13)
    if(key.back&&!key.go&&u<.45)this.reverseTime+=dt
    else this.reverseTime=0
    if(this.reverseTime>.24)this.gear=-1
    if(key.go&&u>-.45&&this.gear<0)this.gear=1
    let reverse=this.gear<0
    let braking=reverse?key.go:key.back
    this.gas=approach(this.gas,braking?0:reverse?key.back:key.go,7)
    this.brake=approach(this.brake,braking,16)
    this.shift=Math.max(0,this.shift-dt)
    let km=speed*3.6
    const ratios=[32,44,76,112,155,205]
    if(!reverse&&!this.shift){
      let before=this.gear
      if(km>ratios[this.gear]&&before<5)this.gear++
      if(before>1&&km<ratios[before-1]*.82)this.gear--
      if(before!==this.gear)this.shift=.24
    }
    // Longitudinal weight transfer and combined lateral/drive grip per axle.
    const off=smooth((Math.abs(this.l)-width+.45)/1.65)
    let mu=.83*grip*(1-.4*off)
    const frontLoad=clamp(.54-this.ax*.018,.39,.68)
    let fz=9.81*mu*frontLoad,rz=9.81*mu*(1-frontLoad)
    const demand=(reverse?-3.7:6.8/(1+speed*.034))*this.gas*(this.shift?.42:1)*(1-this.lock)
    let drive=clamp(demand,-rz*1.1,rz*1.1)
    if(reverse&&u<-8)drive=0
    const stop=Math.min(speed/dt,this.brake*mu*10+this.lock*rz+.31+off*(.16+1.48*smooth(speed/9))+speed*speed*.0016)*Math.sign(u)
    const a=1.21,b=1.42
    let c=Math.cos(this.steer),sn=Math.sin(this.steer)
    const vf=v+a*w, vr=v-b*w
    let alphaF=Math.atan2(vf*c-u*sn,Math.max(2.8,Math.abs(u*c+vf*sn)))
    let alphaR=Math.atan2(vr,Math.max(2.8,speed))
    let front=-fz*Math.tanh(9.4*alphaF)*(1-.32*this.brake)
    let rear=-rz*Math.tanh(10.8*alphaR)*(1-.82*this.lock)*(1-.32*(drive/rz)**2-.18*this.brake)
    let beta=Math.atan2(v,Math.max(2.5,speed))
    // Steering assistance damps spin and progressively countersteers after breakaway.
    let restoring=clamp(beta,-1,1)*smooth(speed/5)*Math.sign(u)
    let torque=(a*front*c-b*rear)/1.58 - w*(.74+assist*1.55)
          + restoring*(1.9+assist*5.8)*(1-.65*this.lock)
    this.w=clamp(w+torque*dt,-2.3,2.3)
    let grade=(height(this.s+1)-height(this.s-1))*.5
    let ax=drive-stop-front*sn-6*grade*Math.cos(heading-this.a)*smooth(speed/3), ay=front*c+rear-v*(.052+off*.36)
    this.ax=approach(this.ax,ax,7);this.ay=approach(this.ay,ay,8)
    this.heading+=this.w*dt
    const da=this.heading-heading
    this.u=(u+ax*dt)*Math.cos(da)+(v+ay*dt)*Math.sin(da)
    this.v=(v+ay*dt)*Math.cos(da)-(u+ax*dt)*Math.sin(da)
    const cos=Math.cos(this.heading),sin=Math.sin(this.heading)
    this.x+=(this.u*sin+this.v*cos)*dt
    this.d+=(this.u*cos-this.v*sin)*dt
    let p=nearest(this.x,this.d,this.s)
    this.impact=Math.max(0,this.impact-3*dt)
    const diff=this.heading-p.a,sign=Math.sign(p.l)
    const limit=width+1.34-.97*Math.abs(Math.sin(diff))
    if(Math.abs(p.l)>limit){
      const excess=p.l-sign*limit
      this.x-=excess*Math.cos(p.a);this.d+=excess*Math.sin(p.a)
      p.l=sign*limit
      let side=this.u*Math.sin(diff)+this.v*Math.cos(diff)
      if(side*sign>0){
        this.impact=Math.min(1,Math.abs(side)/7)
        let keep=Math.max(.55,1-Math.abs(side)*.032)
        this.u=(this.u-1.18*side*Math.sin(diff))*keep
        this.v=(this.v-1.18*side*Math.cos(diff))*keep
        this.w-=side*.052*Math.cos(diff)
      }
    }
    this.a=p.a;this.s=p.s;this.y=p.y;this.l=p.l
    this.speed=Math.hypot(this.u,this.v)
    this.slip=clamp((Math.abs(alphaR)-.08)*2+this.lock+off*.4,0,1)*smooth(this.speed/5)
    this.rpm=approach(this.rpm,clamp(880+km/ratios[reverse?0:this.gear]*5950+this.gas*(740+this.slip*1400),850,7550),9)
  }
}
