const lines=[
  ['Good to meet you, too.', 'Мне тоже приятно познакомиться.', 2.333],
  ['Where are you from?', 'Откуда ты?', 2.75],
  ['I live in the mountains.', 'Я живу в горах.', 3.042],
  ['Is it far from here?', 'Это далеко отсюда?', 2.375],
  ['Do you have a map?', 'У тебя есть карта?', 2.542],
  ["Yes, it's in my bag.", 'Да, она у меня в сумке.', 3],
  ['Can I take a look?', 'Можно взглянуть?', 2.667],
  ['Of course, here you go.', 'Конечно, держи.', 3.083],
  ['We need to cross the river.', 'Нам нужно перебраться через реку.', 3.5],
  ['What about the old bridge?', 'А как насчёт старого моста?', 3.25],
  ["Let's find out together.", 'Давай выясним вместе.', 3.542],
  ["I'll lead the way.", 'Я покажу дорогу.', 2.75]
]
export const chapters=['Знакомство','В поисках карты','Старый мост']
export const course=lines.map(([en,ru,end],i)=>{
  const path='/keyboard/media/'+String(i+1).padStart(2,'0')
  return {en,ru,start:0,end,src:path+'.mp4',poster:path+'.webp',title:chapters[Math.floor(i/4)]}
})
export function read(key,otherwise){
  try{return JSON.parse(localStorage.getItem('repli.'+key))??otherwise}catch{return otherwise}
}
export function store(key,value){
  try{localStorage.setItem('repli.'+key,JSON.stringify(value))}catch{}
}
export const normalized=c=>c.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
export const canType=c=>/^[0-9a-z]$/.test(normalized(c))

