// Coronel CRM · service worker: guarda a app para abrir depressa; os dados vêm sempre do Supabase.
const CACHE = "coronel-crm-v130";
const SHELL = ["./", "index.html", "config.js", "maquinas.js?v=120", "qrcode-gen.js", "vendas.js?v=92", "loja.js?v=113", "extrato.js", "pagar.js?v=122", "video.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // Supabase e CDN passam direto
  e.respondWith(
    fetch(e.request,{cache:"no-cache"}).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match("index.html")))
  );
});
