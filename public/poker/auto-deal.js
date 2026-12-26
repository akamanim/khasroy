// The first deal stays with the host. After a hand, use the server's
// settlement clock so chat messages and repeated snapshots never reset it.
export function nextDeal({home,room,game,me}){
 if(home||game?.phase!=='end')return null
 const at=game.endedAt+(game.showdown?5500:3600)
 if(!room)return {at,fallback:0}
 const self=room.members.find(p=>p.id===me.id)
 if(!self)return null
 if(room.buyin&&self.stack===0)return {rebuy:true}
 // Bots and legacy free rooms replenish through the existing deal command.
 // Only funded humans can start the next paid-table hand. Never auto-rebuy.
 const seats=room.members.filter(p=>p.bot||p.stack>0||!room.buyin)
 if(seats.length<2)return {waiting:true}
 // The first human usually deals. Let another connected browser take over
 // if that tab has gone to sleep. The server still checks the hand serial.
 const order=seats.filter(p=>!p.bot&&p.online!==false).findIndex(p=>p.id===me.id)
 return {at,fallback:Math.max(0,order)*900}
}
