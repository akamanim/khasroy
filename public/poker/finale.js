import {hint} from './hints.js'

// Use the settled server result. Having five community cards or a winner by
// itself is not permission to draw anyone else's hand.
export function openHands(game){
 if(game?.phase!=='end'||game.showdown!==true||game.board.length!==5)return []
 const live=game.players.filter(p=>!p.folded)
 if(live.length<2||live.some(p=>p.cards?.length!==2))return []
 return live.map(p=>({...p,hand:hint(p.cards,game.board)})).sort((a,b)=>b.win-a.win)
}

export function winners(game){
 return game.players.filter(p=>p.win>0&&!p.folded).sort((a,b)=>b.win-a.win)
}

// The camera, poses and pay-out use the same clock as the last physical
// card. The schedule survives network polls and a resize during the shot.
export function finale(game,now,landed){
 const list=winners(game)
 const reveal=game.showdown===true
 const ready=Math.max(landed,now)
 const start=reveal?ready+.94:now+.60
 const length=list.length===1?2.86:list.length===2?2.04:Math.max(1.25,4.8/list.length)
 const shots=list.map((p,i)=>({id:p.id,at:start+i*length,until:start+(i+1)*length}))
 return {
  now,ready,shots,
  poseAt(p){
   const shot=shots.find(s=>s.id===p.id)
   return shot?shot.at-.11:ready+.05
  },
  frame(t){
   const s=shots.find(s=>t>=s.at&&t<s.until)
   const pct=s?(t-s.at)/length:0
   return {id:s?.id||'',pct,board:reveal?Math.max(0,Math.min(1,(t-now)/.64)):0}
  }
 }
}
