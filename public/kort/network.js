const api='https://kebzlrmzbygxwfubnykq.supabase.co/functions/v1/khasroy-kort'
let secret
try {secret=sessionStorage.kortGuest}catch{}
if(!secret){
  secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
  try{sessionStorage.kortGuest=secret}catch{}
}
let key=''
try {key=localStorage.kortTicket||''}catch{}
function saveKey(token){
  key=token||''
  try {if(key)localStorage.kortTicket=key;else localStorage.removeItem('kortTicket')}catch{}
}
export async function request(data){
  const control = new AbortController()
  const timer = setTimeout(()=>control.abort(),12000)
  let response,body
  try{
    response=await fetch(api,{method:'POST',cache:'no-store',signal:control.signal,
      headers:{'Content-Type':'application/json','x-kort-session':secret,...(key?{'x-kort-key':key}:{})},body:JSON.stringify(data)})
    body=await response.json()
  } catch{throw new Error('Нет связи со столом. Проверь интернет')}
  finally{clearTimeout(timer)}
  if(!response.ok||body.error) {
    const e=new Error(body.error||'Комната недоступна')
    e.status=response.status
    throw e
  }
  if(body.token)saveKey(body.token)
  else if(data.op==='logout'||data.op==='me'&&!body.account)saveKey('')
  return body
}
