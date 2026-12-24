import {score,handLabel} from './training.js'
// Evaluate just what this player can see. The dealer's private deck isn't an input.
const ranks='23456789TJQKA',unit=15**5
const order=c=>ranks.indexOf(c[0])
const rank=n=>n==='T'?'10':n
export function hint(pocket,board){
 if(pocket?.length!==2)return null
 const all=board.concat(pocket),value=score(all),category=Math.floor(value/unit)
 let best=all
 if(all.length>5){
  // Prefer the shared cards if the whole board already plays.
  outer: for(let i=all.length-1;i>=0;--i){
   for(let j=all.length===6?-1:i-1;j>=-1;--j){
    const test=all.filter((_,k)=>k!==i&&k!==j)
    if(test.length===5&&score(test)===value){best=test;break outer}
   }
  }
 }
 const count=r=>best.filter(c=>c[0]===r).length
 const wheel=[4,8].includes(category)&&best.some(c=>c[0]==='A')&&best.some(c=>c[0]==='2')
 const weight=c=>count(c[0])*16+(wheel&&c[0]==='A'?-1:order(c))
 best=best.slice().sort((a,b)=>weight(b)-weight(a))
 const core=[1,2,3,7].includes(category)?best.filter(c=>count(c[0])>1):category?best:best.slice(0,1)
 const label=handLabel(value)
 let detail=label
 const high=rank(best[0][0])
 if(category===0)detail='Старшая карта '+high
 else if([1,3,7].includes(category))detail+=' · '+high
 else if(category===2)detail+=' · '+high+' и '+rank(best[2][0])
 else if(category===6)detail+=' · '+high+' / '+rank(best[3][0])
 else if(category!==8||best[0][0]!=='A')detail+=' до '+high
 const draws=[]
 if(board.length>=3&&board.length<5){
  if(category<5&&[...'cdhs'].some(s=>all.filter(c=>c[1]===s).length===4))draws.push('До флеша одна карта')
  if(category<4){
   const seq='A'+ranks,need=new Set()
   for(let i=0;i<=9;i++){
    const missing=[...seq.slice(i,i+5)].filter(r=>!all.some(c=>c[0]===r))
    if(missing.length===1)need.add(rank(missing[0]))
   }
   if(need.size)draws.push('До стрита не хватает '+[...need].join(' или '))
  }
 }
 // The renderer gets seven flags only. Bits 0–4 are board slots and
 // 5–6 are private slots, independent of how many board cards are out.
 let marks=0
 board.forEach((c,i)=>{if(core.includes(c))marks|=1<<i})
 pocket.forEach((c,i)=>{if(core.includes(c))marks|=1<<(5+i)})
 return {label,category,detail,core,best,draws,marks,boardOnly:best.every(c=>board.includes(c))}
}
