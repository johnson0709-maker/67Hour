/* 搬家後停用舊的離線快取 */
addEventListener("install",()=>skipWaiting());
addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("67h-")).map(x=>caches.delete(x)))).then(()=>registration.unregister()).then(()=>clients.matchAll()).then(c=>c.forEach(x=>x.navigate(x.url)))));
