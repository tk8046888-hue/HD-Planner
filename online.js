import {createClient} from '@supabase/supabase-js'

const authKey='bloom-auth-v1:'+PROJECT
let client,uid,storeKey,cache,remote,busy=false,started=false,leaving=false
let status='Connecting…',requested=false,activeSession=false
const root=()=>document.getElementById('app')
function message(text){
 status=text
 document.querySelectorAll('[data-sync]').forEach(el=>el.textContent=text)
 document.querySelectorAll('[data-conflict]').forEach(el=>el.hidden=!remote)
}
export function label(){return status}
export function conflict(){return Boolean(remote)}
function showLogin(){
 document.getElementById('side').hidden=true
 root().className='locked'
 root().innerHTML='<form class="gate"><h2>Bloom Online</h2><label>Email<input type="email" name="email" autocomplete="email" required></label><label hidden>Sign-in code<input name="otp" inputmode="numeric" autocomplete="one-time-code"></label><p role="status"></p><button class="primary">Send code</button> <button type="button" hidden>Start over</button></form>'
 const form=root().querySelector('form'),submit=form.querySelector('button'),again=form.lastElementChild,info=form.querySelector('p')
 again.onclick=()=>location.reload()
 let sent=false
 form.onsubmit=async event=>{
  event.preventDefault()
  const email=form.elements.email.value.trim()
  submit.disabled=true
  try{
   if(!sent){
    const {error}=await client.auth.signInWithOtp({email})
    if(error)throw error
    sent=true
    form.elements.email.readOnly=true
    form.elements.otp.parentElement.hidden=false
    form.elements.otp.required=true
    submit.textContent='Sign in'
    again.hidden=false
    info.textContent='Enter the code sent to your email.'
    form.elements.otp.focus()
   }else{
    const {error}=await client.auth.verifyOtp({email,token:form.elements.otp.value.trim(),type:'email'})
    if(error)throw error
    location.reload()
   }
  }catch{info.textContent=sent?'The code could not be verified. Check your connection or request a new code.':'Could not send a code. Check your email and connection and try again later.'}
  finally{submit.disabled=false}
 }
}

function read(){return JSON.parse(localStorage.getItem(storeKey)||'null')}
function write(next){
 localStorage.setItem(storeKey,JSON.stringify(next))
 cache=next
}
function guard(){
 const current=read()
 if(current?.raw!==cache?.raw||current?.revision!==cache?.revision)throw Error('stale')
}
export function save(payload,previous){
 if(!activeSession||leaving||cache.raw!==previous)throw Error('stale')
 guard()
 write({raw:payload,revision:cache.revision,dirty:true})
 message(remote?'Conflicting edits · resolve in Settings':'Saved locally · sync pending')
 void sync()
}
async function account(){
 const {data:{session},error}=await client.auth.getSession()
 if(error||session?.user.id!==uid)throw Error('Signed out')
}
async function pull(after){
 const query=client.from('bloom_planners').select('revision,payload').eq('owner_id',uid)
 if(after!==undefined)query.gt('revision',after)
 const {data,error}=await query.maybeSingle()
 if(error)throw error
 return data
}
function accept(row){
 write({raw:row.payload,revision:row.revision,dirty:false})
 remote=null
 message('Synced')
}
async function push(){
 const snapshot=cache
 const {data,error}=await client.rpc('bloom_save',{expected:snapshot.revision,body:snapshot.raw,account:uid})
 if(error)throw error
 if(leaving)return
 guard()
 if(data===null){
  const latest=await pull()
  if(!latest)throw Error('Missing remote copy')
  guard()
  if(latest.payload===cache.raw){accept(latest);return}
  remote=latest
  message('Conflicting edits · resolve in Settings')
  return
 }
 write({...cache,revision:data,dirty:cache.raw!==snapshot.raw})
 message(cache.dirty?'Saved locally · sync pending':'Synced')
}
export async function sync(){
 if(!started||leaving||remote)return
 if(busy){requested=true;return}
 if(!navigator.onLine){message('Offline · saved on device');return}
 busy=true
 try{
  await account()
  guard()
  if(cache.dirty)await push()
  else{
   const row=await pull(cache.revision)
   if(leaving)return
   guard()
   if(row&&row.revision>cache.revision){
    if(cache.dirty){remote=row;message('Conflicting edits · resolve in Settings')}
    else if(document.querySelector('dialog[open]')||document.activeElement?.matches('input,textarea,select')){
     message('Cloud changes waiting · finish editing')
    }else{
     accept(row)
     location.reload()
    }
   }else if(!cache.dirty)message('Synced')
  }
 }catch(e){message(e.message==='stale'?'Another tab changed data · reload':'Sync paused · reconnect or sign in again')}
 finally{busy=false;if(requested){requested=false;void sync()}}
}
export async function resolve(useDevice){
 if(!remote||busy||!confirm(useDevice?'Replace the cloud planner with this device’s copy?':'Discard this device’s pending edits and use the cloud copy?'))return
 try{
  guard()
  if(useDevice){
   write({...cache,revision:remote.revision,dirty:true})
   remote=null
   message('Sync pending')
   await sync()
  }else{accept(remote);location.reload()}
 }catch{message('Could not switch versions · reload')}
}
export async function signOut(){
 if(busy){alert('Sync in progress. Try again shortly.');return}
 if(cache?.dirty&&!confirm('Pending edits will stay on this browser until this account signs in again. Sign out?'))return
 leaving=true
 try{
  const {error}=await client.auth.signOut({scope:'local'})
  if(error)throw error
  if(!read()?.dirty)localStorage.removeItem(storeKey)
  location.reload()
 }catch{leaving=false;message('Sign out failed · reconnect and retry')}
}
export async function boot(open){
 const side=document.getElementById('side')
 side.hidden=true
 root().className='locked'
 root().innerHTML='<div class="gate"><h2>Bloom Online</h2><p>Opening your planner…</p></div>'
 if(!PROJECT||!PUBLIC_KEY){root().querySelector('p').textContent='Online setup required. Configure the Supabase project and rebuild.';return}
 try{
  client=createClient(PROJECT,PUBLIC_KEY,{auth:{storageKey:authKey,detectSessionInUrl:false}})
  const {data:{session}}=await client.auth.getSession()
  if(!session)return showLogin()
  uid=session.user.id
  storeKey='bloom-online:'+PROJECT+':'+uid
  activeSession=true
  client.auth.onAuthStateChange((event,s)=>{
   if(!leaving&&(event==='SIGNED_OUT'||(s&&s.user.id!==uid)))location.reload()
  })
  cache=read()
  if(!cache){
   const row=await pull()
   if(row)accept(row)
   else write({raw:null,dirty:false,revision:0})
  }
  started=true
  side.hidden=false
  root().className=''
  open(cache.raw)
  window.addEventListener('online',sync)
  window.addEventListener('offline',()=>message('Offline · saved on device'))
  window.addEventListener('storage',e=>{
   if(e.key===storeKey&&e.newValue!==null){
    const next=JSON.parse(e.newValue)
    if(next.raw===cache.raw){cache=next;return}
   }
   if(e.key===storeKey||e.key===null)location.reload()
  })
  window.addEventListener('focus',sync)
  setInterval(()=>{if(!document.hidden)void sync()},30000)
  void sync()
 }catch{
  side.hidden=true
  root().innerHTML='<section><h2>Unable to open planner</h2><p>Check your connection and database setup.</p><button onclick="location.reload()">Retry</button></section>'
 }
}

