self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET' && new URL(e.request.url).origin===location.origin)
 e.respondWith(fetch(e.request).catch(()=>new Response('Gaming Club • Reconnect to play',{headers:{'Content-Type':'text/plain'}})))
})
