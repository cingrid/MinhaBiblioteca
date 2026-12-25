// Minha Biblioteca — abre a tela mesmo sem internet. Rede primeiro; sem rede, usa a cópia guardada.
// Os dados (/api/) nunca entram neste cache.
const VERSAO = "biblioteca-v1";
const ARQUIVOS = ["/", "/app.js", "/app.css", "/pers.json", "/manifest.webmanifest", "/icons/favicon.svg", "/icons/icon-192.png", "/icons/apple-touch-icon.png", "/fonts/titulo.woff2", "/fonts/instrument-sans.woff2"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  const chave = e.request.mode === "navigate" ? "/" : url.pathname;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && r.type === "basic") { const c = r.clone(); caches.open(VERSAO).then((k) => k.put(chave, c)); }
    return r;
  }).catch(() => caches.match(chave).then((r) => r || Response.error())));
});
