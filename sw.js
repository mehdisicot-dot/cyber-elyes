/* Cyber Elyes : fonctionnement hors ligne.
   Code de l'application : servi depuis le cache, mis à jour en arrière-plan.
   Contenus : réseau d'abord (pour recevoir les nouveaux modules), cache si hors ligne. */
const VERSION = 'cyber-elyes-1.0.0';
const NOYAU = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'js/noyau.js', 'js/moteur.js', 'js/eleve.js', 'js/parent.js', 'js/app.js', 'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(NOYAU)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/contenus/')) {
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copie = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copie)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((m) => {
    const reseau = fetch(e.request).then((r) => { if (r.ok) { const copie = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copie)); } return r; }).catch(() => m);
    return m || reseau;
  }));
});
