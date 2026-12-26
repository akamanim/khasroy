// The compositor can keep a throw moving at the screen refresh rate even
// while the 3D room is rendering or an online move is in flight.
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
const smooth=t=>t*t*(3-2*t)
const mix=(a,b,t)=>a+(b-a)*t

export function trajectory(start,end,speed=0){
 const distance=Math.hypot(end.x-start.x,end.y-start.y)
 const duration=Math.round(clamp(239+distance*.22-clamp(speed,0,2)*34,190,348))
 const arc=clamp(distance*.14,10,45)
 const spin=clamp((end.x-start.x)*.001,-.17,.17)
 const frames=[]
 for(let i=0;i<=24;i++){
  const t=i/24,u=Math.min(1,t*24/21)
  // Fast release, a short ballistic fall and a small slide on the felt.
  const travel=1-(1-t)**2.28, orient=smooth(u)
  const lift=4*arc*u*(1-u)+(t>21/24?1.5*Math.sin((i-21)*Math.PI/3):0)
  const x=mix(start.x,end.x,travel)+spin*arc*Math.sin(u*Math.PI)
  const y=mix(start.y,end.y,travel)-lift
  const roll=mix(start.roll,end.roll,orient)+spin*Math.sin(u*Math.PI)
  const pitch=end.pitch*orient
  const width=mix(start.width,end.width,travel)
  const height=mix(start.height,end.height,travel)
  frames.push({offset:t,transform:'translate3d('+x+'px,'+y+'px,0) perspective('+end.perspective+
    'px) rotateX('+pitch+'rad) rotateZ('+roll+'rad) scale('+width/250+','+height/350+')'})
 }
 return {duration,frames}
}

export function launch(source,face,end,speed,reduce,onContact){
 let layer,animation
 const flight={ready:true,land(){
   if(!layer)return
   animation.onfinish=null
   animation.cancel()
   layer.remove()
   layer=null
 }}
 if(!source||!end||reduce||!source.animate||!globalThis.DOMMatrixReadOnly)return flight
 const card=source.closest('.kh-card')
 const box=source.getBoundingClientRect()
 const css=getComputedStyle(card)
 const matrix=new DOMMatrixReadOnly(css.transform==='none'?undefined:css.transform)
 const scale=Math.hypot(matrix.a,matrix.b)
 const start={x:box.left+box.width/2,y:box.top+box.height/2,roll:Math.atan2(matrix.b,matrix.a),
   width:card.offsetWidth*scale,height:card.offsetHeight*scale}
 const {frames,duration}=trajectory(start,end,speed)
 layer=document.createElement('div')
 layer.className='kh-throw'
 for(const art of [face,source]){
  const c=document.createElement('canvas')
  c.width=art.width;c.height=art.height
  c.getContext('2d').drawImage(art,0,0)
  layer.append(c)
 }
 document.body.append(layer)
 flight.ready=false
 const ink=layer.lastChild.animate([{opacity:1},{opacity:0}],{duration:duration*.38,fill:'forwards'})
 animation=layer.animate(frames,{duration,fill:'forwards'})
 // Share the pointer-release clock instead of waiting for the next scene
 // repaint, which may be several display frames away on a slower device.
 if(document.timeline?.currentTime!=null)ink.startTime=animation.startTime=performance.now()
 animation.onfinish=()=>{
  flight.ready=true
  onContact()
 }
 return flight
}
