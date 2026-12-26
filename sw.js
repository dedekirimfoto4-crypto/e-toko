/* sw.js — service worker E-TOKO (gas-pwa-github + gas-scale-turbo2 §4.7)
 * Aset statis: cache dulu + segarkan di latar. Navigasi: jaringan dulu, cadangan offline.
 * API Google Apps Script TIDAK PERNAH di-cache. Naikkan VERSI setiap rilis. */
const VERSI = 'etoko-1.0.0';
const ASET = [
  './', './index.html', './admin.html', './manifest.json', './manifest-admin.json',
  './css/dasar.css?v=1.0.0', './css/toko.css?v=1.0.0', './css/admin.css?v=1.0.0', './css/panggung.css?v=1.0.0',
  './js/config.js?v=1.0.0', './js/ikon.js?v=1.0.0', './js/inti.js?v=1.0.0', './js/toko.js?v=1.0.0', './js/admin.js?v=1.0.0',
  './js/isi-panggung.js?v=1.0.0', './js/panggung.js?v=1.0.0',
  './img/ikon/ikon-192.png', './img/ikon/ikon-512.png', './img/ikon/favicon.svg'
];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSI).then(c => Promise.all(ASET.map(a => c.add(a).catch(() => { })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSI).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;                                                   // POST ke API: langsung ke jaringan
  if (/script\.google(usercontent)?\.com$/.test(u.hostname)) return;               // API GAS tidak pernah di-cache
  if (u.origin !== location.origin && !/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return;
  if (r.mode === 'navigate') { e.respondWith(fetch(r).then(res => { const s = res.clone(); caches.open(VERSI).then(c => c.put(r, s)); return res; }).catch(() => caches.match(r).then(m => m || caches.match('./index.html')))); return; }
  e.respondWith(caches.match(r).then(m => { const jaringan = fetch(r).then(res => { if (res.ok || res.type === 'opaque') { const s = res.clone(); caches.open(VERSI).then(c => c.put(r, s)); } return res; }).catch(() => m); return m || jaringan; }));
});
