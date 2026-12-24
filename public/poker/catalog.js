// Stable catalog IDs also identify items in accounts. The server sets the price.
const catalog=[
 ['Лаунж', ['Эспрессо','Кола со льдом','Матча','Лимонад','Чайник','Сигара'],[1000,1500,2000,3000,4000,5000]],
 ['Талисманы', ['Пара костей','Подкова','Лотос','Семёрка','Кот удачи','Золотой кои'],[6000,7500,10000,12500,15000,20000]],
 ['Коллекция', ['Фотоаппарат','Часы','Граммофон','Ретро-ТВ','Болид','Ракета'],[25000,35000,50000,75000,100000,150000]],
 ['Престиж', ['Изумруд','Слитки','Корона','Король','Кубок','Золотой лев'],[200000,300000,500000,750000,1000000,2000000]]
]
export const items=catalog.flatMap(([group,names,prices],row)=>names.map((name,col)=>({
 id:1+row*6+col,name,group,price:prices[col],position:col*20+'% '+row*100/3+'%'
})))

export const styles=['Классика','Император','Неон','Маскарад','Маэстро']
export const packages=[10000,20000,100000,1000000]
export function bonusState(data,now){
 const left=Math.max(0,Math.ceil((data.me.bonusAt-now)/1000))
 const poor=data.me.balance+data.reserved<1000
 return {
  ready:poor&&left===0,
  timer:left?Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'',
  low:poor
 }
}
