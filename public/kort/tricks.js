// Positions are relative to the winner's edge of the table, facing inward.
export const seatRadius=1.443, width=.147
export const landing=.84, playWidth=.38
const mix=(a,b,v)=>a+(b-a)*v
const curve=(t,a,b)=>{
 const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
 return u*u*(3-2*u)
}
export function pileAt(number){
 // A second row is possible only after the team declares Bavan.
 const row=number>=7?1:0
 return {x:((number%7)-3+row*.5)*.169,y:.016,z:seatRadius-(row?.931:.706),turn:((number*7)%5-2)*.014}
}

export function collect(t,slot){
 const reach=curve(t,.255,.421),withdraw=curve(t,.815,.975)
 const sweep=curve(t,.39,.54), pull=curve(t,.477,.738),place=curve(t,.61,.807)
 const flip=curve(t,.566,.762)
 const lift=curve(t,.514,.637)*(1-curve(t,.712,landing))
 const pinch=curve(t,.443,.573)*(1-curve(t,.713,.807))
 const bend=curve(t,.242,.411)*(1-curve(t,.498,.792))
 // The hand squares up the loose cards, then brings them towards its owner.
 // The packet pivots through 180 degrees during the lift and lands back up.
 const x=mix(-.086,slot.x,place)-.105*Math.sin(pull*Math.PI)
 const z=mix(seatRadius-.132,slot.z,pull)
 const y=mix(.0225,slot.y,sweep)+.218*lift
 const size=mix(playWidth,.218,sweep)+(width-.218)*curve(t,.524,.76)
 const rx=mix(-.235,x-.032-.027*Math.sin(flip*Math.PI)-.021*flip,reach)
 const rz=mix(.403,z-.086+.034*pinch,reach)
 const ry=mix(.09,y+.051+.143*Math.sin(reach*Math.PI)+.009*pinch,reach)
 return {t,sweep,pull,place,flip,lift,pinch,bend,reach,withdraw,x,y,z,size,
   wrist:[mix(rx,-.235,withdraw),mix(ry,.09,withdraw)+.113*Math.sin(withdraw*Math.PI),mix(rz,.403,withdraw)],
   slot}
}
