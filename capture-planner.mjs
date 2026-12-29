import {chromium} from 'playwright-core'
import {readFileSync,mkdirSync} from 'node:fs'
import {createServer} from 'node:http'
const sets=[
 [0,'overview','Your money,','at a glance','See income, spending and what’s safe to spend in one place.','#e1ebd9','#304d39','#607a43'],
 [2,'budget','Plan your','monthly budget','Set a spending limit and follow your progress by category.','#d6ebe3','#104b42','#377c6b'],
 [1,'transactions','Track every','transaction','Record income and expenses from your phone.','#dbe8f5','#1d3b57','#446e9a'],
 [3,'bills','Stay ahead of','bill day','Check due dates, mark bills paid and see what’s left.','#f8e0cf','#683328','#a35a3c'],
 [4,'savings','A little closer to','each goal','Give every savings goal its own jar and monthly target.','#e4eccf','#304a33','#617742'],
 [5,'debt','Follow your','payoff progress','Track balances, payments and how much you’ve paid off.','#e9e1f4','#48355b','#795796'],
 [7,'study','Organize your','study week','See upcoming deadlines and check off finished assignments.','#dcecf9','#203e63','#3e6d9f'],
 [8,'vision','Pin your','big ideas','Keep goals, affirmations and little reminders on your vision board.','#f6dfca','#5e3429','#9e5848'],
 [9,'journal','A quiet space','to reflect','Write a journal entry and revisit earlier pages by date.','#efdde8','#57253f','#91436c'],
 [10,'habits','Small habits,','one day at a time','Check off daily routines and see your week take shape.','#e6e1fa','#383261','#6651a1']
]
const server=createServer((req,res)=>{
 if(req.url==='/planner'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(readFileSync('index.html'))}
 else res.end('<!doctype html><meta charset=utf-8>')
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const host='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'chrome'})
const preview=process.argv.includes('--preview')
for(const folder of ['Planner-Images','Planner-Originals','.test-build/previews'])mkdirSync(folder,{recursive:true})
async function populate([p,dialog]){
 month='2027-01';day='2027-01-14';db=demo()
 const add=(type,name,d,extra={})=>db.items.push({type,name,date:'2027-01-'+String(d).padStart(2,'0'),...extra})
 if(p===3){
  for(const [name,amount,d] of [['Gym membership',35,5],['Water',32,8],['Streaming',12,11]])add('Bill',name,d,{amount,done:d<14,cat:'Personal'})
 }
 if(p===4)for(const [name,amount,target] of [['Summer trip',175,350],['New laptop',120,400],['Art supplies',45,60],['Home updates',215,500],['Course fund',180,200]])add('Savings',name,3,{amount,target})
 if(p===5){
  db.items.push({type:'Debt',date:'2027-01-02',id:80,name:'Car loan',amount:5800},{type:'Debt',date:'2027-01-02',id:81,name:'Credit card',amount:1200})
  for(const [link,amount,d] of [[db.items.find(x=>x.type==='Debt').id,900,14],[80,2320,10],[81,720,5]])add('Payment',db.items.find(x=>x.id===link).name,d,{link,amount})
 }
 if(p===9)db.dark=true
 if(p===7)for(const [d,name,notes] of [[4,'Read chapter three','Literature'],[6,'Submit lab notes','Biology'],[8,'Sketch a still life','Fine art'],[11,'Complete practice quiz','Statistics'],[15,'Outline research essay','History · Choose three sources'],[17,'Finish problem set','Statistics · Questions 1–12'],[19,'Prepare lab report','Biology · Review results'],[21,'Present group project','Design · Bring printed sketches']])add('Student planner',name,d,{notes,done:d<14})
 if(p===8)for(const [name,notes] of [['Slow mornings','Tea, sunlight and ten quiet minutes.'],['A trip to Kyoto','Save a little every payday.'],['Create more','One sketchbook page each Sunday.'],['A cozy home','A reading chair by the window.'],['More time outside','Walk by the lake after work.'],['My word for 2027','Courage.'],['Learn Italian','A few new words every day.']])add('Vision board',name,1,{notes})
 if(p===9)for(const [d,name] of [[1,'A fresh start'],[3,'Sunday at home'],[5,'What I want to learn'],[7,'A letter to myself'],[10,'The long way home'],[12,'Little things I loved'],[14,'A slower morning']])add('Journal',name,d,{notes:d===14?'I left my phone on the kitchen counter and took my tea out to the balcony. The street was still quiet.\n\nI wrote down three things for today and gave myself permission to leave the rest for tomorrow.\n\nOne thing to remember\nI felt calmer when I started small.':'A page to remember.'})
 if(p===10)for(const [name,n] of [['Drink water','01234'],['Morning stretch','0234'],['Read for 15 minutes','0123'],['Walk outside','014'],['Check my budget','024']])add('Habits',name,1,{days:[...n].map(v=>'2027-01-'+(10+Number(v)))})
 go(p)
 if(dialog)edit('Expense',db.items.findIndex(x=>x.name==='Whole Foods'))
 await document.fonts.ready
}
try{
const context=await browser.newContext({viewport:{width:1400,height:1120},deviceScaleFactor:preview?.4:2,serviceWorkers:'block'})
const page=await context.newPage()
page.on('pageerror',err=>{throw err})
await page.goto(host)
const raw=await context.newPage()
await raw.goto(host+'/planner')
const flower=await raw.evaluate(()=>document.querySelector('.logo svg').outerHTML)
for(const [i,[p,slug,first,last,detail,bg,ink,accent]] of sets.entries()){
 const name=String(i+1).padStart(2,'0')+'-'+slug+'.png'
 const phone=p===1
 const screens=phone?[0,1,1]:[p]
 await page.setContent(`<!doctype html><style>
 *{box-sizing:border-box}body{margin:0;background:${bg};color:${ink};font-family:"Segoe UI";text-align:center}
 body:before{content:"";position:fixed;inset:0;z-index:-1;background:linear-gradient(${ink}0b 1px,transparent 1px),linear-gradient(90deg,${ink}0b 1px,transparent 1px),radial-gradient(ellipse at 50% 32%,#ffffff88,transparent 75%);background-size:48px 48px,48px 48px,100% 100%}
 header{display:flex;align-items:center;justify-content:space-between;margin:30px 68px 0;font:600 16px "Segoe UI";letter-spacing:3.6px}
 b{font:39px Georgia;letter-spacing:-2px;display:flex;align-items:center;gap:9px}
 h1{font:normal 86px Georgia;letter-spacing:-4px;margin:${p===0?28:0}px 0 12px}i{color:${accent}}
 p{font:400 25px "Segoe UI";margin:0 0 ${p===0?64:45}px}
 main{display:flex;justify-content:center;gap:36px;align-items:center}
 article{border:12px solid #202324;border-radius:32px;box-shadow:0 0 0 2px #787977,0 0 0 4px #303434,0 25px 35px -14px ${ink}66;overflow:hidden;background:#fff}
 iframe{display:block;border:none;width:1256px;height:${p===0?660:766}px}
 .phone article{border-width:10px;border-radius:41px}.phone iframe{width:373px;height:771px}
 </style><header><b>${flower}Bloom</b>2027 &nbsp; / &nbsp; LIFE PLANNER</header><h1>${first} <i>${last}</i></h1><p>${detail}</p><main class="${phone?'phone':''}">${screens.map(()=>'<article><iframe src="'+host+'/planner"></iframe></article>').join('')}</main>`)
 const frames=page.frames().slice(1)
 for(const [j,s] of screens.entries())await frames[j].evaluate(populate,[s,j===2])
 await page.screenshot({path:(preview?'.test-build/previews/':'Planner-Images/')+name})
 if(!preview){
 await raw.evaluate(populate,[p,false])
 await raw.screenshot({path:'Planner-Originals/'+name,fullPage:true})
 }
 console.log(name)
}
}finally{await browser.close();server.close()}

