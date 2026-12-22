/* 有網路時抓最新版並存一份，沒網路時用存好的 */
const C="67h-14",CORE=["./","index.html","assets/style.css","assets/app.js","assets/cloud.js","assets/flow.js","data/quotes.json","data/cell.json","assets/cell.js","data/cloud.json","assets/vendor/marked.min.js","assets/vendor/purify.min.js","assets/vendor/fsrs.js","assets/search.js","assets/vendor/d3.min.js","assets/vendor/markmap-view.js","data/index.json","data/roots.json","manifest.webmanifest","assets/icon-192.png"];
const fresh=l=>l.map(u=>new Request(u,{cache:"reload"}));
addEventListener("install",e=>e.waitUntil(caches.open(C).then(async c=>{
  await c.addAll(fresh(CORE));const ix=await (await fetch("data/index.json",{cache:"reload"})).json();
  for(const s of ix.subjects)for(const h of s.chapters)if(h.ready&&!h.nat){const d="data/"+s.id+"/";await c.addAll(fresh([...(h.notes===false?[]:[d+h.id+".notes.txt"]),d+h.id+".questions.json",...(h.flow?[d+h.id+".flow.json"]:[]),...(h.figures||[]).map(f=>d+f+".figure.json"),...(h.figures||[]).map(f=>d+f+".svg")]))}
}).then(()=>skipWaiting())));
addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("67h-")&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener("fetch",e=>{
  if(e.request.method!=="GET"||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request,{cache:"no-cache"}).then(r=>{if(r.ok){const x=r.clone();caches.open(C).then(c=>c.put(e.request,x))}return r}).catch(async()=>await caches.match(e.request,{ignoreSearch:true})||Response.error()));
});
