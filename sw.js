// Menyimpan tampilan di HP supaya cepat terbuka saat sinyal lemah. Data TPA tidak disimpan di sini.
// VERSI diisi otomatis oleh alat/versi-web.mjs. Jangan diubah sendiri.
const VERSI = '601d5106735b';
const BERKAS = ['./', 'gaya.css', 'konfigurasi.js', 'wilayah.js', 'ikon.js', 'aplikasi.js', 'huruf.woff2', 'huruf-arab.woff2', 'manifest.webmanifest', 'panduan.html', 'quran/daftar.json', 'quran/huruf.woff2', 'gambar/ikon-192.png', 'gambar/logo-bkprmi.webp', 'gambar/logo-lpptka.webp', 'gambar/seni/arsip.svg', 'gambar/seni/bulan.svg', 'gambar/seni/jam.svg', 'gambar/seni/kegiatan.svg', 'gambar/seni/kamera.svg', 'gambar/seni/kitab.svg', 'gambar/seni/kompas.svg', 'gambar/seni/laporan.svg', 'gambar/seni/masjid-kecil.svg', 'gambar/seni/masjid.svg', 'gambar/seni/pena.svg', 'gambar/seni/perisai.svg', 'gambar/seni/rekal.svg', 'gambar/seni/santri.svg', 'gambar/seni/tambah.svg', 'gambar/seni/unduhan.svg', 'gambar/seni/usulan.svg', 'gambar/seni/ustadz.svg'];

// Surah yang pernah dibuka disimpan terpisah, supaya tidak hilang saat versi berganti.
const SIMPANAN = 'bacaan-1';

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) {
    return c.addAll(BERKAS.map(function (b) { return new Request(b, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) {
    return Promise.all(k.filter(function (n) { return n !== VERSI && n !== SIMPANAN; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (ada) {
    if (ada) return ada;
    return fetch(e.request).then(function (r) {
      if (r.ok && /\/quran\/\d+\.json$/.test(new URL(e.request.url).pathname)) {
        const salinan = r.clone();
        e.waitUntil(caches.open(SIMPANAN).then(function (c) { return c.put(e.request, salinan); }));
      }
      return r;
    });
  }));
});
