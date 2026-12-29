import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {createServer} from 'node:http'
import {execFileSync} from 'node:child_process'
import {chromium} from 'playwright-core'
import {PGlite} from '@electric-sql/pglite'

const uid='00000000-0000-4000-8000-000000000001'
const other='00000000-0000-4000-8000-000000000002'
const pg=new PGlite()
await pg.exec(`create role authenticated; create role anon; create schema auth;
create table auth.users(id uuid primary key);
insert into auth.users values ('${uid}'),('${other}');
create function auth.uid() returns uuid language sql as $$ select current_setting('app.uid')::uuid $$;
grant usage on schema auth to authenticated;`)
await pg.exec(read('schema.sql','utf8').replace(/^\uFEFF/,''))
await pg.exec(`set role authenticated; set app.uid='${uid}'`)
const save=(v,raw,id=uid)=>pg.query('select public.bloom_save($1,$2,$3) as revision',[v,raw,id]).then(r=>r.rows[0].revision)
const rows=()=>pg.query('select payload,revision from public.bloom_planners').then(r=>r.rows)
assert.equal(await save(0,'one'),1)
assert.equal(await save(0,'two'),null)
assert.equal(await save(1,'two'),2)
assert.equal(await save(1,'stale'),null)
await assert.rejects(save(2,'wrong',other))
await assert.rejects(pg.exec("update public.bloom_planners set payload='oops'"))
await pg.exec(`set app.uid='${other}'`)
assert.deepEqual(await rows(),[])
await pg.exec('reset role; set role anon')
await assert.rejects(rows())
await assert.rejects(save(0,'bad'))
await pg.exec(`reset role; truncate public.bloom_planners; set role authenticated; set app.uid='${uid}'`)
console.log('PASS database isolation and revision guards')
const testURL='https://bloomtest.supabase.co'
const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})})
try{
for(const edition of ['demo','buyer','online']){
 const dir='.test-build/'+edition+'/'
 execFileSync(process.execPath,['build.mjs',edition],{env:{...process.env,BLOOM_TEST:'1',SUPABASE_URL:testURL,SUPABASE_PUBLISHABLE_KEY:'sb_publishable_testonly'}})
 const config=JSON.parse(read('vercel.'+edition+'.json','utf8'))
 const server=createServer((req,res)=>{
  try{
   const path=req.url==='/'?'index.html':req.url.slice(1)
   if(!/^[a-z0-9.-]+$/.test(path))throw Error()
   const data=read(dir+path)
   for(const h of config.headers[0].headers)res.setHeader(h.key,h.value)
   res.setHeader('Content-Type',({html:'text/html; charset=utf-8',js:'text/javascript',webmanifest:'application/manifest+json',png:'image/png'})[path.split('.').pop()])
   res.end(data)
  }catch{res.writeHead(404).end()}
 })
 await new Promise(done=>server.listen(0,'127.0.0.1',done))
 const url='http://127.0.0.1:'+server.address().port
 const context=await browser.newContext({viewport:{width:375,height:812}})
 try{
 const errors=[]
 const page=await context.newPage()
 page.setDefaultTimeout(9000)
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('dialog',dialog=>dialog.accept())
 if(edition==='online'){
 var mockAPI=async route=>{
  const req=route.request(),path=new URL(req.url()).pathname
  let json={}
  if(path.endsWith('/verify'))json={access_token:'test',refresh_token:'test',token_type:'bearer',expires_in:3600,user:{id:uid,email:'test@example.com',app_metadata:{},user_metadata:{}}}
  else if(path.endsWith('/bloom_planners'))json=await rows()
  else if(path.endsWith('/bloom_save')){
   const {expected,body,account}=req.postDataJSON()
   json=await save(expected,body,account)
  }
  await route.fulfill({status:200,headers:{'access-control-allow-origin':url,'content-type':'application/json'},body:JSON.stringify(json)})
 }
 await context.route(testURL+'/**',mockAPI)
 }
 await page.goto(url)
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
 await page.waitForFunction(()=>navigator.serviceWorker.controller!==null)
 const manifest=await page.evaluate(()=>fetch(document.querySelector('link[rel=manifest]').href).then(r=>r.json()))
 assert.equal(manifest.display,'standalone')
 for(const n of [180,192,512])assert.equal(read(dir+'icon-'+n+'.png').readUInt32BE(16),n)
 if(edition==='online'){
  await page.fill('[name=email]','test@example.com')
  await page.click('.gate .primary')
  await page.fill('[name=otp]','123456')
  await page.click('.gate .primary')
 }
 await page.waitForSelector('.card')
 assert.equal(await page.evaluate(()=>db.items.length>0),edition==='demo')
 await page.evaluate(()=>{for(let i=0;i<12;i++){go(i);if(document.documentElement.scrollWidth>innerWidth)throw Error('overflow '+i)}go(0)})
 const count=edition==='demo'?5:1
 for(let n=0;n<count;n++){
  await page.click('header .primary')
  await page.fill('[name=name]','Lunch '+n)
  await page.fill('[name=amount]','15')
  await page.click('dialog .primary')
 }
 if(edition==='demo'){
  await page.click('header .primary')
  assert.equal(await page.locator('dialog[open]').count(),0)
 }
 await page.evaluate(()=>pending)
 if(edition==='online'){
  await page.waitForFunction(()=>Cloud.label()==='Synced')
  assert.equal((await rows()).length,1)
 }
 await context.setOffline(true)
 await page.reload()
 await page.waitForSelector('.card')
 assert.equal(await page.evaluate(()=>db.items.filter(x=>!x.sample).length),count)
 await page.evaluate(()=>{go(11);document.querySelectorAll('.appearance button')[1].click();return pending})
 await page.reload()
 await page.waitForSelector('.card')
 assert(await page.evaluate(()=>db.dark))
 await context.setOffline(false)
 if(edition==='online'){
  await page.waitForFunction(()=>Cloud.label()==='Synced')
  const [row]=await rows()
  assert(JSON.parse(row.payload).dark)
  await save(row.revision,JSON.stringify({...JSON.parse(row.payload),brand:'Cloud'}))
  await page.evaluate(()=>{db.brand='Local';save()})
  await page.waitForFunction(()=>Cloud.conflict())
  await page.evaluate(()=>Cloud.resolve(true))
  await page.waitForFunction(()=>Cloud.label()==='Synced')
  assert.equal(JSON.parse((await rows())[0].payload).brand,'Local')
  // A second device starts with an auth session but no planner cache.
  const state=await context.storageState()
  for(const origin of state.origins)origin.localStorage=origin.localStorage.filter(x=>x.name.startsWith('bloom-auth-'))
  const second=await browser.newContext({storageState:state})
  try{
   await second.route(testURL+'/**',mockAPI)
   const peer=await second.newPage()
   peer.setDefaultTimeout(9000)
   await peer.goto(url)
   await peer.waitForSelector('.card')
   assert.equal(await peer.evaluate(()=>db.brand),'Local')
   await peer.evaluate(()=>{db.brand='Peer';save()})
   await peer.waitForFunction(()=>Cloud.label()==='Synced')
   await page.evaluate(()=>{void Cloud.sync()})
   await page.waitForFunction(()=>window.Cloud&&document.querySelector('.card')&&db.brand==='Peer')
   await peer.evaluate(()=>{void Cloud.signOut()})
   await peer.waitForSelector('[name=email]')
   assert(!await peer.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('bloom-online:'))))
  }finally{await second.close()}
 }
 assert.deepEqual(errors,[])
 console.log('PASS '+edition+' browser, manifest, offline and data tests')
 }finally{await context.close();server.close()}
}
}finally{await browser.close();await pg.close()}

