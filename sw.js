// HYROX LAB release 158: cache complete app shell, network-first public data.
const CACHE='hyrox-lab-158.1',SHELL=['./','./index.html','./interface.css?v=158','./coach-core.js?v=158','./coach-app.js?v=158.1','./lab.js?v=158','./manifest.webmanifest?v=158','./apple-touch-icon.png','./icon-192-v9.png','./icon-512-v9.png','./current-release.json','./data/coach-season-science.json','./data/season-ui.json','./data/coaching-v156.json','./data/coach-dashboard.json','./data/latest-garmin.json','./data/performance.json','./data/verified-training-summary.json'];
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(SHELL.map(x=>new Request(x,{cache:'reload'})));await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('hyrox-lab-')&&name!==CACHE)await caches.delete(name);await self.clients.claim()})()));
const cached=async(c,key)=>{const s=await c.match(key);if(!s)return null;const headers=new Headers(s.headers);headers.set('X-Hyrox-Offline','1');return new Response(s.body,{status:s.status,statusText:s.statusText,headers})};
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url),scope=new URL(self.registration.scope);
 if(req.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 const rel=url.pathname.slice(scope.pathname.length),isData=rel.startsWith('data/')||rel==='current-release.json',isNav=req.mode==='navigate'&&(rel===''||rel==='index.html');
 if(!isData&&!isNav&&!SHELL.includes('./'+rel+url.search))return;
 event.respondWith((async()=>{const c=await caches.open(CACHE),key=isData?'./'+rel:isNav?'./index.html':req;
  try{const response=await fetch(req,{cache:isData||isNav?'no-store':'no-cache'});if(response.ok){event.waitUntil(c.put(key,response.clone()));return response}const fallback=await cached(c,key);return fallback||response}catch{return await cached(c,key)||new Response('Offline',{status:503,headers:{'Content-Type':'text/plain'}})}
 })());
});
