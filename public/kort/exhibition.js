import {start,view,move,bot} from './rules.js?v=kort-26c'
import {lengths,trickTime,roundTime} from './dealing.js?v=kort-26c'

// One running exhibition for this lobby. It continues while the viewer
// browses the shop or joins another table. Only public cards leave here.
export function exhibition(onTick){
  let raw=start(),timer,deadline,ready
  function schedule(){
    const s=raw
    const delay=s.phase==='over'?4300:s.phase==='trick'?trickTime:
      s.phase==='round'?roundTime:s.phase==='choose'?1900:1750
    deadline=ready+delay
    clearTimeout(timer)
    timer=setTimeout(next,Math.max(10,deadline-Date.now()))
  }
  function next(){
    const before=raw
    raw=before.phase==='over'?start():move(before,before.turn,bot(view(before,before.turn),before.turn))
    const pause=before.phase==='over'?lengths.full:raw.phase==='choose'?lengths.first:
      before.phase==='choose'?lengths.rest:0
    ready=Date.now()+pause
    schedule()
    onTick(read())
  }
  function read(){
    return {game:view(raw,-1),delay:Math.max(0,ready-Date.now()),remaining:Math.max(0,deadline-Date.now())}
  }
  // Open the lobby mid-hand so there is a trick to follow right away.
  for(let i=0;i<7;i++)raw=move(raw,raw.turn,bot(view(raw,raw.turn),raw.turn))
  ready=Date.now()
  schedule()
  return read
}
