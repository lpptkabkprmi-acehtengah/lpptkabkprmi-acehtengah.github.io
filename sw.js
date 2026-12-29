// Menyimpan tampilan di HP supaya cepat terbuka saat sinyal lemah. Data TPA tidak disimpan di sini.
// VERSI diisi otomatis oleh alat/versi-web.mjs. Jangan diubah sendiri.
const VERSI = '0712a99e4a33';
const BERKAS = ['./', 'gaya.css', 'konfigurasi.js', 'wilayah.js', 'ikon.js', 'aplikasi.js', 'huruf.woff2', 'huruf-arab.woff2', 'manifest.webmanifest', 'gambar/ikon-192.png', 'gambar/logo-bkprmi.webp', 'gambar/logo-lpptka.webp'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) {
    return c.addAll(BERKAS.map(function (b) { return new Request(b, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) {
    return Promise.all(k.filter(function (n) { return n !== VERSI; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (ada) { return ada || fetch(e.request); }));
});
