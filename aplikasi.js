(function () {
'use strict';
const el = function (id) { return document.getElementById(id); };

// Sebagian browser memblokir penyimpanan. Aplikasi tetap jalan, hanya perlu link atau kode lagi.
function gudang(tempat, nama) {
  return {
    ambil: function () { try { return window[tempat].getItem(nama) || ''; } catch (e) { return ''; } },
    pasang: function (v) { try { v ? window[tempat].setItem(nama, v) : window[tempat].removeItem(nama); } catch (e) {} },
  };
}
const simpananLink = gudang('localStorage', 'link');
const simpananData = gudang('localStorage', 'data');
const simpananDaftar = gudang('localStorage', 'daftar');
const simpananAkun = gudang('localStorage', 'akun');
const simpananKec = gudang('localStorage', 'kecamatan');
const simpananDataKec = gudang('localStorage', 'data-kecamatan');
function uraikan(teks) { try { return JSON.parse(teks); } catch (e) { return null; } }

/**
 * Kunci link pribadi ada di belakang tanda #, jadi tidak pernah terkirim ke GitHub.
 * Kunci diingat di HP supaya aplikasi bisa dibuka lagi dari ikonnya.
 */
function bacaLink() {
  const dari = /^#k=(.*)$/.exec(location.hash);
  if (!dari) return simpananLink.ambil();
  const kunci = dari[1] || 'rusak';
  simpananLink.pasang(kunci);
  if (simpananLink.ambil() === kunci) history.replaceState(null, '', location.pathname);
  return kunci;
}
/** HP admin kecamatan yang diingat: {kunci}. Link operator (#k=) yang baru ditekan didahulukan. */
function bacaKecamatan() {
  const k = /^#k=/.test(location.hash) ? null : uraikan(simpananKec.ambil());
  return k && k.kunci ? { kunci: k.kunci } : null;
}
// kec: hanya terisi bila yang masuk admin kecamatan. Tambahannya: data, segar, asal.
let kec = bacaKecamatan();
let kunciLink = kec ? '' : bacaLink();
window.addEventListener('hashchange', function () { if (/^#(k=|admin$)/.test(location.hash)) location.reload(); });
const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const JENIS = [['TKA', 'TKA', 'Usia 4 sampai 7 tahun'], ['TPA', 'TPA', 'Usia 8 sampai 12 tahun'], ['TQA', 'TQA', 'Usia 13 sampai 15 tahun']];
const JK = [['PA', 'Laki-laki'], ['PI', 'Perempuan']];
const SALAH = [
  ['TUTUP', 'Tempat mengaji ini sudah tutup'], ['KECAMATAN', 'Kecamatannya salah', 'Mohon tuliskan kecamatan yang benar'],
  ['NO_UNIT', 'Nomor unitnya salah', 'Mohon tuliskan nomor unit yang benar'],
  ['GANDA', 'Tercatat dua kali', 'Mohon tuliskan nama tempat mengaji yang sama'], ['LAIN', 'Kesalahan lain', 'Mohon jelaskan kesalahannya'],
];
/** Urutan pertanyaan. "cek" dipakai bila data sudah ada, "tanya" bila kosong atau diperbaiki. */
const LANGKAH = [
  { k: 'nama', ikon: 'rumah', label: 'Nama', cek: 'Apakah nama tempat mengaji ini sudah benar?', tanya: 'Apakah nama tempat mengaji Ustadz/ah?', maks: 100 },
  { k: 'kampung', ikon: 'peta', label: 'Kampung', cek: 'Apakah kampungnya sudah benar?', tanya: 'Di kampung manakah tempat mengaji Ustadz/ah berada?' },
  { k: 'tempat', ikon: 'kubah', label: 'Tempat', cek: 'Apakah tempatnya sudah benar?', tanya: 'Di manakah kegiatan mengaji dilaksanakan?', bantu: 'Contoh: Masjid Al Fitrah, Menasah, atau rumah Tgk. Ahmad.', maks: 150 },
  { k: 'kepala_unit', ikon: 'orang', label: 'Kepala unit', cek: 'Apakah nama kepala unitnya sudah benar?', tanya: 'Siapakah nama kepala unitnya?', bantu: 'Kepala unit adalah pemimpin tempat mengaji ini.', maks: 100 },
  { k: 'hari', ikon: 'kalender', label: 'Hari belajar', cek: 'Apakah hari belajarnya sudah benar?', tanya: 'Hari apa sajakah santri belajar?', bantu: 'Tekan semua hari yang ada pengajian.' },
  { k: 'pukul', ikon: 'jam', label: 'Jam belajar', cek: 'Apakah jam belajarnya sudah benar?', tanya: 'Pukul berapakah santri belajar?' },
  { k: 'jenis', ikon: 'topi', label: 'Tingkat santri', cek: 'Apakah tingkat santrinya sudah benar?', tanya: 'Tingkat santri apa sajakah yang diajarkan?', bantu: 'Boleh memilih lebih dari satu.' },
  { k: 'santri', ikon: 'santri', label: 'Jumlah santri', cek: 'Apakah jumlah santrinya sudah benar?', tanya: 'Berapakah jumlah santri saat ini?', bantu: 'Tulis 0 bila tidak ada.' },
  { k: 'ustadz', ikon: 'banyak', label: 'Ustadz/ah' },
  { k: 'foto', ikon: 'kamera', label: 'Foto pembelajaran', opsional: true },
];
const KE_USTADZ = LANGKAH.findIndex(function (L) { return L.k === 'ustadz'; });
const WAJIB = LANGKAH.filter(function (L) { return !L.opsional; });

let token = '', daftar = [], unit = [], idUnit = '', sibuk = false, posisi = {};

// ---------- Hubungan ke server ----------
/** Satu permintaan ke Apps Script. text/plain dipakai supaya browser tidak mengirim permintaan izin tambahan. */
/** Google kadang menggantung satu permintaan. Yang hanya membaca atau masuk lebih cepat dicoba ulang daripada ditunggu. */
const CEPAT = /^(daftarTpa|siapkanMasuk|masukLink|masukKecamatan|masukNomor|masukAdmin|dataKecamatan)$/;
function kirimPermintaan(fungsi, isi, nomor, ke) {
  const batas = new AbortController();
  const waktu = setTimeout(function () { batas.abort(); }, /^(simpanFoto|simpanFotoMasjid|simpanFotoKegiatan|siapkanLaporan|unduhLaporan|siapkanUsulan|unduhUsulan|siapkanRiwayat|unduhRiwayat|siapkanMasjid|unduhMasjid|siapkanUnduhanData|ambilFotoData|buatSalinanSekarang|siapkanPenyesuaian|salinanPenyesuaian|terapkanPenyesuaian)$/.test(fungsi) ? 120000 : CEPAT.test(fungsi) && ke < 3 ? 15000 : 35000);
  return fetch(ALAMAT_API, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(nomor ? { fungsi: fungsi, isi: isi, nomor: nomor } : { fungsi: fungsi, isi: isi }),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: batas.signal,
  }).then(function (r) { return r.json(); }).then(function (r) {
    if (!r || typeof r.ok !== 'boolean') throw new Error('Jawaban tidak dikenal');
    return r;
  }).finally(function () { clearTimeout(waktu); });
}

/**
 * Memanggil server. Bila sibuk, dicoba ulang otomatis. Bila koneksi putus, hanya yang aman
 * diulang yang dicoba lagi. Bila sesi habis dan HP ini diingat, masuk lagi tanpa bertanya.
 * Isi pertama selalu token, kecuali untuk fungsi masuk.
 * nomor: tanda acak untuk perintah yang tidak boleh terjadi dua kali. Server mengenalinya, jadi ikut aman diulang.
 */
function panggil(fungsi, isi, amanDiulang, nomor) {
  let ke = 0, sudahMasukLagi = false;
  return new Promise(function (selesai, gagal) {
    (function coba() {
      ke++;
      const ulang = function (galat) {
        if (ke >= 4) return gagal(galat);
        // Yang pertama cepat, karena biasanya hanya tersendat sesaat.
        setTimeout(coba, [500, 2500, 5000][ke - 1] + Math.random() * 1000);
      };
      kirimPermintaan(fungsi, isi, nomor, ke).then(function (r) {
        if (r.ok) return selesai(r.data);
        if (r.jenis === 'SIBUK' || (r.jenis === 'SISTEM' && ke === 1 && (amanDiulang || nomor))) return ulang(r);
        if (r.jenis === 'SESI' && (kunciLink || (kec && !kec.lihat)) && !sudahMasukLagi) {
          sudahMasukLagi = true;
          return masukUlang().then(function (d) {
            token = isi[0] = d.token;
            coba();
          }).catch(gagal);
        }
        gagal(r);
      }, function () {
        const galat = { jenis: 'JARINGAN', pesan: sebabPutus() + ' Coba lagi.' };
        amanDiulang || nomor ? ulang(galat) : gagal(galat);
      });
    })();
  });
}

/** HP tidak tersambung berbeda dengan server yang lambat, jadi pesannya dibedakan. */
function sebabPutus() { return navigator.onLine === false ? 'HP sedang tidak tersambung internet.' : 'Server sedang lambat menjawab.'; }
function nomorAcak() { return Array.from(crypto.getRandomValues(new Uint8Array(16)), function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }

function masukUlang() {
  return kec ? panggil('masukKecamatan', [kec.kunci], true) : panggil('masukLink', [kunciLink], true);
}

/** Menjalankan satu aksi: tombol dimatikan selama menunggu, lalu galat ditampilkan. */
function aksi(tbl, kerja) {
  if (sibuk) return;
  sibuk = true;
  const isi = Array.from(tbl.childNodes);
  tbl.disabled = true;
  // Tombol yang hanya berupa gambar tidak muat tulisan.
  tbl.replaceChildren(buat('span', 'loading loading-spinner'), tbl.classList.contains('buang') ? '' : 'Mohon tunggu…');
  pesan('');
  kerja().catch(function (g) {
    if (!aksesHilang(g)) pesan(g.pesan || 'Ada gangguan. Coba lagi.', true);
  }).then(function () {
    sibuk = false;
    tbl.disabled = false;
    tbl.replaceChildren.apply(tbl, isi);
  });
}
function aksesHilang(g) {
  if (g.jenis !== 'SESI' && g.jenis !== 'LINK') return false;
  if (kec && kec.lihat) { selesaiLihat(); return true; }
  const operator = !kec;
  keMasuk();
  // Operator tidak perlu memilih peran lagi.
  if (operator) {
    gerbang = 'operator';
    history.pushState({ layar: 'operator' }, '');
    keFormMasuk();
  }
  pesan(g.pesan, true);
  return true;
}

// Jawaban disimpan di latar, supaya operator tidak menunggu di setiap pertanyaan.
// Bentuknya: { id_tpa: { profil: {...}, periksa: { id_ustadz: {...} } } }
let tertunda = {}, sedangDikirim = {}, mengirim = null;
// siap: selesai setelah percobaan masuk lewat link. perubahan: naik setiap kali operator mengubah data.
// Nama operator dari server. null: belum diketahui, kosong: belum diisi.
let namaOperator = null, namaDitanya = false;
let siap = Promise.resolve(), perubahan = 0, dataSegar = null;
function tunda(bagian, isi) {
  if (kec && kec.lihat) return;
  perubahan++;
  const t = tertunda[idUnit] = tertunda[idUnit] || { profil: {}, periksa: {} };
  Object.assign(t[bagian], isi);
  if (kec) kec.segar = 0;
  if (kini() && kini().laporan) kini().laporan.berubah = true;
  ingatData();
  kirimLatar();
}
/** Server menolak isinya (bukan gangguan sinyal), misalnya kampungnya di luar kecamatan atau unitnya sudah nonaktif. */
function ditolak(g) { return g.jenis === 'ISIAN' || g.jenis === 'DITOLAK'; }
function kirim() {
  if (mengirim) return mengirim;
  const id = Object.keys(tertunda)[0];
  if (!id) return siap;
  const t = tertunda[id];
  delete tertunda[id];
  sedangDikirim[id] = t;
  const periksa = Object.keys(t.periksa).map(function (k) { return t.periksa[k]; });
  mengirim = siap.then(function () { return Object.keys(t.profil).length ? panggil('simpanProfil', [token, id, t.profil], true) : true; })
    .then(function () { return periksa.length ? panggil('simpanPemeriksaan', [token, id, periksa], true) : true; })
    .then(function () {
      mengirim = null;
      sedangDikirim = {};
      ingatData();
      return kirim();
    }, function (g) {
      mengirim = null;
      sedangDikirim = {};
      // Jawaban yang ditolak server tidak akan pernah diterima, jadi tidak dikirim terus-menerus.
      if (!ditolak(g)) tertunda[id] = satukan(t, tertunda[id]);
      ingatData();
      throw g;
    });
  return mengirim;
}
function satukan(lama, baru) {
  baru = baru || { profil: {}, periksa: {} };
  return { profil: Object.assign({}, lama.profil, baru.profil), periksa: Object.assign({}, lama.periksa, baru.periksa) };
}
/**
 * Mengingat data terakhir di HP pemegang link, supaya aplikasi langsung tampil saat dibuka lagi.
 * Jawaban yang belum terkirim ikut disimpan, jadi tidak hilang walau aplikasi ditutup.
 */
function ingatData() {
  if (kec && kec.lihat) return;
  if (!kec && (!kunciLink || !unit.length)) return;
  const antre = Object.assign({}, tertunda);
  Object.keys(sedangDikirim).forEach(function (id) { antre[id] = satukan(sedangDikirim[id], tertunda[id]); });
  if (!kec) return simpananData.pasang(JSON.stringify({ kunci: kunciLink, unit: unit, antre: antre, operator: namaOperator }));
  if (kec.data) simpananDataKec.pasang(JSON.stringify({ kunci: kec.kunci, data: kec.data, antre: antre }));
}
function kirimLatar() {
  kirim().then(function () { if (!el('pesan-ulang').hidden) pesan(''); }).catch(function (g) {
    if (!aksesHilang(g)) pesan('Jawaban belum tersimpan. ' + g.pesan + (ditolak(g) ? ' Mohon diisi lagi.' : ''), true, !ditolak(g));
  });
}
const LANGSUNG = /^(hapusPeriksa|simpanNamaOperator|benarkanPendaftar|gantiNomorUnit|linkUnit|putuskanUsulan|putuskanKoreksi|gantiAdmin|tambahAdminKabupaten|ambilFoto|simpanFoto|hapusFoto|ambilFotoMasjid|simpanFotoMasjid|hapusFotoMasjid|simpanMasjid|kosongkanMasjid|simpanKegiatan|hapusKegiatan|simpanFotoKegiatan|hapusFotoKegiatan|ambilFotoKegiatan)$/;
/** Untuk aksi yang mengembalikan data baru: kirim dulu jawaban yang tertunda supaya tidak tertimpa. */
function kirimLalu(fungsi, isi, sekaliSaja) {
  perubahan++;
  if (kec) kec.segar = 0;
  // Yang tidak bergantung pada jawaban tertunda langsung dikirim, supaya tidak ikut gagal karena jawaban lama yang ditolak.
  const dulu = LANGSUNG.test(fungsi) ? siap : kec ? kirim().catch(function (g) { if (!ditolak(g)) throw g; }) : kirim();
  return dulu.then(function () { return panggil(fungsi, [token].concat(isi), !sekaliSaja, sekaliSaja && fungsi !== 'ubahAkunUtama' ? nomorAcak() : ''); });
}
el('pesan').addEventListener('click', function () { if (el('pesan-ulang').hidden) pesan(''); });
el('pesan-ulang').addEventListener('click', function () { pesan('Menyimpan…', false, true); kirimLatar(); });

// ---------- Alat tampilan ----------
let hilang = 0;
function pesan(teks, salah, ulang) {
  clearTimeout(hilang);
  // Kabar baik hilang sendiri. Kesalahan tetap tampil sampai ditutup atau diperbaiki.
  if (teks && !salah && !ulang) hilang = setTimeout(function () { if (!sibuk) pesan(''); }, 7000);
  el('pesan').querySelector('span').textContent = teks;
  el('pesan-ikon').replaceChildren(gambarSvg(salah ? 'awas' : 'centang'));
  el('pesan').hidden = !teks;
  el('pesan').className = salah ? 'salah' : '';
  el('pesan-ulang').hidden = !ulang;
}
function salahIsi(teks) { pesan(teks, true); return null; }
function buat(tag, kelas, teks) {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks !== undefined) e.textContent = teks;
  return e;
}
function gabung(induk, anak) { anak.forEach(function (a) { if (a) induk.append(a); }); return induk; }
/** Ikon dari ikon.js. Isinya tetap, bukan data pengguna. */
function gambarSvg(nama, kelas) {
  const t = document.createElement('template');
  t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (IKON[nama] || '') + '</svg>';
  const s = t.content.firstChild;
  if (kelas) s.setAttribute('class', kelas);
  return s;
}
function ikon(nama) { return gabung(buat('div', 'ikon'), [gambarSvg(nama)]); }
/** Kotak ikon kecil berwarna. */
const WARNA = { centang: 'kuning', banyak: 'kuning', laporan: 'biru', salinan: 'biru', gedung: 'biru', pejabat: 'ungu', perisai: 'ungu', kubah: 'merah', nonaktif: 'merah', awas: 'merah', keluar: 'kuning' };
function tanda(nama) { return gabung(buat('span', 'tanda ' + (WARNA[nama] || '')), [gambarSvg(nama)]); }
/** Huruf depan sebagai pengganti foto. */
function huruf(nama) {
  const n = (nama || '').replace(/^(TPA|TKA|TQA|TPQ)\b\W*/i, '') || '?';
  return buat('span', 'tanda huruf ' + ['', 'kuning', 'biru', 'ungu'][(n.charCodeAt(0) + n.length) % 4], n.charAt(0).toUpperCase());
}
/** Lingkar persen (daisyUI radial-progress). */
function cincin(bagian, semua) {
  const n = semua ? Math.floor(bagian / semua * 100) : 0, c = gabung(buat('span', 'radial-progress'), [buat('b', '', n + '%')]);
  c.style.setProperty('--value', n);
  c.setAttribute('aria-hidden', 'true');
  return c;
}
/** Kelas daisyUI untuk tombol. Baris daftar dan tombol mata punya bentuk sendiri. */
const GAYA_TOMBOL = { utama: 'btn btn-primary utama', ringan: 'btn btn-ghost ringan', bahaya: 'btn btn-outline btn-error bahaya', '': 'btn btn-outline' };
function tombol(teks, kelas, klik, keterangan) {
  const b = buat('button', GAYA_TOMBOL[kelas || ''] || kelas, teks);
  b.type = klik ? 'button' : 'submit';
  if (keterangan) b.setAttribute('aria-label', teks + ' ' + keterangan);
  if (klik) b.addEventListener('click', function (ev) { if (!sibuk) klik(ev); });
  return b;
}
/** Menambah ikon di depan tulisan tombol. */
function berikon(b, nama) { if (b) b.prepend(gambarSvg(nama)); return b; }
/**
 * Pertanyaan sebelum tindakan penting. lanjut() hanya dijalankan bila orangnya menyetujui.
 * Bila teks kosong, tidak perlu bertanya dan langsung lanjut.
 */
function yakin(teks, ya, lanjut, bahaya) {
  if (!teks) return lanjut();
  const p = teks.indexOf('? ');
  const d = jendela('yakin', bahaya ? 'awas' : 'centang', p < 0 ? teks : teks.slice(0, p + 1), [p > 0 && buat('p', '', teks.slice(p + 2))],
    [tombol(ya, 'utama', function () { d.close(); lanjut(); }), tombol('Tidak jadi', 'ringan', function () { d.close(); })]);
  d.querySelector('.utama').classList.add('ya');
  if (bahaya) d.querySelector('.ya').classList.replace('btn-primary', 'btn-error');
}
/** Jendela kecil di atas layar. Mengembalikan elemen dialog yang sudah terbuka. */
function jendela(kelas, namaIkon, judul, isi, tombolnya) {
  const d = buat('dialog', 'modal modal-bottom sm:modal-middle jendela ' + kelas), h = buat('h2', '', judul);
  h.id = 'judul-jendela';
  d.setAttribute('aria-labelledby', h.id);
  gabung(d, [gabung(buat('div', 'modal-box'), [tanda(namaIkon), h].concat(isi, gabung(buat('div', 'tombolnya'), tombolnya)))]);
  d.addEventListener('close', function () { d.remove(); });
  d.addEventListener('click', function (ev) { if (ev.target === d) d.close(); });
  document.body.append(d);
  d.showModal();
  return d;
}
function kartu(nilai, ket) {
  return gabung(buat('div', 'kartu'), [buat('p', 'nilai', nilai), ket && buat('p', 'bantuan', ket)]);
}
/** Kolom pencarian dengan kaca pembesar. */
function isianCari(label, nilai) {
  const l = isianTeks(label, nilai, 40);
  l.classList.add('kotak-cari');
  l.append(gambarSvg('cari'));
  return l;
}
function isiPilihan(select, kosong, pilihan) {
  select.replaceChildren(new Option(kosong, ''));
  pilihan.forEach(function (p) { select.append(new Option(p[1], p[0])); });
}
/** Tombol pilihan besar. pilihan = [[nilai, teks, keterangan]] */
function kelompok(jenis, nama, pilihan, terpilih, satuKolom) {
  const w = buat('div', satuKolom ? 'pilihan satu' : 'pilihan');
  w.setAttribute('role', 'group');
  pilihan.forEach(function (p) {
    const label = buat('label'), input = buat('input'), isi = buat('span', '', p[1]);
    input.type = jenis;
    input.name = nama;
    input.value = p[0];
    input.checked = terpilih.indexOf(p[0]) >= 0;
    if (p[2]) isi.append(buat('small', '', p[2]));
    w.append(gabung(label, [input, isi]));
  });
  w.nilai = function () { return Array.from(w.querySelectorAll('input:checked')).map(function (i) { return i.value; }); };
  return w;
}
function isianTeks(label, nilai, maks) {
  const l = buat('label', '', label), i = buat('input', 'input');
  i.value = nilai || '';
  i.maxLength = maks;
  i.autocomplete = 'off';
  l.append(i);
  l.nilai = function () { return i.value.replace(/\s+/g, ' ').trim(); };
  return l;
}
/** Arah gerak mengikuti perpindahan: maju dari kanan, mundur dari kiri. Gambar ulang di tempat tidak bergerak. */
let arah = '';
function gerak() { return arah ? ' geser ' + arah : ''; }
/** Memasang satu layar: isi di atas, tombol menempel di bawah. */
function pasang(isi, tombolBawah, saatKirim) {
  const f = buat('form', 'layar' + gerak());
  f.noValidate = true;
  gabung(f, isi).append(gabung(buat('div', 'aksi'), tombolBawah));
  f.addEventListener('submit', function (ev) { ev.preventDefault(); if (saatKirim && !sibuk) saatKirim(); });
  el('layar-isi').replaceChildren(f);
  return f;
}

function kini() { return unit.find(function (u) { return u.id === idUnit; }); }
function namaUnit(u) {
  const nama = u.nama || 'Nama belum tertulis';
  if (kec) return u.cabang ? nama + ' (cabang)' : nama;
  return u.cabang ? nama + ' ' + (unit.filter(function (x) { return x.cabang; }).indexOf(u) + 1) : nama;
}
/** Nama orang tanpa sebutan di depannya, misalnya "Ustadz/ah Ahmad" menjadi "Ahmad". */
function namaSaja(nama) { return (nama || '').replace(/^\s*(?:(?:ustadz?|ust)\.?\s*\/\s*(?:ustadzah|ah)|ustadzah|ustazah|ustadz|ustaz|ustad|ustzh?\.?|ust\.)\s+/i, ''); }
// Collator jauh lebih cepat daripada localeCompare untuk ribuan nama.
const urut = new Intl.Collator('id').compare;
function urutNama(a, b) { return urut(a.nama, b.nama); }
function aktif(u) {
  return u.ustadz.filter(function (x) { return x.aktif; }).sort(urutNama);
}
function belum(x) { return x.belumDicek || x.ragu; }

// ---------- Perpindahan layar. Tombol kembali di HP ikut berfungsi. ----------
function pergi(ke, ganti, dari) {
  arah = dari || 'maju';
  history[ganti ? 'replaceState' : 'pushState'](ke, '');
  gambar(ke);
}
function gambar(ke) {
  if (dataSegar && !perubahan) terima(dataSegar);
  dataSegar = null;
  // Riwayat browser bisa berisi layar dari peran lain atau unit yang sudah tidak ada.
  if (kec ? /^(beranda|akun|masuk|nama)$/.test(ke.layar) : /^k-/.test(ke.layar)) ke = awal();
  if (ke.layar === 'masjid' && !adaMasjid()) ke = awal();
  if (kec && (kab() ? ke.layar === 'k-usul' : LAYAR_KAB.test(ke.layar))) ke = awal();
  if (!kec && ke.layar === 'laporan' && !unit.some(function (u) { return u.laporan; })) ke = awal();
  if (kec && ke.unit) {
    const u = unitKec(ke.unit);
    if (u) unit = [u]; else ke = awal();
  }
  posisi = ke;
  if (el('pesan-ulang').hidden) pesan('');
  if (ke.unit) idUnit = ke.unit;
  const maju = ke.layar === 'langkah' && !ke.ubah;
  el('bar-maju').hidden = !maju;
  el('bar-maju').max = LANGKAH.length;
  el('bar-maju').value = (ke.i || 0) + 1;
  el('bar-judul').textContent = maju ? 'Pertanyaan ' + (ke.i + 1) + ' dari ' + LANGKAH.length : kab() ? 'Admin kabupaten' : kec ? wilayahAdmin(kec.data.kecamatan) : '';
  el('bar-kembali').hidden = !mundur(ke);
  ({ beranda: gambarBeranda, langkah: gambarLangkah, ringkas: gambarRingkas, lapor: gambarLapor, akun: gambarAkun, nama: gambarNama, 'k-nama': gambarNama, laporan: gambarLaporan, quran: gambarQuran, alasan: gambarAlasan, masjid: gambarMasjid, kegiatan: gambarKegiatan, 'kegiatan-lihat': gambarKegiatanLihat, 'kegiatan-isi': gambarKegiatanIsi, 'k-masjid': kecMasjid,
    'k-awal': kecAwal, 'k-daftar': kecDaftar, 'k-unit': kecUnit, 'k-periksa': kecPeriksa, 'k-riwayat': kecRiwayat,
    'k-nomor': kecNomor, 'k-link': kecLink, 'k-laporan': kabLaporan, 'k-ubah': kabUbah, 'k-gabung': kabGabung, 'k-setuju': kabSetuju, 'k-usulan': kabUsulan, 'k-usulan-unit': kabUsulanUnit, 'k-setuju-unit': kabSetujuUnit, 'k-unduhan': kabUnduhan, 'k-honor': kabHonor, 'k-rekap': kabRekap,
    'k-admin': kabAdmin, 'k-isi-admin': kabIsiAdmin, 'k-pejabat': kabPejabat, 'k-tambah': kabTambah, 'k-kabupaten': kabKabupaten, 'k-isi-kab': kabIsiKab, 'k-akun': kabAkun, 'k-usul': kecUsul, 'k-nonaktif': kabNonaktif, 'k-salinan': kabSalinan })[ke.layar](ke);
  arah = '';
  tampil('layar-isi');
  if (ke.y) window.scrollTo(0, ke.y);
  ingatData();
}
function tampil(id) {
  Array.from(document.querySelectorAll('dialog[open]')).forEach(function (d) { d.close(); });
  ['layar-memuat', 'layar-peran', 'layar-masuk', 'layar-isi'].forEach(function (x) { el(x).hidden = x !== id; });
  const isi = id === 'layar-isi', tab = isi ? menuAktif(posisi) : '';
  el('atas').hidden = id === 'layar-memuat' || id === 'layar-peran' || (isi && !tab);
  el('nav').hidden = !tab;
  el('lihat').hidden = !kec || !kec.lihat;
  el('bar').hidden = !isi || !!tab;
  if (!isi || tab) el('bar-maju').hidden = true;
  el('aplikasi').className = 'aplikasi' + (tab ? ' bertab' : '') + (id === 'layar-masuk' ? ' gerbang' : '') +
    (isi && /^(ringkas|k-awal|k-daftar|k-periksa|k-riwayat|k-admin|k-kabupaten|k-nonaktif|k-masjid|k-laporan|k-usulan|k-usulan-unit|k-rekap|kegiatan)$/.test(posisi.layar) ? ' lebar' : '') + (isi && /^(beranda|k-awal)$/.test(posisi.layar) ? ' depan lebar' : '');
  if (tab) {
    gambarNav(tab);
    isiKop(/^(beranda|k-awal)$/.test(posisi.layar));
  }
  window.scrollTo(0, 0);
}

// ---------- Navigasi atas ----------
/** [kunci, ikon, teks, jumlah yang menunggu]. Tidak tampil saat menjawab pertanyaan. */
function menu() {
  if (kec) {
    const c = perluDiperiksa();
    const m = [['k-awal', 'rumah', 'Beranda'], ['k-periksa', 'centang', 'Periksa', c.pendaftar.length + c.usulan.length + c.koreksi.length + c.unit.length + c.santri.length],
      ['k-daftar', 'kubah', 'Tempat'], ['k-riwayat', 'riwayat', 'Riwayat']];
    if (kab()) m.splice(3, 0, ['k-laporan', 'laporan', 'Laporan']);
    return m;
  }
  const m = [['data', 'rumah', 'Beranda'], ['akun', 'orang', 'Akun']];
  if (unit.some(function (u) { return u.laporan; })) m.splice(1, 0, ['laporan', 'laporan', 'Laporan', unit.filter(belumLapor).length]);
  if (adaMasjid()) m.splice(m.length - 1, 0, ['masjid', 'kubah', 'Masjid']);
  m.splice(m.length - 1, 0, ['quran', 'buku', "Al-Qur'an"]);
  return m;
}
/** Menu yang sedang dibuka, atau kosong bila layar ini memakai tombol Kembali. */
function menuAktif(ke) {
  if (!ke.layar || ke.layar === 'masuk' || (!kec && !unit.length) || mundur(ke)) return '';
  if (kec) return /^k-(awal|periksa|daftar|riwayat|laporan)$/.test(ke.layar) ? ke.layar : '';
  return { beranda: 'data', ringkas: 'data', laporan: 'laporan', masjid: 'masjid', quran: 'quran', akun: 'akun' }[ke.layar] || '';
}
function gambarNav(aktifnya) {
  const nav = el('nav'), m = menu(), tanda = m.map(function (x) { return x[0]; }).join();
  if (nav.dataset.isi !== tanda) {
    nav.replaceChildren.apply(nav, m.map(function (x, i) {
      const b = gabung(tombol('', 'menu', function () {
        const kini = Array.from(nav.children).findIndex(function (y) { return y.hasAttribute('aria-current'); });
        const tuju = x[0] === 'data' ? awal() : { layar: x[0] };
        if (i !== kini || posisi.layar !== tuju.layar) pergi(tuju, false, i > kini ? 'maju' : 'mundur');
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      }), [gambarSvg(x[1]), buat('span', '', x[2]), buat('b', 'jumlah')]);
      b.dataset.menu = x[0];
      return b;
    }).concat(buat('i', 'penanda')));
    nav.dataset.isi = tanda;
    nav.classList.toggle('lima', m.length > 4);
    nav.classList.remove('siap');
  }
  m.forEach(function (x, i) {
    const b = nav.children[i], n = b.lastElementChild;
    x[0] === aktifnya ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    n.textContent = x[3] || '';
    n.hidden = !x[3];
    if (x[3]) n.setAttribute('aria-label', x[3] + ' menunggu');
  });
  letakkanPenanda();
}
/** Garis penanda bergeser ke menu yang dipilih. Pertama kali tampil langsung di tempatnya. */
function letakkanPenanda() {
  const nav = el('nav'), b = nav.querySelector('[aria-current]');
  if (nav.hidden || !b) return;
  nav.lastElementChild.style.width = b.offsetWidth + 'px';
  nav.lastElementChild.style.transform = 'translateX(' + b.offsetLeft + 'px)';
  if (!nav.classList.contains('siap')) requestAnimationFrame(function () { requestAnimationFrame(function () { nav.classList.add('siap'); }); });
}
window.addEventListener('resize', letakkanPenanda);
if (document.fonts) document.fonts.ready.then(letakkanPenanda);
/** Layar sebelumnya untuk tombol Kembali, atau null di beranda. */
function mundur(ke) {
  const depan = kec ? { layar: 'k-unit', unit: idUnit } : { layar: 'beranda' };
  if (ke.layar === 'k-awal') return null;
  if (ke.layar === 'quran') return ke.surah ? { layar: 'quran' } : kec ? awal() : null;
  if (/^k-(nomor|link|ubah|gabung|nama)$/.test(ke.layar)) return depan;
  if (/^k-(admin|kabupaten|pejabat|tambah|nonaktif|salinan|masjid|usul|usulan|unduhan|honor)$/.test(ke.layar)) return { layar: 'k-awal' };
  if (ke.layar === 'k-akun') return { layar: 'k-isi-kab', kunci: ke.kunci };
  if (ke.layar === 'k-isi-kab') return { layar: 'k-kabupaten' };
  if (ke.layar === 'k-isi-admin') return { layar: 'k-admin' };
  if (ke.layar === 'k-rekap') return ke.turun ? { layar: 'k-rekap' } : { layar: 'k-awal' };
  if (ke.layar === 'k-setuju-unit') return { layar: 'k-usulan-unit' };
  if (/^k-(setuju|usulan-unit)$/.test(ke.layar)) return { layar: 'k-usulan' };
  if (ke.layar === 'k-unit') return kec.asal || { layar: 'k-daftar' };
  if (/^k-/.test(ke.layar)) return null;
  if (ke.layar === 'akun') return null;
  if (ke.layar === 'nama') return ke.dari || awal();
  if (ke.layar === 'masjid') return ke.dari || (kec ? depan : null);
  if (ke.layar === 'laporan') return ke.dari || (kec ? depan : null);
  if (ke.layar === 'kegiatan') return kec && ke.unit ? depan : awal();
  if (/^kegiatan-/.test(ke.layar)) return ke.dari || { layar: 'kegiatan', unit: ke.unit };
  if (ke.layar === 'langkah') {
    if (ke.orang) return { layar: 'langkah', unit: idUnit, i: ke.i, ubah: ke.ubah, semua: true, dari: ke.dari };
    if (ke.ubah) return ke.dari || { layar: 'ringkas', unit: idUnit };
    return ke.i ? { layar: 'langkah', unit: idUnit, i: ke.i - 1 } : depan;
  }
  if (ke.layar === 'alasan') return { layar: 'langkah', unit: idUnit, i: LANGKAH.findIndex(function (L) { return L.k === 'santri'; }), ubah: true };
  if (ke.layar === 'lapor') return ke.dari || depan;
  if (kec) return depan;
  return ke.layar === 'ringkas' && !ke.baru ? { layar: 'beranda' } : null;
}
el('bar-kembali').addEventListener('click', function () {
  if (sibuk) return;
  if (posisi.layar === 'masuk') keFormMasuk(); else pergi(mundur(posisi), false, 'mundur');
});
window.addEventListener('popstate', function (e) {
  if (sibuk) return;
  arah = 'mundur';
  if (unit.length || (kec && kec.data)) gambar(e.state && e.state.layar && !/^(masuk|operator|peran)$/.test(e.state.layar) ? e.state : awal());
  else {
    gerbang = e.state && e.state.layar === 'operator' ? 'operator' : 'peran';
    keFormMasuk();
  }
});

function awal() {
  if (kec) return { layar: 'k-awal' };
  return { layar: 'beranda' };
}
function terima(d) {
  unit = d.sort(function (a, b) { return a.cabang - b.cabang; });
  unit.forEach(function (u) {
    const t = tertunda[u.id];
    if (!t) return;
    Object.assign(u, lokal(t.profil, u));
    Object.keys(t.periksa).forEach(function (k) { tandaiLokal(u, t.periksa[k]); });
  });
  if (kec) kec.data.unit = kec.data.unit.map(function (x) { return unit.find(function (u) { return u.id === x.id; }) || x; });
  if (!unit.some(function (u) { return u.id === idUnit; })) idUnit = unit[0].id;
}
function tandaiLokal(u, isi) {
  const x = u.ustadz.find(function (o) { return o.id === isi.id; });
  if (x) Object.assign(x, isi, { belumDicek: false, ragu: false });
}
function gabungDan(d) { return d.length > 1 ? d.slice(0, -1).join(', ') + ' & ' + d[d.length - 1] : d[0]; }
function tingkat(jenis) { return JENIS.map(function (j) { return j[0]; }).filter(function (j) { return (jenis || '').indexOf(j) >= 0; }); }
/** Bentuk teks yang sama dengan yang disimpan server (lihat tulisHari_, tulisPukul_, periksaKampung_). */
function lokal(isian, u) {
  const o = Object.assign({}, isian);
  if (o.hari) o.hari = gabungDan(o.hari);
  if (o.jenis) o.jenis = gabungDan([].concat(o.jenis));
  if (o.jenis || o.santri) {
    const semua = Object.assign({}, u.santri, o.santri);
    o.santri = {};
    tingkat(o.jenis || u.jenis).forEach(function (j) { if (semua[j]) o.santri[j] = semua[j]; });
  }
  if (o.pukul) o.pukul = o.pukul.join(' s/d ').replace(/:/g, '.') + ' Wib';
  if (o.kampung) {
    const kode = o.kampung.kode;
    o.kodeKampung = kode || 'LAIN';
    o.kampung = kode ? kampungResmi(u).find(function (d) { return d[0] === kode; })[1] : o.kampung.lain;
    if (u.masjid && o.kodeKampung !== u.kodeKampung) o.masjid = kode ? masjidDari(kode) : MASJID_KOSONG;
  }
  return o;
}

// ---------- Masuk dengan nomor HP ----------
// gerbang: layar sebelum masuk yang terakhir dibuka, 'peran' atau 'operator'.
let gerbang = 'peran', sudahDisapa = false;
function keFormMasuk() {
  pesan('');
  posisi = { layar: gerbang };
  el('bar-kembali').hidden = true;
  if (gerbang === 'peran') return tampil('layar-peran');
  if (daftar.length) return tampil('layar-masuk');
  tampil('layar-memuat');
  muatDaftar();
}
/** Sapaan beranimasi, hanya sekali setiap aplikasi dibuka. Sentuh layar untuk melewatinya. */
function sapa() {
  gerbang = 'peran';
  const p = el('layar-peran');
  p.classList.toggle('mulai', !sudahDisapa);
  sudahDisapa = true;
  keFormMasuk();
}
el('layar-peran').addEventListener('pointerdown', function () { this.classList.remove('mulai'); });
Array.from(el('layar-peran').querySelectorAll('[data-peran]')).forEach(function (b) {
  b.addEventListener('click', function () {
    el('layar-peran').classList.remove('mulai');
    if (b.dataset.peran !== 'operator') return masukAdmin(b.dataset.peran);
    gerbang = 'operator';
    history.pushState({ layar: 'operator' }, '');
    keFormMasuk();
  });
});
el('m-kembali').addEventListener('click', function () {
  if (sibuk) return;
  gerbang = 'peran';
  history.replaceState(null, '');
  keFormMasuk();
});
function keMasuk() {
  token = ''; unit = []; idUnit = ''; tertunda = {};
  sedangDikirim = {}; perubahan = 0; dataSegar = null;
  namaOperator = null; namaDitanya = false;
  kec = null;
  posisi = {};
  kegiatan = {}; kegiatanDimuat = {}; fotoUnduhan = {};
  Object.keys(pratinjau).forEach(function (k) { delete pratinjau[k]; });
  [simpananData, simpananLink, simpananAkun, simpananKec, simpananDataKec].forEach(function (s) { s.pasang(''); });
  kunciLink = '';
  siap = Promise.resolve();
  sapa();
  muatDaftar();
}
let memuatDaftar = false;
/** Tampilkan daftar terakhir dulu, lalu perbarui di latar. */
function muatDaftar() {
  if (daftar.length || memuatDaftar) return;
  memuatDaftar = true;
  const lama = uraikan(simpananDaftar.ambil());
  if (lama) pasangDaftar(lama);
  hangatkan();
  panggil('daftarTpa', [], true).then(function (d) {
    memuatDaftar = false;
    const teks = JSON.stringify(d);
    if (lama && teks === JSON.stringify(lama)) return;
    simpananDaftar.pasang(teks);
    if (!lama || !el('m-kecamatan').value) pasangDaftar(d);
  }).catch(function (g) {
    memuatDaftar = false;
    if (!lama && posisi.layar === 'operator') gagalMuat(g);
  });
}
/** Server menyiapkan datanya selama orangnya masih mengetik, jadi tombol Masuk terasa cepat. Gagal pun tidak apa-apa. */
let sudahHangat = 0;
function hangatkan() {
  if (Date.now() - sudahHangat < 600000) return;
  sudahHangat = Date.now();
  kirimPermintaan('siapkanMasuk', [], '', 1).catch(function () {});
}
function pasangDaftar(d) {
  daftar = d;
  const kecamatan = Array.from(new Set(d.map(function (t) { return t.kecamatan; }))).sort();
  isiPilihan(el('m-kecamatan'), 'Pilih kecamatan', kecamatan.map(function (k) { return [k, k]; }));
  isiTpa();
  if (!unit.length && posisi.layar === 'operator') tampil('layar-masuk');
}
function gagalMuat(g) {
  el('memuat-teks').textContent = g.pesan + ' Tutup halaman ini, lalu tekan linknya sekali lagi.';
  document.querySelector('.garis-muat').hidden = true;
}
function isiTpa() {
  const kec = el('m-kecamatan').value;
  // Yang belum bernama ditaruh paling bawah.
  const cocok = daftar.filter(function (t) { return t.kecamatan === kec; })
    .sort(function (a, b) { return !a.nama - !b.nama || urutNama(a, b); });
  isiPilihan(el('m-tpa'), kec ? 'Pilih tempat mengaji' : 'Pilih kecamatan dulu', cocok.map(function (t) {
    return [t.id, t.nama || 'Nama belum tertulis'];
  }));
  cocok.forEach(function (t, i) {
    el('m-tpa').options[i + 1].dataset.ket = [t.kampung, t.no_unit && 'Unit ' + t.no_unit].filter(Boolean).join(' · ');
  });
  el('m-tpa').disabled = !kec;
  pilihTpa();
  pilihKecamatan();
}
/** Mengganti dropdown bawaan HP dengan daftar yang bisa dicari. select tetap menyimpan nilainya. */
function pemilih(select, judul) {
  const b = buat('button', 'pemilih'), teks = buat('span');
  b.type = 'button';
  gabung(b, [teks, gambarSvg('bawah')]);
  select.hidden = true;
  select.after(b);
  const segarkan = function () {
    const o = select.options[select.selectedIndex];
    teks.replaceChildren(buat('b', '', o ? o.text : ''));
    if (o && o.dataset.ket) teks.append(buat('small', '', o.dataset.ket));
    b.classList.toggle('kosong', !select.value);
    b.disabled = select.disabled;
    b.setAttribute('aria-label', judul + ': ' + (o ? o.text : ''));
  };
  b.addEventListener('click', function () { if (!sibuk) bukaDaftar(select, judul); });
  select.addEventListener('change', segarkan);
  segarkan();
  return segarkan;
}
function bukaDaftar(select, judul) {
  const d = buat('dialog', 'daftar-pilih'), tutup = tombol('Tutup', 'ringan', function () { d.close(); });
  const cari = isianCari('Cari', ''), ul = buat('ul'), kosong = buat('p', 'bantuan', 'Tidak ada yang cocok.');
  // Pilihan kosong seperti "Semua …" ikut ditampilkan supaya bisa dikembalikan; "Pilih …" hanya petunjuk.
  const semua = Array.from(select.options).filter(function (o) { return o.value || !/^Pilih/.test(o.text); });
  cari.querySelector('input').type = 'search';
  cari.querySelector('input').setAttribute('aria-label', 'Cari ' + judul);
  cari.firstChild.textContent = '';
  cari.querySelector('input').placeholder = 'Ketik untuk mencari';
  const isi = function () {
    const q = polos(cari.nilai());
    const cocok = semua.filter(function (o) { return polos(o.text + ' ' + (o.dataset.ket || '')).indexOf(q) >= 0; });
    ul.replaceChildren.apply(ul, cocok.map(function (o) {
      const t = tombol('', o.value === select.value ? 'baris terpilih' : 'baris', function () {
        select.value = o.value;
        d.close();
        select.dispatchEvent(new Event('change'));
      });
      t.dataset.nilai = o.value;
      t.append(gabung(buat('span', 'teks'), [buat('b', '', o.text), o.dataset.ket && buat('small', '', o.dataset.ket)]));
      return gabung(buat('li', 'penuh'), [t]);
    }));
    ul.hidden = !cocok.length;
    kosong.hidden = !!cocok.length;
  };
  cari.addEventListener('input', isi);
  isi();
  gabung(d, [gabung(buat('div', 'kepala-pilih'), [gabung(buat('div'), [buat('h2', '', judul), tutup]), semua.length > 8 && cari]), ul, kosong]);
  d.addEventListener('close', function () { d.remove(); });
  d.addEventListener('click', function (ev) { if (ev.target === d) d.close(); });
  document.body.append(d);
  d.showModal();
}
const pilihKecamatan = pemilih(el('m-kecamatan'), 'Kecamatan');
const pilihTpa = pemilih(el('m-tpa'), 'Tempat mengaji');
el('m-kecamatan').addEventListener('change', isiTpa);
el('form-masuk').addEventListener('submit', function (ev) {
  ev.preventDefault();
  const id = el('m-tpa').value, hp = polosNomor(el('m-hp').value);
  if (!id) return pesan('Pilih kecamatan dan tempat mengaji dulu.', true);
  if (!hp) return pesan('Nomor HP belum benar. Contoh: 0812 3456 7890.', true);
  const tpa = daftar.find(function (t) { return t.id === id; });
  aksi(ev.target.querySelector('.utama'), function () {
    return panggil('masukNomor', [id, hp], true).then(function (r) {
      r.tahap === 'PIN' ? tanyaPin(tpa, hp) : setujuDaftar(tpa, hp);
    });
  });
});
/** Sama dengan rapikanNomor_ di server. Kosong bila nomornya tidak benar. */
function polosNomor(v) {
  const hp = v.replace(/[^\d]/g, '').replace(/^(?:00)?62/, '0').replace(/^8/, '08');
  return /^08\d{8,11}$/.test(hp) ? hp : '';
}
function tulisNomor(hp) { return hp.replace(/^(\d{4})(\d{4})(\d+)$/, '$1 $2 $3'); }

function layarMasuk(isi, bawah, saatKirim) {
  posisi = { layar: 'masuk' };
  history.pushState(posisi, '');
  el('bar-kembali').hidden = false;
  el('bar-judul').textContent = '';
  arah = 'maju';
  pasang(isi, bawah, saatKirim);
  arah = '';
  tampil('layar-isi');
}
function setujuDaftar(tpa, hp) {
  const kunciUlang = Array.from(crypto.getRandomValues(new Uint8Array(16)), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  const ya = tombol('Ya, benar', 'utama'), nama = isianNama('');
  layarMasuk([buat('h2', '', 'Apakah ini tempat mengaji Ustadz/ah?'),
    kartu(tpa.nama || 'Nama belum tertulis', (tpa.kampung ? tpa.kampung + ', ' : '') + 'Kecamatan ' + tpa.kecamatan + (tpa.no_unit ? ', unit ' + tpa.no_unit : '')),
    kartu(tulisNomor(hp), 'Nomor HP Ustadz/ah'), nama,
    buat('p', 'bantuan', 'Setelah ini, hanya nomor tersebut yang bisa membuka data ini.')],
  [ya, tombol('Bukan, pilih lagi', '', function () { history.back(); })], function () {
    if (!namaBenar(nama)) return;
    aksi(ya, function () {
      return panggil('masukNomor', [tpa.id, hp, '', true, kunciUlang, nama.nilai()], true).then(function (r) {
        if (r.tahap === 'PIN') return tanyaPin(tpa, hp);
        berhasilMasuk(r, hp, r.pin);
        tampilPin(r.pin);
      });
    });
  });
}
function tanyaPin(tpa, hp) {
  const pin = isianTeks('PIN 6 angka', '', 6), ya = tombol('Masuk', 'utama');
  pin.className = 'pin';
  pin.querySelector('input').inputMode = 'numeric';
  layarMasuk([ikon('kunci'), buat('h2', '', 'Masukkan PIN'), kartu(tpa.nama || 'Nama belum tertulis', tulisNomor(hp)), pin,
    buat('p', 'bantuan', 'Lupa PIN? Hubungi supervisor kecamatan atau admin kabupaten.')], [ya], function () {
    if (!/^\d{6}$/.test(pin.nilai())) return salahIsi('PIN terdiri dari 6 angka.');
    aksi(ya, function () {
      return panggil('masukNomor', [tpa.id, hp, pin.nilai()], true).then(function (r) {
        berhasilMasuk(r, hp, pin.nilai());
        pergi(awal(), true);
        mintaNama();
      });
    });
  });
}
/** HP ini diingat, jadi berikutnya langsung masuk seperti lewat link pribadi. */
function berhasilMasuk(r, hp, pin) {
  token = r.token;
  kunciLink = r.kunci;
  namaOperator = r.operator === undefined ? null : r.operator;
  simpananLink.pasang(kunciLink);
  simpananAkun.pasang(JSON.stringify({ hp: hp, pin: pin }));
  terima(r.unit);
  ingatData();
}
function tampilPin(pin) {
  layarMasuk([ikon('kunci'), buat('h2', '', 'Alhamdulillah, sudah terdaftar'), buat('p', '', 'Ini PIN Ustadz/ah. Mohon dicatat:'),
    buat('div', 'kartu-pin', pin),
    buat('p', 'bantuan', 'PIN hanya diperlukan bila ganti HP. Di HP ini, Ustadz/ah akan langsung masuk.')],
  [tombol('Sudah dicatat, lanjut', 'utama')], function () { pergi(awal(), true); });
  el('bar-kembali').hidden = true;
}

function keluarkan(tbl) {
  aksi(tbl, function () {
    return kirim().then(function () {
      if (token) panggil('keluar', [token], true).catch(function () {});
      keMasuk();
    });
  });
}
// ---------- Nama operator ----------
function isianNama(nilai) {
  const l = isianTeks('Nama operator', nilai, 60);
  l.querySelector('input').autocomplete = 'name';
  l.querySelector('input').placeholder = 'Tulis nama lengkap';
  return l;
}
function namaBenar(l) {
  if (/[a-z]{2}/i.test(l.nilai())) return true;
  l.querySelector('input').focus();
  salahIsi('Tulis nama operator dulu.');
  return false;
}
/** Operator yang mendaftar sebelum ada isian nama ditanya sekali setiap aplikasi dibuka, sampai namanya terisi. */
function mintaNama() {
  if (kec || !token || namaOperator !== '' || namaDitanya || posisi.layar !== 'beranda') return;
  namaDitanya = true;
  pergi({ layar: 'nama' });
}
/** Operator mengisi namanya sendiri (nama), atau supervisor dan admin kabupaten membantu (k-nama). */
function gambarNama(ke) {
  const a = kec && kec.data.akses[idUnit], lama = kec ? (a && a.nama) || '' : namaOperator || '';
  const nama = isianNama(lama), simpan = tombol('Simpan nama', 'utama');
  const tuju = kec ? { layar: 'k-unit', unit: idUnit } : ke.dari || awal();
  if (kec && !a) return pasang([buat('h2', '', 'Belum ada operator'), buat('p', 'bantuan', 'Isi nomor operatornya dulu.')], []);
  pasang([ikon('orang'), buat('h2', '', lama ? 'Ubah nama operator' : 'Lengkapi nama operator'),
    kec ? kartu(namaUnit(kini()), tulisNomor(a.hp)) : buat('p', '', 'Siapakah nama Ustadz/ah yang mengisi data ' + namaUnit(unit[0]) + '?'), nama,
    buat('p', 'bantuan', kec ? 'Nama ini tampil di riwayat perubahan.' : 'Cukup sekali. Data yang sudah diisi tidak perlu diulang.')],
  [simpan, !kec && !lama && tombol('Nanti saja', 'ringan', function () { pergi(tuju, true, 'mundur'); })], function () {
    if (!namaBenar(nama)) return;
    aksi(simpan, function () {
      return kirimLalu('simpanNamaOperator', [kec ? idUnit : unit[0].id, nama.nilai()]).then(function (n) {
        if (kec) a.nama = n; else namaOperator = n;
        ingatData();
        pergi(tuju, true, 'mundur');
        pesan('Nama operator tersimpan.');
      });
    });
  });
}
/** Nomor, PIN, dan tombol keluar. */
function gambarAkun() {
  const akun = uraikan(simpananAkun.ambil());
  const keluar = tombol('Keluar dari HP ini', '', function () {
    yakin(akun ? 'Keluar dari HP ini? Untuk masuk lagi perlu nomor HP dan PIN.' : 'Keluar dari HP ini? Untuk masuk lagi, tekan link dari WhatsApp.', 'Ya, keluar', function () { keluarkan(keluar); });
  });
  const nama = namaOperator !== null && gabung(buat('ul'), [baris('orang', namaOperator || 'Nama belum diisi', namaOperator ? 'Nama operator, tekan untuk mengubah' : 'Tekan untuk melengkapi', function () { pergi({ layar: 'nama', dari: { layar: 'akun' } }); }, namaOperator ? '' : 'kurang')]);
  pasang(akun ? [buat('h2', '', 'Akun saya'), nama, kartu(tulisNomor(akun.hp), 'Nomor HP terdaftar'), buat('div', 'kartu-pin', akun.pin),
    buat('p', 'bantuan', 'PIN diperlukan bila ganti HP. Jangan berikan ke orang lain.')]
    : [buat('h2', '', 'Akun saya'), nama, buat('p', 'bantuan', 'HP ini masuk lewat link dari WhatsApp.')], [tautanPanduan('operator'), keluar]);
}

// ---------- Beranda ----------
function sampul(judul, kecil, info, denganCentang) {
  return gabung(buat('div', 'sampul' + gerak()), [denganCentang && gambarSvg('centang', 'centang'),
    buat('p', '', kecil), buat('h1', '', judul), info && buat('p', 'info', info)]);
}
// ---------- Kepala beranda: tanggal, waktu salat, ayat, dan doa ----------
const TAKENGON = { lintang: 4.6268, bujur: 96.8436, zona: 7 };
/** Tanggal di Aceh, apa pun setelan jam HP-nya. */
function hariAceh(w) { return new Date(w + TAKENGON.zona * 36e5).toISOString().slice(0, 10).split('-').map(Number); }
/**
 * Waktu salat di Takengon, dihitung di HP tanpa internet: Subuh 20 derajat, Isya 18 derajat, bayangan Asar 1 kali.
 * Ditambah 2 menit untuk kehati-hatian. Hasilnya [[nama, waktu]].
 */
function waktuSalat(t) {
  const r = Math.PI / 180, sin = function (x) { return Math.sin(x * r); }, cos = function (x) { return Math.cos(x * r); };
  const awalHari = Date.UTC(t[0], t[1] - 1, t[2]) - TAKENGON.zona * 36e5;
  const matahari = function (jam) {
    const D = (awalHari + jam * 36e5) / 864e5 + 2440587.5 - 2451545, g = 357.529 + 0.98560028 * D, q = 280.459 + 0.98564736 * D;
    const L = q + 1.915 * sin(g) + 0.02 * sin(2 * g), e = 23.439 - 0.00000036 * D;
    let selisih = (q - Math.atan2(cos(e) * sin(L), cos(L)) / r) / 15;
    selisih -= 24 * Math.round(selisih / 24);
    return { turun: Math.asin(sin(e) * sin(L)) / r, tengah: 12 + TAKENGON.zona - TAKENGON.bujur / 15 - selisih };
  };
  /** arah: -1 sebelum tengah hari, 1 sesudahnya. tinggi: ketinggian matahari dalam derajat. */
  const saat = function (kira, arahnya, tinggi) {
    let jam = kira;
    for (let i = 0; i < 3; i++) {
      const m = matahari(jam), h = typeof tinggi === 'function' ? tinggi(m.turun) : tinggi;
      jam = m.tengah + (arahnya ? arahnya * Math.acos((sin(h) - sin(m.turun) * sin(TAKENGON.lintang)) / (cos(m.turun) * cos(TAKENGON.lintang))) / r / 15 : 0);
    }
    return jam;
  };
  const asar = function (turun) { return Math.atan(1 / (1 + Math.tan(Math.abs(TAKENGON.lintang - turun) * r))) / r; };
  return [['Subuh', saat(5, -1, -20)], ['Zuhur', saat(12, 0)], ['Asar', saat(15, 1, asar)], ['Magrib', saat(18, 1, -0.833)], ['Isya', saat(19, 1, -18)]]
    .map(function (x) { return [x[0], awalHari + Math.ceil(x[1] * 60 + 2) * 6e4]; });
}
function jamAceh(w) { return new Date(w + TAKENGON.zona * 36e5).toISOString().slice(11, 16).replace(':', '.'); }
function salatBerikut(kiniMs) {
  return waktuSalat(hariAceh(kiniMs)).concat(waktuSalat(hariAceh(kiniMs + 864e5))).find(function (x) { return x[1] > kiniMs; });
}
const BULAN_HIJRIAH = ['Muharam', 'Safar', 'Rabiulawal', 'Rabiulakhir', 'Jumadilawal', 'Jumadilakhir', 'Rajab', 'Syakban', 'Ramadan', 'Syawal', 'Zulkaidah', 'Zulhijah'];
/** Hanya angkanya yang diambil dari HP. Nama bulan bawaan sebagian Android keliru, misalnya Rajab menjadi "Juli". */
function tanggalHijriah(w) {
  try {
    const f = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Asia/Jakarta' });
    if (f.resolvedOptions().calendar.indexOf('islamic') !== 0) return '';
    const n = {};
    f.formatToParts(w).forEach(function (x) { n[x.type] = parseInt(x.value, 10); });
    const bulan = BULAN_HIJRIAH[n.month - 1];
    return bulan && n.day && n.year ? n.day + ' ' + bulan + ' ' + n.year + ' H' : '';
  } catch (e) { return ''; }
}
function isiKop(beranda) {
  const w = new Date(), hijriah = beranda && tanggalHijriah(w);
  const p = el('kop').querySelector('p');
  p.replaceChildren(buat('strong', '', beranda ? hijriah || 'LPPTKA BKPRMI' : 'LPPTKA BKPRMI'),
    beranda ? w.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }) : 'Kabupaten Aceh Tengah');
}
function gambarSeni(nama, kelas) {
  const g = buat('img', kelas || '');
  g.src = 'gambar/seni/' + nama + '.svg';
  g.alt = '';
  g.decoding = 'async';
  return g;
}
function isiSalat() {
  const k = document.querySelector('.salat');
  if (!k) return;
  const kiniMs = Date.now(), s = salatBerikut(kiniMs), sisa = Math.max(0, Math.floor((s[1] - kiniMs) / 1000));
  const dua = function (n) { return String(n).padStart(2, '0'); };
  k.querySelector('b').textContent = s[0];
  k.querySelector('strong').textContent = dua(Math.floor(sisa / 3600)) + ':' + dua(Math.floor(sisa / 60) % 60) + ':' + dua(sisa % 60);
  k.querySelector('small').textContent = 'Pukul ' + jamAceh(s[1]);
}
setInterval(function () { if (!document.hidden) isiSalat(); }, 1000);
function jadwalSalat() {
  const kiniMs = Date.now(), berikut = salatBerikut(kiniMs)[0];
  const d = jendela('jadwal', 'jam', 'Waktu shalat hari ini', [buat('p', '', 'Takengon dan sekitarnya'), gabung(buat('ul'), waktuSalat(hariAceh(kiniMs)).map(function (x) {
    return gabung(buat('li', x[0] === berikut ? 'berikut' : ''), [buat('span', '', x[0]), buat('b', '', jamAceh(x[1]))]);
  })), buat('p', 'bantuan', 'Hasil perhitungan, bisa berbeda beberapa menit. Ikuti azan atau jadwal resmi setempat.')], [tombol('Tutup', 'utama', function () { d.close(); })]);
}
/** chip: tulisan kecil di samping kartu salat, misalnya kelengkapan data. */
function kepalaBeranda(angka, ket) {
  const salat = gabung(tombol('', 'salat', jadwalSalat), [buat('span', '', 'Shalat berikutnya'), buat('b'), buat('strong'), buat('small')]);
  const lokasi = gabung(tombol('', 'lokasi', jadwalSalat), [gambarSvg('peta'), buat('span', '', 'Takengon, Aceh Tengah'), gambarSvg('kanan')]);
  return gabung(buat('section', 'hero' + gerak()), [gambarSeni('masjid', 'masjid'), salat,
    gabung(buat('div', 'chip'), [gambarSvg('centang'), gabung(buat('p'), [buat('b', '', angka), document.createTextNode(ket)])]), lokasi]);
}
/** Petak menu bergambar. keterangan dibacakan oleh pembaca layar. */
function petak(seni, warna, judul, ket, klik, keterangan) {
  const b = gabung(tombol('', 'petakan ' + warna, klik), [gambarSeni(seni), buat('b', '', judul), buat('small', '', ket),
    gabung(buat('span', 'pil'), [buat('span', '', 'Buka'), gambarSvg('kanan')])]);
  b.setAttribute('aria-label', (keterangan || judul) + ', ' + ket);
  return gabung(buat('li'), [b]);
}
// Ayat dan hadis pendek tentang mengajar Al-Qur'an, serta doa. Terjemahan ayat mengikuti Kementerian Agama.
const AYAT = [
  ['خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ', 'Sebaik-baik kalian adalah yang mempelajari Al-Qur\'an dan mengajarkannya.', 'HR. Bukhari', 'Hadis pilihan'],
  ['وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا', 'Dan bacalah Al-Qur\'an itu dengan perlahan-lahan.', 'QS. Al-Muzzammil: 4', 'Ayat pilihan'],
  ['وَلَقَدْ يَسَّرْنَا الْقُرْآنَ لِلذِّكْرِ فَهَلْ مِنْ مُدَّكِرٍ', 'Dan sesungguhnya telah Kami mudahkan Al-Qur\'an untuk pelajaran, maka adakah orang yang mengambil pelajaran?', 'QS. Al-Qamar: 17', 'Ayat pilihan'],
];
const DOA = [
  ['رَبِّ زِدْنِي عِلْمًا', 'Ya Tuhanku, tambahkanlah kepadaku ilmu pengetahuan.', 'QS. Thaha: 114'],
  ['رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ', 'Ya Tuhan kami, berilah kami kebaikan di dunia dan kebaikan di akhirat dan peliharalah kami dari siksa neraka.', 'QS. Al-Baqarah: 201'],
];
/** Berganti setiap hari, dan bisa ditekan untuk melihat yang lain. */
function kartuAyat() {
  let i = Math.floor(Date.now() / 864e5) % AYAT.length, j = Math.floor(Date.now() / 864e5) % DOA.length;
  const arab = function (teks) { const p = buat('p', 'arab', teks); p.lang = 'ar'; p.dir = 'rtl'; return p; };
  const ayat = tombol('', 'ayat', function () { i = (i + 1) % AYAT.length; isiAyat(); }), doa = tombol('', 'doa', function () { j = (j + 1) % DOA.length; isiDoa(); });
  const isiAyat = function () {
    const x = AYAT[i];
    ayat.replaceChildren(gabung(buat('span', 'isi'), [buat('b', '', x[3]), arab(x[0]), buat('span', 'arti', x[1]), buat('small', '', x[2])]), gambarSeni('rekal'),
      gabung(buat('span', 'titik'), AYAT.map(function (_, n) { return buat('i', n === i ? 'kini' : ''); })));
  };
  const isiDoa = function () {
    const x = DOA[j];
    doa.replaceChildren(gabung(buat('span', 'bulat'), [gambarSvg('doa')]), gabung(buat('span', 'isi'), [buat('b', '', 'Doa hari ini'), arab(x[0]), buat('span', 'arti', x[1]), buat('small', '', x[2])]), gabung(buat('span', 'bulat putih'), [gambarSvg('kanan')]));
  };
  isiAyat();
  isiDoa();
  return gabung(buat('div', 'renungan'), [ayat, doa]);
}
// ---------- Baca Al-Qur'an ----------
/** {surah, ayat, nama, latin, arti, besar}: bacaan terakhir dan pilihan tampilan. Hanya di HP ini. */
const simpananQuran = gudang('localStorage', 'quran');
function bacaan() { return Object.assign({ latin: true, arti: true, besar: 1 }, uraikan(simpananQuran.ambil())); }
function catatBacaan(isi) { simpananQuran.pasang(JSON.stringify(Object.assign(bacaan(), isi))); }
let daftarSurah = null, mengamati = null;
function ambilQuran(berkas) {
  return fetch('quran/' + berkas + '.json').then(function (r) {
    if (!r.ok) throw new Error('kode ' + r.status);
    return r.json();
  });
}
function kartuQuran() {
  const b = bacaan(), ada = !!b.surah;
  const k = gabung(tombol('', 'yuk', function () { pergi(ada ? { layar: 'quran', surah: b.surah, ayat: b.ayat } : { layar: 'quran' }); }), [gambarSeni('rekal'),
    gabung(buat('span', 'isi'), [buat('b', '', "Yuk, baca Al-Qur'an sebentar"), buat('small', '', ada ? 'Terakhir: ' + b.nama + ' ayat ' + b.ayat : 'Lengkap 114 surah, dengan latin dan arti'),
      gabung(buat('span', 'pil'), [buat('span', '', ada ? 'Lanjutkan' : 'Baca'), gambarSvg('kanan')])])]);
  if (!ada) return k;
  return gabung(buat('div', 'yuk-wadah'), [k, tombol('Pilih surah lain', 'yuk-lain', function () { pergi({ layar: 'quran' }); })]);
}
function gambarQuran(ke) {
  if (mengamati) mengamati.disconnect();
  const tunggu = gabung(buat('div', 'kosongan'), [buat('span', 'loading loading-spinner'), buat('p', 'bantuan', 'Membuka…')]);
  const gagal = function () {
    if (posisi !== ke) return;
    pasang([kosongan('awas', 'Belum bisa dibuka. Surah yang belum pernah dibaca memerlukan internet.')], [tombol('Coba lagi', 'utama', function () { gambar(ke); })]);
  };
  const siapkan = daftarSurah ? Promise.resolve(daftarSurah) : ambilQuran('daftar').then(function (d) { return (daftarSurah = d); });
  if (!daftarSurah || ke.surah) pasang([tunggu], []);
  if (!ke.surah) return daftarSurah ? gambarDaftarSurah(ke) : siapkan.then(function () { if (posisi === ke) gambarDaftarSurah(ke); }).catch(gagal);
  siapkan.then(function () { return ambilQuran(ke.surah); }).then(function (ayat) { if (posisi === ke) gambarSurah(ke, ayat); }).catch(gagal);
}
function gambarDaftarSurah(ke) {
  const cari = isianCari('Cari surah', ke.cari), ul = buat('ul', 'surah'), b = bacaan(), kosong = buat('p', 'bantuan', 'Tidak ada yang cocok.');
  const semua = daftarSurah.map(function (s, i) { return { no: i + 1, s: s, cari: polos(s[1] + ' ' + s[2]) }; });
  const isiDaftar = function () {
    const q = polos(cari.nilai()), cocok = semua.filter(function (x) { return !q || String(x.no) === q || x.cari.indexOf(q) >= 0; });
    ul.replaceChildren.apply(ul, cocok.map(function (x) {
      return baris(buat('span', 'tanda huruf', String(x.no)), x.s[1], x.s[2] + ' · ' + x.s[3] + ' ayat', function () { pergi({ layar: 'quran', surah: x.no }); });
    }));
    ul.hidden = !cocok.length;
    kosong.hidden = !!cocok.length;
  };
  cari.addEventListener('input', function () {
    ke.cari = cari.nilai();
    history.replaceState(ke, '');
    isiDaftar();
  });
  isiDaftar();
  const pintas = gabung(buat('div', 'pintas'), [[36, 'Yasin'], [18, 'Al-Kahf'], [56, "Al-Waqi'ah"], [67, 'Al-Mulk'], [78, 'Juz Amma']].map(function (x) {
    return tombol(x[1], 'cip', function () { pergi({ layar: 'quran', surah: x[0] }); });
  }));
  pasang([buat('h2', '', "Al-Qur'an"), b.surah && gabung(buat('ul'), [baris('buku', 'Lanjutkan ' + b.nama, 'Ayat ' + b.ayat, function () { pergi({ layar: 'quran', surah: b.surah, ayat: b.ayat }); })]),
    pintas, cari, ul, kosong, buat('p', 'bantuan', 'Teks dan terjemahan Kementerian Agama RI, melalui equran.id.')], []);
}
const UKURAN_ARAB = [26, 31, 37, 44];
function gambarSurah(ke, ayat) {
  const s = daftarSurah[ke.surah - 1], b = bacaan(), f = buat('div', 'mushaf');
  const terap = function () {
    f.classList.toggle('tanpa-latin', !b.latin);
    f.classList.toggle('tanpa-arti', !b.arti);
    f.style.setProperty('--arab', UKURAN_ARAB[b.besar] + 'px');
  };
  const cip = function (teks, kunci) {
    const c = tombol(teks, 'cip', function () { simpan(kunci, !b[kunci]); c.setAttribute('aria-pressed', String(b[kunci])); });
    c.setAttribute('aria-pressed', String(b[kunci]));
    return c;
  };
  /** Ayat yang sedang dibaca tetap di tempatnya saat tampilan berubah. */
  const simpan = function (kunci, nilai) {
    const o = {}, kini = f.children[bacaan().ayat - 1], atas = kini && kini.getBoundingClientRect().top;
    o[kunci] = b[kunci] = nilai;
    catatBacaan(o);
    terap();
    if (kini && window.scrollY > 200) window.scrollBy(0, kini.getBoundingClientRect().top - atas);
  };
  const ukur = function (teks, beda, ket) {
    return tombol(teks, 'cip', function () { simpan('besar', Math.max(0, Math.min(UKURAN_ARAB.length - 1, b.besar + beda))); }, ket);
  };
  const arab = function (teks) { const p = buat('p', 'teks-arab', teks); p.lang = 'ar'; p.dir = 'rtl'; return p; };
  ayat.forEach(function (x, i) {
    f.append(gabung(buat('article'), [gabung(buat('div', 'nomor-ayat'), [buat('b', '', String(i + 1))]), arab(x[0]), buat('p', 'latin', x[1]), buat('p', 'arti', x[2])]));
  });
  const pindah = function (no, teks) { return no > 0 && no < 115 && tombol(teks + daftarSurah[no - 1][1], no > ke.surah ? 'utama' : '', function () { pergi({ layar: 'quran', surah: no }, true, no > ke.surah ? 'maju' : 'mundur'); }); };
  terap();
  pasang([gabung(buat('div', 'judul-surah'), [arab(s[0]), buat('h2', '', s[1]), buat('p', '', s[2] + ' · ' + s[3] + ' ayat · ' + s[4]), ke.surah !== 1 && ke.surah !== 9 && arab('بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ')]),
    gabung(buat('div', 'pintas alat-baca'), [cip('Latin', 'latin'), cip('Arti', 'arti'), ukur('A−', -1, 'Huruf Arab lebih kecil'), ukur('A+', 1, 'Huruf Arab lebih besar')]), f,
    gabung(buat('div', 'berdua'), [pindah(ke.surah - 1, ''), pindah(ke.surah + 1, '')])], []);
  const ingat = function (n) { catatBacaan({ surah: ke.surah, ayat: n, nama: s[1] }); };
  ingat(ke.ayat || 1);
  if (ke.ayat > 1 && f.children[ke.ayat - 1]) {
    const gulir = function () { if (posisi === ke) f.children[ke.ayat - 1].scrollIntoView(); };
    gulir();
    // Huruf Arab yang baru terunduh mengubah tinggi baris.
    if (document.fonts) document.fonts.ready.then(gulir);
  }
  // Ayat di sepertiga atas layar dicatat sebagai bacaan terakhir.
  mengamati = new IntersectionObserver(function (d) {
    if (posisi !== ke) return mengamati.disconnect();
    d.forEach(function (x) { if (x.isIntersecting && window.scrollY > 40) ingat(Array.prototype.indexOf.call(f.children, x.target) + 1); });
  }, { rootMargin: '-28% 0px -70% 0px' });
  Array.from(f.children).forEach(function (x) { mengamati.observe(x); });
}
function sapaan(kecil, judul, info, tambahan) {
  return gabung(buat('div', 'sapaan'), [buat('p', '', kecil), buat('h1', '', judul), info && buat('p', 'info', info), tambahan]);
}
function infoUnit(u) {
  return (u.no_unit ? 'Unit ' + u.no_unit : 'Belum ada no unit') + ' · Kecamatan ' + u.kecamatan;
}
/** Baris capaian di beranda: berapa bagian yang sudah lengkap. */
function capaian(u) {
  const sudah = WAJIB.filter(function (L) { return nilaiBagian(u, L); }).length;
  const garis = buat('span');
  WAJIB.forEach(function (_, i) { garis.append(buat('i', i < sudah ? 'sudah' : '')); });
  return gabung(buat('div', 'capaian'), [buat('p', '', sudah + ' dari ' + WAJIB.length + ' bagian sudah lengkap'), garis]);
}
/** Apakah pengisian unit ini sudah pernah dimulai. */
function pernah(x) { return !!(x.jenis || x.kodeKampung || x.kepala_unit || x.hari || x.pukul || x.tempat); }
function gambarBeranda() {
  const u = unit[0], satu = unit.length === 1;
  const mulai = function (id) { pergi({ layar: 'langkah', unit: id, i: 0 }); };
  const lihat = function (id) { pergi({ layar: 'ringkas', unit: id }); };
  const lapor = tombol('Laporkan kesalahan lain', 'ringan', function () { pergi({ layar: 'lapor', unit: u.id }); });
  const salam = "Assalamu'alaikum" + (namaOperator ? ', ' + namaOperator : '');
  const lengkapi = namaOperator === '' && gabung(buat('ul'), [baris('orang', 'Lengkapi nama operator', 'Belum diisi. Tekan untuk mengisi', function () { pergi({ layar: 'nama' }); }, 'kurang')]);
  let isi, bawah;
  if (satu) {
    const selesai = statusUnit(u) === 'selesai', ke = function (k) { return function () { pergi({ layar: 'langkah', unit: u.id, i: LANGKAH.findIndex(function (L) { return L.k === k; }), ubah: true, semua: k === 'ustadz' }); }; };
    const tugas = selesai ? [buat('h2', '', 'Data sudah lengkap'), buat('p', 'bantuan', 'Terima kasih. Ubah hanya bila ada perubahan.')].concat(belumLapor(u) ? tombol('Kirim laporan', 'utama', function () { keLaporan(u); }) : tombol('Lihat data', '', function () { lihat(u.id); }))
      : pernah(u) ? [buat('h2', '', 'Mohon bantu periksa data ini'), buat('p', 'bantuan', 'Jawaban sebelumnya sudah tersimpan.'), tombol('Lanjutkan', 'utama', function () { lihat(u.id); }), tombol('Periksa dari awal', 'ringan', function () { mulai(u.id); })]
      : [buat('h2', '', 'Mohon bantu periksa data ini'), buat('p', 'bantuan', 'Cukup menjawab ' + LANGKAH.length + ' pertanyaan singkat. Jawaban tersimpan sendiri, dan boleh dilanjutkan kapan saja.'), tombol('Mulai', 'utama', function () { mulai(u.id); })];
    const orang = aktif(u).length, foto = u.foto.filter(Boolean).length;
    isi = [sapaan(salam, u.nama || 'Nama belum tertulis', infoUnit(u), capaian(u)), lengkapi, gabung(buat('div', 'tugas'), tugas), selesai && ajakanMasjid(u), kartuQuran(), gabung(buat('ul', 'petak'), [
      petak('kitab', 'sage', 'Data unit', 'Lihat dan ubah', function () { lihat(u.id); }),
      petak('ustadz', 'mint', 'Ustadz/ah', orang + ' orang', ke('ustadz')),
      petak('santri', 'persik', 'Santri', tampilNilai('santri', u) ? jumlahSantri(u.santri) + ' orang' : 'Belum diisi', ke('santri')),
      petak('kamera', 'lila', 'Foto', foto ? foto + ' foto' : 'Boleh menyusul', ke('foto')),
      u.laporan && petak('laporan', 'persik', 'Laporan', belumLapor(u) ? 'Belum dikirim' : 'Sudah dikirim', function () { pergi({ layar: 'laporan' }); }),
      adaMasjid() && petak('masjid-kecil', 'langit', 'Masjid', 'Data masjid', function () { pergi({ layar: 'masjid' }); }),
      petak('kegiatan', 'mint', 'Kegiatan', 'Boleh diisi', function () { pergi({ layar: 'kegiatan' }); }, 'Dokumentasi kegiatan'),
    ]), kartuAyat(), lapor];
    bawah = [];
  } else {
    const ul = buat('ul');
    unit.forEach(function (x) {
      const ket = gabung(buat('div'), [buat('p', '', namaUnit(x)),
        buat('p', x.dikonfirmasi ? 'ket' : 'ket kurang', x.dikonfirmasi ? 'Sudah selesai' : 'Belum selesai')]);
      ul.append(gabung(buat('li'), [ket, tombol(x.dikonfirmasi ? 'Lihat' : pernah(x) ? 'Lanjutkan' : 'Mulai', x.dikonfirmasi ? '' : 'utama', function () {
        x.dikonfirmasi || pernah(x) ? lihat(x.id) : mulai(x.id);
      }, namaUnit(x))]));
    });
    isi = [sapaan(salam, u.nama || 'Nama belum tertulis', infoUnit(u)), lengkapi, buat('h2', '', 'Mohon periksa ' + unit.length + ' tempat mengaji ini'), ul, ajakanMasjid(unit.find(function (x) { return x.dikonfirmasi && masjidKosong(x); })),
      gabung(buat('ul', 'petak'), [petak('kegiatan', 'mint', 'Kegiatan', 'Boleh diisi', function () { pergi({ layar: 'kegiatan' }); }, 'Dokumentasi kegiatan')]), kartuQuran(), kartuAyat()];
    bawah = [];
  }
  pasang(isi, bawah);
  const beres = unit.filter(function (x) { return x.dikonfirmasi; }).length, bagian = WAJIB.filter(function (L) { return nilaiBagian(u, L); }).length;
  el('layar-isi').prepend(kepalaBeranda(satu ? bagian + '/' + WAJIB.length : beres + '/' + unit.length, satu ? 'bagian lengkap' : 'tempat selesai'));
  isiSalat();
}

// ---------- Pertanyaan ----------
/** ke = {i: nomor pertanyaan, ubah: true bila datang dari ringkasan} */
function gambarLangkah(ke) {
  const L = LANGKAH[ke.i], u = kini();
  if (L.k === 'ustadz') return gambarUstadz(ke);
  if (L.k === 'foto') return gambarFoto(ke);
  if (L.k === 'santri' && !tingkat(u.jenis).length) return mintaTingkat(ke, L);
  if (!tampilNilai(L.k, u) || ke.ubah || (L.k === 'santri' && santriKurang(u))) return gambarForm(ke, L, u);
  if (L.k === 'kampung' && u.kodeKampung !== 'LAIN') {
    const cocok = cariKampung(u);
    if (!cocok.persis) return gambarForm(ke, L, u);
  }
  pasang([ikon(L.ikon), buat('h2', '', L.cek), L.k === 'santri' ? kartuSantri(u) : kartu(tampilNilai(L.k, u), L.k === 'kampung' ? 'Kecamatan ' + u.kecamatan : '')],
    [tombol('Ya, sudah benar', 'utama'), tombol('Salah, perbaiki', '', function () { pesan(''); gambarForm(ke, L, u); window.scrollTo(0, 0); })],
    function () {
      if (L.k === 'kampung' && !u.kodeKampung) simpanLokal(u, { kampung: { kode: cariKampung(u).persis[0] } });
      lanjut(ke);
    });
}
function lanjut(ke) {
  if (ke.balik) pergi({ layar: ke.balik }, true);
  else if (ke.ubah || ke.i === LANGKAH.length - 1) pergi({ layar: 'ringkas', unit: idUnit });
  else pergi({ layar: 'langkah', unit: idUnit, i: ke.i + 1 });
}
function simpanLokal(u, baru) {
  Object.assign(u, lokal(baru, u));
  tunda('profil', baru);
}
function tampilNilai(k, u) {
  if (k === 'jenis') {
    return tingkat(u.jenis).map(function (j) {
      return j + ' (' + JENIS.find(function (x) { return x[0] === j; })[2].replace('Usia ', '').replace(' sampai ', '-') + ')';
    }).join(', ');
  }
  if (k === 'santri') {
    const s = u.santri || {}, ada = tingkat(u.jenis);
    if (!ada.length || ada.some(function (j) { return !s[j]; })) return '';
    const jumlah = ada.map(function (j) { return s[j][0] + s[j][1]; });
    return jumlah.reduce(function (a, b) { return a + b; }, 0) + ' santri (' + ada.map(function (j, i) { return j + ' ' + jumlah[i]; }).join(', ') + ')';
  }
  if (k === 'tempat' && u.tempat && u.dusun) return u.tempat + ', Dusun ' + u.dusun;
  return u[k];
}

function gambarForm(ke, L, u) {
  const isi = [ikon(L.ikon), buat('h2', '', L.tanya)];
  if (L.bantu) isi.push(buat('p', 'bantuan', L.bantu));
  // baca() mengembalikan isian untuk server, atau null bila belum benar.
  let baca;
  if (L.k === 'jenis') {
    const w = kelompok('checkbox', 'jenis', JENIS.concat([['SEMUA', 'Semua tingkat', 'TKA, TPA, dan TQA']]), tingkat(u.jenis), true);
    const kotak = Array.from(w.querySelectorAll('input')), semua = kotak.pop();
    const cocokkan = function () { semua.checked = kotak.every(function (k) { return k.checked; }); };
    w.addEventListener('change', function (ev) {
      if (ev.target === semua) kotak.forEach(function (k) { k.checked = semua.checked; });
      cocokkan();
    });
    cocokkan();
    isi.push(w);
    baca = function () {
      const p = w.nilai().filter(function (v) { return v !== 'SEMUA'; });
      return p.length ? { jenis: p } : salahIsi('Mohon pilih minimal satu tingkat.');
    };
  } else if (L.k === 'santri') {
    baca = formSantri(isi, u);
  } else if (L.k === 'kampung') {
    baca = formKampung(isi, u);
  } else if (L.k === 'hari') {
    const w = kelompok('checkbox', 'hari', HARI.map(function (h) { return [h, h]; }), HARI.filter(function (h) { return u.hari.indexOf(h) >= 0; }));
    isi.push(w);
    baca = function () { return w.nilai().length ? { hari: w.nilai() } : salahIsi('Tekan minimal satu hari.'); };
  } else if (L.k === 'pukul') {
    const jam = (u.pukul.match(/\d{2}\.\d{2}/g) || []).map(function (x) { return x.replace('.', ':'); });
    const mulai = isianJam('Mulai jam', jam[0]), selesai = isianJam('Selesai jam', jam[1]), a = mulai[1], b = selesai[1];
    isi.push(mulai[0], selesai[0]);
    baca = function () {
      if (!a.value || !b.value) return salahIsi('Pilih jam mulai dan jam selesai.');
      return b.value > a.value ? { pukul: [a.value, b.value] } : salahIsi('Jam selesai harus setelah jam mulai.');
    };
  } else {
    const t = isianTeks(L.label, u[L.k], L.maks);
    const dusun = L.k === 'tempat' ? isianTeks('Dusun (boleh dikosongkan)', u.dusun, 60) : null;
    isi.push(t);
    if (dusun) isi.push(dusun);
    baca = function () {
      if (!t.nilai()) return salahIsi('Tulis dulu jawabannya.');
      const o = {};
      o[L.k] = t.nilai();
      if (dusun) o.dusun = dusun.nilai().replace(/^(dusun|dsn\.?)\s+/i, '');
      return o;
    };
  }
  const kosong = L.k === 'kampung' ? !u.kodeKampung : !tampilNilai(L.k, u) || (L.k === 'santri' && santriKurang(u));
  pasang(isi, [tombol(ke.ubah ? 'Simpan' : 'Lanjut', 'utama'),
    !ke.ubah && kosong && tombol('Saya tidak tahu, lewati', 'ringan', function () { lanjut(ke); })], function () {
    const baru = baca();
    if (!baru) return;
    simpanLokal(u, baru);
    lanjut(ke);
  });
}

function mintaTingkat(ke, L) {
  const i = LANGKAH.findIndex(function (x) { return x.k === 'jenis'; });
  pasang([ikon(L.ikon), buat('h2', '', 'Mohon pilih tingkat santri dulu'), buat('p', 'bantuan', 'Jumlah santri diisi untuk setiap tingkat yang diajarkan.')],
    [tombol('Pilih tingkat santri', 'utama', function () { pergi({ layar: 'langkah', unit: idUnit, i: i, ubah: ke.ubah }); }),
      !ke.ubah && tombol('Lewati dulu', 'ringan', function () { lanjut(ke); })]);
}
function kartuSantri(u) {
  const ada = tingkat(u.jenis);
  const k = kartu(tampilNilai('santri', u).replace(/ \(.*/, ''));
  ada.forEach(function (j) { k.append(buat('p', 'bantuan', j + ': ' + u.santri[j][0] + ' laki-laki, ' + u.santri[j][1] + ' perempuan')); });
  return k;
}
// ---------- Jumlah santri harus sesuai dengan jumlah ustadz/ah ----------
/** Satu ustadz/ah untuk 10 santri. Kekurangan paling banyak 4. Sama dengan minimalSantri_ di server. */
function minimalSantri(jumlahUstadz) { return jumlahUstadz ? jumlahUstadz * 10 - 4 : 0; }
function jumlahSantri(santri) { return Object.keys(santri || {}).reduce(function (a, j) { return a + santri[j][0] + santri[j][1]; }, 0); }
/** Persetujuan admin kabupaten berlaku selama santrinya tidak berkurang dan ustadz/ahnya tidak bertambah. */
function izinBerlaku(u, n) { const x = u.izin; return !!x && x.status === 'DISETUJUI' && n >= x.santri && aktif(u).length <= x.ustadz; }
/** Pengajuan dengan status itu, untuk jumlah yang sama persis. */
function izinStatus(u, n, status) { const x = u.izin; return !!x && x.status === status && n === x.santri && aktif(u).length === x.ustadz; }
/** Benar bila jumlahnya sudah diisi, tetapi belum memenuhi dan belum disetujui. */
function santriKurang(u) {
  const n = jumlahSantri(u.santri);
  return !!tampilNilai('santri', u) && n < minimalSantri(aktif(u).length) && !izinBerlaku(u, n);
}
function santriMenunggu(u) { return santriKurang(u) && izinStatus(u, jumlahSantri(u.santri), 'BARU'); }
function ketKurang(u) {
  const n = jumlahSantri(u.santri);
  if (santriMenunggu(u)) return n + ' santri, menunggu persetujuan admin kabupaten';
  return (izinStatus(u, n, 'DITOLAK') ? 'Ditolak admin kabupaten: ' : 'Tidak memenuhi: ') + n + ' santri, minimal ' + minimalSantri(aktif(u).length);
}
/** Kartu penghitung yang berubah selama angka diketik. */
function pengukurSantri(orang, u) {
  const k = buat('div', 'pengukur'), angka = buat('b'), status = buat('span', 'badge badge-soft'), garis = buat('i'), ket = buat('p', 'bantuan');
  const jalur = gabung(buat('div', 'jalur'), [garis]), butuh = orang * 10, batas = minimalSantri(orang);
  gabung(k, [gabung(buat('div', 'atas'), [gabung(buat('p'), [angka, ' dari ' + butuh + ' santri']), status]), jalur, ket]);
  k.setAttribute('role', 'status');
  k.hitung = function (n, terisi) {
    const keadaan = n >= butuh ? 'cukup' : n >= batas ? 'boleh' : !terisi ? 'kosong' : izinBerlaku(u, n) ? 'izin' : izinStatus(u, n, 'BARU') ? 'tunggu' : 'kurang';
    k.className = 'pengukur ' + keadaan;
    angka.textContent = n;
    garis.style.width = Math.min(100, n / butuh * 100) + '%';
    status.className = 'badge badge-soft ' + { cukup: 'badge-success', boleh: 'badge-success', izin: 'badge-success', tunggu: 'badge-warning', kurang: 'badge-error', kosong: '' }[keadaan];
    status.textContent = { cukup: 'Memenuhi', boleh: 'Bisa disimpan', izin: 'Disetujui', tunggu: 'Menunggu', kurang: 'Tidak memenuhi', kosong: 'Belum diisi' }[keadaan];
    ket.textContent = keadaan === 'kurang' ? 'Santri tidak memenuhi. Kurang ' + (batas - n) + ' lagi supaya bisa disimpan.'
      : keadaan === 'izin' ? 'Jumlah ini sudah disetujui admin kabupaten.' : keadaan === 'tunggu' ? 'Jumlah ini sedang menunggu persetujuan admin kabupaten.'
      : orang + ' ustadz/ah untuk ' + butuh + ' santri. Paling sedikit ' + batas + ' santri.';
  };
  return k;
}
/** Pemberitahuan saat jumlahnya belum memenuhi. */
function beriTahuKurang(n, orang, santri) {
  const angka = function (nilai, teks, kelas) { return gabung(buat('div', kelas), [buat('b', '', nilai), buat('small', '', teks)]); };
  const d = jendela('kurang-santri', 'awas', 'Jumlah santri tidak memenuhi', [
    gabung(buat('div', 'tiga-angka'), [angka(orang, 'Ustadz/ah'), angka(minimalSantri(orang), 'Minimal santri'), angka(n, 'Yang diisi', 'salah')]),
    buat('p', '', 'Satu ustadz/ah untuk 10 santri. Data belum disimpan. Mohon periksa jumlah santri atau daftar ustadz/ahnya.')],
  [tombol('Perbaiki jumlah santri', 'utama', function () { d.close(); }),
    tombol('Periksa daftar ustadz/ah', '', function () { d.close(); pergi({ layar: 'langkah', unit: idUnit, i: KE_USTADZ, ubah: true, semua: true }); }),
    tombol('Jumlah ini memang benar', 'ringan', function () { d.close(); pergi({ layar: 'alasan', unit: idUnit, santri: santri }); })]);
}
/** Jumlah sebenarnya memang kurang: tulis alasannya, lalu admin kabupaten yang memutuskan. */
function gambarAlasan(ke) {
  const u = kini(), n = jumlahSantri(ke.santri), orang = aktif(u).length;
  const l = buat('label', '', 'Alasannya'), area = buat('textarea', 'textarea'), kirimkan = berikon(tombol(kab() ? 'Simpan dan setujui' : 'Kirim untuk disetujui', 'utama'), 'kirim');
  area.maxLength = 300;
  area.placeholder = 'Contoh: sebagian santri pindah, saat ini hanya ' + n + ' orang yang aktif.';
  l.append(area);
  pasang([ikon('santri'), buat('h2', '', 'Mengapa santrinya ' + n + ' orang?'), kartu(n + ' santri, ' + orang + ' ustadz/ah', namaUnit(u) + ' · minimal ' + minimalSantri(orang) + ' santri'), l,
    buat('p', 'bantuan', kab() ? 'Alasan ini tercatat bersama nama Ustadz/ah.' : 'Alasan ini diperiksa admin kabupaten. Data unit baru bisa dikirim setelah disetujui.')], [kirimkan], function () {
    const alasan = area.value.replace(/\s+/g, ' ').trim();
    if (alasan.length < 10) return salahIsi('Mohon tulis alasannya dengan jelas.');
    aksi(kirimkan, function () {
      return kirimLalu('ajukanSantri', [u.id, ke.santri, alasan]).then(function (d) {
        terima(d);
        pergi({ layar: 'ringkas', unit: u.id }, true);
        pesan(kab() ? 'Jumlah santri tersimpan dan disetujui.' : 'Terkirim. Mohon menunggu persetujuan admin kabupaten.');
      });
    });
  });
}
function formSantri(isi, u) {
  const orang = aktif(u).length, ukur = orang ? pengukurSantri(orang, u) : null;
  if (ukur) isi.push(ukur);
  const baris = tingkat(u.jenis).map(function (j) {
    const lama = (u.santri || {})[j] || ['', ''];
    const kolom = ['Laki-laki', 'Perempuan'].map(function (teks, i) {
      const l = isianTeks(teks, String(lama[i]), 3), input = l.querySelector('input');
      input.inputMode = 'numeric';
      input.setAttribute('aria-label', 'Santri ' + j + ' ' + teks.toLowerCase());
      return l;
    });
    isi.push(gabung(buat('fieldset', 'santri'), [
      buat('legend', '', j + ', ' + JENIS.find(function (x) { return x[0] === j; })[2].toLowerCase()),
      gabung(buat('div', 'dua'), kolom)]));
    return [j, kolom];
  });
  if (ukur) {
    const hitung = function () {
      const n = [].concat.apply([], baris.map(function (b) { return b[1].map(function (l) { return l.nilai(); }); }));
      ukur.hitung(n.reduce(function (a, x) { return a + (/^\d+$/.test(x) ? +x : 0); }, 0), n.every(Boolean));
    };
    baris.forEach(function (b) { b[1].forEach(function (l) { l.addEventListener('input', hitung); }); });
    hitung();
  }
  return function () {
    const santri = {};
    for (const b of baris) {
      const n = b[1].map(function (l) { return l.nilai(); });
      if (n.some(function (x) { return !/^\d{1,3}$/.test(x); })) return salahIsi('Mohon isi jumlah santri ' + b[0] + ' dengan angka. Tulis 0 bila tidak ada.');
      santri[b[0]] = n.map(Number);
    }
    const n = jumlahSantri(santri);
    if (n < minimalSantri(orang) && !izinBerlaku(u, n) && !izinStatus(u, n, 'BARU')) {
      pesan('');
      beriTahuKurang(n, orang, santri);
      return null;
    }
    return { santri: santri };
  };
}

function pilihJam(nilai) {
  const s = buat('select'), pilihan = [];
  for (let m = 5 * 60; m <= 22 * 60; m += 15) {
    pilihan.push(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
  }
  if (nilai && pilihan.indexOf(nilai) < 0) pilihan.push(nilai);
  isiPilihan(s, 'Pilih jam', pilihan.sort().map(function (j) {
    const h = +j.slice(0, 2);
    return [j, j.replace(':', '.') + (h < 11 ? ' pagi' : h < 15 ? ' siang' : h < 18 ? ' sore' : ' malam')];
  }));
  s.value = nilai || '';
  return s;
}
function isianJam(label, nilai) {
  const l = buat('label', '', label), s = pilihJam(nilai);
  l.append(s);
  pemilih(s, label);
  return [l, s];
}

// ---------- Kampung dari daftar resmi ----------
function kampungResmi(u) { return WILAYAH[u.kecamatan] || []; }
function polos(s) { return s.toLowerCase().replace(/[^a-z0-9]/g, ''); }
function jarak(a, b) {
  let baris = Array.from({ length: b.length + 1 }, function (_, i) { return i; });
  for (let i = 1; i <= a.length; i++) {
    const baru = [i];
    for (let j = 1; j <= b.length; j++) baru[j] = Math.min(baru[j - 1] + 1, baris[j] + 1, baris[j - 1] + (a[i - 1] !== b[j - 1]));
    baris = baru;
  }
  return baris[b.length];
}
/** Mencocokkan tulisan lama dengan daftar resmi: persis, atau beberapa yang mirip. */
function cariKampung(u) {
  const resmi = kampungResmi(u);
  const persis = resmi.find(function (d) { return d[0] === u.kodeKampung; }) ||
    (u.kodeKampung ? null : resmi.find(function (d) { return polos(d[1]) === polos(u.kampung); }));
  if (persis || !u.kampung) return { persis: persis, mirip: [] };
  const lama = polos(u.kampung.replace(/\b(kp|ds|dsn|desa|kampung|dusun)\b\.?/gi, ''));
  const mirip = resmi.map(function (d) {
    const n = polos(d[1]);
    return [d, lama === n ? 0 : lama.indexOf(n) >= 0 ? 1 / n.length : n.indexOf(lama) >= 0 && lama.length > 3 ? 1 : jarak(lama, n)];
  }).filter(function (x) { return x[1] <= 2; }).sort(function (a, b) { return a[1] - b[1]; });
  return { persis: null, mirip: mirip.slice(0, 3).map(function (x) { return x[0]; }) };
}
function formKampung(isi, u) {
  const cocok = cariKampung(u), resmi = kampungResmi(u);
  const saran = cocok.mirip.map(function (d) { return d[0]; });
  if (u.kampung && !cocok.persis) {
    isi.push(gabung(buat('p', 'lama', 'Tulisan di data lama: '), [buat('b', '', u.kampung)]));
  }
  isi.push(buat('p', 'bantuan', 'Pilih kampung di Kecamatan ' + u.kecamatan + '.'));
  const cari = isianCari('Cari nama kampung', '');
  const urut = cocok.mirip.concat(resmi.filter(function (d) { return saran.indexOf(d[0]) < 0; }));
  const w = kelompok('radio', 'kampung', urut.map(function (d) {
    return [d[0], d[1], saran.indexOf(d[0]) >= 0 ? 'Mungkin yang ini' : ''];
  }).concat([['LAIN', 'Tidak ada di daftar ini']]), [cocok.persis ? cocok.persis[0] : u.kodeKampung], true);
  const lain = isianTeks('Tulis nama kampungnya', u.kodeKampung === 'LAIN' ? u.kampung : '', 60);
  const label = Array.from(w.children);
  label.forEach(function (l, i) { if (i < saran.length) l.className = 'saran'; });
  const saring = function () {
    const q = polos(cari.nilai());
    label.forEach(function (l, i) { l.hidden = i < urut.length && !!q && polos(urut[i][1]).indexOf(q) < 0; });
  };
  const aturLain = function () { lain.hidden = w.nilai()[0] !== 'LAIN'; };
  cari.addEventListener('input', saring);
  w.addEventListener('change', function () {
    aturLain();
    if (!lain.hidden) lain.scrollIntoView({ block: 'center' });
  });
  aturLain();
  isi.push(cari, w, lain);
  return function () {
    const v = w.nilai()[0];
    if (!v) return salahIsi('Pilih kampungnya dulu.');
    if (v !== 'LAIN') return { kampung: { kode: v } };
    return lain.nilai() ? { kampung: { lain: lain.nilai() } } : salahIsi('Tulis nama kampungnya.');
  };
}

// ---------- Ustadz/ah: diperiksa satu orang per layar ----------
function keUstadz(ke, tambahan) {
  pergi(Object.assign({ layar: 'langkah', unit: idUnit, i: KE_USTADZ, ubah: ke.ubah, dari: ke.dari }, tambahan));
}
function gambarUstadz(ke) {
  const orang = aktif(kini());
  if (ke.orang === 'BARU') return formOrang(ke, null, 'usul');
  const dipilih = ke.orang && orang.find(function (x) { return x.id === ke.orang; });
  if (dipilih) return periksaOrang(ke, dipilih, orang);
  const berikut = orang.find(belum);
  if (berikut && !ke.semua) return periksaOrang(ke, berikut, orang);
  daftarOrang(ke, orang);
}

function periksaOrang(ke, x, orang) {
  const sudah = orang.filter(function (o) { return !belum(o); }).length;
  // Jenis kelamin yang meragukan sengaja tidak dipilihkan, supaya benar-benar diperiksa.
  const jk = kelompok('radio', 'jk', JK, [x.ragu ? '' : x.jk]);
  jk.setAttribute('aria-label', 'Laki-laki atau perempuan');
  const isi = [
    ke.orang ? null : buat('p', 'bantuan', 'Ustadz/ah ' + (sudah + 1) + ' dari ' + orang.length),
    buat('h2', '', 'Apakah Ustadz/ah ini masih mengajar?'), kartu(x.nama), jk,
    tombol('Namanya salah tulis', '', function () { pesan(''); formOrang(ke, x, 'nama', jk.nilai()[0]); }),
    buat('p'),
    tombol('Sudah tidak mengajar', '', function () { pesan(''); berhenti(ke, x); }),
  ];
  pasang(isi, [tombol('Ya, masih mengajar', 'utama')], function () {
    if (!jk.nilai().length) return salahIsi('Pilih laki-laki atau perempuan dulu.');
    catatOrang(ke, x, { jk: jk.nilai()[0] });
  });
}
/** Menyimpan hasil satu orang di latar, lalu langsung ke orang berikutnya. */
function catatOrang(ke, x, isi) {
  const hasil = Object.assign({ id: x.id, jk: x.jk }, isi);
  tandaiLokal(kini(), hasil);
  const o = {};
  o[x.id] = hasil;
  tunda('periksa', o);
  keUstadz(ke);
}
function berhenti(ke, x) {
  pasang([ikon('orang'), buat('h2', '', 'Apakah sudah ada penggantinya?'), kartu(x.nama, 'Sudah tidak mengajar')],
    [tombol('Ada, tulis penggantinya', 'utama', function () { formOrang(ke, x, 'ganti'); }),
      tombol('Belum ada pengganti', '', function () { catatOrang(ke, x, { aktif: false }); }),
      tombol('Batal, masih mengajar', 'ringan', function () { gambar(ke); })]);
  window.scrollTo(0, 0);
}
/** cara: 'usul' penambahan, 'ganti' orangnya, atau betulkan 'nama'. */
function formOrang(ke, x, cara, jkAwal) {
  const judul = { usul: 'Usul penambahan ustadz/ah', ganti: 'Siapakah penggantinya?', nama: 'Mohon tuliskan nama yang benar' }[cara];
  const nama = isianTeks('Nama lengkap', cara === 'nama' ? x.nama : '', 100);
  const jk = kelompok('radio', 'jk', JK, [cara === 'nama' ? jkAwal : '']);
  jk.setAttribute('aria-label', 'Laki-laki atau perempuan');
  const simpan = tombol(cara === 'usul' ? 'Kirim usulan' : 'Simpan', 'utama');
  const ket = cara === 'nama' ? 'Hanya untuk membetulkan tulisan. Bila orangnya berbeda, pilih Sudah tidak mengajar.'
    : cara === 'ganti' ? 'Menggantikan ' + x.nama + '. Nama sebelumnya tetap tercatat dan dapat dilihat admin.'
    : 'Usulan akan diperiksa admin. Namanya belum masuk daftar sebelum disetujui.';
  pasang([ikon('orang'), buat('h2', '', judul), buat('p', 'bantuan', ket), nama, jk],
    [simpan, tombol('Batal', 'ringan', function () { cara === 'usul' ? keUstadz(ke, { semua: true }) : gambar(ke); })], function () {
    const isian = { nama: nama.nilai(), jk: jk.nilai()[0] };
    if (!isian.nama) return salahIsi('Tulis namanya dulu.');
    if (!isian.jk) return salahIsi('Pilih laki-laki atau perempuan dulu.');
    const kembar = aktif(kini()).some(function (o) { return (!x || o.id !== x.id) && o.nama.toLowerCase() === isian.nama.toLowerCase(); });
    if (kembar) return salahIsi('Nama ini sudah terdata.');
    if (cara === 'nama') return catatOrang(ke, x, isian);
    aksi(simpan, function () {
      return (x ? kirimLalu('gantiUstadz', [idUnit, x.id, isian]) : kirimLalu('usulkanUstadz', [idUnit, isian])).then(function (d) {
        terima(d);
        keUstadz(ke, x ? {} : { semua: true });
        pesan(x ? 'Pengganti tersimpan.' : 'Usulan terkirim. Mohon menunggu persetujuan admin.');
      });
    });
  });
  window.scrollTo(0, 0);
}

function daftarOrang(ke, orang) {
  const isi = [ikon('banyak'), buat('h2', '', 'Ustadz/ah yang terdata'),
    buat('p', 'bantuan', orang.length ? 'Bila orangnya berganti, tekan Ubah. Penambahan jumlah perlu persetujuan admin.' : 'Belum ada ustadz/ah yang terdata di sini.')];
  if (orang.length) {
    const ul = buat('ul');
    orang.forEach(function (x) {
      ul.append(gabung(buat('li'), [
        gabung(buat('div'), [buat('p', '', x.nama), buat('p', belum(x) ? 'ket kurang' : 'ket', belum(x) ? 'Belum diperiksa' : x.jk === 'PA' ? 'Laki-laki' : 'Perempuan')]),
        tombol(belum(x) ? 'Periksa' : 'Ubah', '', function () { keUstadz(ke, { orang: x.id }); }, x.nama)]));
    });
    isi.push(ul);
  }
  const usulan = kini().usulan || [];
  if (usulan.length) {
    const ul = buat('ul');
    usulan.forEach(function (x) {
      const batal = tombol('Batalkan', '', function () {
        yakin('Batalkan usulan ' + x.nama + '?', 'Ya, batalkan', function () {
          aksi(batal, function () { return kirimLalu('batalUsulan', [idUnit, x.id]).then(function (d) { terima(d); gambar(posisi); }); });
        });
      }, 'usulan ' + x.nama);
      ul.append(gabung(buat('li'), [gabung(buat('div'), [buat('p', '', x.nama),
        buat('p', 'ket', 'Usul penambahan, menunggu persetujuan')]), batal]));
    });
    isi.push(buat('p', 'subjudul', 'Usulan'), ul);
  }
  const lama = kini().ustadz.filter(function (x) { return !x.aktif; });
  if (lama.length) {
    const ul = buat('ul');
    lama.forEach(function (x) {
      ul.append(gabung(buat('li', 'lipat'), [gabung(buat('div'), [buat('p', '', x.nama)]),
        tombol('Isi pengganti', '', function () { pesan(''); formOrang(ke, x, 'ganti'); }, x.nama),
        tombol('Mengajar lagi', '', function () { catatOrang(ke, x, { aktif: true }); }, x.nama)]));
    });
    isi.push(gabung(buat('details'), [buat('summary', '', 'Sudah tidak mengajar (' + lama.length + ')'), ul]));
  }
  pasang(isi, [
    tombol(ke.ubah ? 'Selesai' : 'Lanjut', 'utama'),
    tombol('Usul penambahan ustadz/ah', '', function () { keUstadz(ke, { orang: 'BARU' }); }),
  ], function () { orang.some(belum) ? keUstadz(ke) : lanjut(ke); });
}

// ---------- Foto dokumentasi pembelajaran ----------
const pratinjau = {}; // foto yang sudah dibuka atau baru dikirim, hanya selama aplikasi terbuka
function gambarFoto(ke) {
  const u = kini(), ada = u.foto || [];
  const isi = [buat('h2', '', 'Mohon kirim foto kegiatan belajar'),
    buat('p', 'bantuan', 'Cukup 1 atau 2 foto. Ukurannya diperkecil otomatis. Mohon izin wali bila wajah santri terlihat jelas.')];
  [0, 1].forEach(function (i) { if (i === 0 || ada[0] || ada[1]) isi.push(kotakFoto(ke, u, i)); });
  pasang(isi, [tombol(ke.ubah || ada.some(Boolean) ? 'Selesai' : 'Lewati, kirim nanti', ada.some(Boolean) ? 'utama' : '', function () { lanjut(ke); })]);
}
function kotakFoto(ke, u, i) {
  const ubah = function (nilai) { u.foto = [0, 1].map(function (n) { return n === i ? nilai : !!(u.foto || [])[n]; }); };
  return kotakUnggah(ke, {
    kunci: u.id + '-' + i, terisi: (u.foto || [])[i], apa: 'foto ' + (i + 1), alt: 'Foto pembelajaran ' + (i + 1),
    kosong: i ? 'Foto kedua (boleh kosong)' : 'Foto 1',
    kirim: function (b) { return kirimLalu('simpanFoto', [u.id, i + 1, b]).then(function () { ubah(true); }); },
    hapus: function () { return kirimLalu('hapusFoto', [u.id, i + 1]).then(function () { ubah(false); }); },
    ambil: function () { return kirimLalu('ambilFoto', [u.id, i + 1]); },
  });
}
/** o: kunci, terisi, apa, alt, kosong, dan fungsi kirim(base64), hapus(), ambil(). */
function kotakUnggah(ke, o) {
  const kunci = o.kunci, terisi = o.terisi, kotak = buat('div', 'foto');
  /** Pemilih foto Android sering tidak menampilkan kamera, jadi kamera dan galeri punya pintu sendiri. */
  const pintu = function (kamera) {
    const input = buat('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (kamera) input.setAttribute('capture', 'environment');
    input.hidden = true;
    input.addEventListener('change', function () {
      const berkas = input.files[0];
      input.value = '';
      if (berkas) unggah(berkas, kamera && foto ? foto : pilih);
    });
    return input;
  };
  const berkamera = matchMedia('(any-pointer: coarse)').matches, galeri = pintu(), kamera = pintu(true);
  const foto = berkamera && !terisi && berikon(tombol('Ambil foto', 'utama', function () { kamera.click(); }, o.apa), 'kamera');
  const pilih = berikon(tombol(terisi ? 'Ganti' : berkamera ? 'Pilih dari galeri' : 'Pilih foto', terisi || berkamera ? '' : 'utama', function () {
    if (!terisi || !berkamera) return galeri.click();
    const d = jendela('', 'kamera', 'Ganti foto', [], [
      berikon(tombol('Ambil foto', 'utama', function () { kamera.click(); d.close(); }), 'kamera'),
      berikon(tombol('Pilih dari galeri', '', function () { galeri.click(); d.close(); }), 'galeri'),
      tombol('Tidak jadi', 'ringan', function () { d.close(); })]);
  }, o.apa), terisi ? '' : 'galeri');
  const berubah = function (gambarBaru) {
    gambarBaru ? pratinjau[kunci] = gambarBaru : delete pratinjau[kunci];
    perubahan++;
    if (posisi === ke) gambar(ke);
  };
  const unggah = function (berkas, tbl) {
    aksi(tbl, function () {
      return perkecil(berkas).then(function (url) {
        return o.kirim(url.split(',')[1]).then(function () {
          berubah(url);
          pesan('Foto tersimpan. Terima kasih.');
        });
      });
    });
  };
  if (pratinjau[kunci]) {
    const img = buat('img');
    img.src = pratinjau[kunci];
    img.alt = o.alt;
    kotak.append(img);
  } else {
    kotak.append(gabung(buat('div', 'foto-kosong'), [gambarSvg('kamera'), buat('p', '', terisi ? o.kosong + ' sudah terkirim' : o.kosong)]));
  }
  if (!terisi) return gabung(kotak, [galeri, kamera, gabung(buat('div', 'foto-pilih'), [foto, pilih])]);
  const lihat = !pratinjau[kunci] && tombol('Lihat', '', function () {
    aksi(lihat, function () {
      return o.ambil().then(function (b) { pratinjau[kunci] = 'data:image/jpeg;base64,' + b; if (posisi === ke) gambar(ke); });
    });
  }, o.apa);
  const hapus = tombol('Hapus', 'bahaya', function () {
    yakin('Hapus foto ini?', 'Ya, hapus', function () {
      aksi(hapus, function () { return o.hapus().then(function () { berubah(); }); });
    }, true);
  }, o.apa);
  return gabung(kotak, [galeri, kamera, gabung(buat('div', 'foto-aksi'), [lihat, pilih, hapus])]);
}
/** Sebagian HP lama gagal membuka foto kamera yang besar dengan cara pertama, jadi ada cara kedua. */
function bukaGambar(berkas) {
  return new Promise(function (selesai) { selesai(createImageBitmap(berkas)); }).catch(function () {
    const g = new Image();
    g.src = URL.createObjectURL(berkas);
    return g.decode().then(function () { return g; });
  });
}
/** Semua foto pembelajaran satu unit dalam satu jendela. Yang pernah dibuka tidak diunduh lagi. */
function lihatFoto(tbl, u) {
  const nomor = [0, 1].filter(function (i) { return (u.foto || [])[i]; });
  aksi(tbl, function () {
    return Promise.all(nomor.map(function (i) {
      const k = u.id + '-' + i;
      return pratinjau[k] || kirimLalu('ambilFoto', [u.id, i + 1]).then(function (b) { return (pratinjau[k] = 'data:image/jpeg;base64,' + b); });
    })).then(function (d) {
      const j = jendela('galeri', 'kamera', 'Foto pembelajaran', d.map(function (url, n) {
        const g = buat('img');
        g.src = url;
        g.alt = 'Foto pembelajaran ' + (nomor[n] + 1) + ', ' + namaUnit(u);
        return g;
      }), [tombol('Tutup', 'utama', function () { j.close(); })]);
    });
  });
}
/** Memperkecil foto di HP: sisi terpanjang 1280 px, JPEG, sekitar 300 KB dan tidak pernah lebih dari 1 MB. */
function perkecil(berkas) {
  return bukaGambar(berkas).then(function (g) {
    const skala = Math.min(1, 1280 / Math.max(g.width, g.height)), k = document.createElement('canvas');
    k.width = Math.max(1, Math.round(g.width * skala));
    k.height = Math.max(1, Math.round(g.height * skala));
    const c = k.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, k.width, k.height);
    c.drawImage(g, 0, 0, k.width, k.height);
    if (g.close) g.close(); else URL.revokeObjectURL(g.src);
    let mutu = 0.8, url = k.toDataURL('image/jpeg', mutu);
    while (url.length * 0.75 > 320 * 1024 && mutu > 0.45) url = k.toDataURL('image/jpeg', mutu -= 0.1);
    if (url.length * 0.75 > 1000 * 1024) throw { jenis: 'ISIAN', pesan: 'Foto terlalu besar. Mohon pilih foto lain.' };
    return url;
  }, function () { throw { jenis: 'ISIAN', pesan: 'Foto ini tidak bisa dibuka. Mohon pilih foto lain.' }; });
}

// ---------- Data masjid ----------
const JENIS_MASJID = [['Masjid', 'Masjid'], ['Menasah', 'Menasah'], ['Mushalla', 'Mushalla'], ['Lainnya', 'Lainnya']];
const MASJID_KOSONG = { status: '', nama: '', jenis: '', alamat: '', foto: false };
/** Benar bila server sudah mengirim data masjid. */
function adaMasjid() { return kec ? !!kec.data.masjid : unit.some(function (u) { return u.masjid; }); }
function kampungKode(kode) {
  let hasil = null;
  Object.keys(WILAYAH).forEach(function (k) {
    WILAYAH[k].forEach(function (d) { if (d[0] === kode) hasil = { kode: kode, nama: d[1], kecamatan: k }; });
  });
  return hasil;
}
function masjidDari(kode) {
  if (kec) return kec.data.masjid[kode] || MASJID_KOSONG;
  return (unit.find(function (u) { return u.kodeKampung === kode; }) || {}).masjid || MASJID_KOSONG;
}
function pasangMasjid(r) {
  const semua = kec ? kec.data.unit.concat(unit) : unit;
  if (kec) kec.data.masjid[r.kode] = r.masjid;
  semua.forEach(function (u) { if (u.kodeKampung === r.kode) u.masjid = r.masjid; });
  ingatData();
}
function judulMasjid(m) { return m.status === 'TIDAK' ? 'Tidak ada masjid' : m.nama || 'Belum diisi'; }
function kelasMasjid(m) { return m.status === 'TIDAK' || (m.nama && m.foto) ? 'selesai' : 'kurang'; }
function barisMasjid(kode, judul, ket, klik) {
  const m = masjidDari(kode);
  return baris('kubah', judul, ket, klik, kelasMasjid(m));
}
/** Kampung resmi milik unit operator, tanpa kembar. */
function kampungOperator() {
  return unit.map(function (u) { return u.kodeKampung; }).filter(function (k, i, s) { return k && s.indexOf(k) === i && kampungKode(k); });
}
/** Masjid di kampung unit ini belum diisi siapa pun. Hanya untuk operator. */
function masjidKosong(u) {
  return !kec && !!u.masjid && !!kampungKode(u.kodeKampung) && !sudahDiisi({ kode: u.kodeKampung });
}
/** Ajakan mengisi data masjid, sesudah data unit terkirim. Hilang sendiri bila sudah diisi. */
function ajakanMasjid(u) {
  if (!u || !masjidKosong(u)) return null;
  return gabung(buat('div', 'tugas ajakan'), [gambarSeni('masjid-kecil'), buat('h2', '', 'Satu lagi, Ustadz/ah'),
    buat('p', 'bantuan', 'Mohon bantu lengkapi data masjid di Kampung ' + kampungKode(u.kodeKampung).nama + '. Hanya sebentar.'),
    tombol('Isi data masjid', 'utama', function () { pergi({ layar: 'masjid', kode: u.kodeKampung, dari: Object.assign({}, posisi, { baru: false }), ajakan: true }); })]);
}
function gambarMasjid(ke) {
  let kode = ke.kode;
  if (!kode) {
    const milik = kampungOperator();
    if (!milik.length) {
      const u = unit[0], i = LANGKAH.findIndex(function (L) { return L.k === 'kampung'; });
      return pasang([ikon('kubah'), buat('h2', '', 'Data masjid'), buat('p', '', 'Pilih kampungnya dulu, supaya data masjid masuk ke kampung yang benar.'),
        buat('p', 'bantuan', 'Bila kampung Ustadz/ah tidak punya masjid, bagian ini boleh dilewati.')],
      [tombol('Pilih kampung', 'utama', function () { pergi({ layar: 'langkah', unit: u.id, i: i, ubah: true, balik: 'masjid' }); })]);
    }
    if (milik.length > 1) {
      return pasang([buat('h2', '', 'Data masjid'), buat('p', 'bantuan', 'Pilih kampungnya.'), gabung(buat('ul'), milik.map(function (k) {
        return barisMasjid(k, kampungKode(k).nama, judulMasjid(masjidDari(k)), function () { pergi({ layar: 'masjid', kode: k, dari: { layar: 'masjid' } }); });
      }))], []);
    }
    kode = milik[0];
  }
  const w = kampungKode(kode), m = masjidDari(kode);
  const nama = isianTeks('Nama masjid, menasah, atau mushalla', m.nama, 100);
  const jenis = kelompok('radio', 'jenis-masjid', JENIS_MASJID, [m.jenis]);
  jenis.setAttribute('aria-label', 'Jenis');
  const alamat = isianTeks('Alamat atau dusun (boleh kosong)', m.alamat, 150);
  const simpan = tombol('Simpan data masjid', 'utama');
  const kirimkan = function (tbl, isian, teks) {
    aksi(tbl, function () {
      return kirimLalu('simpanMasjid', [kode, isian]).then(function (r) {
        pasangMasjid(r);
        if (isian.status === 'TIDAK') delete pratinjau['masjid-' + kode];
        const tuntas = ke.ajakan && (r.masjid.foto || r.masjid.status === 'TIDAK');
        if (tuntas) pergi({ layar: 'beranda' }, true); else gambar(posisi);
        pesan(tuntas ? 'Terima kasih, Ustadz/ah. ' + teks : ke.ajakan ? teks + ' Fotonya boleh ditambahkan sekarang atau nanti.' : teks);
      });
    });
  };
  const tidak = m.status !== 'TIDAK' && tombol('Kampung ini tidak punya masjid', 'ringan', function () {
    yakin((m.nama || m.foto) && 'Hapus data masjid ini? Data dan foto yang sudah ada akan dihapus.', 'Ya, hapus', function () {
      kirimkan(tidak, { status: 'TIDAK' }, 'Tersimpan: kampung ini tidak punya masjid.');
    }, true);
  });
  const buang = kab() && m.status && berikon(tombol('Hapus data masjid', 'bahaya', function () {
    yakin('Hapus data masjid Kampung ' + w.nama + '? ' + (m.status === 'TIDAK' ? 'Catatan "tidak punya masjid"' : 'Nama, jenis, alamat, dan foto masjid') +
      ' akan dikosongkan. Kampungnya tetap ada dan bisa diisi lagi.', 'Ya, hapus data', function () {
      aksi(buang, function () {
        return kirimLalu('kosongkanMasjid', [kode]).then(function (r) {
          pasangMasjid(r);
          delete pratinjau['masjid-' + kode];
          gambar(posisi);
          pesan('Data masjid sudah dihapus. Kampung ' + w.nama + ' bisa diisi lagi.');
        });
      });
    }, true);
  }), 'hapus');
  const foto = kotakUnggah(ke, {
    kunci: 'masjid-' + kode, terisi: m.foto, apa: 'foto masjid', alt: 'Foto masjid', kosong: 'Foto masjid',
    kirim: function (b) { return kirimLalu('simpanFotoMasjid', [kode, b]).then(pasangMasjid); },
    hapus: function () { return kirimLalu('hapusFotoMasjid', [kode]).then(pasangMasjid); },
    ambil: function () { return kirimLalu('ambilFotoMasjid', [kode]); },
  });
  pasang([buat('h2', '', 'Data masjid'), buat('p', 'bantuan', 'Kampung ' + w.nama + ' · Kecamatan ' + w.kecamatan),
    m.status === 'TIDAK' && buat('p', 'lama', 'Tercatat: kampung ini tidak punya masjid. Bila keliru, isi data di bawah.'),
    foto, buat('p', 'bantuan', 'Foto diperkecil otomatis, paling besar 1 MB.'), nama, jenis, alamat, tidak, buang], [simpan], function () {
    const isian = { nama: nama.nilai(), jenis: jenis.nilai()[0], alamat: alamat.nilai() };
    if (!isian.nama) return salahIsi('Tulis nama masjidnya dulu.');
    if (!isian.jenis) return salahIsi('Pilih jenisnya dulu.');
    kirimkan(simpan, isian, 'Data masjid tersimpan.');
  });
}
/** Semua kampung yang menjadi tanggung jawab yang sedang masuk. */
function daftarKampung() {
  const kecamatan = kab() ? Object.keys(WILAYAH).sort() : [kec.data.kecamatan], hasil = [];
  kecamatan.forEach(function (k) {
    (WILAYAH[k] || []).slice().sort(function (a, b) { return urut(a[1], b[1]); }).forEach(function (d) { hasil.push({ kode: d[0], nama: d[1], kecamatan: k }); });
  });
  return hasil;
}
function sudahDiisi(k) { const m = masjidDari(k.kode); return m.status === 'TIDAK' || !!m.nama; }
function ringkasKampung() {
  const semua = daftarKampung();
  return semua.filter(sudahDiisi).length + ' dari ' + semua.length + ' kampung sudah diisi';
}
/** Daftar untuk supervisor dan admin kabupaten. */
function kecMasjid(ke) {
  const semua = daftarKampung(), jumlah = {};
  kec.data.unit.forEach(function (u) { jumlah[u.kodeKampung] = (jumlah[u.kodeKampung] || 0) + 1; });
  const cari = isianCari('Cari kampung atau masjid', ke.cari), isi = buat('div'), ringkas = buat('p', 'bantuan'), hasil = buat('div');
  const kc = kab() && isianPilih('Kecamatan', 'Semua kecamatan', daftarKecamatan(), ke.kecamatan);
  const saring = isianPilih('Tampilkan', 'Semua kampung', []);
  const cocokSaring = {
    belum: function (k) { return !sudahDiisi(k); }, ada: function (k) { return !!masjidDari(k.kode).nama; },
    tidak: function (k) { return masjidDari(k.kode).status === 'TIDAK'; },
  };
  const diKecamatan = function () { return semua.filter(function (k) { return !kc || !kc.nilai() || k.kecamatan === kc.nilai(); }); };
  /** Angka di pilihan mengikuti kecamatan yang dipilih. */
  const isiSaring = function (nilai) {
    const d = diKecamatan();
    isiPilihan(saring.pilih, 'Semua (' + d.length + ')', [['belum', 'Belum diisi'], ['ada', 'Ada masjid'], ['tidak', 'Tidak ada masjid']].map(function (p) {
      return [p[0], p[1] + ' (' + d.filter(cocokSaring[p[0]]).length + ')'];
    }));
    saring.pilih.value = nilai || '';
    saring.segarkan();
  };
  const lagi = tombol('Tampilkan semua', '', function () { ke.semua = true; history.replaceState(ke, ''); isiDaftar(); });
  const isiDaftar = function () {
    const q = polos(cari.nilai()), s = saring.nilai();
    const lingkup = diKecamatan();
    ringkas.textContent = lingkup.filter(sudahDiisi).length + ' dari ' + lingkup.length + ' kampung sudah diisi';
    const cocok = lingkup.filter(function (k) {
      if (s && !cocokSaring[s](k)) return false;
      return polos(k.nama + ' ' + masjidDari(k.kode).nama).indexOf(q) >= 0;
    });
    const tampilnya = ke.semua ? cocok : cocok.slice(0, MAKS_BARIS);
    let judul = '', ul;
    isi.replaceChildren();
    tampilnya.forEach(function (k) {
      if (k.kecamatan !== judul) {
        judul = k.kecamatan;
        ul = buat('ul');
        isi.append(buat('p', 'subjudul', 'Kecamatan ' + judul), ul);
      }
      const m = masjidDari(k.kode);
      const ket = [judulMasjid(m), m.nama && !m.foto && 'belum ada foto', jumlah[k.kode] && jumlah[k.kode] + ' unit TPA'].filter(Boolean).join(' · ');
      ul.append(barisMasjid(k.kode, k.nama, ket, function () { pergi({ layar: 'masjid', kode: k.kode, dari: Object.assign({}, ke, { y: window.scrollY }) }); }));
    });
    if (!cocok.length) isi.append(buat('p', 'bantuan', 'Tidak ada yang cocok.'));
    lagi.hidden = tampilnya.length === cocok.length;
    lagi.textContent = 'Tampilkan semua (' + cocok.length + ')';
  };
  const berubah = function () {
    Object.assign(ke, { cari: cari.nilai(), kecamatan: kc ? kc.nilai() : '', saring: saring.nilai(), y: 0, semua: false });
    history.replaceState(ke, '');
    hasil.replaceChildren();
    isiDaftar();
  };
  cari.addEventListener('input', berubah);
  saring.pilih.addEventListener('change', berubah);
  if (kc) kc.pilih.addEventListener('change', function () { isiSaring(saring.nilai()); berubah(); });
  isiSaring(ke.saring);
  isiDaftar();
  pasang([buat('h2', '', 'Data masjid'), gabung(buat('div', kc ? 'penyaring tiga' : 'penyaring'), [cari, kc, saring]),
    kab() && duaUnduhan('Masjid', 'Data masjid', hasil, function () { return [kc.nilai(), saring.nilai()]; }),
    kab() && buat('p', 'bantuan', 'Berkas mengikuti pilihan Kecamatan dan Tampilkan.'), hasil, ringkas, isi, lagi], []);
}

// ---------- Dokumentasi kegiatan (tidak wajib) ----------
let kegiatan = {}, kegiatanDimuat = {}; // hanya selama aplikasi terbuka
const MAKS_FOTO_KEGIATAN = 3;
/** Mengambil daftar dari server. idTpa kosong berarti semua unit yang boleh dibuka. */
function muatKegiatan(idTpa) {
  return siap.then(function () { return panggil('daftarKegiatan', [token, idTpa || ''], true); }).then(function (d) {
    Object.keys(kegiatan).forEach(function (k) { if (!idTpa || kegiatan[k].idTpa === idTpa) delete kegiatan[k]; });
    d.forEach(function (x) { kegiatan[x.id] = x; });
    kegiatanDimuat[idTpa || ''] = Date.now();
  });
}
/** Mengisi layar kosong sambil menunggu server, dengan tombol bila sinyal putus. */
function tungguKegiatan(ke, idTpa, judul) {
  pasang([buat('h2', '', judul), gabung(buat('p', 'bantuan'), [buat('span', 'loading loading-spinner'), ' Sedang membuka…'])], []);
  muatKegiatan(idTpa).then(function () { if (posisi === ke) gambar(ke); }, function (g) {
    if (aksesHilang(g) || posisi !== ke) return;
    pasang([buat('h2', '', judul), buat('p', '', g.pesan || 'Ada gangguan.')], [tombol('Coba lagi', 'utama', function () { gambar(ke); })]);
  });
}
function unitKegiatan(id) { return kec ? unitKec(id) : unit.find(function (u) { return u.id === id; }); }
function gambarKegiatan(ke) {
  const khusus = ke.unit || '', judul = 'Dokumentasi kegiatan', kunci = kegiatanDimuat[khusus] || kec ? khusus : '';
  if (!kegiatanDimuat[kunci]) return tungguKegiatan(ke, khusus, judul);
  // Daftar lama tetap tampil selama yang baru diambil.
  if (Date.now() - kegiatanDimuat[kunci] > 60000) {
    kegiatanDimuat[kunci] = Date.now();
    muatKegiatan(khusus).then(function () { if (posisi === ke && !sibuk && !/^INPUT$/.test((document.activeElement || {}).tagName)) gambar(ke); }, aksesHilang);
  }
  const semua = Object.keys(kegiatan).map(function (k) { return kegiatan[k]; })
    .filter(function (x) { return (!khusus || x.idTpa === khusus) && unitKegiatan(x.idTpa); })
    .sort(function (a, b) { return urut(b.tanggal, a.tanggal); });
  const ul = buat('ul'), kosong = buat('p', 'bantuan', 'Tidak ada yang cocok.'), cari = isianCari('Cari kegiatan atau tempat', ke.cari);
  const kc = kab() && !khusus && isianPilih('Kecamatan', 'Semua kecamatan', daftarKecamatan(), ke.kecamatan);
  const isi = function () {
    const q = polos(cari.nilai());
    const cocok = semua.filter(function (x) {
      const u = unitKegiatan(x.idTpa);
      return (!kc || !kc.nilai() || u.kecamatan === kc.nilai()) && polos(x.judul + ' ' + u.nama + ' ' + u.kampung).indexOf(q) >= 0;
    });
    ul.replaceChildren.apply(ul, cocok.map(function (x) {
      const u = unitKegiatan(x.idTpa), n = x.foto.filter(Boolean).length;
      return baris('kalender', x.judul, [tanggal(x.tanggal), !khusus && (kec || unit.length > 1) && namaUnit(u), kab() && !khusus && u.kecamatan, n ? n + ' foto' : 'belum ada foto'].filter(Boolean).join(' · '),
        function () { pergi({ layar: 'kegiatan-lihat', unit: x.idTpa, id: x.id, dari: Object.assign({}, ke, { y: window.scrollY }) }); });
    }));
    ul.hidden = !cocok.length;
    kosong.hidden = !!cocok.length;
  };
  const berubah = function () {
    Object.assign(ke, { cari: cari.nilai(), kecamatan: kc ? kc.nilai() : '', y: 0 });
    history.replaceState(ke, '');
    isi();
  };
  cari.addEventListener('input', berubah);
  if (kc) kc.pilih.addEventListener('change', berubah);
  isi();
  const boleh = !kec || khusus, u = khusus && unitKegiatan(khusus);
  pasang([buat('h2', '', judul), u && kec && buat('p', 'bantuan', namaUnit(u) + ' · Kecamatan ' + u.kecamatan)].concat(semua.length
    ? [(kec || semua.length > 5) && !khusus && gabung(buat('div', 'penyaring'), [cari, kc]), ul, kosong]
    : [gambarSeni('kegiatan', 'seni-kosong'), buat('p', '', boleh ? 'Belum ada kegiatan. Contohnya wisuda santri, pesantren kilat, atau peringatan Maulid.' : 'Belum ada kegiatan yang dikirim operator.'),
      boleh && buat('p', 'bantuan', 'Bagian ini tidak wajib. Laporan triwulan tetap bisa dikirim tanpa kegiatan.')]),
  [boleh && berikon(tombol('Tambah kegiatan', 'utama', function () { pergi({ layar: 'kegiatan-isi', unit: khusus || unit[0].id, dari: ke }); }), 'tambah')]);
}
/** Satu kegiatan: keterangan dan fotonya. Foto dikirim di sini supaya tulisan yang sedang diisi tidak hilang. */
function gambarKegiatanLihat(ke) {
  const x = kegiatan[ke.id], u = unitKegiatan(ke.unit);
  if (!x && !ke.dicari) {
    ke.dicari = true;
    return tungguKegiatan(ke, ke.unit, 'Kegiatan');
  }
  if (!x || !u) return pasang([buat('h2', '', 'Kegiatan ini sudah dihapus')], []);
  const isi = [buat('h2', '', x.judul), buat('p', 'bantuan', tanggal(x.tanggal) + ' · ' + namaUnit(u) + (kab() ? ' · Kecamatan ' + u.kecamatan : '')), x.keterangan && kartu(x.keterangan),
    buat('p', 'bantuan', 'Paling banyak ' + MAKS_FOTO_KEGIATAN + ' foto, boleh menyusul. Mohon izin wali bila wajah santri terlihat jelas.')];
  for (let i = 0; i < MAKS_FOTO_KEGIATAN; i++) if (!i || x.foto[i] || x.foto[i - 1]) isi.push(kotakFotoKegiatan(ke, x, i));
  const buang = berikon(tombol('Hapus kegiatan ini', 'bahaya', function () {
    yakin('Hapus kegiatan "' + x.judul + '"? Fotonya ikut dihapus dan tidak bisa dikembalikan.', 'Ya, hapus', function () {
      aksi(buang, function () {
        return kirimLalu('hapusKegiatan', [x.idTpa, x.id]).then(function () {
          delete kegiatan[x.id];
          pergi(mundur(ke), true, 'mundur');
          pesan('Kegiatan sudah dihapus.');
        });
      });
    }, true);
  }), 'hapus');
  isi.push(berikon(tombol('Ubah keterangan', '', function () { pergi({ layar: 'kegiatan-isi', unit: x.idTpa, id: x.id, dari: ke }); }), 'ubah'), buang);
  pasang(isi, [tombol('Selesai', 'utama', function () { pergi(mundur(ke), false, 'mundur'); })]).classList.add('renggang');
}
function kotakFotoKegiatan(ke, x, i) {
  const simpan = function (r) { kegiatan[r.id] = r; };
  return kotakUnggah(ke, {
    kunci: x.id + '-' + i, terisi: x.foto[i], apa: 'foto ' + (i + 1), alt: 'Foto kegiatan ' + (i + 1), kosong: 'Foto ' + (i + 1) + (i ? ' (boleh kosong)' : ''),
    kirim: function (b) { return kirimLalu('simpanFotoKegiatan', [x.idTpa, x.id, i + 1, b]).then(simpan); },
    hapus: function () { return kirimLalu('hapusFotoKegiatan', [x.idTpa, x.id, i + 1]).then(simpan); },
    ambil: function () { return kirimLalu('ambilFotoKegiatan', [x.idTpa, x.id, i + 1]); },
  });
}
function hariIniAceh() { return new Date(Date.now() + TAKENGON.zona * 36e5).toISOString().slice(0, 10); }
function gambarKegiatanIsi(ke) {
  const x = ke.id && kegiatan[ke.id];
  if (ke.id && !x) return gambarKegiatanLihat(ke);
  // Nomor dibuat sekali di HP, jadi kiriman yang terulang tidak menjadi dua kegiatan.
  if (!ke.baru) {
    ke.baru = 'KEG-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), function (n) { return n.toString(16).padStart(2, '0'); }).join('');
    history.replaceState(ke, '');
  }
  const mana = !x && !kec && unit.length > 1 && isianPilih('Tempat mengaji', 'Pilih tempat mengaji', unit.map(function (u) { return [u.id, namaUnit(u)]; }), ke.unit);
  const judul = isianTeks('Nama kegiatan', x ? x.judul : '', 100), hari = isianTeks('Tanggal kegiatan', '', 10), ket = buat('label', '', 'Keterangan (boleh kosong)'), area = buat('textarea', 'textarea');
  const iHari = hari.querySelector('input'), simpan = tombol('Simpan', 'utama');
  judul.querySelector('input').placeholder = 'Contoh: Wisuda santri';
  iHari.type = 'date';
  iHari.max = hariIniAceh();
  iHari.min = '2020-01-01';
  iHari.value = x ? x.tanggal : hariIniAceh();
  area.maxLength = 500;
  area.value = x ? x.keterangan : '';
  ket.append(area);
  pasang([buat('h2', '', x ? 'Ubah keterangan kegiatan' : 'Tambah kegiatan'), mana, judul, hari, ket, !x && buat('p', 'bantuan', 'Fotonya ditambahkan setelah disimpan.')], [simpan], function () {
    const id = mana ? mana.nilai() : ke.unit;
    if (!id) return salahIsi('Pilih tempat mengajinya dulu.');
    if (!judul.nilai()) return salahIsi('Tulis nama kegiatannya dulu.');
    if (!iHari.value) return salahIsi('Pilih tanggal kegiatannya dulu.');
    if (iHari.value > hariIniAceh()) return salahIsi('Tanggalnya belum lewat. Isi setelah kegiatannya selesai.');
    aksi(simpan, function () {
      return kirimLalu('simpanKegiatan', [id, x ? x.id : ke.baru, { judul: judul.nilai(), tanggal: iHari.value, keterangan: area.value }]).then(function (r) {
        kegiatan[r.id] = r;
        pergi(x ? ke.dari : { layar: 'kegiatan-lihat', unit: r.idTpa, id: r.id, dari: ke.dari }, true);
        pesan(x ? 'Perubahan tersimpan.' : 'Kegiatan tersimpan. Sekarang boleh menambahkan fotonya.');
      });
    });
  });
}

// ---------- Melaporkan kesalahan lain ----------
function gambarLapor(ke) {
  const u = kini();
  if (ke.terkirim) {
    pasang([buat('p', '', 'Laporan akan diperiksa pengurus kecamatan atau kabupaten.')],
      [tombol('Kembali ke halaman depan', 'utama', function () { pergi(awal()); })]);
    el('layar-isi').prepend(sampul('Laporan terkirim', 'Terima kasih', '', true));
    return;
  }
  const w = kelompok('radio', 'salah', SALAH.map(function (s) { return s.slice(0, 2); }), [], true);
  const ket = buat('label', '', ''), teks = buat('span'), area = buat('textarea', 'textarea');
  area.maxLength = 300;
  gabung(ket, [teks, area]).hidden = true;
  w.addEventListener('change', function () {
    const s = SALAH.find(function (x) { return x[0] === w.nilai()[0]; });
    ket.hidden = !s[2];
    teks.textContent = s[2] || '';
    if (s[2]) ket.scrollIntoView({ block: 'center' });
  });
  const kirimkan = tombol('Kirim laporan', 'utama');
  pasang([buat('h2', '', 'Bagian manakah yang perlu diperbaiki?'), kartu(namaUnit(u), infoUnit(u)), w, ket], [kirimkan], function () {
    const jenis = w.nilai()[0];
    if (!jenis) return salahIsi('Pilih salah satu dulu.');
    if (!ket.hidden && !area.value.trim()) return salahIsi(teks.textContent + '.');
    aksi(kirimkan, function () {
      return kirimLalu('kirimKoreksi', [u.id, jenis, ket.hidden ? '' : area.value]).then(function () {
        pergi({ layar: 'lapor', unit: u.id, terkirim: true }, true);
      });
    });
  });
}

// ---------- Ringkasan ----------
/** Isi satu bagian untuk ditampilkan, atau kosong bila belum diperiksa. */
function nilaiBagian(u, L) {
  if (L.k === 'kampung' && !u.kodeKampung) return '';
  if (L.k === 'santri' && santriKurang(u)) return '';
  if (L.k === 'foto') {
    const n = (u.foto || []).filter(Boolean).length;
    return n ? n + ' foto terkirim' : 'Belum ada, boleh menyusul';
  }
  if (L.k !== 'ustadz') return tampilNilai(L.k, u);
  const orang = aktif(u);
  if (orang.some(belum)) return '';
  return orang.length ? orang.length + ' orang: ' + orang.map(function (x) { return x.nama; }).join(', ') : 'Belum ada yang terdata';
}
function gambarRingkas(ke) {
  const u = kini();
  const nilai = function (L) { return nilaiBagian(u, L); };
  const kurang = LANGKAH.filter(function (L) { return !nilai(L); });
  const lengkap = u.dikonfirmasi && !kurang.length;
  const ul = buat('ul');
  LANGKAH.forEach(function (L, i) {
    const v = nilai(L), tidakCukup = L.k === 'santri' && santriKurang(u);
    const lihat = L.k === 'foto' && (u.foto || []).some(Boolean) && tombol('Lihat', '', function () { lihatFoto(lihat, u); }, 'foto pembelajaran');
    ul.append(gabung(buat('li', lihat ? 'lipat' : ''), [
      gabung(buat('div'), [buat('p', 'ket', L.label), v ? buat('p', '', v) : buat('p', santriMenunggu(u) && tidakCukup ? 'tunggu' : 'kurang', tidakCukup ? ketKurang(u) : 'Belum diperiksa')]), lihat,
      tombol(v || (tidakCukup && santriMenunggu(u)) ? 'Ubah' : tidakCukup ? 'Perbaiki' : 'Isi', v || (tidakCukup && santriMenunggu(u)) ? '' : 'utama', function () { pergi({ layar: 'langkah', unit: u.id, i: i, ubah: true }); }, L.label)]));
  });
  const lapor = tombol('Laporkan kesalahan lain', 'ringan', function () { pergi({ layar: 'lapor', unit: u.id, dari: { layar: 'ringkas', unit: u.id } }); });
  const isi = [], bawah = [];
  const ajakan = lengkap && ajakanMasjid(u);
  if (ajakan) isi.push(ajakan);
  if (lengkap) isi.push(buat('p', 'bantuan', 'Tekan Ubah hanya bila ada perubahan.'));
  else isi.push(buat('h2', '', kurang.length === 1 && santriMenunggu(u) ? 'Menunggu persetujuan admin kabupaten' : kurang.length ? 'Masih ada ' + kurang.length + ' yang perlu dilengkapi' : 'Apakah semua sudah benar?'));
  isi.push(ul);
  if (kurang.length === 1 && santriMenunggu(u)) isi.push(buat('p', 'bantuan', 'Data lain sudah lengkap. Setelah disetujui, buka lagi halaman ini untuk mengirim data.'));
  else if (kurang.length) isi.push(buat('p', 'bantuan', 'Belum tahu jawabannya? Tidak apa-apa. Yang sudah diisi tersimpan. Boleh dilanjutkan kapan saja.'));
  isi.push(lapor);
  if (!u.dikonfirmasi && !kurang.length) {
    const b = tombol('Ya, semua benar. Kirim', 'utama', function () {
      aksi(b, function () {
        return kirimLalu('konfirmasiData', [u.id]).then(function () {
          u.dikonfirmasi = true;
          if (u.laporan) Object.assign(u.laporan, { dikirim: new Date().toISOString(), berubah: false });
          pergi({ layar: 'ringkas', unit: u.id, baru: true }, true);
        });
      });
    });
    bawah.push(b);
  } else if (lengkap && belumLapor(u)) {
    bawah.push(tombol('Kirim ' + u.laporan.judul.replace('Triwulan', 'laporan Triwulan'), 'utama', function () { keLaporan(u); }));
  } else if (kec || unit.length > 1) {
    bawah.push(tombol('Lihat tempat mengaji lain', '', function () { pergi({ layar: kec ? 'k-daftar' : 'beranda' }); }));
  }
  pasang(isi, bawah);
  if (lengkap) {
    el('layar-isi').prepend(sampul(ke.baru ? 'Selesai, terima kasih' : 'Data sudah lengkap', namaUnit(u),
      ke.baru ? 'Data' + (u.laporan ? ' dan laporan ' + u.laporan.judul : '') + ' sudah kami terima.' + (ajakan ? '' : ' Halaman ini boleh ditutup.') : infoUnit(u), true));
  }
}

// ---------- Laporan triwulan ----------
function belumLapor(u) { return !!u.laporan && (!u.laporan.dikirim || u.laporan.berubah); }
function ketLaporan(u) {
  return !u.laporan.dikirim ? 'Belum dikirim' : u.laporan.berubah ? 'Data berubah, mohon kirim lagi' : 'Dikirim ' + tanggal(u.laporan.dikirim);
}
function keLaporan(u) {
  pergi({ layar: 'laporan', unit: u.id, dari: kec || unit.length > 1 ? { layar: kec ? 'k-unit' : 'laporan', unit: kec ? u.id : undefined } : undefined });
}
function gambarLaporan(ke) {
  if (!ke.unit && unit.length > 1) return daftarLaporan();
  if (!ke.unit) idUnit = unit[0].id;
  const u = kini(), L = u.laporan;
  if (!L) return pasang([buat('h2', '', 'Laporan sedang ditutup'), buat('p', 'bantuan', 'Laporan dibuka oleh admin kabupaten setiap triwulan.')], []);
  const judul = [buat('h2', '', 'Laporan ' + L.judul), buat('p', 'bantuan', L.bulan.replace('s/d', 'sampai') + (kec || unit.length > 1 ? ' · ' + namaUnit(u) : ''))];
  const keData = function () { pergi({ layar: 'ringkas', unit: u.id }); };
  if (WAJIB.some(function (x) { return !nilaiBagian(u, x); })) {
    return pasang(judul.concat(buat('p', '', santriMenunggu(u) ? 'Jumlah santri sedang menunggu persetujuan admin kabupaten. Setelah disetujui dan data lengkap, laporannya bisa dikirim.' : 'Mohon lengkapi data dulu. Setelah itu laporannya bisa dikirim.')), [tombol(santriMenunggu(u) ? 'Lihat data' : 'Lengkapi data', 'utama', keData)]);
  }
  if (!belumLapor(u)) {
    return pasang(judul.concat(kartu('Sudah dikirim', tanggal(L.dikirim)), isiLaporan(u, true),
      buat('p', 'bantuan', 'Bila ada perubahan, ubah datanya, lalu kirim lagi dari halaman ini.')), [tombol('Lihat dan ubah data', '', keData)]);
  }
  const isi = judul.concat(L.dikirim ? buat('p', 'lama', 'Data berubah sesudah laporan dikirim. Mohon periksa, lalu kirim lagi.') : [],
    buat('p', 'subjudul', 'Berapakah jumlah santri saat ini?'));
  const baca = formSantri(isi, u);
  isi.push(buat('p', 'subjudul', 'Isian lain'), isiLaporan(u));
  isi.push(tombol('Ada yang salah, ubah data', 'ringan', keData));
  const kirimkan = tombol('Kirim laporan', 'utama');
  pasang(isi, [kirimkan], function () {
    const baru = baca();
    if (!baru) return;
    if (JSON.stringify(baru.santri) !== JSON.stringify(u.santri)) simpanLokal(u, baru);
    aksi(kirimkan, function () {
      return kirimLalu('kirimLaporan', [u.id]).then(function (d) {
        terima(d);
        arah = 'maju';
        gambar(posisi);
        pesan('Laporan terkirim. Terima kasih.');
      });
    });
  });
}
/** Isian yang diambil otomatis dari data terakhir. */
function isiLaporan(u, denganSantri) {
  const orang = aktif(u), n = function (jk) { return orang.filter(function (x) { return x.jk === jk; }).length; };
  const isi = [['Ustadz/ah', orang.length + ' orang (' + n('PA') + ' laki-laki, ' + n('PI') + ' perempuan)'],
    ['Waktu belajar', u.hari + ', ' + u.pukul], ['Tempat', tampilNilai('tempat', u)], ['Kepala unit', u.kepala_unit]];
  if (denganSantri) isi.unshift(['Santri', tampilNilai('santri', u)]);
  return gabung(buat('ul'), isi.map(function (x) {
    return gabung(buat('li'), [gabung(buat('div'), [buat('p', 'ket', x[0]), buat('p', '', x[1])])]);
  }));
}
function daftarLaporan() {
  const L = unit.find(function (u) { return u.laporan; }).laporan;
  pasang([buat('h2', '', 'Laporan ' + L.judul), buat('p', 'bantuan', L.bulan.replace('s/d', 'sampai')), gabung(buat('ul'), unit.map(function (u) {
    return baris(huruf(u.nama), namaUnit(u), ketLaporan(u), function () { keLaporan(u); }, belumLapor(u) ? 'kurang' : 'selesai');
  }))], []);
}

// ---------- Admin kecamatan ----------
function unitKec(id) { return kec.data.unit.find(function (u) { return u.id === id; }); }
function tanggal(w) {
  const d = new Date(w);
  return isNaN(d) ? '' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
}
const STATUS = { selesai: 'Sudah selesai', sebagian: 'Belum lengkap', kosong: 'Belum dimulai' };
function statusUnit(u) {
  if (u.dikonfirmasi && WAJIB.every(function (L) { return nilaiBagian(u, L); })) return 'selesai';
  return pernah(u) || u.dikonfirmasi || u.ustadz.some(function (x) { return !x.belumDicek; }) ? 'sebagian' : 'kosong';
}
/** Baris besar yang bisa ditekan seluruhnya. namaIkon: nama ikon, elemen jadi (huruf, cincin), atau kosong. */
function baris(namaIkon, judul, ket, klik, kelasKet) {
  const b = gabung(tombol('', 'baris', klik), [typeof namaIkon === 'string' ? namaIkon && tanda(namaIkon) : namaIkon,
    gabung(buat('span', 'teks'), [buat('b', '', judul), buat('small', kelasKet, ket)]), gambarSvg('kanan', 'panah')]);
  return gabung(buat('li', 'penuh'), [b]);
}
function bukaUnit(id) {
  kec.asal = Object.assign({}, posisi, { y: window.scrollY });
  pergi({ layar: 'k-unit', unit: id });
}

function kecAwal() {
  const d = kec.data, n = { selesai: 0, sebagian: 0, kosong: 0 };
  d.unit.forEach(function (u) { n[statusUnit(u)]++; });
  const cek = perluDiperiksa();
  const ket = [[cek.pendaftar.length, 'pendaftar baru'], [cek.usulan.length, 'usulan'], [cek.koreksi.length, 'laporan kesalahan'], [cek.unit.length, 'usulan unit TPA'], [cek.santri.length, 'jumlah santri']]
    .filter(function (x) { return x[0]; }).map(function (x) { return x.join(' '); }).join(', ');
  const keluar = kec.lihat ? tombol('Selesai melihat', 'ringan', selesaiLihat) : tombol('Keluar dari HP ini', 'ringan', function () {
    yakin('Keluar dari HP ini? Untuk masuk lagi perlu nomor HP dan password.', 'Ya, keluar', function () { keluarkan(keluar); });
  });
  const L = (d.unit.find(function (u) { return u.laporan; }) || {}).laporan;
  const keDaftar = function (saring) { return function () { pergi({ layar: 'k-daftar', saring: saring }); }; };
  const usul = (d.usulanUnit || []).filter(function (x) { return x.status === 'BARU'; }).length;
  const buka = function (layar) { return function () { pergi({ layar: layar }); }; };
  const cari = gabung(tombol('', 'cari-pil', function () {
    pergi({ layar: 'k-daftar' });
    el('layar-isi').querySelector('.kotak-cari input').focus();
  }), [gambarSvg('cari'), buat('span', '', 'Cari tempat atau ustadz/ah'), gabung(buat('i', 'bulat'), [gambarSvg('kanan')])]);
  const menunya = [petak('kompas', 'sage', 'Tempat', d.unit.length + ' unit', buka('k-daftar'), 'Tempat mengaji'),
    (kab() || L) && petak('laporan', 'persik', 'Laporan', L ? d.unit.length - d.unit.filter(belumLapor).length + ' dari ' + d.unit.length : 'Triwulan', kab() ? buka('k-laporan') : keDaftar('laporan'), L ? 'Laporan ' + L.judul : 'Laporan triwulan'),
    adaMasjid() && petak('masjid-kecil', 'mint', 'Masjid', ringkasKampung().replace(/ kampung.*/, ' kampung'), buka('k-masjid'), 'Data masjid per kampung'),
    petak('kegiatan', 'lila', 'Kegiatan', 'Dari operator', buka('kegiatan'), 'Dokumentasi kegiatan')];
  pasang([sapaan("Assalamu'alaikum" + (d.supervisor ? ', ' + namaSaja(d.supervisor) : ''), wilayahAdmin(d.kecamatan)), kartuQuran(), cari,
    gabung(buat('ul', 'angka'), Object.keys(STATUS).reverse().map(function (k) { return baris('', n[k].toLocaleString('id-ID'), STATUS[k], keDaftar(k)); })),
    ket && gabung(buat('ul'), [baris('centang', 'Perlu diperiksa', ket, buka('k-periksa'), 'kurang')]),
    gabung(buat('ul', 'petak'), menunya.concat(kab() ? petakKab() : [
      d.usulanUnit && petak('tambah', 'persik', 'Usul unit', usul ? usul + ' menunggu' : 'Unit TPA baru', buka('k-usul'), 'Usulkan unit TPA baru'),
      petak('perisai', 'langit', 'Periksa', ket ? 'Ada yang menunggu' : 'Tidak ada', buka('k-periksa'), 'Halaman periksa'),
      petak('jam', 'lila', 'Riwayat', 'Ustadz/ah', buka('k-riwayat'), 'Riwayat ustadz/ah')])), kartuAyat()]
    .concat(kab() ? berandaKab() : [], tautanPanduan(kab() ? 'kabupaten' : 'supervisor'), berikon(keluar, 'keluar')), []);
  el('layar-isi').prepend(kepalaBeranda(Math.floor(n.selesai / (d.unit.length || 1) * 100) + '%', n.selesai + ' dari ' + d.unit.length + ' selesai'));
  isiSalat();
  segarkanKec();
}

/** Yang masih menunggu keputusan. Yang sudah diteruskan hanya menunggu admin kabupaten. */
function perluDiperiksa() {
  const d = kec.data, baru = function (x) { return kab() || !x.diteruskan; };
  return {
    pendaftar: d.unit.filter(function (u) { return d.akses[u.id] && d.akses[u.id].baru; }),
    usulan: d.usulan.filter(function (x) { return baru(x) && !x.didaftar; }), koreksi: d.koreksi.filter(baru),
    unit: kab() ? (d.usulanUnit || []).filter(function (x) { return x.status === 'BARU' && !x.didaftar; }) : [],
    santri: kab() ? d.unit.filter(santriMenunggu) : [],
  };
}

/** Ada sesuatu yang bisa dikosongkan: isian operator atau foto. */
function adaIsian(u) { return statusUnit(u) !== 'kosong' || (u.foto || []).some(Boolean); }
/** Tombol di halaman unit, hanya untuk admin kabupaten: mengosongkan isian. Unitnya tetap ada, layar tetap di halaman ini. */
function hapusIsian(u) {
  const b = tombol('Hapus isian data', 'bahaya', function () {
    yakin('Hapus isian data ' + namaUnit(u) + '? Profil, jumlah santri, foto, dan laporan triwulan yang sedang dibuka akan dikosongkan. ' +
      'Unit, nama ustadz/ah, dan nomor operatornya tetap ada.', 'Ya, hapus isian', function () {
      ubahKab(b, 'kosongkanUnit', [u.id], null, 'Isian sudah dihapus. ' + namaUnit(u) + ' tetap ada dan bisa diisi lagi.', function () {
        [0, 1].forEach(function (i) { delete pratinjau[u.id + '-' + i]; });
      });
    }, true);
  });
  return berikon(b, 'hapus');
}
const MAKS_BARIS = 60;
function kecDaftar(ke) {
  const semua = kec.data.unit.slice().sort(urutNama).map(function (u) {
    return { u: u, status: statusUnit(u), nama: polos(u.nama + ' ' + u.kampung + ' ' + u.no_unit), hp: (kec.data.akses[u.id] || {}).hp || '', operator: (kec.data.akses[u.id] || {}).nama || '', orang: aktif(u).map(function (x) { return [polos(x.nama), x.nama]; }) };
  });
  const cocokSaring = {
    nomor: function (x) { return !!kec.data.akses[x.u.id]; }, tanpanama: function (x) { return !!x.hp && !x.operator; },
    laporan: function (x) { return belumLapor(x.u); }, catatan: function (x) { return !!x.u.catatan; },
    ragu: function (x) { return aktif(x.u).some(function (o) { return o.ragu; }); },
  };
  const cari = isianCari('Cari tempat atau nama orang', ke.cari), ul = buat('ul'), kosong = buat('p', 'bantuan', 'Tidak ada yang cocok.');
  const kc = kab() && isianPilih('Kecamatan', 'Semua kecamatan', daftarKecamatan(), ke.kecamatan);
  const saring = isianPilih('Tampilkan', 'Semua', []);
  const lagi = tombol('Tampilkan semua', '', function () { ke.semua = true; history.replaceState(ke, ''); isiDaftar(); });
  const diKecamatan = function () { return semua.filter(function (x) { return !kc || !kc.nilai() || x.u.kecamatan === kc.nilai(); }); };
  const lolos = function (x, s) { return !s || (cocokSaring[s] ? cocokSaring[s](x) : x.status === s); };
  /** Angka di pilihan mengikuti kecamatan yang dipilih. */
  const isiSaring = function (nilai) {
    const d = diKecamatan(), pilihan = Object.keys(STATUS).map(function (s) { return [s, STATUS[s]]; });
    pilihan.push(['nomor', 'Sudah ada nomor HP'], ['tanpanama', 'Nama operator belum diisi']);
    if (d.some(function (x) { return x.u.laporan; })) pilihan.push(['laporan', 'Belum kirim laporan']);
    if (kab()) pilihan.push(['catatan', 'Ada catatan'], ['ragu', 'Jenis kelamin meragukan']);
    isiPilihan(saring.pilih, 'Semua (' + d.length + ')', pilihan.map(function (p) {
      return [p[0], p[1] + ' (' + d.filter(function (x) { return lolos(x, p[0]); }).length + ')'];
    }));
    saring.pilih.value = nilai || '';
    saring.segarkan();
  };
  const isiDaftar = function () {
    const q = polos(cari.nilai()), s = saring.nilai(), cocok = [];
    // Bila yang ditulis angka, dicari juga di nomor HP operator.
    const angka = /^[\d\s+-]{5,}$/.test(cari.nilai()) ? cari.nilai().replace(/\D/g, '').replace(/^62/, '0') : '';
    diKecamatan().forEach(function (x) {
      if (!lolos(x, s)) return;
      if (x.nama.indexOf(q) >= 0 || (angka && x.hp.indexOf(angka) >= 0)) return cocok.push([x, '']);
      const o = x.orang.find(function (y) { return y[0].indexOf(q) >= 0; });
      if (o) cocok.push([x, o[1]]); else if (polos(x.operator).indexOf(q) >= 0) cocok.push([x, 'Operator: ' + x.operator]);
    });
    const tampilnya = ke.semua ? cocok : cocok.slice(0, MAKS_BARIS);
    ul.replaceChildren.apply(ul, tampilnya.map(function (c) {
      const x = c[0], u = x.u;
      return baris(huruf(u.nama), namaUnit(u), c[1] ? c[1] : [kc && !kc.nilai() ? u.kecamatan : u.kampung, STATUS[x.status], x.operator, x.hp && 'HP ' + tulisNomor(x.hp)].filter(Boolean).join(' · '),
        function () { bukaUnit(u.id); }, c[1] ? '' : x.status);
    }));
    ul.hidden = !cocok.length;
    kosong.hidden = !!cocok.length;
    lagi.hidden = tampilnya.length === cocok.length;
    lagi.textContent = 'Tampilkan semua (' + cocok.length + ')';
  };
  const berubah = function () {
    Object.assign(ke, { cari: cari.nilai(), saring: saring.nilai(), kecamatan: kc ? kc.nilai() : '', y: 0, semua: false });
    history.replaceState(ke, '');
    isiDaftar();
  };
  cari.addEventListener('input', berubah);
  saring.pilih.addEventListener('change', berubah);
  if (kc) kc.pilih.addEventListener('change', function () { isiSaring(saring.nilai()); berubah(); });
  isiSaring(ke.saring);
  isiDaftar();
  pasang([buat('h2', '', 'Tempat mengaji'), gabung(buat('div', kc ? 'penyaring tiga' : 'penyaring'), [cari, kc, saring]), ul, kosong, lagi], []);
}

function kosongan(namaIkon, teks) { return gabung(buat('div', 'kosongan'), [tanda(namaIkon), buat('p', 'bantuan', teks)]); }
function tautanPanduan(bagian) {
  const a = berikon(buat('a', 'btn btn-outline', 'Panduan penggunaan'), 'buku');
  a.href = 'panduan.html#' + bagian;
  return a;
}
/** Tautan yang tampil seperti tombol. Dipakai untuk WhatsApp supaya tidak diblokir browser. */
function tautan(teks, kelas, alamat) {
  const a = buat('a', (GAYA_TOMBOL[kelas] || kelas) + ' tautan', teks);
  a.href = alamat;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
function alamatWa(hp, teks) {
  return 'https://wa.me/' + (hp ? hp.replace(/^0/, '62') : '') + (teks ? '?text=' + encodeURIComponent(teks) : '');
}

/** Pesan singkat sesuai yang belum selesai di unit itu. Kosong bila tidak ada yang perlu dikerjakan operatornya. */
function pesanPengingat(u, nama) {
  const kurang = WAJIB.filter(function (L) { return !nilaiBagian(u, L); });
  // Jumlah santri yang menunggu keputusan admin kabupaten bukan lagi tugas operator.
  const tugas = kurang.filter(function (L) { return L.k !== 'santri' || !santriMenunggu(u); });
  const tempat = '*' + namaUnit(u) + '*' + (u.kampung ? ' (' + u.kampung + ')' : '');
  let isi;
  if (statusUnit(u) === 'kosong') isi = 'Data ' + tempat + ' belum diisi. Mohon kesediaannya untuk mengisi dan mengirimkannya.';
  else if (tugas.length) isi = 'Data ' + tempat + ' belum selesai. Yang belum: ' + gabungDan(tugas.map(function (L) { return L.label.toLowerCase(); })) + '. Mohon dilengkapi, lalu dikirim.';
  else if (kurang.length) return '';
  else if (!u.dikonfirmasi) isi = 'Data ' + tempat + ' sudah lengkap, tetapi belum dikirim. Mohon diperiksa, lalu tekan *Ya, semua benar. Kirim*.';
  else if (belumLapor(u)) isi = 'Laporan ' + u.laporan.judul + ' ' + tempat + (u.laporan.dikirim ? ' perlu dikirim lagi karena datanya berubah.' : ' belum dikirim.') + ' Mohon diperiksa, lalu dikirim.';
  else return '';
  return "Assalamu'alaikum Ustadz/ah" + (nama ? ' ' + nama : '') + '.\n\n' + isi + '\n\nBuka di sini:\n' + location.origin + location.pathname +
    '\n\nBila ada kesulitan, silakan balas pesan ini. Terima kasih, Ustadz/ah.\n' + (kab() ? 'Admin LPPTKA BKPRMI Kabupaten Aceh Tengah' : 'Supervisor Kecamatan ' + u.kecamatan);
}
function kecUnit() {
  const u = kini(), a = kec.data.akses[u.id], status = statusUnit(u), induk = u.cabang && unitKec(u.induk);
  const isi = [gabung(buat('div', 'kepala-daftar'), [huruf(u.nama), gabung(buat('div'), [buat('h2', '', namaUnit(u)), buat('p', 'bantuan', [u.kampung, kab() && 'Kecamatan ' + u.kecamatan, u.no_unit ? 'Unit ' + u.no_unit : 'Belum ada no unit'].filter(Boolean).join(' · '))])]),
    gabung(kartu(STATUS[status]), [capaian(u)])];
  if (kab()) isi.splice.apply(isi, [1, 0].concat(catatanKab(u)));
  if (u.laporan) isi.push(gabung(buat('ul'), [baris('laporan', 'Laporan ' + u.laporan.judul, ketLaporan(u), function () { keLaporan(u); }, belumLapor(u) ? 'kurang' : 'selesai')]));
  if (u.cabang) {
    isi.push(buat('p', 'bantuan', 'Ini cabang' + (induk ? ' dari ' + namaUnit(induk) : '') + '. Nomor HP dan linknya mengikuti induk.'));
  } else {
    isi.push(kartu(a ? tulisNomor(a.hp) : 'Belum ada nomor', a && !a.terdaftar ? 'Boleh mendaftar, tetapi belum masuk' : 'Nomor HP operator'));
    if (a) isi.push(gabung(buat('ul'), [baris('orang', a.nama || 'Nama operator belum diisi', a.nama ? 'Nama operator, tekan untuk mengubah' : 'Tekan untuk membantu mengisi', function () { pergi({ layar: 'k-nama', unit: u.id }); }, a.nama ? '' : 'kurang')]));
    if (a && a.baru) {
      const ya = tombol('Benar, ini operatornya', 'utama', function () { benarkan(ya, u.id); });
      isi.push(buat('p', 'lama', 'Pendaftar baru. Mohon pastikan nomor ini memang milik operatornya.'), ya, buat('p'));
    }
    if (a) isi.push(berikon(tautan('Hubungi lewat WhatsApp', '', alamatWa(a.hp, pesanPengingat(u, a.nama))), 'wa'));
    isi.push(berikon(tombol('Kirim link pengisian', '', function () { pergi({ layar: 'k-link', unit: u.id }); }), 'kirim'),
      berikon(tombol(a ? 'Ganti nomor atau reset PIN' : 'Isi nomor operator', '', function () { pergi({ layar: 'k-nomor', unit: u.id }); }), 'kunci'));
  }
  if (adaMasjid() && kampungKode(u.kodeKampung)) {
    isi.push(gabung(buat('ul'), [barisMasjid(u.kodeKampung, 'Masjid kampung ' + u.kampung, judulMasjid(masjidDari(u.kodeKampung)), function () { pergi({ layar: 'masjid', kode: u.kodeKampung, unit: u.id }); })]));
  }
  isi.push(gabung(buat('ul'), [baris('kalender', 'Dokumentasi kegiatan', 'Lihat atau bantu menambahkan', function () { pergi({ layar: 'kegiatan', unit: u.id }); })]));
  if (kab()) isi.push.apply(isi, aturUnitKab(u));
  const riwayat = kec.data.riwayat.filter(function (r) { return r.idTpa === u.id; });
  if (riwayat.length) isi.push(gabung(buat('details'), [buat('summary', '', 'Riwayat ustadz/ah (' + riwayat.length + ')'), daftarRiwayat(riwayat)]));
  const f = pasang(isi, [tombol(status === 'kosong' ? 'Bantu isi data' : 'Lihat dan ubah data', 'utama', function () {
    pergi(status === 'kosong' ? { layar: 'langkah', unit: u.id, i: 0 } : { layar: 'ringkas', unit: u.id });
  })]);
  f.classList.add('renggang');
}
function benarkan(tbl, id) {
  aksi(tbl, function () {
    return kirimLalu('benarkanPendaftar', [id, kec.data.akses[id].hp]).then(function () {
      if (kec.data.akses[id]) kec.data.akses[id].baru = false;
      gambar(posisi);
      pesan('Pendaftar sudah dibenarkan.');
    });
  });
}

function kecNomor() {
  const u = kini(), a = kec.data.akses[u.id], hp = isianTeks('Nomor HP operator', a ? tulisNomor(a.hp) : '', 20);
  hp.querySelector('input').inputMode = 'tel';
  const simpan = tombol('Simpan nomor', 'utama');
  const kirimkan = function (tbl, nomor, teks) {
    aksi(tbl, function () {
      return kirimLalu('gantiNomorUnit', [u.id, nomor]).then(function () {
        if (nomor) kec.data.akses[u.id] = { hp: nomor, terdaftar: false, baru: false, nama: a && a.hp === nomor ? a.nama : '' }; else delete kec.data.akses[u.id];
        pergi({ layar: 'k-unit', unit: u.id }, true);
        pesan(teks);
      });
    });
  };
  const lepas = a && tombol('Lepas nomor ini', 'bahaya', function () {
    yakin('Lepas nomor ini? HP operator akan keluar, dan siapa pun bisa mendaftar lagi untuk unit ini.', 'Ya, lepas', function () { kirimkan(lepas, '', 'Nomor sudah dilepas.'); }, true);
  });
  pasang([ikon('kunci'), buat('h2', '', a ? 'Ganti nomor atau reset PIN' : 'Isi nomor operator'), kartu(namaUnit(u)), hp,
    buat('p', 'bantuan', 'Hanya nomor ini yang bisa mendaftar. HP, PIN, dan link lama tidak berlaku lagi. Untuk operator yang lupa PIN, simpan nomor yang sama.')],
  [simpan, lepas], function () {
    const nomor = polosNomor(hp.nilai());
    if (!nomor) return salahIsi('Nomor HP belum benar. Contoh: 0812 3456 7890.');
    yakin(a && 'Simpan nomor ini? HP operator yang sekarang akan keluar.', 'Ya, simpan', function () {
      kirimkan(simpan, nomor, 'Nomor tersimpan. PIN baru muncul saat operator masuk.');
    });
  });
}

function kecLink(ke) {
  const u = kini(), a = kec.data.akses[u.id];
  if (!ke.pesan) {
    const buatLink = tombol('Siapkan pesan', 'utama');
    pasang([buat('h2', '', 'Kirim link pengisian'), kartu(namaUnit(u), a ? tulisNomor(a.hp) : 'Belum ada nomor HP'),
      buat('p', '', 'Dengan link ini, operator langsung bisa mengisi data tanpa mendaftar.'),
      buat('p', 'bantuan', 'Siapa pun yang memegang link bisa mengubah data unit ini. Kirim hanya ke operatornya.')], [buatLink], function () {
      aksi(buatLink, function () {
        return kirimLalu('linkUnit', [u.id]).then(function (teks) { gambar(Object.assign({}, ke, { pesan: teks })); });
      });
    });
    return;
  }
  layarPesan(ke.pesan, a && a.hp);
}
/** Pesan WhatsApp yang siap dikirim ke satu nomor. */
function layarPesan(teks, hp) {
  const kotak = buat('textarea', 'textarea tinggi');
  kotak.value = teks;
  kotak.readOnly = true;
  kotak.setAttribute('aria-label', 'Pesan WhatsApp');
  const salin = tombol('Salin pesan', '', function () {
    navigator.clipboard.writeText(teks).then(function () { pesan('Pesan tersalin.'); }, function () {
      kotak.select();
      pesan('Tekan lama pada tulisan, lalu pilih Salin.');
    });
  });
  pasang([buat('h2', '', 'Pesan siap dikirim'), kotak], [tautan('Buka WhatsApp', 'utama', alamatWa(hp, teks)), salin]);
}

function kecPeriksa() {
  const cek = perluDiperiksa(), isi = [buat('h2', '', 'Perlu diperiksa')];
  /** hapus(x) memberi [pertanyaan, isi untuk server, fungsi yang membuangnya dari layar]. Hanya untuk admin kabupaten. */
  const bagian = function (judul, bantu, daftarnya, buatIsi, hapus) {
    if (!daftarnya.length) return;
    isi.push(buat('p', 'subjudul', judul), buat('p', 'bantuan', bantu), gabung(buat('ul'), daftarnya.map(function (x) {
      if (!kab()) return gabung(buat('li', 'lipat'), buatIsi(x));
      const h = hapus(x), b = gabung(tombol('', 'menu buang', function () {
        yakin(h[0], 'Ya, hapus', function () { aksi(b, function () {
          return kirimLalu('hapusPeriksa', h[1]).then(function () {
            h[2]();
            gambar(Object.assign({}, posisi, { y: window.scrollY }));
            pesan('Sudah dihapus.');
          });
        }); }, true);
      }), [gambarSvg('hapus')]);
      b.setAttribute('aria-label', h[0].split('?')[0]);
      b.title = 'Hapus';
      return gabung(buat('li', 'lipat bisa-buang'), buatIsi(x).concat(b));
    })));
  };
  const ket = function (idTpa, teks, tambahan) {
    const u = unitKec(idTpa);
    return gabung(buat('div'), [buat('p', '', teks), buat('p', 'ket', namaUnit(u) + (u.kampung ? ', ' + u.kampung : '') + (kab() ? ', Kecamatan ' + u.kecamatan : '')), tambahan && buat('p', 'ket', tambahan)]);
  };
  /** Mengirim keputusan, lalu memperbarui daftar di HP. */
  const putus = function (fungsi, x, kunci, putusan, teks, kelas, tanya) {
    const b = tombol(teks, kelas, function () {
      yakin(tanya, putusan === 'DITOLAK' ? 'Ya, tolak' : 'Ya, selesai', function () { aksi(b, function () {
        return kirimLalu(fungsi, [x.idTpa, x[kunci], putusan]).then(function () {
          if (putusan === 'DIDAFTAR') x.didaftar = true;
          else if (putusan === 'DITERUSKAN') x.diteruskan = true;
          else ['usulan', 'koreksi'].forEach(function (k) { kec.data[k] = kec.data[k].filter(function (y) { return y !== x; }); });
          gambar(posisi);
          pesan(putusan === 'DIDAFTAR' ? x.nama + ' sudah masuk daftar usulan.' : putusan === 'DITERUSKAN' ? 'Sudah diteruskan ke admin kabupaten.' : 'Sudah disimpan.');
        });
      }); }, putusan === 'DITOLAK');
    }, x.nama || '');
    return b;
  };
  const lewat = function (x) { return kab() && x.diteruskan ? 'Diteruskan supervisor' : ''; };
  const pendaftar = function () { bagian('Pendaftar baru', 'Pastikan nomor ini memang milik operator unitnya.', cek.pendaftar, function (u) {
    const ya = tombol('Benar', 'utama', function () { benarkan(ya, u.id); }, namaUnit(u));
    return [ket(u.id, kec.data.akses[u.id].nama || 'Nama belum diisi', tulisNomor(kec.data.akses[u.id].hp)), ya, tombol('Buka', '', function () { bukaUnit(u.id); }, namaUnit(u))];
  }, function (u) {
    return ['Hapus pendaftar ' + namaUnit(u) + '? Nomor HP-nya dilepas dan HP itu keluar. Data unit tetap ada, dan operator yang benar bisa mendaftar lagi.', ['AKSES', u.id, kec.data.akses[u.id].hp], function () { delete kec.data.akses[u.id]; }];
  }); };
  if (!kab()) pendaftar();
  bagian('Usulan penambahan ustadz/ah', kab() ? 'Masukkan ke daftar usulan dulu. Rincian dan keputusannya ada di Beranda, menu Usulan.' : 'Jumlah ustadz/ah diputuskan admin kabupaten.', cek.usulan, function (x) {
    return [ket(x.idTpa, x.nama, (x.jk === 'PA' ? 'Laki-laki' : 'Perempuan') + ' · ' + [tanggal(x.waktu), lewat(x)].filter(Boolean).join(' · ')),
      putus('putuskanUsulan', x, 'id', kab() ? 'DIDAFTAR' : 'DITERUSKAN', kab() ? 'Masukkan ke daftar usulan' : 'Teruskan', 'utama'),
      !kab() && putus('putuskanUsulan', x, 'id', 'DITOLAK', 'Tolak', 'bahaya', 'Tolak usulan ' + x.nama + '?')];
  }, function (x) { return ['Hapus usulan ' + x.nama + '? Usulan ini hilang dari semua daftar.', ['USULAN', x.id], function () {
    const u = unitKec(x.idTpa), sisa = function (y) { return y.id !== x.id; };
    kec.data.usulan = kec.data.usulan.filter(sisa);
    if (u) u.usulan = u.usulan.filter(sisa);
  }]; });
  bagian('Laporan kesalahan', kab() ? 'Buka tempatnya untuk memperbaiki, lalu tekan Selesai.' : 'Teruskan bila perlu diubah admin kabupaten. Tekan Selesai bila sudah beres.', cek.koreksi, function (x) {
    const s = SALAH.find(function (y) { return y[0] === x.jenis; });
    return [ket(x.idTpa, s ? s[1] : x.jenis, [x.keterangan, tanggal(x.waktu), lewat(x)].filter(Boolean).join(' · ')),
      kab() ? tombol('Buka', 'utama', function () { bukaUnit(x.idTpa); }, namaUnit(unitKec(x.idTpa))) : putus('putuskanKoreksi', x, 'jenis', 'DITERUSKAN', 'Teruskan', 'utama'),
      putus('putuskanKoreksi', x, 'jenis', 'SELESAI', 'Selesai', '', 'Tandai laporan ini sudah selesai?')];
  }, function (x) { return ['Hapus laporan kesalahan ' + namaUnit(unitKec(x.idTpa)) + '? Laporan ini hilang dari daftar. Data unit tidak berubah.', ['KOREKSI', x.idTpa, x.jenis, x.keterangan], function () {
    kec.data.koreksi = kec.data.koreksi.filter(function (y) { return y.idTpa !== x.idTpa || y.jenis !== x.jenis || y.keterangan !== x.keterangan; });
  }]; });
  bagian('Usulan unit TPA baru', 'Masukkan ke daftar usulan dulu. Keputusannya ada di Beranda, menu Usulan, lalu Usulan unit TPA.', cek.unit, function (x) {
    const b = tombol('Masukkan ke daftar usulan', 'utama', function () {
      aksi(b, function () {
        return kirimLalu('daftarkanUsulanUnit', [x.id]).then(function () {
          x.didaftar = true;
          gambar(posisi);
          pesan(x.nama + ' sudah masuk daftar usulan unit TPA.');
        });
      });
    }, x.nama);
    return [gabung(buat('div'), [buat('p', '', x.nama), buat('p', 'ket', [x.kampung, 'Kecamatan ' + x.kecamatan, x.no_unit && 'Unit ' + x.no_unit].filter(Boolean).join(' · ')),
      x.keterangan && buat('p', 'ket', x.keterangan), buat('p', 'ket', 'Diusulkan ' + tanggal(x.waktu))]), b];
  }, function (x) { return ['Hapus usulan unit ' + x.nama + '? Usulan ini hilang dari semua daftar, juga di HP supervisor.', ['USULAN_UNIT', x.id], function () { kec.data.usulanUnit = kec.data.usulanUnit.filter(function (y) { return y.id !== x.id; }); }]; });
  bagian('Jumlah santri di bawah ketentuan', 'Operator menyatakan jumlahnya memang benar. Setujui bila alasannya sesuai.', cek.santri, function (u) {
    const x = u.izin;
    const putuskan = function (putusan, teks, kelas) {
      const ya = putusan === 'DISETUJUI', b = tombol(teks, kelas, function () {
        yakin((ya ? 'Setujui ' : 'Tolak ') + x.santri + ' santri untuk ' + namaUnit(u) + '? ' + (ya ? 'Unit ini boleh mengirim data dengan jumlah tersebut.' : 'Operator harus memperbaiki jumlahnya.'), ya ? 'Ya, setujui' : 'Ya, tolak', function () {
          ubahKab(b, 'putuskanSantri', [x.id, putusan, x.santri], null, ya ? 'Jumlah santri sudah disetujui.' : 'Jumlah santri sudah ditolak.');
        }, !ya);
      }, 'jumlah santri ' + namaUnit(u));
      return b;
    };
    return [ket(u.id, x.santri + ' santri untuk ' + x.ustadz + ' ustadz/ah (minimal ' + minimalSantri(x.ustadz) + ')', 'Alasan: ' + x.alasan + ' · ' + tanggal(x.waktu)),
      putuskan('DISETUJUI', 'Setujui', 'utama'), putuskan('DITOLAK', 'Tolak', 'bahaya'), tombol('Buka', '', function () { bukaUnit(u.id); }, namaUnit(u))];
  }, function (u) { return ['Hapus pengajuan jumlah santri ' + namaUnit(u) + '? Jumlah santrinya tetap tersimpan, dan operator diminta memperbaikinya.', ['IZIN_SANTRI', u.izin.id], function () { const x = unitKec(u.id); if (x) x.izin = null; }]; });
  if (kab()) pendaftar();
  if (kab() && isi.length > 1) isi.splice(1, 0, buat('p', 'bantuan', 'Tekan gambar tempat sampah untuk menghapus yang hanya percobaan.'));
  if (isi.length === 1) isi.push(kosongan('centang', 'Alhamdulillah, tidak ada yang menunggu.'));
  const terus = kec.data.usulan.concat(kec.data.koreksi).filter(function (x) { return x.diteruskan; }).length;
  if (terus && !kab()) isi.push(buat('p', 'bantuan', terus + ' lainnya sedang menunggu admin kabupaten.'));
  pasang(isi, []);
}

// ---------- Supervisor mengusulkan unit TPA baru ----------
const STATUS_USUL = { BARU: ['Menunggu', 'badge-warning'], DISETUJUI: ['Disetujui', 'badge-success'], DITOLAK: ['Ditolak', 'badge-error'] };
function pilihanKampung(kecamatan) {
  return (WILAYAH[kecamatan] || []).slice().sort(function (a, b) { return urut(a[1], b[1]); }).map(function (d) { return [d[0], d[1]]; });
}
function kecUsul() {
  const daftarnya = kec.data.usulanUnit || [], kirimkan = berikon(tombol('Kirim usulan', 'utama'), 'kirim');
  const nama = isianTeks('Nama tempat mengaji', '', 100), no = isianTeks('No unit (boleh kosong)', '', 10), ket = isianTeks('Keterangan (boleh kosong)', '', 200);
  const kampung = isianPilih('Kampung', 'Pilih kampung', pilihanKampung(kec.data.kecamatan));
  const isi = [ikon('unitbaru'), buat('h2', '', 'Usulkan unit TPA baru'), buat('p', 'bantuan', 'Untuk TKA, TPA, atau TQA di kecamatan ini yang belum tercatat. Usulan diperiksa admin kabupaten.'), nama, kampung, no, ket];
  if (daftarnya.length) {
    isi.push(buat('p', 'subjudul bagian', 'Usulan saya'), gabung(buat('ul'), daftarnya.map(function (x) {
      const st = x.didaftar ? ['Masuk daftar', 'badge-warning'] : STATUS_USUL[x.status], batal = x.status === 'BARU' && !x.didaftar && tombol('Batalkan', '', function () {
        yakin('Batalkan usulan ' + x.nama + '?', 'Ya, batalkan', function () { ubahKab(batal, 'batalUsulanUnit', [x.id], null, 'Usulan sudah dibatalkan.'); });
      }, 'usulan ' + x.nama);
      return gabung(buat('li', 'lipat'), [gabung(buat('div'), [buat('p', '', x.nama), buat('p', 'ket', [x.kampung, tanggal(x.waktu)].join(' · '))]), buat('span', 'badge badge-soft ' + st[1], st[0]), batal]);
    })));
  }
  pasang(isi, [kirimkan], function () {
    if (!nama.nilai()) return salahIsi('Tulis namanya dulu.');
    if (!kampung.nilai()) return salahIsi('Pilih kampungnya dulu.');
    ubahKab(kirimkan, 'usulkanUnit', [{ nama: nama.nilai(), kode: kampung.nilai(), no_unit: no.nilai(), keterangan: ket.nilai() }], null, 'Usulan terkirim. Mohon menunggu persetujuan admin kabupaten.');
  });
}

const PERUBAHAN = { 'DIGANTI': 'Orangnya berganti', 'DIBETULKAN': 'Tulisan dibetulkan', 'BERHENTI': 'Sudah tidak mengajar', 'MENGAJAR LAGI': 'Mengajar lagi', 'DIPINDAHKAN': 'Tempatnya dipakai untuk penambahan' };
function daftarRiwayat(riwayat, denganUnit) {
  const orang = function (nama, jk) { return nama + (jk ? ' (' + (jk === 'PA' ? 'laki-laki' : 'perempuan') + ')' : ''); };
  return gabung(buat('ul', 'waktu'), riwayat.map(function (r) {
    const berganti = /^(DIGANTI|DIBETULKAN|DIPINDAHKAN)$/.test(r.perubahan);
    return gabung(buat('li'), [gabung(buat('div'), [
      buat('p', 'ket', PERUBAHAN[r.perubahan] || r.perubahan),
      berganti && gabung(buat('p', 'sebelum', 'Sebelumnya: '), [buat('span', '', orang(r.lama, r.jkLama))]),
      buat('p', '', berganti ? 'Sekarang: ' + orang(r.kini, r.jkKini) : r.lama),
      buat('p', 'ket', [denganUnit && namaUnit(unitKec(r.idTpa)), denganUnit && kab() && unitKec(r.idTpa).kecamatan, tanggal(r.waktu), 'oleh ' + r.oleh].filter(Boolean).join(' · ')),
    ])]);
  }));
}
/** Sama dengan MAKS_RIWAYAT_ di server: hanya yang terbaru yang dikirim ke HP. Berkas unduhan memuat semuanya. */
const MAKS_RIWAYAT = 200;
function kecRiwayat(ke) {
  const d = kec.data.riwayat, judul = buat('h2', '', 'Riwayat ustadz/ah');
  if (!d.length) return pasang([judul, kosongan('riwayat', 'Belum ada perubahan ustadz/ah.')], []);
  const kc = kab() && isianPilih('Kecamatan', 'Semua kecamatan', daftarKecamatan(), ke.kecamatan);
  const jenis = isianPilih('Perubahan', 'Semua perubahan', Object.keys(PERUBAHAN).map(function (k) { return [k, PERUBAHAN[k]]; }), ke.jenis);
  const ringkas = buat('p', 'bantuan'), isi = buat('div'), hasil = buat('div'), penuh = d.length >= MAKS_RIWAYAT;
  const segarkan = function () {
    const cocok = d.filter(function (r) {
      return (!kc || !kc.nilai() || unitKec(r.idTpa).kecamatan === kc.nilai()) && (!jenis.nilai() || r.perubahan === jenis.nilai());
    });
    ringkas.textContent = cocok.length + ' perubahan' + (penuh ? ' dari ' + MAKS_RIWAYAT + ' yang terbaru.' + (kab() ? ' Berkas unduhan memuat semuanya.' : '') : '');
    isi.replaceChildren(cocok.length ? daftarRiwayat(cocok, true) : buat('p', 'bantuan', 'Tidak ada yang cocok.'));
  };
  [kc, jenis].filter(Boolean).forEach(function (s) {
    s.pilih.addEventListener('change', function () {
      if (kc) ke.kecamatan = kc.nilai();
      ke.jenis = jenis.nilai();
      history.replaceState(ke, '');
      hasil.replaceChildren();
      segarkan();
    });
  });
  segarkan();
  pasang([judul, gabung(buat('div', 'penyaring'), [kc, jenis]),
    kab() && duaUnduhan('Riwayat', 'Riwayat', hasil, function () { return [kc.nilai(), jenis.nilai()]; }), hasil, ringkas, isi], []);
}

// ---------- Admin kabupaten ----------
/** Layar yang hanya ada untuk admin kabupaten. Haknya tetap diperiksa di server. */
const LAYAR_KAB = /^k-(laporan|ubah|gabung|setuju|usulan|usulan-unit|setuju-unit|admin|isi-admin|kabupaten|isi-kab|pejabat|tambah|nonaktif|salinan|unduhan|honor)$/;
function kab() { return !!kec && !!kec.data && kec.data.kecamatan === 'KABUPATEN'; }
function wilayahAdmin(k) { return k === 'KABUPATEN' ? 'Kabupaten Aceh Tengah' : 'Kecamatan ' + k; }
function daftarKecamatan() { return kec.data.admin.map(function (a) { return [a.kecamatan, a.kecamatan]; }); }
function isianPilih(label, kosong, pilihan, nilai) {
  const l = buat('label', '', label), s = buat('select');
  isiPilihan(s, kosong, pilihan);
  s.value = nilai || '';
  l.append(s);
  l.segarkan = pemilih(s, label);
  l.nilai = function () { return s.value; };
  l.pilih = s;
  return l;
}
/** Perubahan dari admin kabupaten. Server mengembalikan data terbaru seluruhnya. */
function ubahKab(tbl, fungsi, isi, ke, teks, sesudah) {
  aksi(tbl, function () {
    return kirimLalu(fungsi, isi, true).then(function (d) {
      kec.data = d;
      kec.segar = Date.now();
      if (sesudah) sesudah();
      if (ke) pergi(ke, true, 'mundur'); else gambar(Object.assign({}, posisi, { y: window.scrollY }));
      pesan(teks);
    }, function (g) {
      if (g.jenis !== 'JARINGAN') throw g;
      throw { pesan: sebabPutus() + ' Mohon buka Beranda dulu dan periksa, mungkin perubahannya sudah tersimpan.' };
    });
  });
}

/** Bagian beranda yang hanya dilihat admin kabupaten. */
function petakKab() {
  const d = kec.data, buka = function (layar) { return function () { pergi({ layar: layar }); }; };
  return [petak('rekap', 'mint', 'Rekap data', 'Jumlah', buka('k-rekap'), 'Rekap jumlah ustadz/ah dan santri'),
    petak('ustadz', 'lila', 'Supervisor', d.admin.filter(function (x) { return x.hp; }).length + ' dari ' + d.admin.length, buka('k-admin'), 'Supervisor kecamatan'),
    d.adminKab && petak('perisai', 'langit', 'Admin', d.adminKab.length + ' orang', buka('k-kabupaten'), 'Admin kabupaten'),
    petak('pena', 'persik', 'Pejabat', 'Tanda tangan', buka('k-pejabat'), 'Pejabat penanda tangan'),
    petak('tambah', 'sage', 'Tambah', 'Tempat baru', buka('k-tambah'), 'Tambah tempat mengaji'),
    petak('bulan', 'langit', 'Nonaktif', d.nonaktif.length + ' tempat', buka('k-nonaktif'), 'Tempat yang tidak aktif'),
    d.salinan && petak('arsip', 'lila', 'Salinan', d.salinan.terakhir ? tanggal(d.salinan.terakhir).replace(/ \d{4}$/, '') : 'Belum ada', buka('k-salinan'), 'Salinan data'),
    petak('usulan', 'mint', 'Usulan', daftarUsulan().length + ' nama' + (daftarUsulanUnit().length ? ', ' + daftarUsulanUnit().length + ' unit' : ''), buka('k-usulan'), 'Daftar usulan ustadz/ah dan unit TPA'),
    petak('cetak', 'sage', 'Buat daftar', 'Siap cetak', buka('k-honor'), 'Buat daftar lintang, tanda terima, absen, dan infaq'),
    adminUtama() && petak('unduhan', 'persik', 'Unduhan', 'Data dan foto', buka('k-unduhan'), 'Unduhan data')].filter(Boolean);
}
function berandaKab() {
  const d = kec.data;
  return [buat('p', 'subjudul', 'Per kecamatan'), gabung(buat('ul'), d.admin.map(function (a) {
    const u = d.unit.filter(function (x) { return x.kecamatan === a.kecamatan; });
    const selesai = u.filter(function (x) { return statusUnit(x) === 'selesai'; }).length;
    return baris(cincin(selesai, u.length), a.kecamatan, (a.nama ? namaSaja(a.nama) + ' · ' : '') + selesai + ' dari ' + u.length + ' tempat selesai', function () { pergi({ layar: 'k-daftar', kecamatan: a.kecamatan }); }, u.length && selesai === u.length ? 'selesai' : '');
  }))];
}

function catatanKab(u) {
  if (!u.catatan) return [];
  const beres = tombol('Tandai sudah beres', '', function () { ubahKab(beres, 'ubahUnit', [u.id, { catatan: '' }], null, 'Catatan sudah dihapus.'); });
  return [gabung(buat('p', 'lama'), [buat('b', '', 'Catatan dari data lama: '), u.catatan]), beres, buat('p')];
}
function aturUnitKab(u) {
  const isi = [];
  isi.push(berikon(tombol('Ubah nama, kampung, atau no unit', '', function () { pergi({ layar: 'k-ubah', unit: u.id }); }), 'ubah'));
  if (!u.cabang) isi.push(berikon(tombol('Gabungkan karena tercatat dua kali', '', function () { pergi({ layar: 'k-gabung', unit: u.id }); }), 'gabung'));
  if (adaIsian(u)) isi.push(hapusIsian(u));
  return isi;
}
function kabUbah() {
  const u = kini(), depan = { layar: 'k-unit', unit: u.id };
  const nama = isianTeks('Nama tempat mengaji', u.nama, 100), no = isianTeks('No unit', u.no_unit, 10), simpan = tombol('Simpan', 'utama');
  const kampung = isianPilih('Kampung', u.kampung || 'Pilih kampung', pilihanKampung(u.kecamatan), u.kodeKampung);
  const kc = !u.cabang && isianPilih('Kecamatan', 'Pilih kecamatan', daftarKecamatan(), u.kecamatan);
  const cabang = kec.data.unit.filter(function (x) { return x.cabang && x.induk === u.id; }).length;
  if (kc) kc.pilih.addEventListener('change', function () {
    isiPilihan(kampung.pilih, kc.nilai() === u.kecamatan && u.kampung || 'Pilih kampung', pilihanKampung(kc.nilai()));
    kampung.segarkan();
  });
  const tutup = tombol('Nonaktifkan tempat mengaji ini', 'bahaya', function () {
    yakin('Nonaktifkan ' + namaUnit(u) + (cabang ? ' dan ' + cabang + ' cabangnya' : '') + '? Ustadz/ah di sini tidak dihitung lagi, dan HP operatornya keluar. Bisa diaktifkan kembali dari Beranda.', 'Ya, nonaktifkan', function () {
      ubahKab(tutup, 'ubahUnit', [u.id, { aktif: false }], { layar: 'k-daftar' }, 'Tempat mengaji sudah dinonaktifkan.');
    }, true);
  });
  pasang([buat('h2', '', 'Ubah nama, kampung, atau no unit'), kartu(namaUnit(u), u.kampung), nama, kc, kampung, no,
    buat('p', 'bantuan', u.cabang ? 'Kecamatan cabang mengikuti induknya.' : 'Bila kecamatannya diganti, kampungnya perlu dipilih ulang.'), tutup], [simpan], function () {
    const baru = { no_unit: no.nilai() };
    if (!nama.nilai()) return salahIsi('Tulis nama tempat mengajinya dulu.');
    if (nama.nilai() !== u.nama) baru.nama = nama.nilai();
    if (kampung.nilai() && kampung.nilai() !== u.kodeKampung) baru.kode = kampung.nilai();
    if (kc) {
      if (!kc.nilai()) return salahIsi('Pilih kecamatannya dulu.');
      baru.kecamatan = kc.nilai();
    }
    const kembar = baru.no_unit && baru.no_unit !== u.no_unit && kec.data.unit.find(function (x) { return x.id !== u.id && x.no_unit === baru.no_unit && x.induk !== u.id; });
    yakin(kembar && 'Tetap simpan no unit ' + baru.no_unit + '? Nomor ini juga dipakai ' + namaUnit(kembar) + ' di Kecamatan ' + kembar.kecamatan + '.', 'Ya, simpan', function () {
      ubahKab(simpan, 'ubahUnit', [u.id, baru], depan, 'Perubahan tersimpan.');
    });
  });
}
function ketTempat(x) { return namaUnit(x) + (x.kampung ? ', ' + x.kampung : '') + (x.no_unit ? ' (unit ' + x.no_unit + ')' : ''); }
function kabGabung() {
  const u = kini(), ya = tombol('Gabungkan', 'utama');
  const lain = kec.data.unit.filter(function (x) { return !x.cabang && x.id !== u.id && x.kecamatan === u.kecamatan; }).sort(urutNama);
  const tujuan = isianPilih('Yang benar dan tetap dipakai', 'Pilih tempat mengaji', lain.map(function (x) { return [x.id, ketTempat(x)]; }));
  pasang([buat('h2', '', 'Gabungkan tempat mengaji'), buat('p', 'bantuan', 'Dipakai bila satu tempat tercatat dua kali. Ustadz/ah dan cabangnya dipindahkan, jadi tidak ada nama yang hilang.'),
    kartu(namaUnit(u), 'Yang ini akan ditutup · ' + aktif(u).length + ' ustadz/ah'), tujuan], [ya], function () {
    const t = unitKec(tujuan.nilai());
    if (!t) return salahIsi('Pilih tempat mengaji yang benar dulu.');
    yakin('Gabungkan ' + ketTempat(u) + ' ke ' + ketTempat(t) + '? Ini tidak bisa dibatalkan.', 'Ya, gabungkan', function () {
      ubahKab(ya, 'gabungUnit', [u.id, t.id], { layar: 'k-unit', unit: t.id }, 'Sudah digabung. Mohon periksa daftar ustadz/ahnya.');
    }, true);
  });
}
function kabTambah() {
  const nama = isianTeks('Nama tempat mengaji', '', 100), no = isianTeks('No unit (boleh kosong)', '', 10);
  const kc = isianPilih('Kecamatan', 'Pilih kecamatan', daftarKecamatan()), simpan = tombol('Tambahkan', 'utama');
  const kampung = isianPilih('Kampung (boleh kosong)', 'Pilih kampung', []);
  const isiKampung = function () {
    isiPilihan(kampung.pilih, kc.nilai() ? 'Pilih kampung' : 'Pilih kecamatan dulu', pilihanKampung(kc.nilai()));
    kampung.pilih.disabled = !kc.nilai();
    kampung.segarkan();
  };
  kc.pilih.addEventListener('change', isiKampung);
  isiKampung();
  pasang([ikon('unitbaru'), buat('h2', '', 'Tambah tempat mengaji'), nama, kc, kampung, no,
    buat('p', 'bantuan', 'Ustadz/ahnya diisi lewat usulan dari operator, lalu disetujui di menu Periksa.')], [simpan], function () {
    if (!nama.nilai()) return salahIsi('Tulis namanya dulu.');
    if (!kc.nilai()) return salahIsi('Pilih kecamatannya dulu.');
    ubahKab(simpan, 'tambahUnit', [{ nama: nama.nilai(), kecamatan: kc.nilai(), kode: kampung.nilai(), no_unit: no.nilai() }],
      { layar: 'k-daftar', kecamatan: kc.nilai(), cari: nama.nilai() }, 'Tempat mengaji sudah ditambahkan.');
  });
}
function kabNonaktif() {
  const d = kec.data.nonaktif;
  pasang([buat('h2', '', 'Tempat yang tidak aktif'), d.length ? gabung(buat('ul'), d.slice().sort(urutNama).map(function (x) {
    const ya = !x.digabung && tombol('Aktifkan', '', function () {
      ubahKab(ya, 'aktifkanUnit', [x.id], null, x.nama + ' sudah aktif lagi.');
    }, x.nama);
    return gabung(buat('li'), [gabung(buat('div'), [buat('p', '', x.nama || 'Nama belum tertulis'), buat('p', 'ket', 'Kecamatan ' + x.kecamatan + (x.digabung ? ' · sudah digabung' : ''))]), ya]);
  })) : buat('p', 'bantuan', 'Tidak ada. Semua tempat mengaji masih aktif.')], []);
}

// ---------- Daftar usulan penambahan ustadz/ah (admin kabupaten) ----------
function daftarUsulan() { return kec.data.usulan.filter(function (x) { return x.didaftar && unitKec(x.idTpa); }); }
/** Apakah santri unit itu masih cukup bila pengajarnya bertambah satu. */
function cekUsulan(u) {
  const orang = aktif(u).length, santri = jumlahSantri(u.santri), perlu = minimalSantri(orang + 1);
  const ada = !!tampilNilai('santri', u), cukup = ada && santri >= perlu;
  return { orang: orang, santri: santri, perlu: perlu, ada: ada, cukup: cukup, teks: !ada ? 'Santri belum diisi' : cukup ? 'Santri cukup' : 'Santri kurang ' + (perlu - santri) };
}
/** Tombol PDF dan Excel. Server menyusun berkasnya (siapkan...), lalu diambil (unduh...). saring() memberi [kecamatan, ...]. */
function duaUnduhan(fungsi, sebutan, hasil, saring) {
  return gabung(buat('div', 'berdua'), [['pdf', 'Unduh PDF'], ['xlsx', 'Unduh Excel']].map(function (j) {
    const b = berikon(tombol(j[1], '', function () {
      const isi = saring();
      hasil.replaceChildren();
      aksi(b, function () {
        pesan(sebutan + ' sedang disusun. Mohon tunggu sampai satu menit.');
        return kirimLalu('siapkan' + fungsi, isi).then(function () { return panggil('unduh' + fungsi, [token, j[0], isi[0]], true); }).then(function (r) {
          const a = simpanBerkas(r, j[0]);
          hasil.replaceChildren(a);
          a.click();
          pesan(sebutan + ' sudah siap. Berkasnya ada di folder Unduhan.');
        });
      });
    }), 'unduh');
    return b;
  }));
}
// ---------- Unduhan data lengkap dengan foto (admin utama) ----------
/** Haknya tetap diperiksa di server. Admin kabupaten yang lain tidak melihat menunya. */
function adminUtama() { return kab() && (kec.data.adminKab || []).some(function (a) { return a.saya && a.utama; }); }
let fotoUnduhan = {}; // foto yang sudah diperkecil, hanya selama aplikasi terbuka
let skripUnduhan = null;
/** Penyusun berkas hanya dimuat saat dipakai, supaya aplikasi tetap ringan untuk semua orang. */
function muatPenyusun() {
  return skripUnduhan = skripUnduhan || new Promise(function (selesai, gagal) {
    const s = buat('script');
    s.src = 'unduhan.js';
    s.onload = function () { selesai(window.UNDUHAN); };
    s.onerror = function () { skripUnduhan = null; s.remove(); gagal({ jenis: 'JARINGAN', pesan: sebabPutus() + ' Coba lagi.' }); };
    document.head.append(s);
  });
}
/** Semua foto dibuat sama besar (4:3, dipotong dari tengah), supaya berkasnya rapi dan ringan. */
function fotoRapi(byte, ukuran) {
  return bukaGambar(new Blob([byte], { type: 'image/jpeg' })).then(function (g) {
    const k = buat('canvas'), skala = Math.max(ukuran.lebar / g.width, ukuran.tinggi / g.height);
    k.width = ukuran.lebar;
    k.height = ukuran.tinggi;
    k.getContext('2d').drawImage(g, (k.width - g.width * skala) / 2, (k.height - g.height * skala) / 2, g.width * skala, g.height * skala);
    if (g.close) g.close(); else URL.revokeObjectURL(g.src);
    return keByte(k.toDataURL('image/jpeg', 0.8).split(',')[1]);
  });
}
function logoUnduhan(nama) {
  const g = new Image();
  g.src = 'gambar/' + nama + '.webp';
  return g.decode().then(function () {
    const k = buat('canvas'), c = k.getContext('2d');
    k.width = g.naturalWidth;
    k.height = g.naturalHeight;
    c.fillStyle = '#fff';
    c.fillRect(0, 0, k.width, k.height);
    c.drawImage(g, 0, 0);
    return { isi: keByte(k.toDataURL('image/jpeg', 0.92).split(',')[1]), lebar: k.width, tinggi: k.height };
  });
}
/** Data yang ditulis ke berkas, dikelompokkan per kecamatan. */
function isiUnduhan(jenis, kecamatan) {
  const kelompok = {}, masuk = function (k, x) { if (!kecamatan || k === kecamatan) (kelompok[k] = kelompok[k] || []).push(x); };
  if (jenis === 'masjid') {
    daftarKampung().forEach(function (k) {
      const m = masjidDari(k.kode), status = m.status === 'TIDAK' ? 'tidak' : m.nama ? 'ada' : 'belum';
      masuk(k.kecamatan, Object.assign({ kode: k.kode, kampung: k.nama, status: status }, status === 'ada' ? { nama: m.nama, jenis: m.jenis, alamat: m.alamat } : { nama: '', jenis: '', alamat: '' }));
    });
  } else {
    kec.data.unit.slice().sort(urutNama).forEach(function (u) {
      masuk(u.kecamatan, {
        id: u.id, nama: namaUnit(u), no: u.no_unit, kampung: u.kampung, kepala: u.kepala_unit, hari: u.hari, pukul: u.pukul, tempat: tampilNilai('tempat', u), santri: tampilNilai('santri', u),
        operator: (kec.data.akses[u.id] || {}).nama || '', ustadz: aktif(u).map(function (o) { return { nama: o.nama, jk: o.jk, dicek: !belum(o) }; }),
      });
    });
  }
  return Object.keys(kelompok).sort().map(function (k) { return { kecamatan: k, baris: kelompok[k] }; });
}
/** Mengambil foto yang belum ada, 8 sekali minta dan 3 permintaan bersamaan. Mengembalikan {kunci: foto}. */
function kumpulkanFoto(jenis, perlu, tandanya, ukuran, maju) {
  const sebutan = function (k) { return jenis + ' ' + k + ' ' + tandanya[k]; };
  const antre = perlu.filter(function (k) { return !fotoUnduhan[sebutan(k)]; }), jumlah = antre.length;
  let selesai = 0;
  const pekerja = function () {
    const bagian = antre.splice(0, 8);
    if (!bagian.length) return Promise.resolve();
    return panggil('ambilFotoData', [token, jenis, bagian], true).then(function (r) {
      return bagian.reduce(function (p, k) {
        return p.then(function () { return r[k] ? fotoRapi(keByte(r[k]), ukuran).then(function (b) { fotoUnduhan[sebutan(k)] = b; }, function () {}) : null; });
      }, Promise.resolve());
    }).then(function () {
      selesai += bagian.length;
      maju('Mengambil foto: ' + selesai + ' dari ' + jumlah);
      return pekerja();
    });
  };
  if (jumlah) maju('Mengambil foto: 0 dari ' + jumlah);
  return Promise.all([pekerja(), pekerja(), pekerja()]).then(function () {
    const hasil = {};
    perlu.forEach(function (k) { if (fotoUnduhan[sebutan(k)]) hasil[k] = fotoUnduhan[sebutan(k)]; });
    return hasil;
  });
}
/** Perintah lama dikirim sekali saja. Bila jawabannya tidak sampai, tahapnya ditanyakan sampai selesai, gagal, atau 5 menit. */
function tungguPenyesuaian(fungsi, isi, tujuan, kabar) {
  const mulai = Date.now();
  return panggil(fungsi, [token].concat(isi), false).catch(function (g) {
    if (g.jenis !== 'JARINGAN' && g.jenis !== 'SIBUK') throw g;
    return new Promise(function (selesai, gagal) {
      (function tanya() {
        panggil('statusPenyesuaian', [token], true).then(function (s) {
          const t = s.tahap || {};
          if (s.selesai || t.tahap === tujuan) return selesai();
          if (t.gagal) return gagal({ pesan: 'Belum berhasil pada tahap "' + t.tahap + '": ' + t.gagal });
          if (Date.now() - mulai > 300000) return gagal({ pesan: 'Belum selesai setelah 5 menit. Tahap terakhir: ' + (t.tahap || 'belum mulai') + '.' });
          kabar((t.tahap || 'Menunggu server') + '. Masih dikerjakan, mohon jangan tutup aplikasi.');
          setTimeout(tanya, 6000);
        }, function (g) { if (g.jenis === 'JARINGAN' && Date.now() - mulai < 300000) setTimeout(tanya, 6000); else gagal(g); });
      })();
    });
  });
}
/** Penyesuaian ustadz/ah dengan tanda terima: rencananya dilihat dulu dalam PDF, baru diterapkan. */
function kartuPenyesuaian(kabar) {
  const hasil = buat('div', 'tumpuk'), jumlah = function (d, k) { return d.ringkas.reduce(function (a, r) { return a + r[k]; }, 0); };
  const buatBerkas = function (r) {
    return Promise.all([muatPenyusun(), logoUnduhan('logo-bkprmi'), logoUnduhan('logo-lpptka')]).then(function (f) {
      const d = r.laporan, saat = r.selesai ? new Date(d.waktu) : Date.now();
      const blob = f[0].susun('penyesuaian', 'pdf', {
        wilayah: 'Semua kecamatan', tanggal: tanggal(saat), kelompok: [], foto: {}, logo: [f[1], f[2]], laporan: d, selesai: r.selesai,
        keterangan: r.selesai ? 'Sudah diterapkan pada ' + tanggal(saat) + (d.oleh ? ' oleh ' + d.oleh : '') + '.' : 'RENCANA per ' + tanggal(saat) + '. Belum ada data yang diubah.',
      });
      return tautanBerkas(blob, (r.selesai ? 'Laporan Perubahan' : 'Rencana Perubahan') + ' Data Ustadz-ah.pdf', 'pdf');
    });
  };
  const tampil = function (r) {
    return buatBerkas(r).then(function (a) {
      const d = r.laporan, terapkan = !r.selesai && berikon(tombol('Terapkan penyesuaian', 'utama', function () {
        yakin('Terapkan penyesuaian sekarang? Daftar ustadz/ah disamakan dengan tanda terima: ' + jumlah(d, 'masuk') + ' masuk dan ' + jumlah(d, 'keluar') + ' keluar. Salinan seluruh data dibuat lebih dulu.', 'Ya, terapkan', function () {
          aksi(terapkan, function () {
            kabar('Tahap 1 dari 2: membuat salinan data. Mohon tunggu.');
            return tungguPenyesuaian('salinanPenyesuaian', [], 'Salinan siap', kabar).then(function () {
              kabar('Tahap 2 dari 2: menyesuaikan data. Mohon tunggu.');
              return tungguPenyesuaian('terapkanPenyesuaian', [r.sidik], 'Selesai', kabar);
            }).then(function () { return kirimLalu('siapkanPenyesuaian', []); }).then(function (s) {
              if (!s.selesai) throw { pesan: 'Penyesuaian belum selesai. Coba lagi.' };
              kec.segar = 0;
              return tampil(s).then(function () { pesan('Penyesuaian berhasil. Laporannya bisa diunduh di bawah.'); });
            }).finally(function () { kabar(''); });
          });
        });
      }), 'centang');
      hasil.replaceChildren.apply(hasil, [buat('p', '', (r.selesai ? 'Sudah diterapkan. ' : 'Rencana: ') + jumlah(d, 'sebelum') + ' menjadi ' + jumlah(d, 'sesudah') + ' ustadz/ah. ' +
        jumlah(d, 'masuk') + ' masuk, ' + jumlah(d, 'keluar') + ' keluar, ' + jumlah(d, 'pindah') + ' pindah, ' + jumlah(d, 'ejaan') + ' tulisan dibetulkan, ' + d.unitBaru + ' unit baru.'), a, terapkan].filter(Boolean));
      return a;
    });
  };
  const lihat = berikon(tombol('Lihat perubahan (PDF)', '', function () {
    hasil.replaceChildren();
    aksi(lihat, function () {
      kabar('Membandingkan data dengan tanda terima. Mohon tunggu.');
      return kirimLalu('siapkanPenyesuaian', []).then(tampil).then(function (a) { a.click(); }).finally(function () { kabar(''); });
    });
  }), 'unduh');
  return gabung(buat('div', 'kartu'), [buat('p', 'nilai', 'Penyesuaian dengan tanda terima'),
    buat('p', 'bantuan', 'Honorarium Juli sampai September 2026. Lihat dulu perubahannya, baru diterapkan.'), gabung(buat('div', 'tumpuk'), [lihat]), hasil]);
}
function kabUnduhan(ke) {
  if (!adminUtama()) return pasang([buat('h2', '', 'Halaman ini khusus admin utama')], []);
  const kc = isianPilih('Kecamatan', 'Semua kecamatan', daftarKecamatan(), ke.kecamatan), hasil = buat('div'), maju = buat('p', 'lama');
  maju.setAttribute('role', 'status');
  maju.hidden = true;
  const kabar = function (t) { maju.textContent = t; maju.hidden = !t; };
  const kerjakan = function (b, jenis, format) {
    const pilih = kc.nilai();
    let layarNyala = null, gagalBaca = 0;
    hasil.replaceChildren();
    aksi(b, function () {
      kabar('Menyiapkan data. Mohon jangan tutup aplikasi.');
      // Layar HP dijaga tetap menyala bila bisa, karena pengambilan foto terhenti saat layar mati.
      if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { layarNyala = w; }).catch(function () {});
      return Promise.all([muatPenyusun(), kirimLalu('siapkanUnduhanData', [])]).then(function (r) {
        const U = r[0], d = r[1], kunci = jenis === 'masjid' ? 'kode' : 'id', tandanya = d.foto[jenis === 'masjid' ? 'masjid' : 'unit'];
        kec.data = d.data;
        kec.segar = Date.now();
        const kelompok = isiUnduhan(jenis, pilih), perlu = [];
        kelompok.forEach(function (k) { k.baris.forEach(function (x) { if (tandanya[x[kunci]]) perlu.push(x[kunci]); }); });
        return Promise.all([kumpulkanFoto(jenis === 'masjid' ? 'masjid' : 'unit', perlu, tandanya, U.FOTO, kabar), logoUnduhan('logo-bkprmi'), logoUnduhan('logo-lpptka')]).then(function (f) {
          gagalBaca = perlu.length - Object.keys(f[0]).length;
          kabar('Menyusun berkas…');
          return new Promise(function (lanjut) { setTimeout(lanjut, 60); }).then(function () {
            return U.susun(jenis, format, { wilayah: pilih ? 'Kecamatan ' + pilih : 'Semua kecamatan', tanggal: tanggal(Date.now()), kelompok: kelompok, foto: f[0], logo: [f[1], f[2]] });
          });
        });
      }).then(function (blob) {
        const nama = (jenis === 'masjid' ? 'Data Masjid ' : 'Data Ustadz-ah ') + (pilih ? 'Kecamatan ' + pilih : 'Kabupaten Aceh Tengah') + ' ' + hariAceh(Date.now()).map(function (x) { return String(x).padStart(2, '0'); }).join('-');
        const a = tautanBerkas(blob, nama + '.' + format, format);
        hasil.replaceChildren(a);
        a.click();
        pesan('Berkas sudah siap (' + (blob.size / 1048576).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' MB). Ada di folder Unduhan.' + (gagalBaca ? ' ' + gagalBaca + ' foto tidak bisa dibaca.' : ''));
      }).finally(function () {
        kabar('');
        if (layarNyala) layarNyala.release().catch(function () {});
      });
    });
  };
  const bagian = function (seni, judul, ket, jenis) {
    const dua = [['pdf', 'PDF'], ['xlsx', 'Excel']].map(function (j) {
      const b = berikon(tombol(j[1], '', function () { kerjakan(b, jenis, j[0]); }, judul), 'unduh');
      return b;
    });
    return gabung(buat('div', 'kartu'), [gabung(buat('div', 'kepala-daftar'), [gambarSeni(seni), gabung(buat('div'), [buat('p', 'nilai', judul), buat('p', 'bantuan', ket)])]), gabung(buat('div', 'berdua'), dua)]);
  };
  kc.pilih.addEventListener('change', function () {
    ke.kecamatan = kc.nilai();
    history.replaceState(ke, '');
    hasil.replaceChildren();
  });
  pasang([buat('h2', '', 'Unduhan data'), buat('p', 'bantuan', 'Khusus admin utama. Setiap tempat memuat satu foto dokumentasi.'), kc, maju, hasil,
    bagian('ustadz', 'Data ustadz/ah', 'Per tempat mengaji, dengan foto pembelajaran', 'ustadz'), bagian('masjid-kecil', 'Data masjid', 'Per kampung, dengan foto masjid', 'masjid'),
    kartuPenyesuaian(kabar),
    buat('p', 'bantuan', 'Semua kecamatan bisa memakan beberapa menit dan kuota internet. Sebaiknya memakai WiFi atau laptop.')], []);
}
/** Usulan unit TPA yang sudah masuk daftar. Datanya sudah ada di HP, jadi tidak ada permintaan tambahan ke server. */
function daftarUsulanUnit() { return (kec.data.usulanUnit || []).filter(function (x) { return x.status === 'BARU' && x.didaftar; }); }
function kabUsulanUnit() {
  const tunggu = perluDiperiksa().unit.length, isi = [buat('h2', '', 'Usulan unit TPA'), buat('p', 'bantuan', 'Bahan musyawarah. Tekan namanya untuk melihat rincian dan memutuskan.')];
  const semua = daftarUsulanUnit().sort(function (a, b) { return a.kecamatan.localeCompare(b.kecamatan) || urutNama(a, b); });
  if (tunggu) isi.push(gabung(buat('ul'), [baris('centang', tunggu + ' usulan belum dimasukkan', 'Buka menu Periksa', function () { pergi({ layar: 'k-periksa' }); }, 'kurang')]));
  isi.push(semua.length ? gabung(buat('ul'), semua.map(function (x) {
    return baris('unitbaru', x.nama, x.kampung + ', ' + x.kecamatan + ' · ' + tanggal(x.waktu), function () { pergi({ layar: 'k-setuju-unit', usulan: x.id }); });
  })) : kosongan('unitbaru', 'Belum ada unit di daftar ini. Masukkan dari menu Periksa.'));
  pasang(isi, []);
}
/** Rincian satu usulan unit TPA. */
function kabSetujuUnit(ke) {
  const x = daftarUsulanUnit().find(function (y) { return y.id === ke.usulan; }), daftar = { layar: 'k-usulan-unit' };
  if (!x) return pasang([buat('h2', '', 'Usulan ini sudah diputuskan')], []);
  const mirip = kec.data.unit.filter(function (u) { return u.kecamatan === x.kecamatan && polos(u.nama) === polos(x.nama); });
  const sekampung = kec.data.unit.filter(function (u) { return u.kodeKampung === x.kode; });
  const ya = tombol('Setujui', 'utama'), tolak = tombol('Tolak', 'bahaya', function () {
    yakin('Tolak usulan ' + x.nama + '?', 'Ya, tolak', function () { ubahKab(tolak, 'putuskanUsulanUnit', [x.id, 'DITOLAK'], daftar, 'Usulan sudah ditolak.'); }, true);
  });
  pasang([buat('h2', '', 'Rincian usulan unit'), kartu(x.nama, x.kampung + ', Kecamatan ' + x.kecamatan),
    gabung(buat('dl', 'rinci'), [['No unit', x.no_unit || 'Belum ada'], ['Keterangan', x.keterangan], ['Diusulkan', tanggal(x.waktu)],
      ['Unit di kampung ini', sekampung.length ? sekampung.map(namaUnit).join(', ') : 'Belum ada'],
      ['Perhatian', mirip.length && 'Nama ini sudah ada di ' + mirip.map(function (u) { return u.kampung || 'kampung lain'; }).join(', ') + '. Mohon dipastikan.', 'kurang']]
      .filter(function (p) { return p[1]; }).reduce(function (a, p) { return a.concat(buat('dt', '', p[0]), buat('dd', p[2] || '', p[1])); }, [])),
    buat('p', 'bantuan', 'Bila disetujui, unitnya langsung masuk daftar. Jumlah ustadz/ah tidak berubah.'), tolak], [ya], function () {
    yakin('Setujui ' + x.nama + '? Unit ini masuk daftar Kecamatan ' + x.kecamatan + '.', 'Ya, setujui', function () {
      ubahKab(ya, 'putuskanUsulanUnit', [x.id, 'DISETUJUI'], daftar, x.nama + ' sudah menjadi unit TPA.');
    });
  });
}
// ---------- Daftar lintang, tanda terima, absen, dan infaq (admin kabupaten) ----------
/**
 * [bulan pertama, tulisan, jumlah bulan, bulan infaq]. Oktober dan November digabung, Desember sendiri.
 * Infaq selalu per triwulan: untuk Oktober s/d Desember dibuat sekali, bersama Oktober s/d November.
 */
const PERIODE_HONOR = [[0, 'Januari s/d Maret', 3, 'Januari s/d Maret'], [3, 'April s/d Juni', 3, 'April s/d Juni'], [6, 'Juli s/d September', 3, 'Juli s/d September'], [9, 'Oktober s/d November', 2, 'Oktober s/d Desember'], [11, 'Desember', 1, '']];
const DAFTAR_HONOR = [['lintang', 'Daftar Lintang'], ['tanda', 'Daftar Tanda Terima'], ['absen', 'Daftar Absen'], ['infaq', 'Daftar Infaq']];
/** Urutannya mengikuti data, cabang tepat sesudah induknya. Unit tanpa ustadz/ah tidak ikut. */
function unitHonor(kecamatan) {
  const u = kec.data.unit.filter(function (x) { return x.kecamatan === kecamatan; }), induk = u.filter(function (x) { return !x.cabang || !u.some(function (y) { return y.id === x.induk; }); });
  return induk.reduce(function (a, x) { return a.concat(x, u.filter(function (y) { return y.cabang && y.induk === x.id && y !== x; })); }, []).map(function (x) {
    return { nama: (x.nama || '') + (x.cabang && !/cabang/i.test(x.nama) ? ' Cabang' : ''), kampung: x.kampung, no: x.no_unit, ustadz: x.ustadz.filter(function (o) { return o.aktif; }).map(function (o) { return o.nama; }) };
  }).filter(function (x) { return x.ustadz.length; });
}
/** Yang tidak masuk daftar, supaya selisih dengan tanda terima sebelumnya langsung terlihat. */
function tidakIkut(kecamatan) {
  // Yang baru saja ditandai mengajar lagi di HP ini langsung hilang, tanpa menunggu server.
  const lagi = function (x) { const u = unitKec(x.idTpa); return !!u && u.ustadz.some(function (o) { return o.id === x.id && o.aktif; }); };
  const semua = kec.data.kosong.filter(function (x) { return x.kecamatan === kecamatan && x.idTpa && !lagi(x); }), lama = semua.filter(function (x) { return x.dikeluarkan; }).length;
  const orang = semua.filter(function (x) { return !x.dikeluarkan; }).sort(function (a, b) { return urut(a.unit, b.unit) || urutNama(a, b); }), isi = [];
  if (orang.length) {
    isi.push(buat('p', 'subjudul', orang.length + ' orang tidak ikut'), buat('p', 'bantuan', 'Bila ternyata masih mengajar, tekan namanya, buka Sudah tidak mengajar di bagian bawah, lalu tekan Mengajar lagi.'),
      gabung(buat('ul'), orang.map(function (x) {
        return baris(huruf(x.nama), x.nama, x.unit + ' · ' + (x.unitTutup ? 'Unitnya nonaktif' : 'Ditandai tidak mengajar' + (x.waktu ? ' ' + tanggal(x.waktu) : '')),
          function () {
            if (!unitKec(x.idTpa)) return pergi({ layar: 'k-nonaktif' });
            const dari = Object.assign({}, posisi, { y: window.scrollY });
            kec.asal = dari;
            pergi({ layar: 'langkah', unit: x.idTpa, i: KE_USTADZ, ubah: true, semua: true, dari: dari });
          }, 'kurang');
      })));
  }
  if (lama) isi.push(buat('p', 'bantuan', lama + ' nama lama tidak ditampilkan karena tidak ada di tanda terima Juli sampai September 2026.'));
  return isi;
}
/** Daftar hanya boleh dibuat bila semua unit di kecamatan itu sudah mengirim laporan triwulan. Hitungannya sama dengan menu Laporan. */
function syaratHonor(kecamatan) {
  const p = kec.data.periode, u = kec.data.unit.filter(function (x) { return x.kecamatan === kecamatan; }), kurang = u.filter(belumLapor).length;
  return { siap: !!p && !!u.length && !kurang, judul: p ? p.judul : '', sudah: u.length - kurang, semua: u.length, kurang: kurang };
}
function kartuSyarat(kecamatan) {
  const s = syaratHonor(kecamatan);
  if (!s.judul) return [kartu('Belum bisa dibuat', 'Pengiriman laporan triwulan sedang ditutup, jadi kelengkapannya belum bisa dipastikan. Buka dulu di menu Laporan.'),
    tombol('Buka menu Laporan', '', function () { pergi({ layar: 'k-laporan' }); })];
  // Dibulatkan ke bawah, supaya 100% hanya tampil bila benar-benar semuanya.
  const isi = [gabung(kartu('Laporan ' + (s.semua ? Math.floor(s.sudah / s.semua * 100) : 0) + '%', s.sudah + ' dari ' + s.semua + ' unit sudah mengirim laporan ' + s.judul + '.'),
    [buat('p', s.siap ? 'selesai' : 'kurang', s.siap ? 'Daftar boleh dibuat.' : 'Daftar belum bisa dibuat. Harus 100% dulu.')])];
  if (s.kurang) isi.push(tombol('Lihat ' + s.kurang + ' unit yang belum', '', function () { pergi({ layar: 'k-daftar', kecamatan: kecamatan, saring: 'laporan' }); }));
  return isi;
}
function kabHonor(ke) {
  const d = new Date(), th = d.getFullYear(), tahun = [], hasil = buat('div', 'tumpuk'), ringkas = buat('p', 'bantuan'), absen = buat('div', 'tumpuk'), syarat = buat('div', 'tumpuk'), infaqGabung = buat('p', 'bantuan');
  for (let t = th + 1; t >= 2026; t--) tahun.push([String(t), String(t)]);
  const kc = isianPilih('Kecamatan', 'Pilih kecamatan', daftarKecamatan(), ke.kecamatan), pt = isianPilih('Tahun', 'Pilih tahun', tahun, ke.tahun || String(th));
  const kini = PERIODE_HONOR.filter(function (p) { return p[0] <= d.getMonth(); }).length - 1;
  const pr = isianPilih('Periode', 'Pilih periode', PERIODE_HONOR.map(function (p, i) { return [String(i), p[1]]; }), ke.periode || String(kini));
  const rupiah = function (judul, nilai) { const x = isianTeks(judul, nilai, 9); x.querySelector('input').inputMode = 'numeric'; return x; };
  const tulisan = buat('span');
  const honor = rupiah('Honor per bulan (Rp)', '100000'), infaq = rupiah('Infaq per triwulan (Rp)', '10000'), ya = berikon(gabung(tombol('', 'utama'), [tulisan]), 'unduh');
  const angka = function (x) { const t = x.nilai().replace(/[.\s]/g, ''); return /^\d{1,8}$/.test(t) ? Number(t) : -1; };
  const hitung = function () {
    const u = kc.nilai() ? unitHonor(kc.nilai()) : [];
    ringkas.textContent = kc.nilai() ? u.reduce(function (a, x) { return a + x.ustadz.length; }, 0) + ' ustadz/ah di ' + u.length + ' tempat mengaji akan ditulis' : '';
    const p = PERIODE_HONOR[Number(pr.nilai())], siap = !kc.nilai() || syaratHonor(kc.nilai()).siap;
    syarat.replaceChildren.apply(syarat, kc.nilai() ? kartuSyarat(kc.nilai()) : []);
    infaq.hidden = !!p && !p[3];
    infaqGabung.textContent = !p || p[1] === p[3] ? '' : p[3] ? 'Daftar Infaq dibuat untuk satu triwulan, yaitu ' + p[3] + '.' : 'Infaq bulan Desember sudah termasuk di Daftar Infaq Oktober s/d Desember, yang dibuat dari periode Oktober s/d November.';
    infaqGabung.hidden = !infaqGabung.textContent;
    tulisan.textContent = siap ? 'Buat ' + (p && !p[3] ? 3 : 4) + ' file Excel' : 'Periksa lagi';
    absen.replaceChildren.apply(absen, kc.nilai() ? tidakIkut(kc.nilai()) : []);
  };
  [kc, pt, pr].forEach(function (x) {
    x.pilih.addEventListener('change', function () {
      Object.assign(ke, { kecamatan: kc.nilai(), tahun: pt.nilai(), periode: pr.nilai() });
      history.replaceState(ke, '');
      hasil.replaceChildren();
      hitung();
    });
  });
  [honor, infaq].forEach(function (x) { x.querySelector('input').addEventListener('input', function () { hasil.replaceChildren(); }); });
  hitung();
  pasang([buat('h2', '', 'Buat daftar'), buat('p', 'bantuan', 'Daftar Lintang, Tanda Terima, Absen, dan Infaq untuk satu kecamatan, siap dicetak di kertas Legal.'),
    kc, syarat, gabung(buat('div', 'lurus'), [pt, pr]), gabung(buat('div', 'lurus'), [honor, infaq]), infaqGabung, ringkas,
    buat('p', 'bantuan', 'Isinya ustadz/ah yang mengajar saat ini, walaupun periode yang dipilih sudah lewat.'), absen, hasil], [ya], function () {
    const k = kc.nilai(), p = PERIODE_HONOR[Number(pr.nilai())], h = angka(honor), f = angka(infaq);
    if (!k) return salahIsi('Pilih kecamatannya dulu.');
    if (!pt.nilai() || !pr.nilai() || !p) return salahIsi('Pilih tahun dan periodenya dulu.');
    if (h <= 0 || f < 0) return salahIsi('Tulis honor dan infaq dengan angka saja, contoh: 100000.');
    hasil.replaceChildren();
    aksi(ya, function () {
      // Server hanya diminta data terbaru satu kali. Berkasnya disusun di HP atau laptop ini dan tidak disimpan di Google.
      return Promise.all([muatPenyusun(), kirimLalu('dataKecamatan', [])]).then(function (r) {
        kec.data = r[1];
        kec.segar = Date.now();
        hitung();
        const s = syaratHonor(k);
        if (!s.siap) throw { pesan: s.judul ? 'Belum bisa dibuat. Kecamatan ' + k + ' baru ' + s.sudah + ' dari ' + s.semua + ' unit yang mengirim laporan.' : 'Pengiriman laporan triwulan sedang ditutup. Buka dulu di menu Laporan.' };
        const u = unitHonor(k), jenis = DAFTAR_HONOR.filter(function (j) { return j[0] !== 'infaq' || p[3]; });
        if (!u.length) throw { pesan: 'Belum ada ustadz/ah di Kecamatan ' + k + '.' };
        const isi = { kecamatan: k, tahun: pt.nilai(), lama: p[2], honor: h, infaq: f, unit: u, pejabat: kec.data.pejabat };
        const berkas = jenis.map(function (j) {
          const bulan = j[0] === 'infaq' ? p[3] : p[1];
          const a = tautanBerkas(r[0].daftar(j[0], Object.assign({}, isi, { bulan: bulan })), j[1] + ' Kecamatan ' + k + ' ' + bulan.replace(' s/d ', '-') + ' ' + pt.nilai() + '.xlsx', 'xlsx');
          a.textContent = j[1];
          return berikon(a, 'unduh');
        });
        hasil.replaceChildren.apply(hasil, [buat('p', 'subjudul', berkas.length + ' file sudah siap')].concat(berkas, buat('p', 'bantuan', 'Filenya ada di folder Unduhan. Bila ada yang belum tersimpan, tekan namanya di atas.')));
        hasil.scrollIntoView({ block: 'nearest' });
        // Diberi jeda, karena browser sering menolak beberapa unduhan sekaligus.
        berkas.forEach(function (a, i) { setTimeout(function () { if (a.isConnected) a.click(); }, i * 900); });
        pesan(berkas.length + ' file sudah siap. Bila browser bertanya, pilih Izinkan.');
      });
    });
  });
}
// ---------- Rekap jumlah ustadz/ah dan santri (admin kabupaten) ----------
/** Dihitung di HP ini dari data yang sudah dimuat. Semua angkanya boleh dijumlahkan antar kecamatan. */
function hitungRekap(unit) {
  const r = { tempat: 0, selesai: 0, sebagian: 0, kosong: 0, terisi: 0, ustadzL: 0, ustadzP: 0, ustadzX: 0, ustadz: 0, TKA: 0, TPA: 0, TQA: 0, santriL: 0, santriP: 0, santri: 0, ustadzSelesai: 0, ustadzBelum: 0, santriSelesai: 0, santriBelum: 0 };
  unit.forEach(function (u) {
    const status = statusUnit(u), orang = aktif(u), n = jumlahSantri(u.santri), bagian = status === 'selesai' ? 'Selesai' : 'Belum';
    r.tempat++;
    r[status]++;
    if (Object.keys(u.santri || {}).length) r.terisi++;
    orang.forEach(function (o) { r[o.jk === 'PA' ? 'ustadzL' : o.jk === 'PI' ? 'ustadzP' : 'ustadzX']++; });
    JENIS.forEach(function (j) {
      const s = (u.santri || {})[j[0]] || [0, 0];
      r[j[0]] += s[0] + s[1];
      r.santriL += s[0];
      r.santriP += s[1];
    });
    r.ustadz += orang.length;
    r.santri += n;
    r['ustadz' + bagian] += orang.length;
    r['santri' + bagian] += n;
  });
  return r;
}
/** Isi berkas: jumlah seluruhnya, per kecamatan, dan per tempat mengaji. */
function isiRekap(kecamatan) {
  // Tempat yang belum mengisi santri dibiarkan kosong, supaya tidak dikira santrinya memang nol.
  const kosongkan = function (r) { return r.terisi ? r : Object.assign(r, { TKA: '', TPA: '', TQA: '', santriL: '', santriP: '', santri: '' }); };
  const unit = kec.data.unit.filter(function (u) { return !kecamatan || u.kecamatan === kecamatan; });
  return {
    jumlah: hitungRekap(unit),
    kecamatan: daftarKecamatan().filter(function (k) { return !kecamatan || k[0] === kecamatan; }).map(function (k) {
      const u = unit.filter(function (x) { return x.kecamatan === k[0]; }).sort(urutNama);
      return { nama: k[0], jumlah: hitungRekap(u), tempat: u.map(function (x) { return { nama: namaUnit(x), kampung: x.kampung, no: x.no_unit, status: STATUS[statusUnit(x)], jumlah: kosongkan(hitungRekap([x])) }; }) };
    }),
  };
}
function kabRekap(ke) {
  const kc = isianPilih('Kecamatan', 'Semua kecamatan', daftarKecamatan(), ke.kecamatan), isi = buat('div', 'tumpuk'), hasil = buat('div');
  const n = function (x) { return x.toLocaleString('id-ID'); }, orangSantri = function (r) { return n(r.ustadz) + ' ustadz/ah · ' + (r.tempat === 1 && !r.terisi ? 'santri belum diisi' : n(r.santri) + ' santri'); };
  const tampil = function () {
    const k = kc.nilai(), unit = kec.data.unit.filter(function (u) { return !k || u.kecamatan === k; }), r = hitungRekap(unit);
    const rinci = [['Ustadz/ah laki-laki', r.ustadzL], ['Ustadz/ah perempuan', r.ustadzP], r.ustadzX && ['Jenis kelamin belum diisi', r.ustadzX], ['Santri laki-laki', r.santriL], ['Santri perempuan', r.santriP]]
      .concat(JENIS.map(function (j) { return ['Santri ' + j[1], r[j[0]]]; })).filter(Boolean);
    const baru = [gabung(buat('div', 'berdua'), [kartu(n(r.ustadz), 'Ustadz/ah'), kartu(n(r.santri), 'Santri')]),
      buat('p', 'bantuan', 'Jumlah santri berasal dari ' + n(r.terisi) + ' dari ' + n(r.tempat) + ' tempat yang sudah mengisinya.'),
      gabung(buat('dl', 'rinci'), rinci.reduce(function (a, x) { return a.concat(buat('dt', '', x[0]), buat('dd', '', n(x[1]))); }, [])),
      buat('p', 'subjudul', 'Menurut keadaan data'),
      gabung(buat('ul'), Object.keys(STATUS).map(function (s) {
        const u = unit.filter(function (x) { return statusUnit(x) === s; });
        return baris('', STATUS[s], n(u.length) + ' tempat · ' + orangSantri(hitungRekap(u)), function () { pergi({ layar: 'k-daftar', kecamatan: k, saring: s }); }, s);
      }))];
    if (k) baru.push(buat('p', 'subjudul', 'Per tempat mengaji'), gabung(buat('ul'), unit.slice().sort(urutNama).map(function (u) {
      return baris(huruf(u.nama), namaUnit(u), orangSantri(hitungRekap([u])) + ' · ' + STATUS[statusUnit(u)], function () { bukaUnit(u.id); }, statusUnit(u));
    })));
    else baru.push(buat('p', 'subjudul', 'Per kecamatan'), gabung(buat('ul'), kec.data.admin.map(function (a) {
      const x = hitungRekap(kec.data.unit.filter(function (u) { return u.kecamatan === a.kecamatan; }));
      return baris(cincin(x.selesai, x.tempat), a.kecamatan, orangSantri(x) + ' · ' + x.selesai + ' dari ' + x.tempat + ' tempat selesai', function () { pergi({ layar: 'k-rekap', kecamatan: a.kecamatan, turun: true }); });
    })));
    isi.replaceChildren.apply(isi, baru);
  };
  kc.pilih.addEventListener('change', function () {
    ke.kecamatan = kc.nilai();
    history.replaceState(ke, '');
    hasil.replaceChildren();
    tampil();
  });
  const unduh = function (format, teks) {
    const b = berikon(tombol(teks, '', function () {
      const k = kc.nilai();
      hasil.replaceChildren();
      aksi(b, function () {
        // Server hanya ditanya bila data di HP ini sudah lebih dari satu menit.
        const data = Date.now() - (kec.segar || 0) < 60000 ? null : kirimLalu('dataKecamatan', []);
        return Promise.all([muatPenyusun(), data, logoUnduhan('logo-bkprmi'), logoUnduhan('logo-lpptka')]).then(function (r) {
          if (r[1]) {
            kec.data = r[1];
            kec.segar = Date.now();
            tampil();
          }
          const blob = r[0].susun('rekap', format, { wilayah: k ? 'Kecamatan ' + k : 'Semua kecamatan', tanggal: tanggal(Date.now()), kelompok: [], foto: {}, logo: [r[2], r[3]], rekap: isiRekap(k) });
          const a = tautanBerkas(blob, 'Rekap Data ' + (k ? 'Kecamatan ' + k : 'Kabupaten Aceh Tengah') + ' ' + hariAceh(Date.now()).map(function (x) { return String(x).padStart(2, '0'); }).join('-') + '.' + format, format);
          hasil.replaceChildren(a);
          a.click();
          pesan('Rekap sudah siap. Berkasnya ada di folder Unduhan.');
        });
      });
    }), 'unduh');
    return b;
  };
  tampil();
  pasang([buat('h2', '', 'Rekap data'), buat('p', 'bantuan', 'Keadaan data saat ini, termasuk yang masih dalam proses.'), kc, gabung(buat('div', 'berdua'), [unduh('pdf', 'Unduh PDF'), unduh('xlsx', 'Unduh Excel')]), hasil, isi], []);
  segarkanKec();
}
function kabUsulan(ke) {
  const semua = daftarUsulan(), kuota = kec.data.kosong.length, tunggu = perluDiperiksa().usulan.length;
  const isi = [buat('h2', '', 'Daftar usulan ustadz/ah'), buat('p', 'bantuan', 'Bahan musyawarah. Tekan namanya untuk melihat rincian dan memutuskan.')];
  isi.splice(1, 0, gabung(buat('ul'), [baris('unitbaru', 'Usulan unit TPA', daftarUsulanUnit().length ? daftarUsulanUnit().length + ' unit di daftar' : 'Belum ada', function () { pergi({ layar: 'k-usulan-unit' }); })]));
  if (tunggu) isi.push(gabung(buat('ul'), [baris('centang', tunggu + ' usulan belum dimasukkan', 'Buka menu Periksa', function () { pergi({ layar: 'k-periksa' }); }, 'kurang')]));
  if (!semua.length) return pasang(isi.concat(kosongan('orang', 'Belum ada nama di daftar ini. Masukkan dari menu Periksa.')), []);
  const kc = isianPilih('Kecamatan', 'Semua kecamatan', daftarKecamatan(), ke.kecamatan), ul = buat('ul'), hasil = buat('div'), ringkas = buat('p', 'bantuan');
  const segarkan = function () {
    const cocok = semua.filter(function (x) { return !kc.nilai() || unitKec(x.idTpa).kecamatan === kc.nilai(); })
      .sort(function (a, b) { return unitKec(a.idTpa).kecamatan.localeCompare(unitKec(b.idTpa).kecamatan) || urutNama(a, b); });
    ringkas.textContent = cocok.length + ' nama diusulkan';
    ul.replaceChildren.apply(ul, cocok.map(function (x) {
      const u = unitKec(x.idTpa), c = cekUsulan(u);
      return baris(huruf(x.nama), x.nama, namaUnit(u) + ', ' + u.kecamatan + ' · ' + c.teks, function () { pergi({ layar: 'k-setuju', usulan: x.id }); }, c.cukup ? 'selesai' : 'kurang');
    }));
  };
  kc.pilih.addEventListener('change', function () {
    ke.kecamatan = kc.nilai();
    history.replaceState(ke, '');
    hasil.replaceChildren();
    segarkan();
  });
  segarkan();
  pasang(isi.concat(kartu(kuota ? kuota + ' tempat kosong' : 'Kuota belum ada', kuota ? 'Kuota se-kabupaten untuk ' + semua.length + ' usulan' : 'Tempat kosong muncul bila ada ustadz/ah yang sudah tidak mengajar.'),
    kc, duaUnduhan('Usulan', 'Daftar usulan', hasil, function () { return [kc.nilai()]; }), hasil, ringkas, ul), []);
}

/** Rincian satu usulan. Penambahan memakai tempat ustadz/ah yang kosong, jadi jumlah se-kabupaten tetap. */
function kabSetuju(ke) {
  const x = kec.data.usulan.find(function (y) { return y.id === ke.usulan; }), u = x && unitKec(x.idTpa);
  if (!u) return pasang([buat('h2', '', 'Usulan ini sudah diputuskan')], []);
  const c = cekUsulan(u), daftar = { layar: 'k-usulan' };
  const jarak = function (k) { return k.unit === u.nama && k.kecamatan === u.kecamatan ? 0 : k.kecamatan === u.kecamatan ? 1 : 2; };
  const kosong = kec.data.kosong.slice().sort(function (a, b) { return jarak(a) - jarak(b) || a.kecamatan.localeCompare(b.kecamatan) || urutNama(a, b); });
  const banyak = function (n) { return kosong.filter(function (k) { return jarak(k) <= n; }).length; };
  const kembar = kec.data.unit.filter(function (y) { return aktif(y).some(function (o) { return polos(o.nama) === polos(x.nama); }); });
  const rinci = function (pasangan) {
    return gabung(buat('dl', 'rinci'), pasangan.filter(function (p) { return p && p[1] !== ''; }).reduce(function (a, p) { return a.concat(buat('dt', '', p[0]), buat('dd', p[2] || '', String(p[1]))); }, []));
  };
  const isi = [buat('h2', '', 'Rincian usulan'), kartu(x.nama, x.jk === 'PA' ? 'Laki-laki' : 'Perempuan'),
    rinci([['Tempat mengajar', namaUnit(u)], ['No unit', u.no_unit || ''], ['Kampung', u.kampung || ''], ['Kecamatan', u.kecamatan], ['Kepala unit', u.kepala_unit || ''],
      ['Diusulkan', tanggal(x.waktu)], kembar.length && ['Perhatian', 'Nama yang sama sudah mengajar di ' + kembar.map(namaUnit).join(', '), 'kurang']]),
    tombol('Buka data unit', '', function () { bukaUnit(u.id); }),
    buat('p', 'subjudul', 'Pertimbangan'),
    rinci([['Jumlah pengajar', c.orang + ' orang'], ['Jumlah santri', c.ada ? c.santri + ' santri' : 'Belum diisi', c.ada ? '' : 'kurang'],
      ['Bila ditambah 1', (c.orang + 1) + ' pengajar, minimal ' + c.perlu + ' santri'], ['Hasil', c.teks, c.cukup ? 'cukup' : 'kurang'],
      ['Kuota', kosong.length ? kosong.length + ' tempat kosong (' + banyak(0) + ' di unit ini, ' + banyak(1) + ' di kecamatan ini)' : 'Belum ada tempat kosong', kosong.length ? 'cukup' : 'kurang']])];
  const tolak = tombol('Tolak', 'bahaya', function () {
    yakin('Tolak usulan ' + x.nama + '?', 'Ya, tolak', function () {
      aksi(tolak, function () {
        return kirimLalu('putuskanUsulan', [x.idTpa, x.id, 'DITOLAK']).then(function () {
          kec.data.usulan = kec.data.usulan.filter(function (y) { return y.id !== x.id; });
          pergi(daftar, true, 'mundur');
          pesan('Usulan ' + x.nama + ' sudah ditolak.');
        });
      });
    }, true);
  });
  if (!kosong.length) return pasang(isi.concat(buat('p', 'bantuan', 'Belum bisa disetujui karena jumlah ustadz/ah se-kabupaten tidak boleh bertambah. Biarkan di daftar sampai ada tempat kosong.'), tolak), []);
  const pilih = isianPilih('Menempati bekas tempat', 'Pilih yang sudah tidak mengajar', kosong.map(function (k) { return [k.id, k.nama + ', ' + k.unit + ' (' + k.kecamatan + ')']; }));
  const ya = tombol('Setujui', 'utama');
  pasang(isi.concat(pilih, buat('p', 'bantuan', 'Dengan cara ini jumlah ustadz/ah se-kabupaten tetap sama.'), tolak), [ya], function () {
    if (!pilih.nilai()) return salahIsi('Pilih tempat yang kosong dulu.');
    yakin('Setujui ' + x.nama + ' di ' + namaUnit(u) + '?' + (c.cukup ? '' : ' Perhatian: ' + c.teks.toLowerCase() + '.'), 'Ya, setujui', function () {
      ubahKab(ya, 'setujuiUsulan', [x.idTpa, x.id, pilih.nilai()], daftar, x.nama + ' sudah ditambahkan.');
    });
  });
}

function kabAdmin() {
  pasang([buat('h2', '', 'Supervisor kecamatan'), buat('p', 'bantuan', 'Tekan namanya untuk mengisi nomor, melihat tampilannya, atau bila lupa password.'),
    gabung(buat('ul'), kec.data.admin.map(function (a) {
      return baris(huruf(namaSaja(a.nama) || a.kecamatan), namaSaja(a.nama) || a.kecamatan, (a.nama ? a.kecamatan + ' · ' : '') + (!a.hp ? 'Belum ada nomor' : tulisNomor(a.hp) + (a.sudah ? '' : ' · belum membuat password')),
        function () { pergi({ layar: 'k-isi-admin', kecamatan: a.kecamatan }); }, !a.hp ? 'kurang' : a.sudah ? 'selesai' : '');
    }))], []);
}
/** Admin kabupaten boleh beberapa orang, masing-masing dengan nomor dan password sendiri. */
function kabKabupaten() {
  const d = kec.data.adminKab || [];
  pasang([buat('h2', '', 'Admin kabupaten'), buat('p', 'bantuan', 'Tekan namanya bila lupa password atau berganti orang. Akun admin utama hanya bisa diubah oleh dirinya sendiri.'),
    gabung(buat('ul'), d.map(function (a) {
      return baris(huruf(namaSaja(a.nama)), (namaSaja(a.nama) || 'Belum ada nama') + (a.saya ? ' (Anda)' : ''), (a.utama ? 'Admin utama · ' : '') + tulisNomor(a.hp) + (a.sudah ? '' : ' · belum membuat password'),
        function () { pergi({ layar: 'k-isi-kab', kunci: a.kunci }); }, a.sudah ? 'selesai' : 'kurang');
    }))], [berikon(tombol('Tambah admin kabupaten', 'utama', function () { pergi({ layar: 'k-isi-kab' }); }), 'tambah')]);
}
function kabIsiKab(ke) {
  const semua = kec.data.adminKab || [], a = ke.kunci && semua.find(function (x) { return x.kunci === ke.kunci; });
  if (ke.pesan) return layarPesan(ke.pesan, ke.hp);
  if (ke.kunci && !a) return pasang([buat('h2', '', 'Admin ini sudah dicabut')], []);
  if (a && a.utama && !a.saya) {
    return pasang([ikon('perisai'), buat('h2', '', a.nama), kartu('Admin utama', tulisNomor(a.hp)),
      buat('p', 'bantuan', 'Akun ini hanya bisa diubah oleh orangnya sendiri, dan tidak bisa dicabut.')], []);
  }
  const nama = isianTeks('Nama lengkap', a ? a.nama : '', 80), hp = isianTeks('Nomor HP', a ? tulisNomor(a.hp) : '', 20);
  hp.querySelector('input').inputMode = 'tel';
  const simpanNama = a && tombol('Simpan nama', a.saya && !a.utama ? 'utama' : '', function () {
    if (!nama.nilai()) return salahIsi('Tulis namanya dulu.');
    ubahKab(simpanNama, 'gantiNamaSupervisor', [a.kunci, nama.nilai()], null, 'Nama tersimpan.');
  });
  if (a && a.saya && a.utama) {
    return pasang([ikon('perisai'), buat('h2', '', 'Akun Anda'), kartu(tulisNomor(a.hp), 'Admin utama · tidak bisa dicabut'), nama, simpanNama], [
      berikon(tombol('Ganti password atau nomor', 'utama', function () { pergi({ layar: 'k-akun', kunci: a.kunci }); }), 'kunci')]);
  }
  if (a && a.saya) {
    return pasang([ikon('perisai'), buat('h2', '', 'Akun Anda'), kartu(tulisNomor(a.hp), 'Nomor HP'), nama,
      buat('p', 'bantuan', 'Ganti nomor atau reset password dilakukan oleh admin kabupaten yang lain.')], [simpanNama]);
  }
  const simpan = tombol(a ? 'Simpan nomor dan reset password' : 'Tambahkan', 'utama');
  const cabut = a && tombol('Cabut akses admin ini', 'bahaya', function () {
    yakin('Cabut akses ' + (a.nama || 'admin ini') + '? Nomor dan passwordnya dihapus, dan HP-nya langsung keluar.', 'Ya, cabut', function () {
      ubahKab(cabut, 'cabutAdmin', [a.kunci], { layar: 'k-kabupaten' }, 'Akses admin sudah dicabut.');
    }, true);
  });
  pasang([ikon('perisai'), buat('h2', '', a ? a.nama || 'Admin kabupaten' : 'Tambah admin kabupaten'), nama, simpanNama, a && buat('p'), hp,
    buat('p', 'bantuan', a ? 'Bila lupa password, simpan nomor yang sama. Password lama dihapus, lalu dibuat baru oleh orangnya.'
      : 'Orang ini bisa membuka dan mengubah semua data. Password dibuat sendiri saat pertama masuk.'), cabut], [simpan], function () {
    const nomor = polosNomor(hp.nilai());
    if (!a && !nama.nilai()) return salahIsi('Tulis namanya dulu.');
    if (!nomor) return salahIsi('Nomor HP belum benar. Contoh: 0812 3456 7890.');
    yakin(a && 'Reset password ' + (a.nama || 'admin ini') + '? Password lama dihapus dan HP-nya keluar.', 'Ya, reset', function () {
      aksi(simpan, function () {
        return kirimLalu(a ? 'gantiAdmin' : 'tambahAdminKabupaten', a ? [a.kunci, nomor] : [nama.nilai(), nomor], true).then(function (r) {
          return panggil('dataKecamatan', [token], true).then(function (d) {
            kec.data = d;
            const lanjut = Object.assign({}, ke, { pesan: r.pesan, hp: nomor });
            history.replaceState(lanjut, '');
            gambar(lanjut);
          });
        });
      });
    });
  });
}
/** Hanya untuk admin utama. Password lama selalu diminta, supaya HP yang dipinjam tidak bisa mengambil alih akun. */
function kabAkun() {
  const a = (kec.data.adminKab || []).find(function (x) { return x.saya && x.utama; });
  if (!a) return pasang([buat('h2', '', 'Halaman ini khusus admin utama')], []);
  const lama = isianSandi('Password sekarang', 'current-password'), baru = isianSandi('Password baru (kosongkan bila tidak diganti)', 'new-password');
  const ulang = isianSandi('Tulis password baru sekali lagi', 'new-password'), hp = isianTeks('Nomor HP', tulisNomor(a.hp), 20), simpan = tombol('Simpan', 'utama');
  const isi = function (l) { return l.querySelector('input').value.trim(); };
  hp.querySelector('input').type = 'tel';
  pasang([ikon('kunci'), buat('h2', '', 'Ganti password atau nomor'), lama, baru, ulang, hp,
    buat('p', 'bantuan', 'Password minimal 8 huruf atau angka, tanpa spasi. HP ini tetap masuk, HP lain dengan akun ini akan keluar.')], [simpan], function () {
    const nomor = polosNomor(hp.nilai());
    if (!isi(lama)) return salahIsi('Tulis password yang sekarang dulu.');
    if (isi(baru) && !/^\S{8,64}$/.test(isi(baru))) return salahIsi('Password minimal 8 huruf atau angka, tanpa spasi.');
    if (isi(baru) !== isi(ulang)) return salahIsi('Kedua password baru belum sama.');
    if (!nomor) return salahIsi('Nomor HP belum benar. Contoh: 0812 3456 7890.');
    if (!isi(baru) && nomor === a.hp) return salahIsi('Belum ada yang diganti.');
    aksi(simpan, function () {
      return kirimLalu('ubahAkunUtama', [isi(lama), isi(baru), nomor], true).then(function (d) {
        token = d.token;
        kec.kunci = d.kunci;
        kec.data = d.data;
        kec.segar = Date.now();
        simpananKec.pasang(JSON.stringify({ kunci: d.kunci }));
        ingatData();
        pergi({ layar: 'k-isi-kab', kunci: a.kunci }, true, 'mundur');
        pesan('Akun Anda sudah diperbarui.');
      }, function (g) {
        if (g.jenis !== 'JARINGAN') throw g;
        throw { pesan: sebabPutus() + ' Perubahannya mungkin sudah tersimpan. Bila diminta masuk lagi, pakai password yang baru.' };
      });
    });
  });
}
/**
 * Admin kabupaten melihat layar persis seperti supervisor. Akun supervisornya tidak dipakai dan tidak ada yang disimpan,
 * baik di server maupun di HP ini. Memuat ulang aplikasi selalu kembali ke akun admin kabupaten.
 */
function lihatSupervisor(tbl, kecamatan) {
  aksi(tbl, function () {
    return kirimLalu('lihatSupervisor', [kecamatan]).then(function (d) {
      token = d.token;
      kec = { data: d.data, lihat: true, segar: Date.now() };
      unit = []; idUnit = ''; kegiatan = {}; kegiatanDimuat = {};
      el('lihat').querySelector('p').textContent = 'Melihat sebagai supervisor ' + kecamatan + '. Perubahan tidak disimpan.';
      pergi({ layar: 'k-awal' });
    });
  });
}
function selesaiLihat() {
  panggil('keluar', [token]).catch(function () {}).then(function () { location.reload(); });
}
el('lihat').querySelector('button').addEventListener('click', function () { this.disabled = true; selesaiLihat(); });
function kabIsiAdmin(ke) {
  const a = kec.data.admin.find(function (x) { return x.kecamatan === ke.kecamatan; });
  if (ke.pesan) return layarPesan(ke.pesan, a.hp);
  // Kolom nama hanya tampil bila server sudah mengirim nama.
  const namanya = a.nama !== undefined && isianTeks('Nama supervisor', a.nama, 80);
  const simpanNama = namanya && tombol('Simpan nama', '', function () {
    if (!namanya.nilai()) return salahIsi('Tulis namanya dulu.');
    ubahKab(simpanNama, 'gantiNamaSupervisor', [a.kecamatan, namanya.nilai()], null, 'Nama tersimpan.');
  });
  const hp = isianTeks('Nomor HP supervisor', a.hp ? tulisNomor(a.hp) : '', 20), simpan = tombol(a.hp ? 'Simpan dan reset password' : 'Simpan nomor', 'utama');
  hp.querySelector('input').inputMode = 'tel';
  const cabut = a.hp && kec.data.salinan && tombol('Cabut akses supervisor ini', 'bahaya', function () {
    yakin('Cabut akses supervisor Kecamatan ' + a.kecamatan + '? Nomor dan passwordnya dihapus, dan HP-nya langsung keluar.', 'Ya, cabut', function () {
      ubahKab(cabut, 'cabutAdmin', [a.kecamatan], { layar: 'k-admin' }, 'Akses supervisor sudah dicabut.');
    }, true);
  });
  const lihat = berikon(tombol('Lihat tampilan supervisor ini', '', function () { lihatSupervisor(lihat, a.kecamatan); }), 'mata');
  pasang([ikon('kunci'), buat('h2', '', 'Supervisor ' + a.kecamatan), lihat,
    buat('p', 'bantuan', 'Hanya untuk melihat. Akun supervisornya tidak terganggu.'), namanya, simpanNama, namanya && buat('p'), hp, buat('p', 'bantuan', a.hp
    ? 'Bila lupa password, simpan nomor yang sama. Password lama dihapus, lalu supervisornya membuat password baru.'
    : 'Password dibuat sendiri oleh supervisornya saat pertama masuk.'), cabut], [simpan], function () {
    const nomor = polosNomor(hp.nilai());
    if (!nomor) return salahIsi('Nomor HP belum benar. Contoh: 0812 3456 7890.');
    yakin(a.hp && 'Simpan nomor ini? Password lama dihapus dan HP supervisor yang sekarang akan keluar.', 'Ya, simpan', function () {
      aksi(simpan, function () {
        return kirimLalu('gantiAdmin', [a.kecamatan, nomor]).then(function (r) {
          Object.assign(a, { hp: nomor, sudah: false });
          const lanjut = Object.assign({}, ke, { pesan: r.pesan });
          history.replaceState(lanjut, '');
          gambar(lanjut);
        });
      });
    });
  });
}
function kabSalinan() {
  const s = kec.data.salinan;
  if (!s) return pasang([buat('h2', '', 'Salinan data')], []);
  const buatKini = tombol('Buat salinan sekarang', 'utama', function () {
    ubahKab(buatKini, 'buatSalinanSekarang', [], null, 'Salinan sudah dibuat.');
  });
  pasang([ikon('salinan'), buat('h2', '', 'Salinan data'),
    kartu(s.terakhir ? tanggal(s.terakhir) : 'Belum pernah', 'Salinan terakhir'),
    buat('p', s.otomatis ? '' : 'lama', s.otomatis ? 'Salinan otomatis aktif setiap Minggu dini hari. Disimpan 8 yang terakhir.'
      : 'Salinan otomatis belum dinyalakan. Nyalakan sekali lewat Google Sheets: menu Sistem TPA, Nyalakan salinan mingguan.'),
    buat('p', 'bantuan', 'Berkasnya ada di Google Drive lembaga, folder "Salinan Data TPA Aceh Tengah".')], [buatKini]);
}
const PEJABAT = [['direktur', 'Direktur Daerah'], ['sekretaris', 'Sekretaris Daerah'], ['ketua', 'Ketua Umum']];
const PEJABAT_HONOR = [['kadis', "Kepala Dinas Syari'at Islam"], ['bendahara', 'Bendahara Pengeluaran'], ['pptk', 'PPTK']];
function kabPejabat() {
  const simpan = tombol('Simpan', 'utama'), kolom = {};
  pasang([buat('h2', '', 'Pejabat penanda tangan'), buat('p', 'bantuan', 'Tiga yang pertama tercetak di laporan triwulan. Tiga berikutnya tercetak di Daftar Lintang.')].concat(PEJABAT.concat(PEJABAT_HONOR).map(function (p, i) {
    return gabung(buat('fieldset'), [buat('legend', '', p[1]), gabung(buat('div', 'lurus'), [['nama', 'Nama'], p[0] === 'kadis' && ['pangkat', 'Pangkat'], ['nomor', i < 3 ? 'Nomor' : 'NIP']].filter(Boolean).map(function (x) {
      const k = p[0] + '_' + x[0];
      return kolom[k] = isianTeks(x[1], kec.data.pejabat[k] || '', 80);
    }))]);
  })), [simpan], function () {
    const isi = {};
    Object.keys(kolom).forEach(function (k) { isi[k] = kolom[k].nilai(); });
    if (PEJABAT.concat(PEJABAT_HONOR).some(function (p) { return !isi[p[0] + '_nama']; })) return salahIsi('Nama pejabat tidak boleh kosong.');
    aksi(simpan, function () {
      return kirimLalu('simpanPejabat', [isi]).then(function (d) {
        kec.data.pejabat = d;
        pergi({ layar: 'k-awal' }, true, 'mundur');
        pesan('Nama pejabat tersimpan.');
      });
    });
  });
}

/** Triwulan sekarang dan lima sebelumnya: [['4/2026', 'Triwulan IV 2026'], ...]. */
function pilihanPeriode() {
  const d = new Date(), hasil = [];
  let q = Math.floor(d.getMonth() / 3), th = d.getFullYear();
  for (let i = 0; i < 6; i++) {
    hasil.push([(q + 1) + '/' + th, 'Triwulan ' + ['I', 'II', 'III', 'IV'][q] + ' ' + th]);
    if (--q < 0) { q = 3; th--; }
  }
  const akhir = kec.data.periodeTerakhir;
  if (akhir && !hasil.some(function (x) { return x[0] === akhir; })) hasil.push([akhir, 'Triwulan ' + akhir.replace('/', ' tahun ')]);
  return hasil;
}
// Berkas terakhir yang disusun, supaya mengunduh PDF lalu Excel tidak perlu menyusun dua kali.
let laporanSiap = { tanda: '', waktu: 0 };
function kabLaporan() {
  const d = kec.data, p = d.periode, isi = [], pilihan = pilihanPeriode();
  if (p) {
    const sudah = d.unit.filter(function (u) { return !belumLapor(u); }).length;
    const tutup = tombol('Tutup pengiriman laporan', 'bahaya', function () {
      yakin('Tutup laporan ' + p.judul + '? Operator tidak bisa mengirim lagi sampai dibuka kembali. Laporan yang sudah masuk tetap tersimpan.', 'Ya, tutup', function () {
        ubahKab(tutup, 'gantiPeriode', [''], null, 'Pengiriman laporan sudah ditutup.');
      }, true);
    });
    isi.push(kartu(sudah + ' dari ' + d.unit.length + ' sudah mengirim', 'Pengiriman sedang dibuka'), tutup);
  } else {
    const per = isianPilih('Triwulan', 'Pilih triwulan', pilihan, pilihan[0][0]);
    const buka = tombol('Buka pengiriman laporan', 'utama', function () {
      const o = pilihan.find(function (x) { return x[0] === per.nilai(); });
      if (!o) return salahIsi('Pilih triwulannya dulu.');
      yakin('Buka laporan ' + o[1] + '? Tombol Kirim laporan akan muncul di HP semua operator.', 'Ya, buka', function () {
        ubahKab(buka, 'gantiPeriode', [o[0]], null, 'Laporan ' + o[1] + ' sudah dibuka.');
      });
    });
    isi.push(buat('p', '', 'Pengiriman laporan sedang ditutup. Buka bila sudah waktunya operator mengirim.'), per, buka);
  }
  const mana = isianPilih('Triwulan', 'Pilih triwulan', pilihan, d.periodeTerakhir || pilihan[0][0]);
  const semua = isianPilih('Isi laporan', 'Hanya yang sudah mengirim', [['ya', 'Semua, termasuk yang belum mengirim']]);
  const daerah = isianPilih('Kecamatan', 'Semua kecamatan', daftarKecamatan());
  const hasil = buat('div');
  const unduh = function (jenis, teks) {
    const b = berikon(tombol(teks, '', function () {
      const per = mana.nilai(), belumnya = semua.nilai() === 'ya', kc = daerah.nilai(), tanda = per + belumnya + kc;
      if (!per) return salahIsi('Pilih triwulannya dulu.');
      hasil.replaceChildren();
      aksi(b, function () {
        pesan('Laporan sedang disusun. Mohon tunggu sampai satu menit.');
        const siap = laporanSiap.tanda === tanda && Date.now() - laporanSiap.waktu < 120000 ? Promise.resolve()
          : kirimLalu('siapkanLaporan', [per, belumnya, kc]).then(function () { laporanSiap = { tanda: tanda, waktu: Date.now() }; });
        return siap.then(function () { return panggil('unduhLaporan', [token, per, jenis, kc], true); }).then(function (r) {
          const a = simpanBerkas(r, jenis);
          hasil.replaceChildren(a);
          a.click();
          pesan('Laporan sudah siap. Berkasnya ada di folder Unduhan.');
        });
      });
    }), 'unduh');
    return b;
  };
  const kolom = gabung(buat('div', 'dua-kolom'), [gabung(buat('div'), [buat('p', 'subjudul', 'Pengiriman')].concat(isi)),
    gabung(buat('div'), [buat('p', 'subjudul', 'Unduh laporan'), mana, daerah, semua, gabung(buat('div', 'berdua'), [unduh('pdf', 'Unduh PDF'), unduh('xlsx', 'Unduh Excel')]), hasil])]);
  const semuanya = [buat('h2', '', p ? 'Laporan ' + p.judul : 'Laporan triwulan'), kolom];
  if (p) {
    semuanya.push(buat('p', 'subjudul bagian', 'Per kecamatan'), gabung(buat('ul'), d.admin.map(function (a) {
      const u = d.unit.filter(function (x) { return x.kecamatan === a.kecamatan; }), belumnya = u.filter(belumLapor).length;
      return baris(cincin(u.length - belumnya, u.length), a.kecamatan, u.length - belumnya + ' dari ' + u.length + ' sudah mengirim',
        function () { pergi({ layar: 'k-daftar', kecamatan: a.kecamatan, saring: 'laporan' }); }, belumnya ? '' : 'selesai');
    })));
  }
  pasang(semuanya, []);
}
/** Tautan ke berkas di memori HP. Tetap tampil, untuk HP yang tidak mengunduh sendiri. */
function simpanBerkas(r, jenis) {
  return tautanBerkas(new Blob([keByte(r.isi)], { type: jenis === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), r.nama, jenis);
}
function keByte(base64) {
  const huruf = atob(base64), isi = new Uint8Array(huruf.length);
  for (let i = 0; i < huruf.length; i++) isi[i] = huruf.charCodeAt(i);
  return isi;
}
function tautanBerkas(blob, nama, jenis) {
  const a = buat('a', GAYA_TOMBOL[''] + ' tautan', 'Simpan berkas ' + (jenis === 'pdf' ? 'PDF' : 'Excel'));
  a.href = URL.createObjectURL(blob);
  a.download = nama;
  return a;
}

function mulaiKecamatan() {
  const lama = uraikan(simpananDataKec.ambil());
  if (lama && lama.kunci === kec.kunci && lama.data) {
    tertunda = lama.antre || {};
    kec.data = lama.data;
    pergi(awal(), true);
  }
  const cap = perubahan;
  siap = masukUlang().then(function (d) {
    token = d.token;
    terimaKec(d.data, cap);
  }).catch(function (g) {
    if (aksesHilang(g)) return;
    kec.data ? pesan(sebabPutus() + ' Data yang tampil adalah data terakhir.', true) : gagalMuat(g);
  });
  siap.then(function () { if (token && Object.keys(tertunda).length) kirimLatar(); });
}
/** Kolom password dengan tombol mata di dalamnya. */
function isianSandi(teks, isiOtomatis) {
  const l = isianTeks(teks, '', 64), i = l.querySelector('input'), bungkus = buat('span', 'sandi');
  i.type = 'password';
  i.autocomplete = isiOtomatis;
  const b = tombol('', 'mata', function () {
    const buka = i.type === 'password';
    i.type = buka ? 'text' : 'password';
    pasangMata(buka);
  });
  const pasangMata = function (buka) {
    b.replaceChildren(gambarSvg(buka ? 'matatutup' : 'mata'));
    b.setAttribute('aria-label', buka ? 'Sembunyikan password' : 'Lihat password');
    b.setAttribute('aria-pressed', String(buka));
  };
  pasangMata(false);
  bungkus.append(i, b);
  l.append(bungkus);
  return l;
}
/** Admin kecamatan cukup masuk sekali. Sesudah itu HP diingat. */
function masukAdmin(peran) {
  hangatkan();
  const judul = peran === 'kecamatan' ? 'Masuk supervisor' : peran ? 'Masuk admin ' + peran : 'Masuk admin';
  const hp = isianTeks('Nomor HP', '', 20), iHp = hp.querySelector('input'), ya = tombol('Lanjut', 'utama');
  iHp.type = 'tel';
  iHp.placeholder = '0812 3456 7890';
  iHp.autocomplete = 'username';
  layarMasuk([ikon('kunci'), buat('h2', '', judul), hp,
    buat('p', 'bantuan', 'Gunakan nomor yang sudah didaftarkan admin kabupaten.')], [ya], function () {
    const nomor = polosNomor(hp.nilai());
    if (!nomor) return salahIsi('Nomor HP belum benar. Contoh: 0812 3456 7890.');
    aksi(ya, function () {
      return panggil('masukAdmin', [nomor], true).then(function (r) { tanyaPassword(nomor, r.kecamatan, r.tahap === 'BUAT'); });
    });
  });
}
/** baru: admin membuat password sendiri saat pertama masuk, atau sesudah direset admin kabupaten. */
function tanyaPassword(nomor, kecamatan, baru) {
  const kolom = (baru ? ['Password baru', 'Tulis sekali lagi'] : ['Password']).map(function (teks) {
    return isianSandi(teks, baru ? 'new-password' : 'current-password');
  });
  const ya = tombol(baru ? 'Simpan dan masuk' : 'Masuk', 'utama');
  layarMasuk([ikon('kunci'), buat('h2', '', baru ? 'Buat password Ustadz/ah' : 'Masukkan password'),
    kartu(wilayahAdmin(kecamatan), tulisNomor(nomor))].concat(kolom, buat('p', 'bantuan', baru
    ? 'Minimal 8 huruf atau angka, tanpa spasi. Mohon diingat dan jangan diberikan ke orang lain.'
    : kecamatan === 'KABUPATEN' ? 'Lupa password? Minta admin kabupaten lain mengaturnya ulang. Admin utama mengaturnya lewat Google Sheets.' : 'Lupa password? Hubungi admin kabupaten.')), [ya], function () {
    const sandi = kolom[0].querySelector('input').value.trim();
    if (!sandi) return salahIsi('Tulis passwordnya dulu.');
    if (baru && !/^\S{8,64}$/.test(sandi)) return salahIsi('Password minimal 8 huruf atau angka, tanpa spasi.');
    if (baru && kolom[1].querySelector('input').value.trim() !== sandi) return salahIsi('Kedua password belum sama.');
    aksi(ya, function () {
      return panggil('masukAdmin', [nomor, sandi, baru], true).then(function (d) {
        token = d.token;
        kec = { kunci: d.kunci };
        kunciLink = '';
        simpananKec.pasang(JSON.stringify(kec));
        terimaKec(d.data, perubahan);
      });
    });
  });
}
/** Data baru hanya dipasang bila tidak ada perubahan yang belum terkirim dan tidak sedang mengisi. */
function terimaKec(d, cap) {
  if (!kec) return;
  if (!kec.data) {
    kec.data = d;
    kec.segar = Date.now();
    return pergi(awal(), true);
  }
  if (perubahan !== cap || mengirim || Object.keys(tertunda).length || !/^k-/.test(posisi.layar)) return;
  const sama = JSON.stringify(kec.data) === JSON.stringify(d);
  kec.segar = Date.now();
  // Bila isinya sama, data lama tetap dipakai karena tombol di layar masih merujuk ke sana.
  if (sama) return;
  kec.data = d;
  // Halaman laporan tidak digambar ulang supaya pilihan triwulan tidak hilang.
  if (!sibuk && !document.querySelector('dialog[open]') && !/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName) && /^k-(awal|periksa|riwayat|daftar|unit|rekap)$/.test(posisi.layar)) gambar(Object.assign({}, posisi, { y: window.scrollY }));
}
function segarkanKec() {
  if (!token || kec.memuat || Date.now() - (kec.segar || 0) < 60000) return;
  const k = kec;
  let cap;
  k.memuat = true;
  kirim().then(function () { cap = perubahan; return panggil('dataKecamatan', [token], true); })
    .then(function (d) { terimaKec(d, cap); }).catch(aksesHilang).then(function () { k.memuat = false; });
}

// ---------- Pasang di layar utama HP ----------
let tawaranPasang = null;
el('m-pasang').hidden = matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  tawaranPasang = e;
});
window.addEventListener('appinstalled', function () { el('m-pasang').hidden = true; });
el('m-pasang').addEventListener('click', function () {
  // iPhone dan sebagian HP tidak punya tombol pasang otomatis, jadi dibukakan caranya.
  if (!tawaranPasang) return void (location.href = 'panduan.html#pasang');
  tawaranPasang.prompt();
  tawaranPasang = null;
});

// ---------- Mulai ----------
Array.from(document.querySelectorAll('[data-ikon]')).forEach(function (x) { x.replaceChildren(gambarSvg(x.dataset.ikon)); });
/**
 * Versi baru diunduh di latar, juga untuk aplikasi yang sudah dipasang. Sesudah siap, muncul tombol Muat ulang.
 * Jawaban yang belum terkirim dikirim dulu, dan tetap tersimpan di HP bila sinyal putus.
 */
if ('serviceWorker' in navigator) {
  const sudahAda = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', function () { if (sudahAda) el('pembaruan').hidden = false; });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (r) {
    const cek = function () { if (document.visibilityState === 'visible') r.update().catch(function () {}); };
    document.addEventListener('visibilitychange', cek);
    window.addEventListener('online', cek);
    setInterval(cek, 15 * 60 * 1000);
  }).catch(function () {});
}
el('muat-ulang').addEventListener('click', function () {
  if (sibuk) return;
  this.disabled = true;
  this.replaceChildren(buat('span', 'loading loading-spinner'), 'Memuat…');
  const tunggu = new Promise(function (selesai) { setTimeout(selesai, 4000); });
  Promise.race([kirim().catch(function () {}), tunggu]).then(function () { location.reload(); });
});
el('nanti').addEventListener('click', function () { el('pembaruan').hidden = true; });
setTimeout(function () {
  if (!el('layar-memuat').hidden && !document.querySelector('.garis-muat').hidden) el('memuat-teks').textContent = 'Masih memuat data. Mohon tunggu…';
}, 6000);
if (kec) mulaiKecamatan(); else if (location.hash === '#admin') { history.replaceState(null, '', location.pathname); keMasuk(); masukAdmin(); } else if (kunciLink) mulaiDariLink(); else keMasuk();

/** Tampilkan data terakhir dari HP dulu bila ada, lalu perbarui dari server di latar. */
function mulaiDariLink() {
  const lama = uraikan(simpananData.ambil());
  if (lama && lama.kunci === kunciLink && Array.isArray(lama.unit) && lama.unit.length) {
    tertunda = lama.antre || {};
    namaOperator = typeof lama.operator === 'string' ? lama.operator : null;
    terima(lama.unit);
    pergi(awal(), true);
  }
  siap = panggil('masukLink', [kunciLink], true).then(function (d) {
    token = d.token;
    const berubah = d.operator !== undefined && d.operator !== namaOperator;
    if (berubah) namaOperator = d.operator;
    segarkan(d.unit);
    if (berubah) { ingatData(); if (posisi.layar === 'beranda' && !sibuk) gambar(posisi); }
    mintaNama();
  }).catch(function (g) {
    if (aksesHilang(g)) return;
    unit.length ? pesan(sebabPutus() + ' Jawaban disimpan di HP dan dikirim lagi nanti.', true) : gagalMuat(g);
  });
  siap.then(function () { if (token && Object.keys(tertunda).length) kirimLatar(); });
}
/** Data baru dari server tidak boleh mengganggu pertanyaan yang sedang dijawab. */
function segarkan(d) {
  if (!unit.length) { terima(d); return pergi(awal(), true); }
  if (perubahan) return;
  if (sibuk || posisi.layar === 'langkah' || posisi.layar === 'lapor') { dataSegar = d; return; }
  const sebelum = JSON.stringify(unit);
  terima(d);
  if (JSON.stringify(unit) === sebelum) return;
  posisi.layar === 'beranda' ? pergi(awal(), true) : gambar(posisi);
}
})();
