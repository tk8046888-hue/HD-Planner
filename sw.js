const version='bloom-buyer-4a20f9eae35436d1'
const assets=["icon-180.png","icon-192.png","icon-512.png","manifest.webmanifest","install.js","index.html"]
const base=self.registration.scope
const prefix='bloom:'+base+':'
const cacheName=prefix+version
const urls=assets.map(file=>new URL(file,base).href)
self.addEventListener('install',event=>event.waitUntil(
 caches.open(cacheName).then(cache=>cache.addAll(urls.map(url=>new Request(url,{cache:'reload'}))))
))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys()){
  if((name.startsWith(prefix)&&name!==cacheName)||(base===self.location.origin+'/'&&/^bloom-2027-v[1-6]$/.test(name)))await caches.delete(name)
 }
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url)
 if(req.method!=='GET'||url.origin!==self.location.origin)return
 url.hash='';url.search=''
 const asset=url.href===base?new URL('index.html',base).href:url.href
 if(!urls.includes(asset))return
 event.respondWith(caches.open(cacheName).then(async cache=>await cache.match(asset)||fetch(req)))
})
