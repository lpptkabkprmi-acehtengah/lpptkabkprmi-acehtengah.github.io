/**
 * Penyusun berkas PDF dan Excel lengkap dengan foto. Hanya dimuat saat admin utama membuka menu Unduhan data.
 * Ditulis tanpa pustaka tambahan. Pemakaian: UNDUHAN.susun(jenis, format, isi) menghasilkan Blob.
 * isi: { wilayah, tanggal, kelompok: [{ kecamatan, baris }], foto: {kunci: Uint8Array JPEG 480x360}, logo: [{isi, lebar, tinggi}] }
 */
(function () {
  'use strict';
  const HIJAU = [15, 92, 70], EMAS = [201, 162, 75], GELAP = [31, 45, 39], REDUP = [95, 111, 104], MUDA = [238, 246, 242], GARIS = [183, 203, 194];
  const FOTO = { lebar: 480, tinggi: 360 };
  const JUDUL = { ustadz: 'DATA USTADZ/AH TKA, TPA, DAN TQA', masjid: 'DATA MASJID, MENASAH, DAN MUSHALLA', penyesuaian: 'LAPORAN PERUBAHAN DATA USTADZ/AH', rekap: 'REKAP DATA USTADZ/AH DAN SANTRI' };
  const LEMBAGA = 'LPPTKA BKPRMI KABUPATEN ACEH TENGAH';
  function jumlahkan(d, f) { return d.reduce(function (a, x) { return a + f(x); }, 0); }
  function angka(n) { return n.toLocaleString('id-ID'); }
  function ringkas(jenis, isi) {
    if (jenis === 'penyesuaian') return isi.keterangan;
    if (jenis === 'rekap') { const j = isi.rekap.jumlah; return angka(j.ustadz) + ' ustadz/ah dan ' + angka(j.santri) + ' santri di ' + angka(j.tempat) + ' tempat mengaji'; }
    const semua = isi.kelompok.reduce(function (a, k) { return a.concat(k.baris); }, []);
    return jenis === 'ustadz'
      ? angka(jumlahkan(semua, function (u) { return u.ustadz.length; })) + ' ustadz/ah di ' + angka(semua.length) + ' tempat mengaji'
      : angka(semua.filter(function (m) { return m.status === 'ada'; }).length) + ' masjid, menasah, dan mushalla di ' + angka(semua.length) + ' kampung';
  }

  // ---------- PDF ----------
  // Lebar huruf Helvetica dan Helvetica-Bold (per 1000), mulai dari spasi.
  const LEBAR = [[278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584],
    [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584]];
  /** Huruf di luar Latin-1 diganti yang paling mirip, karena huruf bawaan PDF tidak memuatnya. */
  function latin(v) {
    return String(v === undefined || v === null ? '' : v).replace(/[\u2018\u2019\u02bb\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...')
      .normalize('NFC').replace(/[^\x20-\x7e\xa0-\xff]/g, function (h) { const p = h.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return /^[\x20-\x7e]+$/.test(p) ? p : '?'; });
  }
  function lebarTeks(t, ukuran, tebal) {
    let n = 0;
    for (let i = 0; i < t.length; i++) n += LEBAR[tebal ? 1 : 0][t.charCodeAt(i) - 32] || 556;
    return n * ukuran / 1000;
  }
  /** Memecah teks menjadi beberapa baris. Kata yang terlalu panjang dipotong. */
  function pecah(teks, ukuran, tebal, lebar, maks) {
    const hasil = [];
    let kini = '';
    latin(teks).split(/\s+/).filter(Boolean).forEach(function (kata) {
      while (lebarTeks(kata, ukuran, tebal) > lebar) {
        let n = kata.length - 1;
        while (n > 1 && lebarTeks(kata.slice(0, n), ukuran, tebal) > lebar) n--;
        if (kini) { hasil.push(kini); kini = ''; }
        hasil.push(kata.slice(0, n));
        kata = kata.slice(n);
      }
      const coba = kini ? kini + ' ' + kata : kata;
      if (lebarTeks(coba, ukuran, tebal) <= lebar) { kini = coba; return; }
      hasil.push(kini);
      kini = kata;
    });
    if (kini) hasil.push(kini);
    if (maks && hasil.length > maks) {
      hasil.length = maks;
      let t = hasil[maks - 1];
      while (t && lebarTeks(t + '...', ukuran, tebal) > lebar) t = t.slice(0, -1);
      hasil[maks - 1] = t + '...';
    }
    return hasil;
  }
  function byteDari(teks) {
    const b = new Uint8Array(teks.length);
    for (let i = 0; i < teks.length; i++) b[i] = teks.charCodeAt(i);
    return b;
  }
  /** Koordinat dihitung dari kiri atas halaman A4 (595 x 842). */
  function buatPdf() {
    const L = 595.28, T = 841.89, halaman = [], gambar = [], nomor = new Map();
    let kini;
    const n = function (x) { return (Math.round(x * 100) / 100).toString(); };
    const warna = function (c) { return c.map(function (x) { return n(x / 255); }).join(' '); };
    return {
      L: L, T: T,
      tambah: function () { kini = { isi: [], gambar: {} }; halaman.push(kini); },
      teks: function (t, x, y, ukuran, tebal, c, rata) {
        t = latin(t);
        const w = lebarTeks(t, ukuran, tebal), kiri = rata === 'tengah' ? x - w / 2 : rata === 'kanan' ? x - w : x;
        kini.isi.push('BT /F' + (tebal ? 2 : 1) + ' ' + n(ukuran) + ' Tf ' + warna(c || GELAP) + ' rg ' + n(kiri) + ' ' + n(T - y) + ' Td (' + t.replace(/([\\()])/g, '\\$1') + ') Tj ET');
      },
      kotak: function (x, y, w, h, isi, garis) {
        kini.isi.push((isi ? warna(isi) + ' rg ' : '') + (garis ? warna(garis) + ' RG 0.7 w ' : '') + n(x) + ' ' + n(T - y - h) + ' ' + n(w) + ' ' + n(h) + ' re ' + (isi && garis ? 'B' : isi ? 'f' : 'S'));
      },
      gambar: function (g, x, y, w, h) {
        if (!nomor.has(g.isi)) { nomor.set(g.isi, gambar.length); gambar.push(g); }
        const k = nomor.get(g.isi);
        kini.gambar[k] = true;
        kini.isi.push('q ' + n(w) + ' 0 0 ' + n(h) + ' ' + n(x) + ' ' + n(T - y - h) + ' cm /G' + k + ' Do Q');
      },
      /** kaki(nomor halaman, jumlah halaman) menggambar bagian bawah tiap halaman. */
      selesai: function (kaki) {
        halaman.forEach(function (h, i) { kini = h; kaki(i + 1, halaman.length); });
        const bagian = [], letak = [];
        let panjang = 0;
        const tulis = function (x) { const b = typeof x === 'string' ? byteDari(x) : x; bagian.push(b); panjang += b.length; };
        const objek = function (k, kepala, isi) {
          letak[k] = panjang;
          tulis(k + ' 0 obj\n' + kepala);
          if (isi) { tulis('\nstream\n'); tulis(isi); tulis('\nendstream'); }
          tulis('\nendobj\n');
        };
        const awalG = 5, awalH = awalG + gambar.length;
        tulis('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
        objek(1, '<< /Type /Catalog /Pages 2 0 R >>');
        objek(2, '<< /Type /Pages /Count ' + halaman.length + ' /Kids [' + halaman.map(function (h, i) { return awalH + i * 2 + ' 0 R'; }).join(' ') + '] >>');
        ['Helvetica', 'Helvetica-Bold'].forEach(function (f, i) { objek(3 + i, '<< /Type /Font /Subtype /Type1 /BaseFont /' + f + ' /Encoding /WinAnsiEncoding >>'); });
        gambar.forEach(function (g, i) {
          objek(awalG + i, '<< /Type /XObject /Subtype /Image /Width ' + g.lebar + ' /Height ' + g.tinggi + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + g.isi.length + ' >>', g.isi);
        });
        halaman.forEach(function (h, i) {
          const isi = byteDari(h.isi.join('\n')), g = Object.keys(h.gambar);
          objek(awalH + i * 2, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + L + ' ' + T + '] /Contents ' + (awalH + i * 2 + 1) + ' 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >>' +
            (g.length ? ' /XObject << ' + g.map(function (k) { return '/G' + k + ' ' + (awalG + Number(k)) + ' 0 R'; }).join(' ') + ' >>' : '') + ' >> >>');
          objek(awalH + i * 2 + 1, '<< /Length ' + isi.length + ' >>', isi);
        });
        const mulai = panjang, banyak = awalH + halaman.length * 2;
        tulis('xref\n0 ' + banyak + '\n0000000000 65535 f \n');
        for (let i = 1; i < banyak; i++) tulis(String(letak[i]).padStart(10, '0') + ' 00000 n \n');
        tulis('trailer\n<< /Size ' + banyak + ' /Root 1 0 R >>\nstartxref\n' + mulai + '\n%%EOF');
        return new Blob(bagian, { type: 'application/pdf' });
      },
    };
  }

  function susunPdf(jenis, isi) {
    const p = buatPdf(), KIRI = 36, LEBARNYA = p.L - 72, BAWAH = p.T - 46;
    let y = 0;
    const halamanBaru = function () { p.tambah(); p.kotak(0, 0, p.L, 7, HIJAU); p.kotak(0, 7, p.L, 1.6, EMAS); y = 28; };
    const muat = function (tinggi) { if (y + tinggi > BAWAH) { halamanBaru(); return false; } return true; };
    const foto = function (kunci, x, yy, w, h) {
      const f = isi.foto[kunci];
      if (f) return p.gambar({ isi: f, lebar: FOTO.lebar, tinggi: FOTO.tinggi }, x, yy, w, h);
      p.kotak(x, yy, w, h, [243, 245, 244], GARIS);
      p.teks('Belum ada foto', x + w / 2, yy + h / 2 + 3, 8.5, false, REDUP, 'tengah');
    };
    /** Ringkasan per kecamatan, hal yang perlu diputuskan, lalu rincian tiap unit. */
    const isiPenyesuaian = function (d, selesai) {
      const paragraf = function (teks, x, ukuran, tebal, warna, lebar, jarak) {
        pecah(teks, ukuran, tebal, lebar).forEach(function (t) { muat(jarak); p.teks(t, x, y + ukuran, ukuran, tebal, warna); y += jarak; });
      };
      const kolom = [['KECAMATAN', 0], ['Sebelum', 160], ['Tanda terima', 226], ['Sesudah', 280], ['Tulisan', 330], ['Masuk', 376], ['Keluar', 424], ['Pindah', 470], ['Tetap*', 515]];
      const kunci = ['sebelum', 'tandaTerima', 'sesudah', 'ejaan', 'masuk', 'keluar', 'pindah', 'dipertahankan'];
      const barisAngka = function (nama, nilai, tebal, latar) {
        if (latar) p.kotak(KIRI, y, LEBARNYA, 16, latar);
        p.teks(nama, KIRI + 8, y + 11.500, 9, tebal, GELAP);
        nilai.forEach(function (v, i) { p.teks(String(v), KIRI + kolom[i + 1][1], y + 11.500, 9, tebal || i === 2, i === 2 ? HIJAU : GELAP, 'kanan'); });
        y += 16;
      };
      p.kotak(KIRI, y, LEBARNYA, 20, HIJAU);
      kolom.forEach(function (k, i) { p.teks(k[0], KIRI + (i ? k[1] : 8), y + 13.500, 8, true, [255, 255, 255], i ? 'kanan' : ''); });
      y += 20;
      d.ringkas.forEach(function (r, i) { barisAngka(r.kecamatan, kunci.map(function (k) { return r[k]; }), false, i % 2 ? MUDA : null); });
      barisAngka('JUMLAH', kunci.map(function (k) { return angka(jumlahkan(d.ringkas, function (r) { return r[k]; })); }), true, [246, 236, 214]);
      y += 6;
      ['Masuk: ada di tanda terima, sebelumnya belum ada di aplikasi. Keluar: ada di aplikasi, tetapi tidak ada di tanda terima.',
        'Pindah: orangnya sama, unitnya berbeda. Tulisan: ejaan atau gelar disamakan dengan tanda terima.',
        '*Tetap: isian operator yang lebih baru dipertahankan. Rinciannya ada di bagian "Yang perlu diperhatikan".',
        'Yang tidak diubah: profil unit, jumlah santri, foto, jam belajar, operator, data masjid, dan laporan triwulan.'].forEach(function (t) { paragraf(t, KIRI, 8.5, false, REDUP, LEBARNYA, 12); });
      y += 10;
      if (d.perhatian.length) {
        muat(70);
        pita('YANG PERLU DIPERHATIKAN', d.perhatian.length + ' catatan');
        let jenisnya = '';
        d.perhatian.forEach(function (x) {
          const t = pecah(x.teks, 8.5, false, LEBARNYA - 24);
          muat(t.length * 11 + 16 + (x.jenis !== jenisnya ? 20 : 0));
          if (x.jenis !== jenisnya) { p.teks(x.jenis, KIRI + 2, y + 11, 10, true, HIJAU); y += 18; jenisnya = x.jenis; }
          p.kotak(KIRI + 4, y + 4, 3, 3, EMAS);
          p.teks(pecah(x.unit + ' - Kecamatan ' + x.kecamatan, 9, true, LEBARNYA - 24, 1)[0], KIRI + 14, y + 9, 9, true, GELAP);
          y += 12;
          t.forEach(function (s) { p.teks(s, KIRI + 14, y + 8.500, 8.5, false, GELAP); y += 11; });
          y += 5;
        });
        y += 8;
      }
      const bagian = [['masuk', 'Masuk'], ['keluar', 'Keluar'], ['datang', 'Pindah ke sini'], ['pindah', 'Pindah dari sini'], ['ejaan', 'Tulisan'], ['dipertahankan', 'Tetap']];
      d.ringkas.forEach(function (r) {
        const unit = d.unit.filter(function (u) { return u.kecamatan === r.kecamatan; });
        unit.forEach(function (u, i) {
          const isinya = bagian.filter(function (b) { return u[b[0]].length; }).map(function (b) {
            return [b[1], pecah(u[b[0]].map(function (v) { return Array.isArray(v) ? v[0] + ' menjadi ' + v[1] : v; }).join('; '), 8.5, false, LEBARNYA - 96)];
          });
          const tinggi = 20 + jumlahkan(isinya, function (b) { return b[1].length * 11 + 1; }) + 5;
          muat(tinggi + (i ? 0 : 29));
          if (!i) pita('KECAMATAN ' + r.kecamatan.toUpperCase(), r.sebelum + ' menjadi ' + r.sesudah + ' ustadz/ah, ' + unit.length + ' unit berubah');
          p.kotak(KIRI, y, LEBARNYA, tinggi, [255, 255, 255], GARIS);
          p.teks(pecah(u.nama + (u.kampung ? ', ' + u.kampung : '') + (u.no ? ' (Unit ' + u.no + ')' : '') + (u.baru ? ' - UNIT BARU' : ''), 9.5, true, LEBARNYA - 130, 1)[0], KIRI + 8, y + 13, 9.5, true, HIJAU);
          p.teks(u.sebelum + ' menjadi ' + u.sesudah + ' orang', KIRI + LEBARNYA - 8, y + 13, 8.5, true, GELAP, 'kanan');
          let yy = y + 26;
          isinya.forEach(function (b) {
            p.teks(b[0], KIRI + 8, yy, 8.5, false, REDUP);
            b[1].forEach(function (t) { p.teks(t, KIRI + 88, yy, 8.5, false, GELAP); yy += 11; });
            yy += 1;
          });
          y += tinggi + 5;
        });
        y += 6;
      });
      muat(30);
      paragraf((selesai ? 'Salinan seluruh data sebelum perubahan tersimpan di Google Drive lembaga.' : 'Ini masih rencana. Belum ada data yang diubah.') + ' Sumber: ' + d.sumber + '.', KIRI, 8.5, false, REDUP, LEBARNYA, 12);
    };
    /** Tabel per kecamatan, tabel menurut keadaan data, lalu rincian per tempat mengaji. */
    const isiRekap = function (d) {
      const PUTIH = [255, 255, 255];
      /** kolom: [[judul, batas kanan, kunci]]. Judul kolom ditulis lagi di halaman baru. */
      const tabel = function (judul, kolom, baris, lebarNama) {
        const kepala = function () {
          p.kotak(KIRI, y, LEBARNYA, 20, HIJAU);
          p.teks(judul, KIRI + 8, y + 13.500, 8, true, PUTIH);
          kolom.forEach(function (k) { p.teks(k[0], KIRI + k[1], y + 13.500, 8, true, PUTIH, 'kanan'); });
          y += 20;
        };
        muat(54);
        kepala();
        baris.forEach(function (b, i) {
          if (!muat(16)) kepala();
          if (b.tebal || i % 2) p.kotak(KIRI, y, LEBARNYA, 16, b.tebal ? [246, 236, 214] : MUDA);
          p.teks(pecah(b.nama, 8.5, b.tebal, lebarNama, 1)[0] || '', KIRI + 8, y + 11.500, 8.5, b.tebal, GELAP);
          kolom.forEach(function (k) {
            const v = b.jumlah[k[2]], tebal = b.tebal || k[2] === 'ustadz' || k[2] === 'santri';
            p.teks(typeof v === 'number' ? angka(v) : v || '', KIRI + k[1], y + 11.500, 8.5, tebal, tebal && !b.tebal ? HIJAU : GELAP, 'kanan');
          });
          y += 16;
        });
      };
      const catatan = function (teks) { pecah(teks, 8.5, false, LEBARNYA).forEach(function (t) { muat(12); p.teks(t, KIRI, y + 8.500, 8.5, false, REDUP); y += 12; }); };
      const perKecamatan = d.kecamatan.map(function (k) { return { nama: k.nama, jumlah: k.jumlah }; }).concat({ nama: 'JUMLAH', jumlah: d.jumlah, tebal: true });
      pita('JUMLAH USTADZ/AH DAN SANTRI', 'L: laki-laki, P: perempuan');
      tabel('KECAMATAN', [['Tempat', 158, 'tempat'], ['Ustadz L', 204, 'ustadzL'], ['Ustadz P', 250, 'ustadzP'], ['Jumlah', 288, 'ustadz'], ['TKA', 322, 'TKA'], ['TPA', 356, 'TPA'], ['TQA', 390, 'TQA'], ['Santri L', 434, 'santriL'], ['Santri P', 477, 'santriP'], ['Jumlah', 515, 'santri']], perKecamatan, 108);
      y += 6;
      catatan('Jumlah santri berasal dari ' + angka(d.jumlah.terisi) + ' dari ' + angka(d.jumlah.tempat) + ' tempat yang sudah mengisinya.' + (d.jumlah.ustadzX ? ' Jenis kelamin ' + angka(d.jumlah.ustadzX) + ' ustadz/ah belum diisi, tetapi tetap masuk jumlah.' : ''));
      y += 12;
      muat(90);
      pita('MENURUT KEADAAN DATA', 'Belum selesai: belum lengkap atau belum dimulai');
      tabel('KECAMATAN', [['Selesai', 165, 'selesai'], ['Belum lengkap', 235, 'sebagian'], ['Belum dimulai', 303, 'kosong'], ['Ustadz selesai', 375, 'ustadzSelesai'], ['belum', 410, 'ustadzBelum'], ['Santri selesai', 480, 'santriSelesai'], ['belum', 515, 'santriBelum']], perKecamatan, 108);
      y += 18;
      d.kecamatan.forEach(function (k) {
        if (!k.tempat.length) return;
        muat(100);
        pita('KECAMATAN ' + k.nama.toUpperCase(), angka(k.jumlah.selesai) + ' dari ' + angka(k.jumlah.tempat) + ' tempat sudah selesai');
        tabel('TEMPAT MENGAJI', [['Ustadz/ah', 290, 'ustadz'], ['Santri L', 338, 'santriL'], ['Santri P', 386, 'santriP'], ['Jumlah', 430, 'santri'], ['Keadaan', 515, 'status']],
          k.tempat.map(function (t) { return { nama: t.nama + (t.kampung ? ', ' + t.kampung : ''), jumlah: Object.assign({ status: t.status }, t.jumlah) }; }).concat({ nama: 'JUMLAH', jumlah: k.jumlah, tebal: true }), 228);
        y += 14;
      });
    };
    halamanBaru();
    isi.logo.forEach(function (g, i) { const w = 58 * g.lebar / g.tinggi; p.gambar(g, i ? p.L - KIRI - w : KIRI, 24, w, 58); });
    p.teks(LEMBAGA, p.L / 2, 40, 11, true, HIJAU, 'tengah');
    p.teks(JUDUL[jenis], p.L / 2, 58, 13.5, true, HIJAU, 'tengah');
    p.teks('PROVINSI ACEH  |  KABUPATEN ACEH TENGAH  |  ' + isi.wilayah.toUpperCase(), p.L / 2, 73, 8.5, true, GELAP, 'tengah');
    p.teks(ringkas(jenis, isi) + (jenis === 'penyesuaian' ? '' : '. Keadaan per ' + isi.tanggal + '.'), p.L / 2, 86, 8.5, false, REDUP, 'tengah');
    p.kotak(KIRI, 95, LEBARNYA, 1.6, EMAS);
    y = 108;
    const pita = function (teks, kanan) {
      p.kotak(KIRI, y, LEBARNYA, 21, HIJAU);
      p.teks(teks, KIRI + 9, y + 14.500, 10.5, true, [255, 255, 255]);
      p.teks(kanan, KIRI + LEBARNYA - 9, y + 14.500, 8.5, false, [255, 255, 255], 'kanan');
      y += 29;
    };
    if (jenis === 'penyesuaian') isiPenyesuaian(isi.laporan, isi.selesai);
    if (jenis === 'rekap') isiRekap(isi.rekap);
    isi.kelompok.forEach(function (k) {
      if (jenis === 'ustadz') {
        k.baris.forEach(function (u, i) {
          const xt = KIRI + 162, wt = LEBARNYA - 170, setengah = (LEBARNYA - 20) / 2;
          const rinci = [['Kepala unit', u.kepala], ['Waktu belajar', [u.hari, u.pukul].filter(Boolean).join(', ')], ['Tempat', u.tempat], ['Santri', u.santri], ['Operator', u.operator]]
            .map(function (r) { return [r[0], pecah(r[1] || '-', 8.5, false, wt - 72, 2)]; });
          const nama = pecah(u.nama, 11.5, true, wt, 2);
          const orang = u.ustadz.map(function (o, q) { return pecah(q + 1 + '. ' + o.nama + (o.jk ? ' (' + (o.jk === 'PA' ? 'L' : 'P') + ')' : ''), 9, false, setengah - 8, 1)[0]; });
          const tEmpat = nama.length * 13 + 14 + rinci.reduce(function (a, r) { return a + r[1].length * 11 + 1; }, 0), atas = Math.max(111, tEmpat) + 16;
          const separuh = Math.ceil(orang.length / 2), tinggi = atas + 18 + Math.max(1, separuh) * 12 + 8;
          // Judul kecamatan tidak boleh tertinggal sendirian di bawah halaman.
          muat(tinggi + (i ? 0 : 29));
          if (!i) pita('KECAMATAN ' + k.kecamatan.toUpperCase(), k.baris.length + ' tempat mengaji, ' + jumlahkan(k.baris, function (x) { return x.ustadz.length; }) + ' ustadz/ah');
          p.kotak(KIRI, y, LEBARNYA, tinggi, [255, 255, 255], GARIS);
          foto(u.id, KIRI + 8, y + 8, 144, 108);
          let yy = y + 18;
          nama.forEach(function (t) { p.teks(t, xt, yy, 11.5, true, HIJAU); yy += 13; });
          p.teks((u.no ? 'Unit ' + u.no + '  |  ' : '') + (u.kampung ? 'Kampung ' + u.kampung : 'Kampung belum diisi'), xt, yy, 8.5, false, REDUP);
          yy += 14;
          rinci.forEach(function (r) {
            p.teks(r[0], xt, yy, 8.5, false, REDUP);
            r[1].forEach(function (t) { p.teks(t, xt + 72, yy, 8.5, false, GELAP); yy += 11; });
            yy += 1;
          });
          yy = y + atas;
          p.kotak(KIRI + .4, yy, LEBARNYA - .8, 15, MUDA);
          p.teks('Ustadz/ah: ' + orang.length + ' orang', KIRI + 8, yy + 10.500, 8.5, true, HIJAU);
          yy += 26;
          if (!orang.length) p.teks('Belum ada yang terdata.', KIRI + 8, yy, 9, false, REDUP);
          orang.forEach(function (t, q) { p.teks(t, KIRI + 8 + (q < separuh ? 0 : setengah + 4), yy + (q % separuh) * 12, 9, false, GELAP); });
          y += tinggi + 9;
        });
        y += 5;
        return;
      }
      const ada = k.baris.filter(function (m) { return m.status === 'ada'; }), jarak = 9, w = (LEBARNYA - 2 * jarak) / 3, hf = w * .75, tinggi = hf + 56;
      const namaKampung = function (s) { return k.baris.filter(function (m) { return m.status === s; }).map(function (m) { return m.kampung; }).join(', '); };
      const sisa = [['Tidak ada masjid: ', namaKampung('tidak')], ['Belum diisi: ', namaKampung('belum')]].filter(function (s) { return s[1]; }).map(function (s) { return pecah(s[0] + s[1] + '.', 8.5, false, LEBARNYA - 16); });
      muat(29 + (ada.length ? tinggi : 30));
      pita('KECAMATAN ' + k.kecamatan.toUpperCase(), ada.length + ' dari ' + k.baris.length + ' kampung tercatat ada masjidnya');
      for (let i = 0; i < ada.length; i += 3) {
        muat(tinggi);
        ada.slice(i, i + 3).forEach(function (m, q) {
          const x = KIRI + q * (w + jarak);
          p.kotak(x, y, w, tinggi, [255, 255, 255], GARIS);
          foto(m.kode, x + 4, y + 4, w - 8, (w - 8) * .75);
          let yy = y + hf + 10;
          pecah(m.nama, 9.5, true, w - 14, 2).forEach(function (t) { p.teks(t, x + 7, yy, 9.5, true, HIJAU); yy += 11; });
          p.teks(pecah(m.jenis + ', Kampung ' + m.kampung, 8, false, w - 14, 1)[0], x + 7, yy, 8, false, GELAP);
          pecah(m.alamat || '', 7.5, false, w - 14, yy > y + hf + 25 ? 1 : 2).forEach(function (t) { yy += 10; p.teks(t, x + 7, yy, 7.5, false, REDUP); });
        });
        y += tinggi + jarak;
      }
      sisa.forEach(function (baris) {
        baris.forEach(function (t) { muat(13); p.teks(t, KIRI + 8, y + 9, 8.5, false, REDUP); y += 12; });
        y += 4;
      });
      y += 8;
    });
    return p.selesai(function (i, n) {
      p.teks(LEMBAGA + '  |  ' + isi.tanggal, KIRI, p.T - 22, 7.5, false, REDUP);
      p.teks('Halaman ' + i + ' dari ' + n, p.L - KIRI, p.T - 22, 7.5, false, REDUP, 'kanan');
    });
  }

  // ---------- Excel ----------
  const TABEL_CRC = Array.from({ length: 256 }, function (x, i) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  /** ZIP tanpa pemampatan: foto JPEG sudah mampat. berkas: [[nama, teks atau Uint8Array]] */
  function zip(berkas) {
    const bagian = [], pusat = [], teks = new TextEncoder();
    let letak = 0, panjangPusat = 0;
    const kepala = function (tanda, isi) {
      const v = new DataView(new ArrayBuffer(isi.reduce(function (a, x) { return a + x[1]; }, 4)));
      let i = 4;
      v.setUint32(0, tanda, true);
      isi.forEach(function (x) { x[1] === 4 ? v.setUint32(i, x[0], true) : v.setUint16(i, x[0], true); i += x[1]; });
      return new Uint8Array(v.buffer);
    };
    berkas.forEach(function (b) {
      const nama = teks.encode(b[0]), isi = typeof b[1] === 'string' ? teks.encode(b[1]) : b[1];
      let c = 0xffffffff;
      for (let i = 0; i < isi.length; i++) c = TABEL_CRC[(c ^ isi[i]) & 255] ^ (c >>> 8);
      const umum = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [(c ^ 0xffffffff) >>> 0, 4], [isi.length, 4], [isi.length, 4], [nama.length, 2], [0, 2]];
      const a = kepala(0x04034b50, umum), z = kepala(0x02014b50, [[20, 2]].concat(umum, [[0, 2], [0, 2], [0, 2], [0, 4], [letak, 4]]));
      bagian.push(a, nama, isi);
      pusat.push(z, nama);
      letak += a.length + nama.length + isi.length;
      panjangPusat += z.length + nama.length;
    });
    const akhir = kepala(0x06054b50, [[0, 2], [0, 2], [berkas.length, 2], [berkas.length, 2], [panjangPusat, 4], [letak, 4], [0, 2]]);
    return new Blob(bagian.concat(pusat, akhir), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function xml(v) {
    return String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
      .replace(/[&<>"]/g, function (h) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[h]; });
  }
  function hurufKolom(i) { return i < 26 ? String.fromCharCode(65 + i) : hurufKolom(Math.floor(i / 26) - 1) + String.fromCharCode(65 + i % 26); }
  const KEPALA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', RUANG = 'http://schemas.openxmlformats.org/', HUB = RUANG + 'officeDocument/2006/relationships';
  const hex = function (c) { return 'FF' + c.map(function (x) { return x.toString(16).padStart(2, '0'); }).join('').toUpperCase(); };
  // Gaya: 0 biasa, 1 lembaga, 2 judul, 3 wilayah, 4 ringkasan, 5 kepala tabel, 6/7 isi kiri, 8/9 isi tengah, 10/11 isi tebal (ganjil/genap).
  function gayaExcel() {
    const f = function (ukuran, tebal, c) { return '<font>' + (tebal ? '<b/>' : '') + '<sz val="' + ukuran + '"/><color rgb="' + hex(c) + '"/><name val="Arial"/></font>'; };
    const isi = function (c) { return '<fill><patternFill patternType="solid"><fgColor rgb="' + hex(c) + '"/></patternFill></fill>'; };
    const sisi = ['left', 'right', 'top', 'bottom'].map(function (s) { return '<' + s + ' style="thin"><color rgb="' + hex(GARIS) + '"/></' + s + '>'; }).join('');
    const x = function (font, fill, border, rata) { return '<xf numFmtId="0" fontId="' + font + '" fillId="' + fill + '" borderId="' + border + '" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"' + (rata ? ' horizontal="center"' : '') + '/></xf>'; };
    return KEPALA + '<styleSheet xmlns="' + RUANG + 'spreadsheetml/2006/main"><fonts count="8">' + f(10, false, GELAP) + f(12, true, HIJAU) + f(15, true, HIJAU) + f(11, true, GELAP) + f(10, false, REDUP) + f(10, true, [255, 255, 255]) + f(10, true, HIJAU) + f(9, false, REDUP) + '</fonts>' +
      '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' + isi(HIJAU) + isi(MUDA) + '</fills>' +
      '<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border>' + sisi + '<diagonal/></border><border><left/><right/><top/><bottom style="thick"><color rgb="' + hex(EMAS) + '"/></bottom><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="12"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      x(1, 0, 0, 1) + x(2, 0, 0, 1) + x(3, 0, 0, 1) + x(4, 0, 2, 1) + x(5, 2, 1, 1) + x(0, 0, 1) + x(0, 3, 1) + x(0, 0, 1, 1) + x(0, 3, 1, 1) + x(6, 0, 1) + x(6, 3, 1) + '</cellXfs></styleSheet>';
  }
  /** kolom: [[judul, lebar piksel, 'tengah' | 'tebal' | 'foto' | '']]. baris: [[nilai...]]. Kolom foto berisi kunci fotonya. */
  function lembarExcel(nomor, l, isi, media) {
    const n = l.kolom.length, akhir = hurufKolom(n - 1), kf = l.kolom.findIndex(function (k) { return k[2] === 'foto'; }), jangkar = [], hubungan = [], idGambar = {};
    const pasang = function (g, kolom, geser, baris, turun, w, h) {
      if (!media.has(g)) media.set(g, media.size + 1);
      const m = media.get(g);
      if (!idGambar[m]) { idGambar[m] = 'rId' + (hubungan.length + 1); hubungan.push('<Relationship Id="' + idGambar[m] + '" Type="' + HUB + '/image" Target="../media/foto' + m + '.jpg"/>'); }
      const id = jangkar.length + 2;
      jangkar.push('<xdr:oneCellAnchor><xdr:from><xdr:col>' + kolom + '</xdr:col><xdr:colOff>' + Math.round(geser * 9525) + '</xdr:colOff><xdr:row>' + baris + '</xdr:row><xdr:rowOff>' + Math.round(turun * 9525) + '</xdr:rowOff></xdr:from><xdr:ext cx="' + Math.round(w * 9525) + '" cy="' + Math.round(h * 9525) + '"/>' +
        '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="' + id + '" name="Foto ' + id + '"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="' + idGambar[m] + '"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>' +
        '<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + Math.round(w * 9525) + '" cy="' + Math.round(h * 9525) + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>');
    };
    const sel = function (r, k, v, gaya) {
      const alamat = hurufKolom(k) + r;
      if (typeof v === 'number') return '<c r="' + alamat + '" s="' + gaya + '"><v>' + v + '</v></c>';
      return v === '' || v === undefined || v === null ? '<c r="' + alamat + '" s="' + gaya + '"/>' : '<c r="' + alamat + '" s="' + gaya + '" t="inlineStr"><is><t xml:space="preserve">' + xml(v) + '</t></is></c>';
    };
    const kop = [[LEMBAGA, 20], [l.judul, 24], ['PROVINSI ACEH  |  KABUPATEN ACEH TENGAH  |  ' + isi.wilayah.toUpperCase(), 18], [l.ringkas + '. Keadaan per ' + isi.tanggal + '.', 20]];
    let baris = kop.map(function (k, i) {
      let c = '';
      for (let q = 0; q < n; q++) c += sel(i + 1, q, q ? '' : k[0], i + 1);
      return '<row r="' + (i + 1) + '" ht="' + k[1] + '" customHeight="1">' + c + '</row>';
    }).join('') + '<row r="5" ht="8" customHeight="1"/><row r="6" ht="32" customHeight="1">' + l.kolom.map(function (k, q) { return sel(6, q, k[0], 5); }).join('') + '</row>';
    const bagian = [];
    l.baris.forEach(function (b, i) {
      const r = i + 7, genap = i % 2, f = kf >= 0 && isi.foto[b[kf]];
      // Perkiraan jumlah baris tulisan, supaya nama yang panjang tidak terpotong.
      const teksnya = Math.max.apply(null, l.kolom.map(function (k, q) {
        return q === kf ? 1 : String(b[q] || '').split('\n').reduce(function (a, t) { return a + Math.max(1, Math.ceil(t.length * (k[2] === 'tebal' ? 7.8 : 7) / (k[1] - 10))); }, 0);
      })), tinggi = Math.min(400, Math.max(f ? 92 : 20, teksnya * 13.5 + 7));
      bagian.push('<row r="' + r + '"' + ' ht="' + tinggi + '" customHeight="1">' + l.kolom.map(function (k, q) {
        return sel(r, q, q === kf ? (f ? '' : 'Belum ada foto') : b[q], (k[2] === 'tebal' ? 10 : k[2] === 'tengah' || k[2] === 'foto' ? 8 : 6) + genap);
      }).join('') + '</row>');
      if (f) pasang(f, kf, 5, r - 1, 5, 150, 112.5);
    });
    // Baris jumlah di luar penyaring, supaya tidak ikut terurut atau tersembunyi.
    if (l.jumlah) bagian.push('<row r="' + (l.baris.length + 7) + '" ht="22" customHeight="1">' + l.jumlah.map(function (v, q) { return sel(l.baris.length + 7, q, v, 5); }).join('') + '</row>');
    isi.logo.forEach(function (g, i) { const w = 84 * g.lebar / g.tinggi; pasang(g.isi, i ? n - 1 : 0, i ? l.kolom[n - 1][1] - w - 6 : 6, 0, 8, w, 84); });
    baris += bagian.join('');
    return {
      jangkar: KEPALA + '<xdr:wsDr xmlns:xdr="' + RUANG + 'drawingml/2006/spreadsheetDrawing" xmlns:a="' + RUANG + 'drawingml/2006/main" xmlns:r="' + HUB + '">' + jangkar.join('') + '</xdr:wsDr>',
      hubungan: KEPALA + '<Relationships xmlns="' + RUANG + 'package/2006/relationships">' + hubungan.join('') + '</Relationships>',
      isi: KEPALA + '<worksheet xmlns="' + RUANG + 'spreadsheetml/2006/main" xmlns:r="' + HUB + '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
        '<sheetViews><sheetView showGridLines="0" workbookViewId="0"' + (nomor === 1 ? ' tabSelected="1"' : '') + '><pane ySplit="6" topLeftCell="A7" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18" customHeight="1"/>' +
        '<cols>' + l.kolom.map(function (k, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + ((k[1] - 5) / 7).toFixed(2) + '" customWidth="1"/>'; }).join('') + '</cols>' +
        '<sheetData>' + baris + '</sheetData><autoFilter ref="A6:' + akhir + (6 + l.baris.length) + '"/>' +
        '<mergeCells count="4">' + [1, 2, 3, 4].map(function (r) { return '<mergeCell ref="A' + r + ':' + akhir + r + '"/>'; }).join('') + '</mergeCells>' +
        '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;CHalaman &amp;P dari &amp;N</oddFooter></headerFooter><drawing r:id="rId1"/></worksheet>',
    };
  }
  function lembarUntuk(jenis, isi) {
    if (jenis === 'rekap') {
      const d = isi.rekap, x = d.jumlah.ustadzX > 0, judul = JUDUL.rekap, t = function (nama, lebar) { return [nama, lebar, 'tengah']; };
      const angkanya = [t('USTADZ/AH LAKI-LAKI', 85), t('USTADZ/AH PEREMPUAN', 95)].concat(x ? [t('JENIS KELAMIN BELUM DIISI', 125)] : [], [t('JUMLAH USTADZ/AH', 85), t('SANTRI TKA', 65), t('SANTRI TPA', 65), t('SANTRI TQA', 65), t('SANTRI LAKI-LAKI', 75), t('SANTRI PEREMPUAN', 90), t('JUMLAH SANTRI', 75)]);
      const nilai = function (j) { return [j.ustadzL, j.ustadzP].concat(x ? [j.ustadzX] : [], [j.ustadz, j.TKA, j.TPA, j.TQA, j.santriL, j.santriP, j.santri]); };
      const keadaan = function (j) { return [j.ustadzSelesai, j.ustadzBelum, j.santriSelesai, j.santriBelum]; }, tempat = function (j) { return [j.tempat, j.selesai, j.sebagian, j.kosong]; };
      const semuaTempat = d.kecamatan.reduce(function (a, k) { return a.concat(k.tempat.map(function (u) { return [k.nama, u]; })); }, []);
      return [{ nama: 'PER KECAMATAN', judul: judul, ringkas: ringkas(jenis, isi),
        kolom: [t('NO', 95), ['KECAMATAN', 130, 'tebal'], t('TEMPAT MENGAJI', 80), t('SUDAH SELESAI', 75), t('BELUM LENGKAP', 75), t('BELUM DIMULAI', 75)].concat(angkanya, [t('USTADZ/AH SELESAI', 85), t('USTADZ/AH BELUM SELESAI', 140), t('SANTRI SELESAI', 75), t('SANTRI BELUM SELESAI', 120)]),
        baris: d.kecamatan.map(function (k, i) { return [i + 1, k.nama].concat(tempat(k.jumlah), nilai(k.jumlah), keadaan(k.jumlah)); }), jumlah: ['', 'JUMLAH'].concat(tempat(d.jumlah), nilai(d.jumlah), keadaan(d.jumlah)) },
      { nama: 'PER TEMPAT', judul: judul, ringkas: ringkas(jenis, isi),
        kolom: [t('NO', 95), ['KECAMATAN', 115, ''], ['TEMPAT MENGAJI', 220, 'tebal'], ['KAMPUNG', 140, ''], t('NO UNIT', 60)].concat(angkanya, [t('KEADAAN DATA', 120)]),
        baris: semuaTempat.map(function (y, i) { const u = y[1]; return [i + 1, y[0], u.nama, u.kampung, u.no].concat(nilai(u.jumlah), u.status); }), jumlah: ['', '', 'JUMLAH', '', ''].concat(nilai(d.jumlah), '') }];
    }
    const semua = [];
    isi.kelompok.forEach(function (k) { k.baris.forEach(function (b) { semua.push([k.kecamatan, b]); }); });
    const umum = ['Aceh', 'Aceh Tengah'], wilayah = [['PROVINSI', 80, 'tengah'], ['KABUPATEN', 105, 'tengah'], ['KECAMATAN', 115, ''], ['KAMPUNG', 145, '']];
    if (jenis === 'masjid') {
      const ket = { tidak: 'Tidak ada masjid', belum: 'Belum diisi' };
      return [{ nama: 'DATA MASJID', judul: JUDUL.masjid, ringkas: ringkas(jenis, isi),
        kolom: [['NO', 48, 'tengah']].concat(wilayah, [['KODE WILAYAH', 110, 'tengah'], ['JENIS', 85, 'tengah'], ['NAMA', 210, 'tebal'], ['ALAMAT', 230, ''], ['KETERANGAN', 120, 'tengah'], ['FOTO', 160, 'foto']]),
        baris: semua.map(function (x, i) { const m = x[1]; return [i + 1].concat(umum, x[0], m.kampung, m.kode, m.jenis, m.nama, m.alamat, ket[m.status] || 'Ada masjid', m.kode); }) }];
    }
    const orang = [];
    semua.forEach(function (x) { x[1].ustadz.forEach(function (o) { orang.push([x[0], x[1], o]); }); });
    return [{ nama: 'USTADZ-AH', judul: JUDUL.ustadz, ringkas: ringkas(jenis, isi),
      kolom: [['NO', 52, 'tengah']].concat(wilayah, [['NAMA USTADZ/AH', 240, 'tebal'], ['JENIS KELAMIN', 100, 'tengah'], ['TEMPAT MENGAJI', 220, ''], ['NO UNIT', 65, 'tengah'], ['KEPALA UNIT', 180, ''], ['KETERANGAN', 130, 'tengah']]),
      baris: orang.map(function (x, i) { const u = x[1], o = x[2]; return [i + 1].concat(umum, x[0], u.kampung, o.nama, o.jk === 'PA' ? 'Laki-laki' : o.jk ? 'Perempuan' : '', u.nama, u.no, u.kepala, o.dicek ? 'Sudah diperiksa' : 'Belum diperiksa'); }) },
    { nama: 'TEMPAT DAN FOTO', judul: 'TEMPAT MENGAJI DAN DOKUMENTASINYA', ringkas: ringkas(jenis, isi),
      kolom: [['NO', 48, 'tengah'], ['KECAMATAN', 115, ''], ['KAMPUNG', 140, ''], ['TEMPAT MENGAJI', 190, 'tebal'], ['NO UNIT', 60, 'tengah'], ['KEPALA UNIT', 160, ''], ['JUMLAH USTADZ/AH', 90, 'tengah'], ['NAMA USTADZ/AH', 230, ''], ['SANTRI', 150, ''], ['WAKTU BELAJAR', 170, ''], ['TEMPAT', 170, ''], ['OPERATOR', 150, ''], ['FOTO', 160, 'foto']],
      baris: semua.map(function (x, i) {
        const u = x[1];
        return [i + 1, x[0], u.kampung, u.nama, u.no, u.kepala, u.ustadz.length, u.ustadz.map(function (o, q) { return q + 1 + '. ' + o.nama; }).join('\n'), u.santri, [u.hari, u.pukul].filter(Boolean).join(', '), u.tempat, u.operator, u.id];
      }) }];
  }
  function susunExcel(jenis, isi) {
    const lembar = lembarUntuk(jenis, isi), media = new Map(), hasil = lembar.map(function (l, i) { return lembarExcel(i + 1, l, isi, media); }), berkas = [];
    const M = 'application/vnd.openxmlformats-officedocument.';
    berkas.push(['[Content_Types].xml', KEPALA + '<Types xmlns="' + RUANG + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="' + M + 'spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + M + 'spreadsheetml.styles+xml"/>' +
      lembar.map(function (l, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + M + 'spreadsheetml.worksheet+xml"/><Override PartName="/xl/drawings/drawing' + (i + 1) + '.xml" ContentType="' + M + 'drawing+xml"/>'; }).join('') + '</Types>']);
    const hub = function (d) { return KEPALA + '<Relationships xmlns="' + RUANG + 'package/2006/relationships">' + d.map(function (x, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + HUB + '/' + x[0] + '" Target="' + x[1] + '"/>'; }).join('') + '</Relationships>'; };
    berkas.push(['_rels/.rels', hub([['officeDocument', 'xl/workbook.xml']])]);
    berkas.push(['xl/workbook.xml', KEPALA + '<workbook xmlns="' + RUANG + 'spreadsheetml/2006/main" xmlns:r="' + HUB + '"><sheets>' + lembar.map(function (l, i) { return '<sheet name="' + l.nama + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets><definedNames>' +
      lembar.map(function (l, i) { return '<definedName name="_xlnm._FilterDatabase" localSheetId="' + i + '" hidden="1">\'' + l.nama + '\'!$A$6:$' + hurufKolom(l.kolom.length - 1) + '$' + (6 + l.baris.length) + '</definedName>'; }).join('') +
      lembar.map(function (l, i) { return '<definedName name="_xlnm.Print_Titles" localSheetId="' + i + '">\'' + l.nama + '\'!$6:$6</definedName>'; }).join('') + '</definedNames></workbook>']);
    berkas.push(['xl/_rels/workbook.xml.rels', hub(lembar.map(function (l, i) { return ['worksheet', 'worksheets/sheet' + (i + 1) + '.xml']; }).concat([['styles', 'styles.xml']]))]);
    berkas.push(['xl/styles.xml', gayaExcel()]);
    hasil.forEach(function (h, i) {
      const k = i + 1;
      berkas.push(['xl/worksheets/sheet' + k + '.xml', h.isi], ['xl/worksheets/_rels/sheet' + k + '.xml.rels', hub([['drawing', '../drawings/drawing' + k + '.xml']])],
        ['xl/drawings/drawing' + k + '.xml', h.jangkar], ['xl/drawings/_rels/drawing' + k + '.xml.rels', h.hubungan]);
    });
    media.forEach(function (m, g) { berkas.push(['xl/media/foto' + m + '.jpg', g]); });
    return zip(berkas);
  }

  // ---------- Daftar honorarium siap cetak: lintang, tanda terima, absen, infaq ----------
  const LEGAL = { L: 612, P: 1008 }, BIRU = [183, 222, 232];
  /** kolom: [[judul, lebar huruf]]. tim: tabel tim penyaluran. Susunannya mengikuti contoh dari bendahara. */
  const DAFTAR = {
    lintang: { kepala: 'KWITANSI NO  :              /BK-GU/40151/DSI/', mendatar: true, tinggi: 19, lebar: [6, 32, 12, 33, 9, 28, 16, 26, 35] },
    tanda: { kepala: 'TANDA TERIMA  :              /BK-GU/40151/DSI/', tinggi: 22, lebar: [5.5, 28, 8, 24, 8, 20, 29], tim: true },
    absen: { kepala: 'DAFTAR HADIR', tinggi: 19, lebar: [5.5, 28, 9, 27, 8, 31] },
    infaq: { kepala: 'INFAQ', tinggi: 22, lebar: [5.5, 28, 8, 24, 8, 20, 29] },
  };
  // Gaya: 1 judul, 2 kepala tabel, 3 tengah, 4 nama, 5 alamat, 6 rupiah, 7 tanda tangan kiri, 8 tanda tangan tengah, 9 jumlah, 10 jumlah rupiah, 11 tulisan tanpa garis, 12 tebal tanpa garis.
  function gayaDaftar() {
    const f = function (ukuran, tebal) { return '<font>' + (tebal ? '<b/>' : '') + '<sz val="' + ukuran + '"/><name val="Bookman Old Style"/><family val="1"/></font>'; };
    const sisi = ['left', 'right', 'top', 'bottom'].map(function (s) { return '<' + s + ' style="thin"><color auto="1"/></' + s + '>'; }).join('');
    const x = function (font, isi, garis, rata, lain, angka) { return '<xf numFmtId="' + (angka ? 164 : 0) + '" fontId="' + font + '" fillId="' + isi + '" borderId="' + garis + '" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"' + (rata ? ' horizontal="' + rata + '"' : '') + (lain || '') + '/></xf>'; };
    const bungkus = ' wrapText="1"', muat = ' shrinkToFit="1"';
    return KEPALA + '<styleSheet xmlns="' + RUANG + 'spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="_-[$Rp-421]* #,##0_-;\\-[$Rp-421]* #,##0_-;_-[$Rp-421]* &quot;-&quot;_-;_-@_-"/></numFmts>' +
      '<fonts count="4"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font>' + f(10) + f(11) + f(11, true) + '</fonts>' +
      '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="' + hex(BIRU) + '"/></patternFill></fill></fills>' +
      '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>' + sisi + '<diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="13"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      x(2, 0, 0, 'center') + x(1, 0, 1, 'center', bungkus) + x(1, 0, 1, 'center') + x(1, 0, 1, 'left', muat) + x(1, 0, 1, 'center', bungkus) + x(1, 0, 1, '', muat, true) + x(1, 0, 1, 'left') + x(1, 0, 1, 'center') +
      x(3, 2, 1, 'center') + x(3, 2, 1, '', muat, true) + x(2, 0, 0, 'center') + x(3, 0, 0, 'center') + '</cellXfs></styleSheet>';
  }
  function ribuan(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, '.'); }
  /** d: {kecamatan, tahun, bulan: 'Januari s/d Maret', lama: 3, honor, infaq, unit: [{nama, kampung, no, ustadz: [nama]}], pejabat} */
  function susunDaftar(jenis, d) {
    const J = DAFTAR[jenis], n = J.lebar.length, lintang = jenis === 'lintang', uang = jenis !== 'absen', nilai = jenis === 'infaq' ? d.infaq : d.honor * d.lama;
    const kolom = ['NO', 'NAMA', 'NPWP / GOL', 'NAMA DAN ALAMAT\nTKA-TPA-TQA', 'NO UNIT'].concat(lintang ? ['HONORARIUM / BULAN\n' + ribuan(d.honor) + ',- X ' + d.lama + ' BULAN', 'PPH 21', 'JUMLAH YANG DITERIMA'] : uang ? ['JUMLAH YANG DITERIMA'] : [], 'TANDA TANGAN');
    const baris = [], gabungan = [], patah = [], akhir = hurufKolom(n - 1);
    const sel = function (r, k, v, gaya, rumus) {
      const alamat = hurufKolom(k) + r;
      if (typeof v === 'number') return '<c r="' + alamat + '" s="' + gaya + '">' + (rumus ? '<f>' + rumus + '</f>' : '') + '<v>' + v + '</v></c>';
      return v ? '<c r="' + alamat + '" s="' + gaya + '" t="inlineStr"><is><t xml:space="preserve">' + xml(v) + '</t></is></c>' : '<c r="' + alamat + '" s="' + gaya + '"/>';
    };
    /** isi: [[nilai, gaya, rumus], ...] untuk setiap kolom, atau kosong. */
    const tambah = function (tinggi, isi) {
      const r = baris.length + 1;
      baris.push('<row r="' + r + '" ht="' + tinggi + '" customHeight="1">' + isi.map(function (x, k) { return x ? sel(r, k, x[0], x[1], x[2]) : ''; }).join('') + '</row>');
      return r;
    };
    const satukan = function (r, a, b, r2) { gabungan.push(hurufKolom(a) + r + ':' + hurufKolom(b) + (r2 || r)); };
    const penuh = function (tinggi, teks, gaya) { satukan(tambah(tinggi, [[teks, gaya]]), 0, n - 1); };

    // Ukuran kertas Legal seperti contohnya. Diperkecil secukupnya supaya lebarnya pas satu halaman.
    const tepi = J.mendatar ? { kiri: .6, kanan: .5, atas: .6, bawah: .6 } : { kiri: .75, kanan: .4, atas: .7, bawah: .7 };
    const lebar = J.lebar.reduce(function (a, w) { return a + Math.floor(w * 7 + 5) * .75; }, 0);
    const skala = Math.min(100, Math.floor(((J.mendatar ? LEGAL.P : LEGAL.L) - (tepi.kiri + tepi.kanan) * 72) / lebar * 97));
    const muatan = ((J.mendatar ? LEGAL.L : LEGAL.P) - (tepi.atas + tepi.bawah) * 72) / skala * 97;

    [J.kepala + (/DSI/.test(J.kepala) ? d.tahun : ''), 'Honorarium / Jasa Guru Pengajian Kecamatan ' + d.kecamatan, 'Kegiatan Penyelenggaraan  Pengajian di Gampong', 'Tahun Anggaran ' + d.tahun, 'Bulan ' + d.bulan + ' ' + d.tahun]
      .forEach(function (t) { penuh(16, t, 1); });
    tambah(8, []);
    const kepalaTabel = 46, rKepala = tambah(kepalaTabel, kolom.map(function (t) { return [t, 2]; })), awal = rKepala + 1;
    const muatHuruf = Math.floor(J.lebar[3] * 1.02);
    const kelompok = d.unit.map(function (u) {
      const alamat = u.nama + (u.kampung ? '\n' + (/^(kp|kampung|desa)\b/i.test(u.kampung) ? '' : 'Kp. ') + u.kampung : '');
      const teksnya = alamat.split('\n').reduce(function (a, t) { return a + Math.max(1, Math.ceil(t.length / muatHuruf)); }, 0);
      return { u: u, alamat: alamat, tinggi: Math.max(J.tinggi, Math.ceil((teksnya * 14 + 4) / u.ustadz.length)) };
    });
    const kaki = (uang ? 24 : 0) + (lintang ? 16 * 10 : J.tim ? 20 + 10 + 18 * 2 + 28 * 4 : 0);
    let terpakai = 5 * 16 + 8 + kepalaTabel, no = 0;
    kelompok.forEach(function (k, i) {
      const perlu = k.tinggi * k.u.ustadz.length, terakhir = i === kelompok.length - 1;
      // Satu unit tidak dipotong di tengah, dan tanda tangan selalu sehalaman dengan unit terakhir.
      if (i && terpakai + perlu + (terakhir ? kaki : 0) > muatan) { patah.push(baris.length); terpakai = kepalaTabel; }
      terpakai += perlu;
      const r1 = baris.length + 1;
      k.u.ustadz.forEach(function (nama, q) {
        const r = baris.length + 1;
        no++;
        tambah(k.tinggi, [[no, 3], [nama, 4], ['', 3], [q ? '' : k.alamat, 5], [q ? '' : String(k.u.no || ''), 5]]
          .concat(lintang ? [[nilai, 6], ['', 6], [nilai, 6, 'F' + r + '-G' + r]] : uang ? [[nilai, 6]] : [], [[no, no % 2 ? 7 : 8]]));
      });
      if (k.u.ustadz.length > 1) [3, 4].forEach(function (c) { satukan(r1, c, c, baris.length); });
    });
    if (uang) {
      const r = baris.length + 1, jumlah = function (h) { return [nilai * no, 10, 'SUM(' + h + awal + ':' + h + (r - 1) + ')']; };
      tambah(24, [['JUMLAH', 9], ['', 9], ['', 9], ['', 9], ['', 9], jumlah('F')].concat(lintang ? [['', 9], jumlah('H')] : [], [['', 9]]));
      satukan(r, 0, 4);
    }
    const P = d.pejabat, takengon = 'Takengon,                              ' + d.tahun;
    if (lintang) {
      const tiga = function (a, b, c) { const r = tambah(16, [a && [a, 11], 0, 0, 0, b && [b, 11], 0, 0, c && [c, 11]]); satukan(r, 0, 3); satukan(r, 4, 6); satukan(r, 7, 8); };
      const nip = function (v) { return v ? 'Nip. ' + v : ''; };
      tiga('', '', takengon);
      tiga('Setuju dibayar,');
      tiga("Kepala Dinas Syari'at Islam", 'Bendahara Pengeluaran', 'PPTK');
      tiga('Kabupaten Aceh Tengah');
      for (let i = 0; i < 3; i++) tambah(16, []);
      tiga(P.kadis_nama, P.bendahara_nama, P.pptk_nama);
      tiga(P.kadis_pangkat, nip(P.bendahara_nomor), nip(P.pptk_nomor));
      tiga(nip(P.kadis_nomor));
    } else if (J.tim) {
      satukan(tambah(20, [0, 0, 0, 0, 0, [takengon, 11]]), 5, 6);
      tambah(10, []);
      penuh(18, 'TIM PENYALURAN HONORARIUM', 12);
      const empat = function (tinggi, a, b, c, t, gaya) { const r = tambah(tinggi, [[a, 3], [b, 3], ['', 3], [c, 3], ['', 3], [t, gaya], ['', gaya]]); satukan(r, 1, 2); satukan(r, 3, 4); satukan(r, 5, 6); };
      empat(18, 'NO', 'NAMA', 'TIM', 'TANDA TANGAN', 3);
      for (let i = 1; i <= 4; i++) empat(28, i, '', '', i, i % 2 ? 7 : 8);
    }

    const M = 'application/vnd.openxmlformats-officedocument.', nama = d.kecamatan.toUpperCase().slice(0, 31), hub = function (x) { return KEPALA + '<Relationships xmlns="' + RUANG + 'package/2006/relationships">' + x.map(function (y, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + HUB + '/' + y[0] + '" Target="' + y[1] + '"/>'; }).join('') + '</Relationships>'; };
    return zip([
      ['[Content_Types].xml', KEPALA + '<Types xmlns="' + RUANG + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + M + 'spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + M + 'spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + M + 'spreadsheetml.worksheet+xml"/></Types>'],
      ['_rels/.rels', hub([['officeDocument', 'xl/workbook.xml']])],
      ['xl/workbook.xml', KEPALA + '<workbook xmlns="' + RUANG + 'spreadsheetml/2006/main" xmlns:r="' + HUB + '"><sheets><sheet name="' + nama + '" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">\'' + nama + '\'!$A$1:$' + akhir + '$' + baris.length + '</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">\'' + nama + '\'!$' + rKepala + ':$' + rKepala + '</definedName></definedNames></workbook>'],
      ['xl/_rels/workbook.xml.rels', hub([['worksheet', 'worksheets/sheet1.xml'], ['styles', 'styles.xml']])],
      ['xl/styles.xml', gayaDaftar()],
      ['xl/worksheets/sheet1.xml', KEPALA + '<worksheet xmlns="' + RUANG + 'spreadsheetml/2006/main" xmlns:r="' + HUB + '"><sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="' + rKepala + '" topLeftCell="A' + awal + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>' +
        J.lebar.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + baris.join('') + '</sheetData><mergeCells count="' + gabungan.length + '">' + gabungan.map(function (g) { return '<mergeCell ref="' + g + '"/>'; }).join('') + '</mergeCells>' +
        '<pageMargins left="' + tepi.kiri + '" right="' + tepi.kanan + '" top="' + tepi.atas + '" bottom="' + tepi.bawah + '" header="0.3" footer="0.3"/><pageSetup paperSize="5" scale="' + skala + '" orientation="' + (J.mendatar ? 'landscape' : 'portrait') + '"/>' +
        (patah.length ? '<rowBreaks count="' + patah.length + '" manualBreakCount="' + patah.length + '">' + patah.map(function (r) { return '<brk id="' + r + '" max="16383" man="1"/>'; }).join('') + '</rowBreaks>' : '') + '</worksheet>'],
    ]);
  }

  window.UNDUHAN = { FOTO: FOTO, daftar: susunDaftar, susun: function (jenis, format, isi) { return format === 'pdf' ? susunPdf(jenis, isi) : susunExcel(jenis, isi); } };
})();
