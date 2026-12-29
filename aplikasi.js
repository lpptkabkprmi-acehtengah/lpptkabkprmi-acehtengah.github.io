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
const IKON = {
  salinan: 'M12 3v12M7 10l5 5 5-5M4 17v4h16v-4',
  rumah: 'M4 21V10l8-6 8 6v11M9 21v-6h6v6M2 21h20', topi: 'M2 9l10-5 10 5-10 5zM6 11.5V16c3 2.7 9 2.7 12 0v-4.5M22 9v6',
  peta: 'M12 21s7-6.2 7-11.5a7 7 0 10-14 0C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 100-5 2.500 2.500 0 000 5',
  orang: 'M12 12a4 4 0 100-8 4 4 0 000 8M4.500 21c.5-4 3.500-6 7.500-6s7 2 7.500 6', kalender: 'M4 6h16v15H4zM4 10.500h16M8 3v5M16 3v5M8 15h3',
  santri: 'M8 11a3 3 0 100-6 3 3 0 000 6M16 11a3 3 0 100-6 3 3 0 000 6M2.500 19c.3-3 2.500-5 5.500-5 1.700 0 3 .6 4 1.700 1-1.100 2.300-1.700 4-1.700 3 0 5.200 2 5.500 5',
  kamera: 'M4 8h4l1.500-3h5L16 8h4v11H4zM12 16.500a3.300 3.300 0 100-6.600 3.300 3.300 0 000 6.600',
  centang: 'M12 22a10 10 0 100-20 10 10 0 000 20M7.500 12.500l3 3 6-6.500',
  laporan: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
  kunci: 'M8 15a4.500 4.500 0 100-9 4.500 4.500 0 000 9M12.500 10.500H22v4M18 10.500v3',
  jam: 'M12 21a9 9 0 100-18 9 9 0 000 18M12 7v5l3.500 2', kubah: 'M12 2v3M5 21V12a7 7 0 0114 0v9M3 21h18M10 21v-4a2 2 0 014 0v4',
  banyak: 'M9 12a3.500 3.500 0 100-7 3.500 3.500 0 000 7M2.500 20c.4-3.500 3-5 6.500-5s6.100 1.500 6.500 5M16 5.300a3.500 3.500 0 010 6.400M18 15.300c2 .6 3.200 2.200 3.500 4.700',
};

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
function kirimPermintaan(fungsi, isi) {
  const batas = new AbortController();
  const waktu = setTimeout(function () { batas.abort(); }, /^(simpanFoto|simpanFotoMasjid|siapkanLaporan|unduhLaporan|buatSalinanSekarang)$/.test(fungsi) ? 120000 : 45000);
  return fetch(ALAMAT_API, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ fungsi: fungsi, isi: isi }),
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
 */
function panggil(fungsi, isi, amanDiulang) {
  let ke = 0, sudahMasukLagi = false;
  return new Promise(function (selesai, gagal) {
    (function coba() {
      ke++;
      const ulang = function (galat) {
        if (ke >= 4) return gagal(galat);
        setTimeout(coba, ke * 1500 + Math.random() * 1000);
      };
      kirimPermintaan(fungsi, isi).then(function (r) {
        if (r.ok) return selesai(r.data);
        if (r.jenis === 'SIBUK') return ulang(r);
        if (r.jenis === 'SESI' && (kunciLink || kec) && !sudahMasukLagi) {
          sudahMasukLagi = true;
          return masukUlang().then(function (d) {
            token = isi[0] = d.token;
            coba();
          }).catch(gagal);
        }
        gagal(r);
      }, function () {
        const galat = { jenis: 'JARINGAN', pesan: 'Sinyal terganggu. Coba lagi.' };
        amanDiulang ? ulang(galat) : gagal(galat);
      });
    })();
  });
}

function masukUlang() {
  return kec ? panggil('masukKecamatan', [kec.kunci], true) : panggil('masukLink', [kunciLink], true);
}

/** Menjalankan satu aksi: tombol dimatikan selama menunggu, lalu galat ditampilkan. */
function aksi(tbl, kerja) {
  if (sibuk) return;
  sibuk = true;
  const teks = tbl.textContent;
  tbl.disabled = true;
  tbl.textContent = 'Mohon tunggu…';
  pesan('');
  kerja().catch(function (g) {
    if (!aksesHilang(g)) pesan(g.pesan || 'Ada gangguan. Coba lagi.', true);
  }).then(function () {
    sibuk = false;
    tbl.disabled = false;
    tbl.textContent = teks;
  });
}
function aksesHilang(g) {
  if (g.jenis !== 'SESI' && g.jenis !== 'LINK') return false;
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
let siap = Promise.resolve(), perubahan = 0, dataSegar = null;
function tunda(bagian, isi) {
  perubahan++;
  const t = tertunda[idUnit] = tertunda[idUnit] || { profil: {}, periksa: {} };
  Object.assign(t[bagian], isi);
  if (kec) kec.segar = 0;
  if (kini() && kini().laporan) kini().laporan.berubah = true;
  ingatData();
  kirimLatar();
}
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
      tertunda[id] = satukan(t, tertunda[id]);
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
  if (!kec && (!kunciLink || !unit.length)) return;
  const antre = Object.assign({}, tertunda);
  Object.keys(sedangDikirim).forEach(function (id) { antre[id] = satukan(sedangDikirim[id], tertunda[id]); });
  if (!kec) return simpananData.pasang(JSON.stringify({ kunci: kunciLink, unit: unit, antre: antre }));
  if (kec.data) simpananDataKec.pasang(JSON.stringify({ kunci: kec.kunci, data: kec.data, antre: antre }));
}
function kirimLatar() {
  kirim().then(function () { if (!el('pesan-ulang').hidden) pesan(''); }).catch(function (g) {
    if (!aksesHilang(g)) pesan('Jawaban belum tersimpan. ' + g.pesan, true, true);
  });
}
/** Untuk aksi yang mengembalikan data baru: kirim dulu jawaban yang tertunda supaya tidak tertimpa. */
function kirimLalu(fungsi, isi, sekaliSaja) {
  perubahan++;
  if (kec) kec.segar = 0;
  return kirim().then(function () { return panggil(fungsi, [token].concat(isi), !sekaliSaja); });
}
el('pesan-ulang').addEventListener('click', function () { pesan('Menyimpan…', false, true); kirimLatar(); });

// ---------- Alat tampilan ----------
function pesan(teks, salah, ulang) {
  el('pesan').firstElementChild.textContent = teks;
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
function gambarSvg(d, kelas) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  if (kelas) s.setAttribute('class', kelas);
  p.setAttribute('d', d);
  s.append(p);
  return s;
}
function ikon(nama) { return gabung(buat('div', 'ikon'), [gambarSvg(IKON[nama])]); }
function tombol(teks, kelas, klik, keterangan) {
  const b = buat('button', kelas, teks);
  b.type = klik ? 'button' : 'submit';
  if (keterangan) b.setAttribute('aria-label', teks + ' ' + keterangan);
  if (klik) b.addEventListener('click', function (ev) { if (!sibuk) klik(ev); });
  return b;
}
function kartu(nilai, ket) {
  return gabung(buat('div', 'kartu'), [buat('p', 'nilai', nilai), ket && buat('p', 'bantuan', ket)]);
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
  const l = buat('label', '', label), i = buat('input');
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
  if (kec ? /^(beranda|akun|masuk)$/.test(ke.layar) : /^k-/.test(ke.layar)) ke = awal();
  if (ke.layar === 'masjid' && !adaMasjid()) ke = awal();
  if (kec && !kab() && LAYAR_KAB.test(ke.layar)) ke = awal();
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
  ({ beranda: gambarBeranda, langkah: gambarLangkah, ringkas: gambarRingkas, lapor: gambarLapor, akun: gambarAkun, laporan: gambarLaporan, masjid: gambarMasjid, 'k-masjid': kecMasjid,
    'k-awal': kecAwal, 'k-daftar': kecDaftar, 'k-unit': kecUnit, 'k-periksa': kecPeriksa, 'k-riwayat': kecRiwayat,
    'k-nomor': kecNomor, 'k-link': kecLink, 'k-laporan': kabLaporan, 'k-ubah': kabUbah, 'k-gabung': kabGabung, 'k-setuju': kabSetuju,
    'k-admin': kabAdmin, 'k-isi-admin': kabIsiAdmin, 'k-pejabat': kabPejabat, 'k-tambah': kabTambah, 'k-nonaktif': kabNonaktif, 'k-salinan': kabSalinan })[ke.layar](ke);
  arah = '';
  tampil('layar-isi');
  if (ke.y) window.scrollTo(0, ke.y);
  ingatData();
}
function tampil(id) {
  ['layar-memuat', 'layar-peran', 'layar-masuk', 'layar-isi'].forEach(function (x) { el(x).hidden = x !== id; });
  const isi = id === 'layar-isi', tab = isi ? menuAktif(posisi) : '';
  el('atas').hidden = id === 'layar-memuat' || id === 'layar-peran' || (isi && !tab);
  el('nav').hidden = !tab;
  el('bar').hidden = !isi || !!tab;
  if (!isi || tab) el('bar-maju').hidden = true;
  el('aplikasi').className = 'aplikasi' + (tab ? ' bertab' : '') + (id === 'layar-masuk' ? ' gerbang' : '') +
    (isi && /^(ringkas|k-awal|k-daftar|k-periksa|k-riwayat|k-admin|k-nonaktif|k-masjid)$/.test(posisi.layar) ? ' lebar' : '');
  if (tab) gambarNav(tab);
  window.scrollTo(0, 0);
}

