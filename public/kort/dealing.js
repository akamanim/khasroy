// Shared clock for the room, the 3D dealer and the local hand. All times in ms.
// A pause starts AFTER the last packet has landed, including the final four.
const flight=750, interval=500, pause=1000
export const trickTime=3200, roundTime=2200

export function dealPlan(step,dealer,remaining){
  const holder=(dealer+1)%4
  const shuffle=step==='rest'?250:2500
  const seq=[]
  let start=shuffle
  for(let wave=0;wave<3;wave++){
    const n=wave===0?5:4
    // In later deals the holder alone receives five before choosing trump.
    const first=step==='rest'&&wave===0?1:0
    const end=step==='first'?1:4
    for(let j=first;j<end;j++){
      const seat=(holder+j)%4
      const land=start+flight
      // Only the opening deal shows the 13th card at each seat.
      const reveal=step==='full'&&wave===2
      const handAt=land-(reveal?560:420)-54*(n-1)
      seq.push({seat,n,wave,start,land,handAt,reveal})
      start+=interval
    }
    start=seq.at(-1).land+(step==='first'?300:pause)
    if(step==='first')break
  }
  const duration=start
  // Rejoining in mid-deal skips elapsed time rather than squeezing the pauses.
  const offset=remaining==null?0:Math.max(0,duration-remaining)
  return {step,dealer,holder,shuffle,flight,seq,duration,offset}
}

export const lengths=Object.freeze({
  full:dealPlan('full',0).duration,
  first:dealPlan('first',0).duration,
  rest:dealPlan('rest',0).duration
})
