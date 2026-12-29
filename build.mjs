import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {icon} from './icons.mjs'
const edition=process.argv[2]
if(!['demo','buyer','online'].includes(edition))throw Error('Choose demo, buyer or online')
const out=(process.env.BLOOM_TEST==='1'?'.test-build':'dist')+'/'+edition
mkdirSync(out,{recursive:true})
const files=new Map()
const name={demo:'Bloom Free Demo',buyer:'Bloom Planner',online:'Bloom Online'}[edition]
const sizes=[180,192,512]
for(const n of sizes)files.set('icon-'+n+'.png',icon(n))
const manifest={name,short_name:name,id:'./',start_url:'./',scope:'./',display:'standalone',background_color:'#f8f5ef',theme_color:'#34483b',description:'Budget and life planner',icons:sizes.slice(1).map(n=>({src:'./icon-'+n+'.png',sizes:n+'x'+n,type:'image/png',purpose:'any maskable'}))}
files.set('manifest.webmanifest',JSON.stringify(manifest,null,2))
let scripts='<script src="./install.js"></script>'
files.set('install.js',read('install.js'))
if(edition==='online'){
 const url=process.env.SUPABASE_URL||'',token=process.env.SUPABASE_PUBLISHABLE_KEY||''
 if(!url&&!token&&!process.env.VERCEL)console.warn('No cloud configuration. Online build will show setup required.')
 else if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(token))throw Error('Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY. Never use a secret key.')
 const bundle=await build({entryPoints:['online.js'],bundle:true,write:false,platform:'browser',target:'es2022',minify:true,format:'iife',globalName:'Cloud',define:{PROJECT:JSON.stringify(url),PUBLIC_KEY:JSON.stringify(token)}})
 files.set('online.js',bundle.outputFiles[0].contents)
 scripts+='<script src="./online.js"></script>'
}
let html=read('index.html','utf8').replace("const edition='local'","const edition='"+edition+"'")
 .replace('<title>',`<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./icon-180.png"><link rel="icon" href="./icon-192.png"><meta name="theme-color" content="#34483b"><meta name="apple-mobile-web-app-capable" content="yes"><title>`)
 .replace('<script>',scripts+'<script>')
if(!html.includes("const edition='"+edition+"'"))throw Error('Missing build marker')
files.set('index.html',html)
const template=read('sw.js','utf8')
const hash=createHash('sha256').update(template)
for(const [path,data] of files)hash.update(path).update(data)
files.set('sw.js',template.replace("'bloom-local-v7'","'bloom-"+edition+"-"+hash.digest('hex').slice(0,16)+"'").replace("['index.html']",JSON.stringify([...files.keys()])))
for(const [file,data] of files)write(out+'/'+file,data)
console.log('Built '+out)