// ---------- Navigasi atas ----------
/** [kunci, ikon, teks, jumlah yang menunggu]. Tidak tampil saat menjawab pertanyaan. */
function menu() {
  if (kec) {
    const c = perluDiperiksa();
    const m = [['k-awal', 'rumah', 'Beranda'], ['k-periksa', 'centang', 'Periksa', c.pendaftar.length + c.usulan.length + c.koreksi.length],
      ['k-daftar', 'kubah', 'Tempat'], ['k-riwayat', 'jam', 'Riwayat']];
    if (kab()) m.splice(3, 0, ['k-laporan', 'laporan', 'Laporan']);
    return m;
  }
  const m = [['data', 'rumah', 'Data'], ['akun', 'orang', 'Akun']];
  if (unit.some(function (u) { return u.laporan; })) m.splice(1, 0, ['laporan', 'laporan', 'Laporan', unit.filter(belumLapor).length]);
  if (adaMasjid()) m.splice(m.length - 1, 0, ['masjid', 'kubah', 'Masjid']);
  return m;
}
/** Menu yang sedang dibuka, atau kosong bila layar ini memakai tombol Kembali. */
function menuAktif(ke) {
  if (!ke.layar || ke.layar === 'masuk' || (!kec && !unit.length) || mundur(ke)) return '';
  if (kec) return /^k-(awal|periksa|daftar|riwayat|laporan)$/.test(ke.layar) ? ke.layar : '';
  return { beranda: 'data', ringkas: 'data', laporan: 'laporan', masjid: 'masjid', akun: 'akun' }[ke.layar] || '';
}
function gambarNav(aktifnya) {
  const nav = el('nav'), m = menu(), tanda = m.map(function (x) { return x[0]; }).join();
  if (nav.dataset.isi !== tanda) {
    nav.replaceChildren.apply(nav, m.map(function (x, i) {
      const b = gabung(tombol('', '', function () {
        const kini = Array.from(nav.children).findIndex(function (y) { return y.hasAttribute('aria-current'); });
        if (i !== kini) pergi(x[0] === 'data' ? awal() : { layar: x[0] }, false, i > kini ? 'maju' : 'mundur');
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      }), [gambarSvg(IKON[x[1]]), buat('span', '', x[2]), buat('b', 'jumlah')]);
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
  if (/^k-(nomor|link|ubah|gabung)$/.test(ke.layar)) return depan;
  if (/^k-(admin|pejabat|tambah|nonaktif|salinan|masjid)$/.test(ke.layar)) return { layar: 'k-awal' };
  if (ke.layar === 'k-isi-admin') return { layar: 'k-admin' };
  if (ke.layar === 'k-setuju') return { layar: 'k-periksa' };
  if (ke.layar === 'k-unit') return kec.asal || { layar: 'k-daftar' };
  if (/^k-/.test(ke.layar)) return null;
  if (ke.layar === 'akun') return null;
  if (ke.layar === 'masjid') return ke.dari || (kec ? depan : null);
  if (ke.layar === 'laporan') return ke.dari || (kec ? depan : null);
  if (ke.layar === 'langkah') {
    if (ke.orang) return { layar: 'langkah', unit: idUnit, i: ke.i, ubah: ke.ubah, semua: true };
    if (ke.ubah) return { layar: 'ringkas', unit: idUnit };
    return ke.i ? { layar: 'langkah', unit: idUnit, i: ke.i - 1 } : depan;
  }
  if (ke.layar === 'lapor') return ke.dari || depan;
  if (kec) return depan;
  return ke.layar === 'ringkas' ? (unit.length > 1 || !kini().dikonfirmasi ? { layar: 'beranda' } : null) : null;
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
  return unit.length === 1 && unit[0].dikonfirmasi ? { layar: 'ringkas', unit: unit[0].id } : { layar: 'beranda' };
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
  kec = null;
  posisi = {};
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
  gabung(b, [teks, gambarSvg('M6 9l6 6 6-6')]);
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
  const cari = isianTeks('Cari', '', 40), ul = buat('ul'), kosong = buat('p', 'bantuan', 'Tidak ada yang cocok.');
  const semua = Array.from(select.options).filter(function (o) { return o.value; });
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
  gabung(d, [gabung(buat('div', 'kepala-pilih'), [gabung(buat('div'), [buat('h2', '', judul), tutup]), semua.length > 7 && cari]), ul, kosong]);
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
  const ya = tombol('Ya, benar', 'utama');
  layarMasuk([buat('h2', '', 'Apakah ini tempat mengaji Ustadz/ah?'),
    kartu(tpa.nama || 'Nama belum tertulis', (tpa.kampung ? tpa.kampung + ', ' : '') + 'Kecamatan ' + tpa.kecamatan + (tpa.no_unit ? ', unit ' + tpa.no_unit : '')),
    kartu(tulisNomor(hp), 'Nomor HP Ustadz/ah'),
    buat('p', 'bantuan', 'Setelah ini, hanya nomor tersebut yang bisa membuka data ini.')],
  [ya, tombol('Bukan, pilih lagi', '', function () { history.back(); })], function () {
    aksi(ya, function () {
      return panggil('masukNomor', [tpa.id, hp, '', true, kunciUlang], true).then(function (r) {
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
      });
    });
  });
}
/** HP ini diingat, jadi berikutnya langsung masuk seperti lewat link pribadi. */
function berhasilMasuk(r, hp, pin) {
  token = r.token;
  kunciLink = r.kunci;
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

/** Nomor, PIN, dan tombol keluar. */
function gambarAkun() {
  const akun = uraikan(simpananAkun.ambil());
  const keluar = tombol('Keluar dari HP ini', '', function () {
    if (!confirm(akun ? 'Keluar? Untuk masuk lagi perlu nomor HP dan PIN.' : 'Keluar? Untuk masuk lagi, tekan link dari WhatsApp.')) return;
    aksi(keluar, function () {
      return kirim().then(function () {
        if (token) panggil('keluar', [token], true).catch(function () {});
        keMasuk();
      });
    });
  });
  pasang(akun ? [buat('h2', '', 'Nomor dan PIN saya'), kartu(tulisNomor(akun.hp), 'Nomor HP terdaftar'), buat('div', 'kartu-pin', akun.pin),
    buat('p', 'bantuan', 'PIN diperlukan bila ganti HP. Jangan berikan ke orang lain.')]
    : [buat('h2', '', 'Akun saya'), buat('p', 'bantuan', 'HP ini masuk lewat link dari WhatsApp.')], [keluar]);
}

// ---------- Beranda ----------
function sampul(judul, kecil, info, denganCentang) {
  return gabung(buat('div', 'sampul' + gerak()), [denganCentang && gambarSvg('M12 22a10 10 0 100-20 10 10 0 000 20M7.500 12.500l3 3 6-6.500', 'centang'),
    buat('p', '', kecil), buat('h1', '', judul), info && buat('p', 'info', info)]);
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
  let isi, bawah;
  if (satu) {
    isi = [buat('h2', '', 'Mohon bantu periksa data ini')].concat(pernah(u)
      ? [buat('p', 'bantuan', 'Jawaban sebelumnya sudah tersimpan.')]
      : [buat('p', '', 'Data lama kami mungkin sudah tidak sesuai. Ustadz/ah cukup menjawab ' + LANGKAH.length + ' pertanyaan singkat.'),
        buat('p', 'bantuan', 'Jawaban tersimpan sendiri. Boleh berhenti, lalu dilanjutkan kapan saja.')]).concat(lapor);
    bawah = pernah(u)
      ? [tombol('Lanjutkan', 'utama', function () { lihat(u.id); }), tombol('Periksa dari awal', '', function () { mulai(u.id); })]
      : [tombol('Mulai', 'utama', function () { mulai(u.id); })];
  } else {
    const ul = buat('ul');
    unit.forEach(function (x) {
      const ket = gabung(buat('div'), [buat('p', '', namaUnit(x)),
        buat('p', x.dikonfirmasi ? 'ket' : 'ket kurang', x.dikonfirmasi ? 'Sudah selesai' : 'Belum selesai')]);
      ul.append(gabung(buat('li'), [ket, tombol(x.dikonfirmasi ? 'Lihat' : pernah(x) ? 'Lanjutkan' : 'Mulai', x.dikonfirmasi ? '' : 'utama', function () {
        x.dikonfirmasi || pernah(x) ? lihat(x.id) : mulai(x.id);
      }, namaUnit(x))]));
    });
    isi = [buat('h2', '', 'Mohon periksa ' + unit.length + ' tempat mengaji ini'), ul];
    bawah = [];
  }
  pasang(isi, bawah);
  const s = sampul(u.nama || 'Nama belum tertulis', "Assalamu'alaikum", infoUnit(u));
  if (satu && pernah(u)) s.append(capaian(u));
  el('layar-isi').prepend(s);
}

// ---------- Pertanyaan ----------
/** ke = {i: nomor pertanyaan, ubah: true bila datang dari ringkasan} */
function gambarLangkah(ke) {
  const L = LANGKAH[ke.i], u = kini();
  if (L.k === 'ustadz') return gambarUstadz(ke);
  if (L.k === 'foto') return gambarFoto(ke);
  if (L.k === 'santri' && !tingkat(u.jenis).length) return mintaTingkat(ke, L);
  if (!tampilNilai(L.k, u) || ke.ubah) return gambarForm(ke, L, u);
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
    const a = pilihJam(jam[0]), b = pilihJam(jam[1]);
    isi.push(gabung(buat('label', '', 'Mulai jam'), [a]), gabung(buat('label', '', 'Selesai jam'), [b]));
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
  const kosong = L.k === 'kampung' ? !u.kodeKampung : !tampilNilai(L.k, u);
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
function formSantri(isi, u) {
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
  return function () {
    const santri = {};
    for (const b of baris) {
      const n = b[1].map(function (l) { return l.nilai(); });
      if (n.some(function (x) { return !/^\d{1,3}$/.test(x); })) return salahIsi('Mohon isi jumlah santri ' + b[0] + ' dengan angka. Tulis 0 bila tidak ada.');
      santri[b[0]] = n.map(Number);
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
  const cari = isianTeks('Cari nama kampung', '', 40);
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
  pergi(Object.assign({ layar: 'langkah', unit: idUnit, i: KE_USTADZ, ubah: ke.ubah }, tambahan));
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
        if (!confirm('Batalkan usulan ' + x.nama + '?')) return;
        aksi(batal, function () { return kirimLalu('batalUsulan', [idUnit, x.id]).then(function (d) { terima(d); gambar(posisi); }); });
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
    kosong: 'Foto ' + (i + 1), ajakan: i ? 'Tambah foto kedua' : 'Ambil atau pilih foto',
    kirim: function (b) { return kirimLalu('simpanFoto', [u.id, i + 1, b]).then(function () { ubah(true); }); },
    hapus: function () { return kirimLalu('hapusFoto', [u.id, i + 1]).then(function () { ubah(false); }); },
    ambil: function () { return kirimLalu('ambilFoto', [u.id, i + 1]); },
  });
}
/** o: kunci, terisi, apa, alt, kosong, ajakan, dan fungsi kirim(base64), hapus(), ambil(). */
function kotakUnggah(ke, o) {
  const kunci = o.kunci, terisi = o.terisi, kotak = buat('div', 'foto'), input = buat('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.hidden = true;
  const pilih = tombol(terisi ? 'Ganti' : o.ajakan, terisi ? '' : 'utama', function () { input.click(); }, terisi ? o.apa : '');
  const berubah = function (gambarBaru) {
    gambarBaru ? pratinjau[kunci] = gambarBaru : delete pratinjau[kunci];
    perubahan++;
    if (posisi === ke) gambar(ke);
  };
  input.addEventListener('change', function () {
    const berkas = input.files[0];
    input.value = '';
    if (!berkas) return;
    aksi(pilih, function () {
      return perkecil(berkas).then(function (url) {
        return o.kirim(url.split(',')[1]).then(function () {
          berubah(url);
          pesan('Foto tersimpan. Terima kasih.');
        });
      });
    });
  });
  if (pratinjau[kunci]) {
    const img = buat('img');
    img.src = pratinjau[kunci];
    img.alt = o.alt;
    kotak.append(img);
  } else {
    kotak.append(gabung(buat('div', 'foto-kosong'), [gambarSvg(IKON.kamera), buat('p', '', terisi ? o.kosong + ' sudah terkirim' : o.kosong)]));
  }
  if (!terisi) return gabung(kotak, [input, pilih]);
  const lihat = !pratinjau[kunci] && tombol('Lihat', '', function () {
    aksi(lihat, function () {
      return o.ambil().then(function (b) { pratinjau[kunci] = 'data:image/jpeg;base64,' + b; if (posisi === ke) gambar(ke); });
    });
  }, o.apa);
  const hapus = tombol('Hapus', 'bahaya', function () {
    if (!confirm('Hapus foto ini?')) return;
    aksi(hapus, function () { return o.hapus().then(function () { berubah(); }); });
  }, o.apa);
  return gabung(kotak, [input, gabung(buat('div', 'foto-aksi'), [lihat, pilih, hapus])]);
}
/** Memperkecil foto di HP: sisi terpanjang 1280 px, JPEG, sekitar 300 KB dan tidak pernah lebih dari 1 MB. */
function perkecil(berkas) {
  return createImageBitmap(berkas).then(function (g) {
    const skala = Math.min(1, 1280 / Math.max(g.width, g.height)), k = document.createElement('canvas');
    k.width = Math.max(1, Math.round(g.width * skala));
    k.height = Math.max(1, Math.round(g.height * skala));
    const c = k.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, k.width, k.height);
    c.drawImage(g, 0, 0, k.width, k.height);
    g.close();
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
        gambar(posisi);
        pesan(teks);
      });
    });
  };
  const tidak = m.status !== 'TIDAK' && tombol('Kampung ini tidak punya masjid', 'ringan', function () {
    if ((m.nama || m.foto) && !confirm('Data dan foto masjid yang sudah ada akan dihapus. Lanjutkan?')) return;
    kirimkan(tidak, { status: 'TIDAK' }, 'Tersimpan: kampung ini tidak punya masjid.');
  });
  const foto = kotakUnggah(ke, {
    kunci: 'masjid-' + kode, terisi: m.foto, apa: 'foto masjid', alt: 'Foto masjid', kosong: 'Foto masjid', ajakan: 'Ambil atau pilih foto',
    kirim: function (b) { return kirimLalu('simpanFotoMasjid', [kode, b]).then(pasangMasjid); },
    hapus: function () { return kirimLalu('hapusFotoMasjid', [kode]).then(pasangMasjid); },
    ambil: function () { return kirimLalu('ambilFotoMasjid', [kode]); },
  });
  pasang([buat('h2', '', 'Data masjid'), buat('p', 'bantuan', 'Kampung ' + w.nama + ' · Kecamatan ' + w.kecamatan),
    m.status === 'TIDAK' && buat('p', 'lama', 'Tercatat: kampung ini tidak punya masjid. Bila keliru, isi data di bawah.'),
    foto, buat('p', 'bantuan', 'Foto diperkecil otomatis, paling besar 1 MB.'), nama, jenis, alamat, tidak], [simpan], function () {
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
  const cari = isianTeks('Cari kampung atau masjid', ke.cari, 40), isi = buat('div'), ringkas = buat('p', 'bantuan');
  const kc = kab() && isianPilih('Kecamatan', 'Semua kecamatan', daftarKecamatan(), ke.kecamatan);
  const saring = isianPilih('Tampilkan', 'Semua kampung', [['belum', 'Belum diisi'], ['ada', 'Ada masjid'], ['tidak', 'Tidak ada masjid']], ke.saring);
  const lagi = tombol('Tampilkan semua', '', function () { ke.semua = true; history.replaceState(ke, ''); isiDaftar(); });
  const isiDaftar = function () {
    const q = polos(cari.nilai()), s = saring.nilai();
    const lingkup = semua.filter(function (k) { return !kc || !kc.nilai() || k.kecamatan === kc.nilai(); });
    ringkas.textContent = lingkup.filter(sudahDiisi).length + ' dari ' + lingkup.length + ' kampung sudah diisi';
    const cocok = lingkup.filter(function (k) {
      const m = masjidDari(k.kode);
      if (s === 'belum' && sudahDiisi(k)) return false;
      if (s === 'ada' && !m.nama) return false;
      if (s === 'tidak' && m.status !== 'TIDAK') return false;
      return polos(k.nama + ' ' + m.nama).indexOf(q) >= 0;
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
    isiDaftar();
  };
  cari.addEventListener('input', berubah);
  saring.pilih.addEventListener('change', berubah);
  if (kc) kc.pilih.addEventListener('change', berubah);
  isiDaftar();
  pasang([buat('h2', '', 'Data masjid'), gabung(buat('div', kc ? 'penyaring tiga' : 'penyaring'), [cari, kc, saring]), ringkas, isi, lagi], []);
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
  const ket = buat('label', '', ''), teks = buat('span'), area = buat('textarea');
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
    const v = nilai(L);
    ul.append(gabung(buat('li'), [
      gabung(buat('div'), [buat('p', 'ket', L.label), v ? buat('p', '', v) : buat('p', 'kurang', 'Belum diperiksa')]),
      tombol(v ? 'Ubah' : 'Isi', v ? '' : 'utama', function () { pergi({ layar: 'langkah', unit: u.id, i: i, ubah: true }); }, L.label)]));
  });
  const lapor = tombol('Laporkan kesalahan lain', 'ringan', function () { pergi({ layar: 'lapor', unit: u.id, dari: { layar: 'ringkas', unit: u.id } }); });
  const isi = [], bawah = [];
  if (lengkap) isi.push(buat('p', 'bantuan', 'Tekan Ubah hanya bila ada perubahan.'));
  else isi.push(buat('h2', '', kurang.length ? 'Masih ada ' + kurang.length + ' yang belum diperiksa' : 'Apakah semua sudah benar?'));
  isi.push(ul);
  if (kurang.length) isi.push(buat('p', 'bantuan', 'Belum tahu jawabannya? Tidak apa-apa. Yang sudah diisi tersimpan. Boleh dilanjutkan kapan saja.'));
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
      ke.baru ? 'Data' + (u.laporan ? ' dan laporan ' + u.laporan.judul : '') + ' sudah kami terima. Halaman ini boleh ditutup.' : infoUnit(u), true));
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
    return pasang(judul.concat(buat('p', '', 'Mohon lengkapi data dulu. Setelah itu laporannya bisa dikirim.')), [tombol('Lengkapi data', 'utama', keData)]);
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
    return baris('', namaUnit(u), ketLaporan(u), function () { keLaporan(u); }, belumLapor(u) ? 'kurang' : 'selesai');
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
/** Baris besar yang bisa ditekan seluruhnya. */
function baris(namaIkon, judul, ket, klik, kelasKet) {
  const b = gabung(tombol('', 'baris', klik), [namaIkon && gabung(buat('span', 'tanda w-' + namaIkon), [gambarSvg(IKON[namaIkon])]),
    gabung(buat('span', 'teks'), [buat('b', '', judul), buat('small', kelasKet, ket)]), gambarSvg('M9 5l7 7-7 7', 'panah')]);
  return gabung(buat('li', 'penuh'), [b]);
}
function bukaUnit(id) {
  kec.asal = Object.assign({}, posisi, { y: window.scrollY });
  pergi({ layar: 'k-unit', unit: id });
}

function kecAwal() {
  const d = kec.data, n = { selesai: 0, sebagian: 0, kosong: 0 };
  d.unit.forEach(function (u) { n[statusUnit(u)]++; });
  const orang = d.unit.reduce(function (a, u) { return a + aktif(u).length; }, 0);
  const cek = perluDiperiksa();
  const ket = [[cek.pendaftar.length, 'pendaftar baru'], [cek.usulan.length, 'usulan'], [cek.koreksi.length, 'laporan kesalahan']]
    .filter(function (x) { return x[0]; }).map(function (x) { return x.join(' '); }).join(', ');
  const keluar = tombol('Keluar dari HP ini', 'ringan', function () {
    if (!confirm('Keluar? Untuk masuk lagi perlu nomor HP dan password.')) return;
    aksi(keluar, function () {
      return kirim().then(function () {
        if (token) panggil('keluar', [token], true).catch(function () {});
        keMasuk();
      });
    });
  });
  const L = (d.unit.find(function (u) { return u.laporan; }) || {}).laporan;
  const keDaftar = function (saring) { return function () { pergi({ layar: 'k-daftar', saring: saring }); }; };
  const pria = d.unit.reduce(function (a, u) { return a + aktif(u).filter(function (x) { return x.jk === 'PA'; }).length; }, 0);
  pasang([ket && gabung(buat('ul'), [baris('centang', 'Perlu diperiksa', ket, function () { pergi({ layar: 'k-periksa' }); }, 'kurang')]),
    L && !kab() && gabung(buat('ul'), [baris('laporan', 'Laporan ' + L.judul, (d.unit.length - d.unit.filter(belumLapor).length) + ' dari ' + d.unit.length + ' sudah mengirim', keDaftar('laporan'))]),
    adaMasjid() && gabung(buat('ul'), [baris('kubah', 'Data masjid per kampung', ringkasKampung(), function () { pergi({ layar: 'k-masjid' }); })]),
    buat('p', 'subjudul', 'Pendataan'),
    gabung(buat('ul', 'angka'), Object.keys(STATUS).reverse().map(function (k) { return baris('', String(n[k]), STATUS[k], keDaftar(k)); }))].concat(kab() ? berandaKab() : [], keluar), []);
  const s = sampul(wilayahAdmin(d.kecamatan), "Assalamu'alaikum" + (d.supervisor ? ', ' + d.supervisor : ''), d.unit.length + ' tempat mengaji · ' + orang.toLocaleString('id-ID') + ' ustadz/ah' +
    (kab() ? ' (' + pria + ' laki-laki, ' + (orang - pria) + ' perempuan)' : ''));
  const isi = buat('i', 'isi');
  isi.style.width = (d.unit.length ? n.selesai / d.unit.length * 100 : 0) + '%';
  s.append(gabung(buat('div', 'capaian'), [buat('p', '', n.selesai + ' dari ' + d.unit.length + ' sudah selesai'), gabung(buat('div', 'jalur'), [isi])]));
  el('layar-isi').prepend(s);
  segarkanKec();
}

/** Yang masih menunggu keputusan. Yang sudah diteruskan hanya menunggu admin kabupaten. */
function perluDiperiksa() {
  const d = kec.data, baru = function (x) { return kab() || !x.diteruskan; };
  return {
    pendaftar: d.unit.filter(function (u) { return d.akses[u.id] && d.akses[u.id].baru; }),
    usulan: d.usulan.filter(baru), koreksi: d.koreksi.filter(baru),
  };
}

const MAKS_BARIS = 60;
function kecDaftar(ke) {
  const semua = kec.data.unit.slice().sort(urutNama).map(function (u) {
    return { u: u, status: statusUnit(u), nama: polos(u.nama + ' ' + u.kampung + ' ' + u.no_unit), orang: aktif(u).map(function (x) { return [polos(x.nama), x.nama]; }) };
  });
  const cocokSaring = {
    nomor: function (x) { return !!kec.data.akses[x.u.id]; },
    laporan: function (x) { return belumLapor(x.u); }, catatan: function (x) { return !!x.u.catatan; },
    ragu: function (x) { return aktif(x.u).some(function (o) { return o.ragu; }); },
  };
  const cari = isianTeks('Cari tempat atau ustadz/ah', ke.cari, 40), ul = buat('ul'), kosong = buat('p', 'bantuan', 'Tidak ada yang cocok.');
  const kc = kab() && isianPilih('Kecamatan', 'Semua kecamatan', daftarKecamatan(), ke.kecamatan);
  const saring = isianPilih('Tampilkan', 'Semua', []);
  const lagi = tombol('Tampilkan semua', '', function () { ke.semua = true; history.replaceState(ke, ''); isiDaftar(); });
  const diKecamatan = function () { return semua.filter(function (x) { return !kc || !kc.nilai() || x.u.kecamatan === kc.nilai(); }); };
  const lolos = function (x, s) { return !s || (cocokSaring[s] ? cocokSaring[s](x) : x.status === s); };
  /** Angka di pilihan mengikuti kecamatan yang dipilih. */
  const isiSaring = function (nilai) {
    const d = diKecamatan(), pilihan = Object.keys(STATUS).map(function (s) { return [s, STATUS[s]]; });
    pilihan.push(['nomor', 'Sudah ada nomor HP']);
    if (d.some(function (x) { return x.u.laporan; })) pilihan.push(['laporan', 'Belum kirim laporan']);
    if (kab()) pilihan.push(['catatan', 'Ada catatan'], ['ragu', 'Jenis kelamin meragukan']);
    isiPilihan(saring.pilih, 'Semua (' + d.length + ')', pilihan.map(function (p) {
      return [p[0], p[1] + ' (' + d.filter(function (x) { return lolos(x, p[0]); }).length + ')'];
    }));
    saring.pilih.value = nilai || '';
  };
  const isiDaftar = function () {
    const q = polos(cari.nilai()), s = saring.nilai(), cocok = [];
    diKecamatan().forEach(function (x) {
      if (!lolos(x, s)) return;
      if (x.nama.indexOf(q) >= 0) return cocok.push([x, '']);
      const o = x.orang.find(function (y) { return y[0].indexOf(q) >= 0; });
      if (o) cocok.push([x, o[1]]);
    });
    const tampilnya = ke.semua ? cocok : cocok.slice(0, MAKS_BARIS);
    ul.replaceChildren.apply(ul, tampilnya.map(function (c) {
      const x = c[0], u = x.u;
      return baris('', namaUnit(u), c[1] ? 'Ustadz/ah: ' + c[1] : [kc && !kc.nilai() ? u.kecamatan : u.kampung, STATUS[x.status]].filter(Boolean).join(' · '),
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

/** Tautan yang tampil seperti tombol. Dipakai untuk WhatsApp supaya tidak diblokir browser. */
function tautan(teks, kelas, alamat) {
  const a = buat('a', 'tautan ' + kelas, teks);
  a.href = alamat;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
function alamatWa(hp, teks) {
  return 'https://wa.me/' + (hp ? hp.replace(/^0/, '62') : '') + (teks ? '?text=' + encodeURIComponent(teks) : '');
}

function kecUnit() {
  const u = kini(), a = kec.data.akses[u.id], status = statusUnit(u), induk = u.cabang && unitKec(u.induk);
  const isi = [buat('h2', '', namaUnit(u)), buat('p', 'bantuan', [u.kampung, kab() && 'Kecamatan ' + u.kecamatan, u.no_unit ? 'Unit ' + u.no_unit : 'Belum ada no unit'].filter(Boolean).join(' · ')),
    gabung(kartu(STATUS[status]), [capaian(u)])];
  if (kab()) isi.splice.apply(isi, [2, 0].concat(catatanKab(u)));
  if (u.laporan) isi.push(gabung(buat('ul'), [baris('laporan', 'Laporan ' + u.laporan.judul, ketLaporan(u), function () { keLaporan(u); }, belumLapor(u) ? 'kurang' : 'selesai')]));
  if (u.cabang) {
    isi.push(buat('p', 'bantuan', 'Ini cabang' + (induk ? ' dari ' + namaUnit(induk) : '') + '. Nomor HP dan linknya mengikuti induk.'));
  } else {
    isi.push(kartu(a ? tulisNomor(a.hp) : 'Belum ada nomor', a && !a.terdaftar ? 'Boleh mendaftar, tetapi belum masuk' : 'Nomor HP operator'));
    if (a && a.baru) {
      const ya = tombol('Benar, ini operatornya', 'utama', function () { benarkan(ya, u.id); });
      isi.push(buat('p', 'lama', 'Pendaftar baru. Mohon pastikan nomor ini memang milik operatornya.'), ya, buat('p'));
    }
    if (a) isi.push(tautan('Hubungi lewat WhatsApp', '', alamatWa(a.hp)));
    isi.push(tombol('Kirim link pengisian', '', function () { pergi({ layar: 'k-link', unit: u.id }); }),
      tombol(a ? 'Ganti nomor atau reset PIN' : 'Isi nomor operator', '', function () { pergi({ layar: 'k-nomor', unit: u.id }); }));
  }
  if (adaMasjid() && kampungKode(u.kodeKampung)) {
    isi.push(gabung(buat('ul'), [barisMasjid(u.kodeKampung, 'Masjid kampung ' + u.kampung, judulMasjid(masjidDari(u.kodeKampung)), function () { pergi({ layar: 'masjid', kode: u.kodeKampung, unit: u.id }); })]));
  }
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
      kec.data.akses[id].baru = false;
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
        if (nomor) kec.data.akses[u.id] = { hp: nomor, terdaftar: false, baru: false }; else delete kec.data.akses[u.id];
        pergi({ layar: 'k-unit', unit: u.id }, true);
        pesan(teks);
      });
    });
  };
  const lepas = a && tombol('Lepas nomor ini', 'bahaya', function () {
    if (confirm('Lepas nomor ini? HP operator akan keluar, dan siapa pun bisa mendaftar lagi untuk unit ini.')) kirimkan(lepas, '', 'Nomor sudah dilepas.');
  });
  pasang([ikon('kunci'), buat('h2', '', a ? 'Ganti nomor atau reset PIN' : 'Isi nomor operator'), kartu(namaUnit(u)), hp,
    buat('p', 'bantuan', 'Hanya nomor ini yang bisa mendaftar. HP, PIN, dan link lama tidak berlaku lagi. Untuk operator yang lupa PIN, simpan nomor yang sama.')],
  [simpan, lepas], function () {
    const nomor = polosNomor(hp.nilai());
    if (!nomor) return salahIsi('Nomor HP belum benar. Contoh: 0812 3456 7890.');
    if (a && !confirm('Simpan? HP operator yang sekarang akan keluar.')) return;
    kirimkan(simpan, nomor, 'Nomor tersimpan. PIN baru muncul saat operator masuk.');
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
  const kotak = buat('textarea', 'tinggi');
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
  const bagian = function (judul, bantu, daftarnya, buatIsi) {
    if (!daftarnya.length) return;
    isi.push(buat('p', 'subjudul', judul), buat('p', 'bantuan', bantu), gabung(buat('ul'), daftarnya.map(function (x) {
      return gabung(buat('li', 'lipat'), buatIsi(x));
    })));
  };
  const ket = function (idTpa, teks, tambahan) {
    const u = unitKec(idTpa);
    return gabung(buat('div'), [buat('p', '', teks), buat('p', 'ket', namaUnit(u) + (u.kampung ? ', ' + u.kampung : '') + (kab() ? ', Kecamatan ' + u.kecamatan : '')), tambahan && buat('p', 'ket', tambahan)]);
  };
  /** Mengirim keputusan, lalu memperbarui daftar di HP. */
  const putus = function (fungsi, x, kunci, putusan, teks, kelas, tanya) {
    const b = tombol(teks, kelas, function () {
      if (tanya && !confirm(tanya)) return;
      aksi(b, function () {
        return kirimLalu(fungsi, [x.idTpa, x[kunci], putusan]).then(function () {
          if (putusan === 'DITERUSKAN') x.diteruskan = true;
          else ['usulan', 'koreksi'].forEach(function (k) { kec.data[k] = kec.data[k].filter(function (y) { return y !== x; }); });
          gambar(posisi);
          pesan(putusan === 'DITERUSKAN' ? 'Sudah diteruskan ke admin kabupaten.' : 'Sudah disimpan.');
        });
      });
    }, x.nama || '');
    return b;
  };
  const lewat = function (x) { return kab() && x.diteruskan ? 'Diteruskan supervisor' : ''; };
  const pendaftar = function () { bagian('Pendaftar baru', 'Pastikan nomor ini memang milik operator unitnya.', cek.pendaftar, function (u) {
    const ya = tombol('Benar', 'utama', function () { benarkan(ya, u.id); }, namaUnit(u));
    return [ket(u.id, tulisNomor(kec.data.akses[u.id].hp)), ya, tombol('Buka', '', function () { bukaUnit(u.id); }, namaUnit(u))];
  }); };
  if (!kab()) pendaftar();
  bagian('Usulan penambahan ustadz/ah', kab() ? 'Jumlah se-kabupaten tetap. Usulan mengisi tempat yang kosong.' : 'Jumlah ustadz/ah diputuskan admin kabupaten.', cek.usulan, function (x) {
    return [ket(x.idTpa, x.nama, (x.jk === 'PA' ? 'Laki-laki' : 'Perempuan') + ' · ' + [tanggal(x.waktu), lewat(x)].filter(Boolean).join(' · ')),
      kab() ? tombol('Setujui', 'utama', function () { pergi({ layar: 'k-setuju', usulan: x.id }); }, x.nama) : putus('putuskanUsulan', x, 'id', 'DITERUSKAN', 'Teruskan', 'utama'),
      putus('putuskanUsulan', x, 'id', 'DITOLAK', 'Tolak', 'bahaya', 'Tolak usulan ' + x.nama + '?')];
  });
  bagian('Laporan kesalahan', kab() ? 'Buka tempatnya untuk memperbaiki, lalu tekan Selesai.' : 'Teruskan bila perlu diubah admin kabupaten. Tekan Selesai bila sudah beres.', cek.koreksi, function (x) {
    const s = SALAH.find(function (y) { return y[0] === x.jenis; });
    return [ket(x.idTpa, s ? s[1] : x.jenis, [x.keterangan, tanggal(x.waktu), lewat(x)].filter(Boolean).join(' · ')),
      kab() ? tombol('Buka', 'utama', function () { bukaUnit(x.idTpa); }, namaUnit(unitKec(x.idTpa))) : putus('putuskanKoreksi', x, 'jenis', 'DITERUSKAN', 'Teruskan', 'utama'),
      putus('putuskanKoreksi', x, 'jenis', 'SELESAI', 'Selesai', '', 'Tandai laporan ini sudah selesai?')];
  });
  if (kab()) pendaftar();
  if (isi.length === 1) isi.push(buat('p', 'bantuan', 'Alhamdulillah, tidak ada yang menunggu.'));
  const terus = kec.data.usulan.concat(kec.data.koreksi).filter(function (x) { return x.diteruskan; }).length;
  if (terus && !kab()) isi.push(buat('p', 'bantuan', terus + ' lainnya sedang menunggu admin kabupaten.'));
  pasang(isi, []);
}

const PERUBAHAN = { 'DIGANTI': 'Orangnya berganti', 'DIBETULKAN': 'Tulisan dibetulkan', 'BERHENTI': 'Sudah tidak mengajar', 'MENGAJAR LAGI': 'Mengajar lagi', 'DIPINDAHKAN': 'Tempatnya dipakai untuk penambahan' };
function daftarRiwayat(riwayat, denganUnit) {
  const orang = function (nama, jk) { return nama + (jk ? ' (' + (jk === 'PA' ? 'laki-laki' : 'perempuan') + ')' : ''); };
  return gabung(buat('ul'), riwayat.map(function (r) {
    const berganti = /^(DIGANTI|DIBETULKAN|DIPINDAHKAN)$/.test(r.perubahan);
    return gabung(buat('li'), [gabung(buat('div'), [
      buat('p', 'ket', PERUBAHAN[r.perubahan] || r.perubahan),
      berganti && gabung(buat('p', 'sebelum', 'Sebelumnya: '), [buat('span', '', orang(r.lama, r.jkLama))]),
      buat('p', '', berganti ? 'Sekarang: ' + orang(r.kini, r.jkKini) : r.lama),
      buat('p', 'ket', [denganUnit && namaUnit(unitKec(r.idTpa)), denganUnit && kab() && unitKec(r.idTpa).kecamatan, tanggal(r.waktu), 'oleh ' + r.oleh].filter(Boolean).join(' · ')),
    ])]);
  }));
}
function kecRiwayat() {
  const d = kec.data.riwayat;
  pasang([buat('h2', '', 'Riwayat ustadz/ah'), d.length ? daftarRiwayat(d, true) : buat('p', 'bantuan', 'Belum ada perubahan ustadz/ah.')], []);
}

// ---------- Admin kabupaten ----------
/** Layar yang hanya ada untuk admin kabupaten. Haknya tetap diperiksa di server. */
const LAYAR_KAB = /^k-(laporan|ubah|gabung|setuju|admin|isi-admin|pejabat|tambah|nonaktif|salinan)$/;
function kab() { return !!kec && !!kec.data && kec.data.kecamatan === 'KABUPATEN'; }
function wilayahAdmin(k) { return k === 'KABUPATEN' ? 'Kabupaten Aceh Tengah' : 'Kecamatan ' + k; }
function daftarKecamatan() { return kec.data.admin.map(function (a) { return [a.kecamatan, a.kecamatan]; }); }
function isianPilih(label, kosong, pilihan, nilai) {
  const l = buat('label', '', label), s = buat('select');
  isiPilihan(s, kosong, pilihan);
  s.value = nilai || '';
  l.append(s);
  l.nilai = function () { return s.value; };
  l.pilih = s;
  return l;
}
/** Perubahan dari admin kabupaten. Server mengembalikan data terbaru seluruhnya. Tidak diulang otomatis. */
function ubahKab(tbl, fungsi, isi, ke, teks) {
  aksi(tbl, function () {
    return kirimLalu(fungsi, isi, true).then(function (d) {
      kec.data = d;
      kec.segar = Date.now();
      if (ke) pergi(ke, true, 'mundur'); else gambar(Object.assign({}, posisi, { y: window.scrollY }));
      pesan(teks);
    }, function (g) {
      if (g.jenis !== 'JARINGAN') throw g;
      throw { pesan: 'Sinyal terganggu. Mohon buka Beranda dulu dan periksa, mungkin perubahannya sudah tersimpan.' };
    });
  });
}

/** Bagian beranda yang hanya dilihat admin kabupaten. */
function berandaKab() {
  const d = kec.data, terisi = d.admin.filter(function (a) { return a.hp; }).length;
  const buka = function (layar) { return function () { pergi({ layar: layar }); }; };
  return [buat('p', 'subjudul', 'Pengaturan'), gabung(buat('ul', 'petak'), [
    baris('banyak', 'Supervisor kecamatan', terisi + ' dari ' + d.admin.length + ' sudah punya nomor', buka('k-admin')),
    baris('orang', 'Pejabat penanda tangan', 'Nama yang tercetak di laporan', buka('k-pejabat')),
    baris('rumah', 'Tambah tempat mengaji', 'Untuk yang belum tercatat', buka('k-tambah')),
    baris('kubah', 'Tempat yang tidak aktif', d.nonaktif.length + ' tempat', buka('k-nonaktif')),
    d.salinan && baris('salinan', 'Salinan data', d.salinan.terakhir ? 'Terakhir ' + tanggal(d.salinan.terakhir) : 'Belum pernah dibuat', buka('k-salinan')),
  ]), buat('p', 'subjudul', 'Per kecamatan'), gabung(buat('ul'), d.admin.map(function (a) {
    const u = d.unit.filter(function (x) { return x.kecamatan === a.kecamatan; });
    const selesai = u.filter(function (x) { return statusUnit(x) === 'selesai'; }).length;
    const li = baris('', a.kecamatan, (a.nama ? a.nama + ' · ' : '') + selesai + ' dari ' + u.length + ' tempat selesai', function () { pergi({ layar: 'k-daftar', kecamatan: a.kecamatan }); }, u.length && selesai === u.length ? 'selesai' : '');
    const garis = buat('i');
    garis.style.width = (u.length ? selesai / u.length * 100 : 0) + '%';
    li.querySelector('.teks').append(gabung(buat('span', 'mini'), [garis]));
    return li;
  }))];
}

function catatanKab(u) {
  if (!u.catatan) return [];
  const beres = tombol('Tandai sudah beres', '', function () { ubahKab(beres, 'ubahUnit', [u.id, { catatan: '' }], null, 'Catatan sudah dihapus.'); });
  return [gabung(buat('p', 'lama'), [buat('b', '', 'Catatan dari data lama: '), u.catatan]), beres, buat('p')];
}
function aturUnitKab(u) {
  const isi = [];
  isi.push(tombol('Ubah no unit atau kecamatan', '', function () { pergi({ layar: 'k-ubah', unit: u.id }); }));
  if (!u.cabang) isi.push(tombol('Gabungkan karena tercatat dua kali', '', function () { pergi({ layar: 'k-gabung', unit: u.id }); }));
  return isi;
}
function kabUbah() {
  const u = kini(), depan = { layar: 'k-unit', unit: u.id };
  const no = isianTeks('No unit', u.no_unit, 10), simpan = tombol('Simpan', 'utama');
  const kc = !u.cabang && isianPilih('Kecamatan', 'Pilih kecamatan', daftarKecamatan(), u.kecamatan);
  const cabang = kec.data.unit.filter(function (x) { return x.cabang && x.induk === u.id; }).length;
  const tutup = tombol('Nonaktifkan tempat mengaji ini', 'bahaya', function () {
    if (confirm('Nonaktifkan ' + namaUnit(u) + (cabang ? ' dan ' + cabang + ' cabangnya' : '') + '? Ustadz/ah di sini tidak dihitung lagi, dan HP operatornya keluar. Bisa diaktifkan kembali dari Beranda.')) {
      ubahKab(tutup, 'ubahUnit', [u.id, { aktif: false }], { layar: 'k-daftar' }, 'Tempat mengaji sudah dinonaktifkan.');
    }
  });
  pasang([buat('h2', '', 'Ubah no unit atau kecamatan'), kartu(namaUnit(u), u.kampung), no, kc,
    buat('p', 'bantuan', u.cabang ? 'Kecamatan cabang mengikuti induknya.' : 'Bila kecamatannya diganti, kampungnya perlu dipilih ulang.'), tutup], [simpan], function () {
    const baru = { no_unit: no.nilai() };
    if (kc) {
      if (!kc.nilai()) return salahIsi('Pilih kecamatannya dulu.');
      baru.kecamatan = kc.nilai();
    }
    const kembar = baru.no_unit && baru.no_unit !== u.no_unit && kec.data.unit.find(function (x) { return x.id !== u.id && x.no_unit === baru.no_unit && x.induk !== u.id; });
    if (kembar && !confirm('No unit ' + baru.no_unit + ' juga dipakai ' + namaUnit(kembar) + ' di Kecamatan ' + kembar.kecamatan + '. Tetap simpan?')) return;
    ubahKab(simpan, 'ubahUnit', [u.id, baru], depan, 'Perubahan tersimpan.');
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
    if (confirm('Gabungkan ' + ketTempat(u) + ' ke ' + ketTempat(t) + '? Ini tidak bisa dibatalkan.')) {
      ubahKab(ya, 'gabungUnit', [u.id, t.id], { layar: 'k-unit', unit: t.id }, 'Sudah digabung. Mohon periksa daftar ustadz/ahnya.');
    }
  });
}
function kabTambah() {
  const nama = isianTeks('Nama tempat mengaji', '', 100), no = isianTeks('No unit (boleh kosong)', '', 10);
  const kc = isianPilih('Kecamatan', 'Pilih kecamatan', daftarKecamatan()), simpan = tombol('Tambahkan', 'utama');
  pasang([buat('h2', '', 'Tambah tempat mengaji'), nama, kc, no,
    buat('p', 'bantuan', 'Ustadz/ahnya diisi lewat usulan dari operator, lalu disetujui di menu Periksa.')], [simpan], function () {
    if (!nama.nilai()) return salahIsi('Tulis namanya dulu.');
    if (!kc.nilai()) return salahIsi('Pilih kecamatannya dulu.');
    ubahKab(simpan, 'tambahUnit', [{ nama: nama.nilai(), kecamatan: kc.nilai(), no_unit: no.nilai() }],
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

/** Penambahan memakai tempat ustadz/ah yang kosong, jadi jumlah se-kabupaten tetap. */
function kabSetuju(ke) {
  const x = kec.data.usulan.find(function (y) { return y.id === ke.usulan; }), u = x && unitKec(x.idTpa);
  if (!u) return pasang([buat('h2', '', 'Usulan ini sudah diputuskan')], []);
  const dekat = function (k) { return k.unit === u.nama && k.kecamatan === u.kecamatan ? 0 : k.kecamatan === u.kecamatan ? 1 : 2; };
  const kosong = kec.data.kosong.slice().sort(function (a, b) { return dekat(a) - dekat(b) || a.kecamatan.localeCompare(b.kecamatan) || urutNama(a, b); });
  const isi = [buat('h2', '', 'Setujui usulan'), kartu(x.nama, (x.jk === 'PA' ? 'Laki-laki' : 'Perempuan') + ' · ' + ketTempat(u) + ', Kecamatan ' + u.kecamatan)];
  if (!kosong.length) {
    return pasang(isi.concat(buat('p', '', 'Belum ada tempat yang kosong, jadi usulan ini belum bisa disetujui.'),
      buat('p', 'bantuan', 'Jumlah ustadz/ah se-kabupaten tidak boleh bertambah. Tempat menjadi kosong bila ada ustadz/ah yang ditandai sudah tidak mengajar.')), []);
  }
  const pilih = isianPilih('Menempati bekas tempat', 'Pilih yang sudah tidak mengajar', kosong.map(function (k) { return [k.id, k.nama + ', ' + k.unit + ' (' + k.kecamatan + ')']; }));
  const ya = tombol('Setujui', 'utama');
  pasang(isi.concat(pilih, buat('p', 'bantuan', 'Ada ' + kosong.length + ' tempat kosong. Dengan cara ini jumlah ustadz/ah se-kabupaten tetap sama.')), [ya], function () {
    if (!pilih.nilai()) return salahIsi('Pilih tempat yang kosong dulu.');
    ubahKab(ya, 'setujuiUsulan', [x.idTpa, x.id, pilih.nilai()], { layar: 'k-periksa' }, x.nama + ' sudah ditambahkan.');
  });
}

function kabAdmin() {
  pasang([buat('h2', '', 'Supervisor kecamatan'), buat('p', 'bantuan', 'Tekan namanya untuk mengisi nomor, atau bila lupa password.'),
    gabung(buat('ul'), kec.data.admin.map(function (a) {
      return baris('', a.nama || a.kecamatan, (a.nama ? a.kecamatan + ' · ' : '') + (!a.hp ? 'Belum ada nomor' : tulisNomor(a.hp) + (a.sudah ? '' : ' · belum membuat password')),
        function () { pergi({ layar: 'k-isi-admin', kecamatan: a.kecamatan }); }, !a.hp ? 'kurang' : a.sudah ? 'selesai' : '');
    }))], []);
}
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
    if (confirm('Cabut akses supervisor Kecamatan ' + a.kecamatan + '? Nomor dan passwordnya dihapus, dan HP-nya langsung keluar.')) ubahKab(cabut, 'cabutAdmin', [a.kecamatan], { layar: 'k-admin' }, 'Akses supervisor sudah dicabut.');
  });
  pasang([ikon('kunci'), buat('h2', '', 'Supervisor ' + a.kecamatan), namanya, simpanNama, namanya && buat('p'), hp, buat('p', 'bantuan', a.hp
    ? 'Bila lupa password, simpan nomor yang sama. Password lama dihapus, lalu supervisornya membuat password baru.'
    : 'Password dibuat sendiri oleh supervisornya saat pertama masuk.'), cabut], [simpan], function () {
    const nomor = polosNomor(hp.nilai());
    if (!nomor) return salahIsi('Nomor HP belum benar. Contoh: 0812 3456 7890.');
    if (a.hp && !confirm('Simpan? Password lama dihapus dan HP supervisor yang sekarang akan keluar.')) return;
    aksi(simpan, function () {
      return kirimLalu('gantiAdmin', [a.kecamatan, nomor]).then(function (r) {
        Object.assign(a, { hp: nomor, sudah: false });
        const lanjut = Object.assign({}, ke, { pesan: r.pesan });
        history.replaceState(lanjut, '');
        gambar(lanjut);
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
function kabPejabat() {
  const simpan = tombol('Simpan', 'utama'), kolom = {};
  pasang([buat('h2', '', 'Pejabat penanda tangan'), buat('p', 'bantuan', 'Nama dan nomor ini tercetak di bagian bawah laporan.')].concat(PEJABAT.map(function (p) {
    return gabung(buat('fieldset'), [buat('legend', '', p[1]), gabung(buat('div', 'lurus'), [['nama', 'Nama'], ['nomor', 'Nomor']].map(function (x) {
      const k = p[0] + '_' + x[0];
      return kolom[k] = isianTeks(x[1], kec.data.pejabat[k], 80);
    }))]);
  })), [simpan], function () {
    const isi = {};
    Object.keys(kolom).forEach(function (k) { isi[k] = kolom[k].nilai(); });
    if (PEJABAT.some(function (p) { return !isi[p[0] + '_nama']; })) return salahIsi('Nama pejabat tidak boleh kosong.');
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
  const d = kec.data, p = d.periode, isi = [buat('h2', '', p ? 'Laporan ' + p.judul : 'Laporan triwulan')], pilihan = pilihanPeriode();
  if (p) {
    const sudah = d.unit.filter(function (u) { return !belumLapor(u); }).length;
    const tutup = tombol('Tutup pengiriman laporan', 'bahaya', function () {
      if (confirm('Tutup laporan ' + p.judul + '? Operator tidak bisa mengirim lagi sampai dibuka kembali. Laporan yang sudah masuk tetap tersimpan.')) ubahKab(tutup, 'gantiPeriode', [''], null, 'Pengiriman laporan sudah ditutup.');
    });
    isi.push(kartu(sudah + ' dari ' + d.unit.length + ' sudah mengirim', 'Pengiriman sedang dibuka'), tutup);
  } else {
    const per = isianPilih('Triwulan', 'Pilih triwulan', pilihan, pilihan[0][0]);
    const buka = tombol('Buka pengiriman laporan', 'utama', function () {
      const o = pilihan.find(function (x) { return x[0] === per.nilai(); });
      if (!o) return salahIsi('Pilih triwulannya dulu.');
      if (confirm('Buka laporan ' + o[1] + '? Tombol Kirim laporan akan muncul di HP semua operator.')) ubahKab(buka, 'gantiPeriode', [o[0]], null, 'Laporan ' + o[1] + ' sudah dibuka.');
    });
    isi.push(buat('p', '', 'Pengiriman laporan sedang ditutup. Buka bila sudah waktunya operator mengirim.'), per, buka);
  }
  const mana = isianPilih('Triwulan', 'Pilih triwulan', pilihan, d.periodeTerakhir || pilihan[0][0]);
  const semua = isianPilih('Isi laporan', 'Hanya yang sudah mengirim', [['ya', 'Semua, termasuk yang belum mengirim']]);
  const hasil = buat('div');
  const unduh = function (jenis, teks) {
    const b = tombol(teks, '', function () {
      const per = mana.nilai(), belumnya = semua.nilai() === 'ya', tanda = per + belumnya;
      if (!per) return salahIsi('Pilih triwulannya dulu.');
      hasil.replaceChildren();
      aksi(b, function () {
        pesan('Laporan sedang disusun. Mohon tunggu sampai satu menit.');
        const siap = laporanSiap.tanda === tanda && Date.now() - laporanSiap.waktu < 120000 ? Promise.resolve()
          : kirimLalu('siapkanLaporan', [per, belumnya]).then(function () { laporanSiap = { tanda: tanda, waktu: Date.now() }; });
        return siap.then(function () { return panggil('unduhLaporan', [token, per, jenis], true); }).then(function (r) {
          const a = simpanBerkas(r, jenis);
          hasil.replaceChildren(a);
          a.click();
          pesan('Laporan sudah siap. Berkasnya ada di folder Unduhan.');
        });
      });
    });
    return b;
  };
  isi.push(buat('p', 'subjudul bagian', 'Unduh laporan'), mana, semua, gabung(buat('div', 'berdua'), [unduh('pdf', 'Unduh PDF'), unduh('xlsx', 'Unduh Excel')]), hasil);
  if (p) {
    isi.push(buat('p', 'subjudul bagian', 'Per kecamatan'), gabung(buat('ul'), d.admin.map(function (a) {
      const u = d.unit.filter(function (x) { return x.kecamatan === a.kecamatan; }), belumnya = u.filter(belumLapor).length;
      return baris('', a.kecamatan, u.length - belumnya + ' dari ' + u.length + ' sudah mengirim',
        function () { pergi({ layar: 'k-daftar', kecamatan: a.kecamatan, saring: 'laporan' }); }, belumnya ? '' : 'selesai');
    })));
  }
  pasang(isi, []);
}
/** Tautan ke berkas di memori HP. Tetap tampil, untuk HP yang tidak mengunduh sendiri. */
function simpanBerkas(r, jenis) {
  const huruf = atob(r.isi), isi = new Uint8Array(huruf.length);
  for (let i = 0; i < huruf.length; i++) isi[i] = huruf.charCodeAt(i);
  const a = buat('a', 'tautan', 'Simpan berkas ' + (jenis === 'pdf' ? 'PDF' : 'Excel'));
  a.href = URL.createObjectURL(new Blob([isi], { type: jenis === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = r.nama;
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
    kec.data ? pesan('Sinyal terganggu. Data yang tampil adalah data terakhir.', true) : gagalMuat(g);
  });
  siap.then(function () { if (token && Object.keys(tertunda).length) kirimLatar(); });
}
const MATA = 'M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6';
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
    b.replaceChildren(gambarSvg(buka ? MATA + 'M4 4l16 16' : MATA));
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
    : kecamatan === 'KABUPATEN' ? 'Lupa password? Atur ulang dari akun Google lembaga, menu Sistem TPA.' : 'Lupa password? Hubungi admin kabupaten.')), [ya], function () {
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
  kec.data = d;
  kec.segar = Date.now();
  // Halaman laporan tidak digambar ulang supaya pilihan triwulan tidak hilang.
  if (!sama && !sibuk && /^k-(awal|periksa|riwayat)$/.test(posisi.layar)) gambar(Object.assign({}, posisi, { y: window.scrollY }));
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
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  tawaranPasang = e;
  el('m-pasang').hidden = false;
});
window.addEventListener('appinstalled', function () { el('m-pasang').hidden = true; });
el('m-pasang').addEventListener('click', function () {
  if (!tawaranPasang) return;
  tawaranPasang.prompt();
  tawaranPasang = null;
  el('m-pasang').hidden = true;
});

// ---------- Mulai ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
setTimeout(function () {
  if (!el('layar-memuat').hidden && !document.querySelector('.garis-muat').hidden) el('memuat-teks').textContent = 'Sinyal sedang lambat. Mohon tunggu…';
}, 6000);
if (kec) mulaiKecamatan(); else if (location.hash === '#admin') { history.replaceState(null, '', location.pathname); keMasuk(); masukAdmin(); } else if (kunciLink) mulaiDariLink(); else keMasuk();

/** Tampilkan data terakhir dari HP dulu bila ada, lalu perbarui dari server di latar. */
function mulaiDariLink() {
  const lama = uraikan(simpananData.ambil());
  if (lama && lama.kunci === kunciLink && Array.isArray(lama.unit) && lama.unit.length) {
    tertunda = lama.antre || {};
    terima(lama.unit);
    pergi(awal(), true);
  }
  siap = panggil('masukLink', [kunciLink], true).then(function (d) {
    token = d.token;
    segarkan(d.unit);
  }).catch(function (g) {
    if (aksesHilang(g)) return;
    unit.length ? pesan('Sinyal terganggu. Jawaban dikirim saat sinyal kembali.', true) : gagalMuat(g);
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
