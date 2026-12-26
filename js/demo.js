/* demo.js — adaptor PERAMBAN untuk logika murni (gas-scale-turbo2 §3.11). Dimuat HANYA bila js/config.js kosong.
 * Tabel disimpan di localStorage perangkat ini. Rekening, WA, email, dan payment gateway disimulasikan.
 * Akun demo: owner@etoko.demo / demo12345 (Owner) · staf@etoko.demo / demo12345 (Admin: Produk & Pesanan) */
(function (W) {
  'use strict';
  var KUNCI = 'etoko_demo_v1', st = null, nq = 0, batasM = {};
  var acakId = function (n) { var h = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', a = new Uint8Array(n), s = ''; crypto.getRandomValues(a); for (var i = 0; i < n; i++) s += h[a[i] % h.length]; return s; };
  var fmtCache = {};
  function fmt(ms, pola) {
    var d = new Date(ms), f = fmtCache.f || (fmtCache.f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }));
    var p = {}; f.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    return pola.replace(/yyyy|MM|dd|HH|mm|ss/g, function (t) { return { yyyy: p.year, MM: p.month, dd: p.day, HH: p.hour, mm: p.minute, ss: p.second }[t]; });
  }
  function simpan() { try { localStorage.setItem(KUNCI, JSON.stringify(st)); } catch (e) { /* kuota penuh: foto unggahan tidak disimpan permanen */ try { var c = JSON.parse(JSON.stringify(st)); c.berkas = {}; localStorage.setItem(KUNCI, JSON.stringify(c)); } catch (x) { } } }
  var simpanNanti = (function () { var t; return function () { clearTimeout(t); t = setTimeout(simpan, 300); }; })();
  function tab(t) { return st.tabel[t] = st.tabel[t] || []; }
  function idx(t) { var m = {}; tab(t).forEach(function (r, i) { if (r.id) m[r.id] = i; }); return m; }

  var DBD = {
    all: function (t) { return tab(t); },
    get: function (t, id) { var L = tab(t); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; },
    insert: function (t, rows) { rows.forEach(function (r) { tab(t).push(r); }); },
    update: function (t, id, patch) { var r = DBD.get(t, id); if (!r) throw new Error('Baris ' + id + ' tidak ada di ' + t); Object.keys(patch).forEach(function (k) { r[k] = patch[k]; }); }
  };
  var ARSIPD = {
    cari: function (kolom, nilai, maks) { nilai = String(nilai).toLowerCase(); return tab('TransaksiArsip').filter(function (r) { return String(r[kolom]).toLowerCase() === nilai; }).slice(0, maks); },
    get: function (id) { return DBD.get('TransaksiArsip', id); }
  };

  CC.env = {
    db: DBD, arsip: ARSIPD,
    kunci: function (fn) { var cadangan = JSON.stringify(st.tabel); try { var r = fn(); simpanNanti(); return r; } catch (e) { st.tabel = JSON.parse(cadangan); throw e; } },
    now: function () { return Date.now(); }, fmt: fmt,
    uuid: function () { return (crypto.randomUUID ? crypto.randomUUID() : acakId(32)).replace(/-/g, ''); }, acak: acakId,
    seq: function (nama, periode) { var k = 'SEQ_' + nama, p = String(st.props[k] || '').split(':'), n = p[0] === String(periode) ? (+p[1] || 0) + 1 : 1; st.props[k] = periode + ':' + n; return n; },
    token: {
      buat: function (isi) { var p = { u: isi.u, p: isi.p, i: Date.now(), x: Date.now() + 12 * 3600e3 }; return btoa(JSON.stringify(p)) + '.demo'; },
      cek: function (t) { try { var p = JSON.parse(atob(String(t || '').split('.')[0])); if (!p.x || p.x < Date.now() || p.i < (st.rev[p.u] || 0)) return null; return p; } catch (e) { return null; } }
    },
    sandi: { cek: function (id, s) { return st.sandi[id] === s; }, simpan: function (id, s) { st.sandi[id] = s; simpanNanti(); } },
    darurat: function () { return false; }, cabutSesi: function (id) { st.rev[id] = Date.now(); simpanNanti(); },
    samaAman: function (a, b) { return String(a) === String(b); },
    prop: function (k) { return st.props[k] || ''; },
    simpanRahasia: function (o) { Object.keys(o).forEach(function (k) { if (o[k] === '__HAPUS__') delete st.props[k]; else st.props[k] = o[k]; }); simpanNanti(); },
    rahasiaAda: function (k) { return !!st.props[k]; },
    samarkan: function (v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); },
    simpanBerkas: function (b, jenis) { var id = 'FILE-' + acakId(10); st.berkas[id] = b.data; return { id: id, url: jenis === 'produk' ? b.data : '' }; },
    bacaBerkas: function (id) { return st.berkas[id] || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600"><rect width="400" height="600" fill="#F1F5F9"/><rect x="60" y="80" width="280" height="440" rx="24" fill="#fff" stroke="#CBD5E1"/><circle cx="200" cy="170" r="26" fill="#10B981"/><path d="m188 170 8 8 16-16" stroke="#fff" stroke-width="6" fill="none"/><text x="200" y="240" text-anchor="middle" font-family="Arial" font-size="20" fill="#1E293B">Transfer Berhasil</text><text x="200" y="290" text-anchor="middle" font-family="Arial" font-size="14" fill="#64748B">Contoh bukti (mode demo)</text></svg>'); },
    pg: {
      siap: function () { return true; },
      buat: function (prov, t) { return { provider: 'simulasi', ref: t.id, url: location.pathname + '#/pesanan/' + t.id + '?k=' + t.kode + '&simulasi=1' }; },
      status: function (prov, ref) { return st.pgLunas[ref] ? 'LUNAS' : 'MENUNGGU'; },
      tes: function () { return { ok: true, pesan: 'Mode demo: gateway disimulasikan.' }; }
    },
    google: function () { return null; },
    batas: function (k, maks, detik, cekSaja) { var e = batasM[k]; if (!e || e.x < Date.now()) e = batasM[k] = { n: 0, x: Date.now() + detik * 1000 }; if (e.n >= maks) return false; if (!cekSaja) e.n++; return true; },
    antre: function () { nq++; },
    kirimWA: function () { return { ok: true }; },
    log: function () { if (W.console) console.log.apply(console, ['[demo]'].concat([].slice.call(arguments))); },
    webhookUrl: function () { return '(mode demo — URL /exec muncul setelah backend dipasang)'; },
    kuotaEmail: function () { return 100; },
    kurasAntrean: function () { return kuras(); },
    bersihkanCache: function () { }
  };

  /* simulasi pemroses antrean: CRM nyata, kirim WA/email & PDF disimulasikan */
  function kuras() {
    var n = 0, waktu = fmt(Date.now(), 'yyyy-MM-dd HH:mm:ss');
    CC.env.kunci(function () {
      for (var putaran = 0; putaran < 3; putaran++) {
        var L = tab('AntrianNotif').filter(function (r) { return r.status === 'Antri'; }); if (!L.length) break;
        L.forEach(function (r) {
          n++;
          if (r.kanal === 'CRM') { r.status = CC.crmDariPesanan(r.refId, r.event) === 'ok' ? 'Terkirim' : 'Gagal'; r.dikirim = waktu; return; }
          if (r.kanal === 'PDF') { r.status = 'Terkirim'; r.dikirim = waktu; var t = DBD.get('Transaksi', r.refId); if (t) { DBD.insert('Invoice', [{ id: t.invoiceNo, transaksiId: t.id, tanggal: waktu, nama: t.nama, total: t.total, fileId: '', url: '', status: 'Terbit', dibuat: waktu }]); CC.notif('PEMBAYARAN_DITERIMA', t); } return; }
          if (r.kanal === 'CEKWA') { tab('Customer').forEach(function (c, i) { c.statusWA = i % 7 === 3 ? 'Tidak Terdaftar' : 'Terdaftar'; c.cekWA = waktu.slice(0, 10); }); r.status = 'Terkirim'; return; }
          r.status = 'Terkirim'; r.respon = 'simulasi'; r.dikirim = waktu;
          if (r.blastId) { var b = DBD.get('BlastWA', r.blastId); if (b) { b.terkirim = Number(b.terkirim) + 1; if (Number(b.terkirim) + Number(b.gagal) >= Number(b.total)) { b.status = 'Selesai'; b.selesai = waktu; } } }
        });
      }
    });
    return n;
  }

  /* ---------------- data contoh ---------------- */
  function seed() {
    st = { tabel: {}, props: { FONNTE_TOKEN: 'demo-fonnte-token-001', MIDTRANS_SERVER_KEY: 'SB-Mid-server-demo-000' }, sandi: {}, rev: {}, berkas: {}, pgLunas: {}, dibuat: Date.now() };
    var sekarang = Date.now(), w = function (ms) { return fmt(ms, 'yyyy-MM-dd HH:mm:ss'); };
    Object.keys(CC.PENGATURAN_AWAL).forEach(function (k) { tab('Pengaturan').push({ id: k, nilai: CC.PENGATURAN_AWAL[k][0], keterangan: CC.PENGATURAN_AWAL[k][1], diubah: '' }); });
    var atur = { WA_ADMIN: '081200001111', EMAIL_ADMIN: 'admin@etoko.demo', ALAMAT_TOKO: 'Jl. Kemang Raya No. 12, Jakarta Selatan', ONGKIR_FLAT: 15000, PG_AKTIF: 'YA', NOTIF_WA_AKTIF: 'YA', REKENING: JSON.stringify([{ bank: 'BCA', nomor: '8730123456', atasNama: 'PT E-Toko Nusantara' }, { bank: 'Mandiri', nomor: '1370012345678', atasNama: 'PT E-Toko Nusantara' }]) };
    tab('Pengaturan').forEach(function (r) { if (atur[r.id] !== undefined) r.nilai = atur[r.id]; });
    var kat = [['KAT-JASA', 'Jasa', 'jasa'], ['KAT-FASHION', 'Fashion', 'fashion'], ['KAT-ELEKTRONIK', 'Elektronik', 'elektronik'], ['KAT-DIGITAL', 'Digital', 'digital'], ['KAT-FNB', 'FnB', 'fnb']];
    kat.forEach(function (k, i) { tab('Kategori').push({ id: k[0], nama: k[1], ikon: k[2], urutan: i + 1, status: 'Aktif', dibuat: w(sekarang), diubah: w(sekarang) }); });
    var foto = function (n) { return JSON.stringify(n ? ['img/demo/' + n + '.webp'] : []); };
    var P = [
      ['KAT-ELEKTRONIK', 'Headphone Nirkabel Studio ANC Pro', 'Fisik', 185000, 249000, 24, 'unit', 'Peredam bising aktif, baterai hingga 30 jam, bantalan memory foam yang nyaman dipakai seharian. Termasuk kabel USB-C dan tas pelindung.', 'headphone', 'YA'],
      ['KAT-FASHION', 'Kemeja Linen Kasual Lengan Panjang', 'Fisik', 249000, 0, 18, 'pcs', 'Linen campuran yang adem dan cepat kering, potongan regular fit. Tersedia ukuran S sampai XL.', 'kemeja', 'YA'],
      ['KAT-DIGITAL', 'Paket Template UI Kit Dashboard Pro', 'Digital', 120000, 0, '', 'lisensi', 'Lebih dari 60 komponen dashboard siap pakai untuk Figma. Tautan unduhan dikirim ke WhatsApp dan email setelah pembayaran lunas.', 'uikit', ''],
      ['KAT-FNB', 'Kopi Arabika Gayo Sangrai Medium 250g', 'Fisik', 85000, 0, 40, 'pack', 'Biji kopi arabika Gayo, sangrai medium. Aroma cokelat dan rempah, cocok untuk V60 maupun tubruk.', 'kopi', 'YA'],
      ['KAT-ELEKTRONIK', 'Keyboard Mekanikal Wireless 75%', 'Fisik', 699000, 0, 0, 'unit', 'Hot-swap, tiga mode koneksi (Bluetooth, 2.4 GHz, kabel), keycap PBT double-shot.', 'keyboard', ''],
      ['KAT-JASA', 'Jasa Desain Logo & Identitas Brand', 'Jasa', 450000, 0, '', 'paket', 'Tiga konsep logo, dua kali revisi, panduan warna dan huruf, file akhir siap cetak dan digital. Pengerjaan 5 hari kerja.', 'logo', 'YA'],
      ['KAT-FASHION', 'Tas Tote Kanvas Minimalis Harian', 'Fisik', 135000, 159000, 30, 'pcs', 'Kanvas tebal 16 oz dengan saku dalam, muat laptop 14 inci.', 'tote', ''],
      ['KAT-ELEKTRONIK', 'Smartwatch AMOLED Tahan Air 5ATM', 'Fisik', 549000, 0, 4, 'unit', 'Layar AMOLED 1,4 inci, tahan air 5 ATM, pemantau detak jantung dan tidur, baterai 10 hari.', 'smartwatch', ''],
      ['KAT-FNB', 'Bubuk Matcha Uji Murni Premium 100g', 'Fisik', 165000, 0, 3, 'pack', 'Matcha murni tanpa campuran gula dari Uji, cocok untuk latte, kue, dan es krim.', 'matcha', ''],
      ['KAT-DIGITAL', 'Template Notion Keuangan & Bisnis', 'Digital', 79000, 0, '', 'lisensi', 'Catat pemasukan, pengeluaran, stok, dan target bulanan dalam satu workspace Notion.', 'notion', ''],
      ['KAT-JASA', 'Jasa Pembuatan Website Toko Online', 'Jasa', 1850000, 2250000, '', 'paket', 'Website toko dengan katalog, keranjang, dan checkout WhatsApp. Termasuk domain .com satu tahun dan pelatihan singkat.', '', ''],
      ['KAT-JASA', 'Jasa Edit Video Reels (5 Video)', 'Jasa', 375000, 0, '', 'paket', 'Lima video vertikal 30–60 detik dengan teks, musik bebas lisensi, dan satu kali revisi per video.', '', ''],
      ['KAT-FASHION', 'Kaos Katun Combed 30s Polos', 'Fisik', 75000, 0, 120, 'pcs', 'Katun combed 30s yang lembut, jahitan rantai di bahu. Tujuh pilihan warna.', '', ''],
      ['KAT-ELEKTRONIK', 'Earbuds TWS Bass Plus', 'Fisik', 229000, 299000, 35, 'unit', 'Bluetooth 5.3, mode latensi rendah untuk gim, total baterai 32 jam dengan casing.', '', ''],
      ['KAT-DIGITAL', 'E-book Panduan Jualan Online Pemula', 'Digital', 49000, 0, '', 'file', '120 halaman PDF: riset produk, foto pakai HP, menulis deskripsi, dan melayani pembeli lewat WhatsApp.', '', ''],
      ['KAT-FNB', 'Keripik Pisang Cokelat 200g', 'Fisik', 32000, 0, 60, 'pack', 'Pisang kepok dengan balutan cokelat, renyah tanpa pengawet.', '', '']
    ];
    P.forEach(function (p, i) { tab('Produk').push({ id: 'PRD-D' + String(i + 1).padStart(3, '0'), kategoriId: p[0], nama: p[1], tipe: p[2], harga: p[3], hargaCoret: p[4] || '', stok: p[5], satuan: p[6], deskripsi: p[7], foto: foto(p[8]), status: 'Aktif', unggulan: p[9], terjual: 0, dibuat: w(sekarang - (40 - i) * 864e5), diubah: w(sekarang - i * 3600e3) }); });
    tab('PenggunaAdmin').push({ id: 'ADM-OWNER', nama: 'Rahmat Owner', email: 'owner@etoko.demo', peran: 'Owner', izin: JSON.stringify(CC.IZIN_ADMIN), status: 'Aktif', loginTerakhir: '', dibuat: w(sekarang), diubah: w(sekarang) });
    tab('PenggunaAdmin').push({ id: 'ADM-STAF01', nama: 'Sari Staf', email: 'staf@etoko.demo', peran: 'Admin', izin: JSON.stringify(['produk', 'pesanan']), status: 'Aktif', loginTerakhir: '', dibuat: w(sekarang), diubah: w(sekarang) });
    tab('PenggunaAdmin').push({ id: 'ADM-GUDANG', nama: 'Dimas Gudang', email: 'gudang@etoko.demo', peran: 'Admin', izin: JSON.stringify(['pesanan']), status: 'Aktif', loginTerakhir: '', dibuat: w(sekarang), diubah: w(sekarang) });
    st.sandi['ADM-OWNER'] = 'demo12345'; st.sandi['ADM-STAF01'] = 'demo12345'; st.sandi['ADM-GUDANG'] = 'demo12345';
    /* 30 hari pesanan contoh (acak tetap) */
    var benih = 7, rnd = function () { benih = (benih * 16807) % 2147483647; return benih / 2147483647; };
    var nama = ['Budi Santoso', 'Siti Rahmawati', 'Andi Wijaya', 'Dewi Lestari', 'Rizky Pratama', 'Nadia Putri', 'Fajar Hidayat', 'Maya Sari', 'Yoga Saputra', 'Intan Permata', 'Hendra Gunawan', 'Lina Marlina', 'Agus Salim', 'Rina Kartika', 'Bayu Aji', 'Tika Amalia', 'Doni Prasetyo', 'Ayu Wulandari'];
    var hp = nama.map(function (n, i) { return '08' + (12 + i % 7) + String(30000000 + i * 7919337 % 69999999).slice(0, 8); });
    var produk = tab('Produk'), petaK = {}; kat.forEach(function (k) { petaK[k[0]] = k[1]; });
    var seqHari = {};
    for (var d = 29; d >= 0; d--) {
      var jumlah = 2 + Math.floor(rnd() * (d < 7 ? 6 : 4)) + (d % 7 === 2 ? 2 : 0);
      for (var j = 0; j < jumlah; j++) {
        var ms = sekarang - d * 864e5 - Math.floor(rnd() * (d === 0 ? 6 : 14)) * 3600e3 - Math.floor(rnd() * 59) * 60e3; if (ms > sekarang) ms = sekarang - 60e3;
        var tgl = fmt(ms, 'yyyyMMdd'), c = Math.floor(rnd() * nama.length), item = [], n = 1 + Math.floor(rnd() * 2.4), fisik = false;
        for (var k = 0; k < n; k++) { var p = produk[Math.floor(rnd() * produk.length)]; if (item.some(function (x) { return x.id === p.id; })) continue; var q = 1 + Math.floor(rnd() * 2); if (p.tipe === 'Fisik') fisik = true; item.push({ id: p.id, nama: p.nama, harga: p.harga, qty: q, kategori: petaK[p.kategoriId], kategoriId: p.kategoriId, tipe: p.tipe, foto: JSON.parse(p.foto)[0] || '' }); }
        var sub = item.reduce(function (a, x) { return a + x.harga * x.qty; }, 0), ongkir = fisik ? 15000 : 0, x = rnd();
        var sp = d > 3 ? (x < .78 ? 'Selesai' : x < .9 ? 'Dibatalkan' : 'Diproses') : d > 0 ? (x < .45 ? 'Selesai' : x < .8 ? 'Diproses' : x < .9 ? 'Baru' : 'Dibatalkan') : (x < .5 ? 'Baru' : x < .8 ? 'Diproses' : 'Selesai');
        var sb = sp === 'Dibatalkan' ? 'Gagal' : sp === 'Baru' ? (x < .2 ? 'Menunggu Verifikasi' : x < .35 ? 'Menunggu Pembayaran' : 'Lunas') : 'Lunas';
        var manual = rnd() < .55, no = seqHari[tgl] = (seqHari[tgl] || 0) + 1, id = 'ETK-' + tgl + '-' + String(no).padStart(4, '0'), t0 = w(ms);
        var riwayat = [{ t: t0, s: 'Pesanan dibuat', o: 'customer' }]; if (sb === 'Lunas') riwayat.push({ t: w(ms + 40 * 60e3), s: 'Pembayaran diterima', o: manual ? 'Rahmat Owner' : 'gateway' }); if (sp === 'Diproses' || sp === 'Selesai') riwayat.push({ t: w(ms + 3 * 3600e3), s: 'Pesanan diproses', o: 'Sari Staf' }); if (sp === 'Selesai') riwayat.push({ t: w(ms + 26 * 3600e3), s: 'Pesanan selesai', o: 'Sari Staf' }); if (sp === 'Dibatalkan') riwayat.push({ t: w(ms + 24 * 3600e3), s: 'Pesanan dibatalkan: Melewati batas waktu pembayaran', o: 'sistem' });
        if (sb === 'Menunggu Verifikasi') riwayat.push({ t: w(ms + 5 * 60e3), s: 'Bukti transfer diunggah', o: 'customer' });
        tab('Transaksi').push({ id: id, tanggal: t0, customerId: '', nama: nama[c], hp: hp[c], email: nama[c].split(' ')[0].toLowerCase() + '@contoh.id', alamat: fisik ? ['Jl. Sudirman No. 45, Jakarta Selatan', 'Jl. Dago No. 112, Bandung', 'Jl. Pemuda No. 8, Semarang', 'Jl. Raya Darmo No. 30, Surabaya'][c % 4] : '', catatan: '', item: JSON.stringify(item), jumlahItem: item.reduce(function (a, i) { return a + i.qty; }, 0), subtotal: sub, ongkir: ongkir, total: sub + ongkir, metode: manual ? 'Manual' : 'Otomatis', statusBayar: sb, statusPesanan: sp, buktiBayar: manual && sb !== 'Menunggu Pembayaran' && sb !== 'Gagal' ? 'FILE-CONTOH' : '', pgProvider: manual ? '' : 'simulasi', pgRef: manual ? '' : id, pgUrl: '', kode: acakId(12), invoiceNo: sb === 'Lunas' ? 'INV/' + tgl.slice(0, 4) + '/' + tgl.slice(4, 6) + '/' + String(tab('Transaksi').filter(function (t) { return t.invoiceNo; }).length + 1).padStart(4, '0') : '', invoiceUrl: '', resi: sp === 'Selesai' && fisik ? 'JNE' + (1e9 + Math.floor(rnd() * 8e9)) : '', catatanAdmin: '', riwayat: JSON.stringify(riwayat), batasBayar: w(ms + 24 * 3600e3), dibayar: sb === 'Lunas' ? w(ms + 40 * 60e3) : '', diubah: riwayat[riwayat.length - 1].t, diubahOleh: '' });
        if (sb === 'Lunas') item.forEach(function (i) { var pr = DBD.get('Produk', i.id); pr.terjual = Number(pr.terjual) + i.qty; });
      }
    }
    /* pastikan ada contoh yang perlu tindakan hari ini: 2 bukti transfer menunggu verifikasi + 1 belum dibayar */
    tab('Transaksi').filter(function (t) { return t.tanggal.slice(0, 10) === fmt(sekarang, 'yyyy-MM-dd'); }).slice(0, 3).forEach(function (t, i) {
      var r = JSON.parse(t.riwayat).slice(0, 1); if (i < 2) r.push({ t: t.tanggal, s: 'Bukti transfer diunggah', o: 'customer' });
      if (t.statusBayar === 'Lunas') JSON.parse(t.item).forEach(function (it) { var pr = DBD.get('Produk', it.id); pr.terjual = Math.max(0, Number(pr.terjual) - it.qty); });
      Object.assign(t, { metode: 'Manual', statusPesanan: 'Baru', statusBayar: i < 2 ? 'Menunggu Verifikasi' : 'Menunggu Pembayaran', buktiBayar: i < 2 ? 'FILE-CONTOH' : '', pgProvider: '', pgRef: '', invoiceNo: '', dibayar: '', resi: '', riwayat: JSON.stringify(r) });
    });
    st.props.SEQ_TRX = fmt(sekarang, 'yyyyMMdd') + ':' + (seqHari[fmt(sekarang, 'yyyyMMdd')] || 0);
    st.props.SEQ_INV = fmt(sekarang, 'yyyyMM') + ':' + tab('Transaksi').filter(function (t) { return t.invoiceNo; }).length;
    /* CRM & rekap dari pesanan contoh */
    tab('Transaksi').slice().sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : 1; }).forEach(function (t) { CC.crmDariPesanan(t.id, 'CRM_PESANAN'); if (t.statusBayar === 'Lunas') CC.crmDariPesanan(t.id, 'CRM_LUNAS'); });
    tab('Customer').forEach(function (c, i) { if (i % 5 === 0) c.tag = JSON.stringify(['Pelanggan Setia']); if (i % 6 === 1) c.tag = JSON.stringify(['Reseller']); });
    for (var h = 2; h < 30; h++) CC.rekapHari(fmt(sekarang - h * 864e5, 'yyyy-MM-dd'));
    tab('BlastWA').push({ id: 'BLW-CONTOH01', judul: 'Promo Akhir Bulan', pesan: 'Halo {nama}, diskon 20% semua kategori sampai Minggu!', sasaran: '{}', total: tab('Customer').length, terkirim: tab('Customer').length, gagal: 0, ukuranBatch: 20, jedaDetik: 5, status: 'Selesai', dibuatOleh: 'Rahmat Owner', tanggal: w(sekarang - 5 * 864e5), selesai: w(sekarang - 5 * 864e5 + 600e3) });
    simpan();
  }
  try { st = JSON.parse(localStorage.getItem(KUNCI) || 'null'); } catch (e) { st = null; }
  if (!st || !st.tabel || !st.tabel.Produk || Date.now() - (st.dibuat || 0) > 14 * 864e5) seed();

  /* ---------------- tiruan doPost (batch, _sesudah, ms, nq) ---------------- */
  var salin = function (o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); };
  W.Demo = {
    kirim: function (req) {
      return new Promise(function (ok) {
        setTimeout(function () {
          var t0 = performance.now(), res; nq = 0; req = salin(req);
          try {
            if (req.action === 'batch') res = { ok: true, data: (req.payload.calls || []).slice(0, 10).map(function (c) { var a = CC.A[c.action]; return !a || a.tulis ? { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } } : CC.handle({ action: c.action, token: req.token, payload: c.payload || {} }); }) };
            else {
              var ses = req.payload && req.payload._sesudah; if (ses) delete req.payload._sesudah;
              res = CC.handle(req);
              if (res.ok && ses) { var tk = res.tokenBaru || (res.data && res.data.token) || req.token; res.sesudah = ses.slice(0, 6).map(function (c) { var a = CC.A[c[0]]; return !a || a.tulis ? { ok: false } : CC.handle({ action: c[0], token: tk, payload: c[1] || {} }); }); }
            }
          } catch (e) { res = { ok: false, error: { code: e.code || 'SERVER', message: e.message } }; }
          res.ms = Math.round(performance.now() - t0); res.v = 'demo'; if (nq) res.nq = nq;
          ok(salin(res));
        }, 84 + Math.random() * 56);
      });
    },
    bayar: function (id) { st.pgLunas[id] = 1; simpan(); },
    reset: function () { localStorage.removeItem(KUNCI); seed(); }
  };
})(window);
