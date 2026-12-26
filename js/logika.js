/* ============================================================================
 * Logika.gs — logika bisnis E-TOKO (murni, pola gas-scale-turbo2 §3.11)
 *
 * Berkas ini SAMA PERSIS dengan frontend/js/logika.js (disalin oleh alat/salin-logika.sh).
 * Dipakai di tiga tempat: server GAS, mode demo di peramban, dan uji Node.
 * Tidak memanggil layanan Google secara langsung. Semua efek samping lewat CC.env:
 *   db.{all,get,insert,update} · arsip.{cari,get} · kunci(fn) · now() · fmt(ms,pola) · uuid() · acak(n)
 *   seq(nama,periode) · token.{buat,cek} · sandi.{cek,simpan} · darurat(user,pass)
 *   prop(k) · simpanRahasia(obj) · rahasiaAda(k) · samarkan(v) · simpanBerkas(b,jenis) · bacaBerkas(id)
 *   pg.{buat,status} · google(idToken) · batas(kunci,maks,detik) · antre() · kirimWA(hp,pesan) · log(...)
 * ========================================================================== */
var CC = (typeof CC !== 'undefined' && CC) ? CC : {};
(function (CC) {
  'use strict';
  var A = CC.A = {};
  var E = function () { return CC.env; };

  /* ---------------------------------------------------------------- konstanta */
  CC.VERSI = '1.0.0';
  CC.STATUS_PESANAN = ['Baru', 'Diproses', 'Selesai', 'Dibatalkan'];
  CC.STATUS_BAYAR = ['Menunggu Pembayaran', 'Menunggu Verifikasi', 'Lunas', 'Gagal'];
  CC.TIPE_PRODUK = ['Fisik', 'Digital', 'Jasa'];
  CC.MODUL = [
    { id: 'dashboard', label: 'Dashboard', ikon: 'dashboard' },
    { id: 'produk', label: 'Produk & Kategori', ikon: 'produk' },
    { id: 'pesanan', label: 'Pesanan', ikon: 'pesanan' },
    { id: 'customer', label: 'Customer', ikon: 'customer' },
    { id: 'laporan', label: 'Laporan', ikon: 'laporan' },
    { id: 'akses', label: 'Hak Akses Admin', ikon: 'akses', owner: true },
    { id: 'integrasi', label: 'Pengaturan Integrasi', ikon: 'integrasi', owner: true }
  ];
  CC.IZIN_ADMIN = ['dashboard', 'produk', 'pesanan', 'customer', 'laporan'];

  /* Skema tab Google Sheets. Kolom pertama selalu `id`. Kolom bertanda di TEKS diformat teks (@) saat setup. */
  var TRX = ['id', 'tanggal', 'customerId', 'nama', 'hp', 'email', 'alamat', 'catatan', 'item', 'jumlahItem', 'subtotal', 'ongkir', 'total', 'metode', 'statusBayar', 'statusPesanan', 'buktiBayar', 'pgProvider', 'pgRef', 'pgUrl', 'kode', 'invoiceNo', 'invoiceUrl', 'resi', 'catatanAdmin', 'riwayat', 'batasBayar', 'dibayar', 'diubah', 'diubahOleh'];
  CC.SKEMA = {
    Pengaturan: ['id', 'nilai', 'keterangan', 'diubah'],
    Kategori: ['id', 'nama', 'ikon', 'urutan', 'status', 'dibuat', 'diubah'],
    Produk: ['id', 'kategoriId', 'nama', 'tipe', 'harga', 'hargaCoret', 'stok', 'satuan', 'deskripsi', 'foto', 'status', 'unggulan', 'terjual', 'dibuat', 'diubah'],
    Customer: ['id', 'nama', 'hp', 'email', 'alamat', 'totalTransaksi', 'totalBelanja', 'pesananPertama', 'pesananTerakhir', 'tag', 'catatan', 'optOut', 'statusWA', 'cekWA', 'dibuat', 'diubah'],
    Transaksi: TRX,
    TransaksiArsip: TRX,
    Invoice: ['id', 'transaksiId', 'tanggal', 'nama', 'total', 'fileId', 'url', 'status', 'dibuat'],
    LaporanPenjualan: ['id', 'tanggal', 'transaksi', 'lunas', 'itemTerjual', 'pendapatan', 'batal', 'customerBaru', 'perKategori', 'perProduk', 'dibuat'],
    PenggunaAdmin: ['id', 'nama', 'email', 'peran', 'izin', 'status', 'loginTerakhir', 'dibuat', 'diubah'],
    AntrianNotif: ['id', 'kanal', 'tujuan', 'nama', 'subjek', 'pesan', 'event', 'refId', 'blastId', 'status', 'percobaan', 'respon', 'dibuat', 'dikirim'],
    BlastWA: ['id', 'judul', 'pesan', 'sasaran', 'total', 'terkirim', 'gagal', 'ukuranBatch', 'jedaDetik', 'status', 'dibuatOleh', 'tanggal', 'selesai'],
    CRM_Interaksi: ['id', 'customerId', 'kanal', 'arah', 'ringkasan', 'refId', 'oleh', 'tanggal'],
    Log: ['id', 'waktu', 'oleh', 'aksi', 'ref', 'detail']
  };
  CC.KOLOM_ANGKA = { harga: 1, hargaCoret: 1, stok: 1, terjual: 1, urutan: 1, totalTransaksi: 1, totalBelanja: 1, jumlahItem: 1, subtotal: 1, ongkir: 1, total: 1, transaksi: 1, lunas: 1, itemTerjual: 1, pendapatan: 1, batal: 1, customerBaru: 1, percobaan: 1, terkirim: 1, gagal: 1, ukuranBatch: 1, jedaDetik: 1 };

  /* Pengaturan biasa (kelas C, sheet Pengaturan). Rahasia (kelas A) TIDAK di sini: ada di Script Properties. */
  CC.PENGATURAN_AWAL = {
    NAMA_TOKO: ['E-TOKO', 'Nama toko di etalase, invoice, dan notifikasi'],
    TAGLINE: ['Jasa, fashion, elektronik, produk digital, dan makanan dalam satu toko. Pesan tanpa daftar akun.', 'Kalimat pembuka di halaman depan'],
    ALAMAT_TOKO: ['', 'Alamat toko, tampil di invoice'],
    WA_ADMIN: ['', 'Nomor WhatsApp admin (08…), menerima pemberitahuan pesanan baru'],
    EMAIL_ADMIN: ['', 'Email admin, menerima pemberitahuan pesanan baru'],
    APP_URL: ['', 'Alamat etalase di GitHub Pages, dipakai untuk tautan di notifikasi'],
    ONGKIR_FLAT: [0, 'Ongkos kirim tetap untuk pesanan berisi produk fisik (0 = gratis)'],
    BATAS_BAYAR_JAM: [24, 'Batas waktu pembayaran (jam) sebelum pesanan dibatalkan otomatis'],
    STOK_MENIPIS: [5, 'Stok di bawah angka ini ditandai "Stok Menipis"'],
    ARSIP_HARI: [7, 'Pesanan final lebih tua dari sekian hari dipindah ke tab TransaksiArsip'],
    REKENING: ['[]', 'Daftar rekening transfer manual (JSON, diubah dari dashboard)'],
    PG_AKTIF: ['TIDAK', 'Payment Gateway aktif? YA/TIDAK'],
    PG_PROVIDER: ['midtrans', 'midtrans atau xendit'],
    PG_MODE: ['sandbox', 'sandbox atau produksi'],
    NOTIF_WA_AKTIF: ['TIDAK', 'Kirim notifikasi WhatsApp (Fonnte)? YA/TIDAK'],
    NOTIF_EMAIL_AKTIF: ['YA', 'Kirim notifikasi email? YA/TIDAK'],
    NOTIF_MATRIKS: ['', 'Matriks kejadian × kanal (JSON, diubah dari dashboard)'],
    NOTIF_TEMPLATE: ['{}', 'Template pesan khusus (JSON, kosong = bawaan)']
  };

  /* Registry kejadian notifikasi (gas-notifikasi-wa-crm). untuk: customer | admin */
  CC.NOTIF_EVENTS = {
    PESANAN_BARU: { label: 'Pesanan baru dibuat', untuk: 'customer', wa: true, email: true, subjek: 'Pesanan {id} diterima', pesan: 'Halo {nama},\nTerima kasih sudah berbelanja di {toko}. Pesanan *{id}* senilai *{total}* sudah kami terima.\n{instruksi}\n\nCek status pesanan: {link}' },
    PESANAN_DIPROSES: { label: 'Pesanan dikonfirmasi & diproses', untuk: 'customer', wa: true, email: true, subjek: 'Pesanan {id} sedang diproses', pesan: 'Halo {nama},\nPesanan *{id}* sudah kami konfirmasi dan sedang diproses.\n{catatan}\nCek status: {link}' },
    PEMBAYARAN_DITERIMA: { label: 'Pembayaran diterima', untuk: 'customer', wa: true, email: true, subjek: 'Pembayaran {id} diterima', pesan: 'Halo {nama},\nPembayaran pesanan *{id}* sebesar *{total}* sudah kami terima. Terima kasih!\nInvoice: {invoice}\n\nCek status: {link}' },
    PEMBAYARAN_DITOLAK: { label: 'Bukti transfer ditolak', untuk: 'customer', wa: true, email: true, subjek: 'Bukti transfer {id} perlu diunggah ulang', pesan: 'Halo {nama},\nBukti transfer untuk pesanan *{id}* belum bisa kami terima.\nAlasan: {alasan}\nSilakan unggah ulang di: {link}' },
    PESANAN_SELESAI: { label: 'Pesanan selesai', untuk: 'customer', wa: true, email: true, subjek: 'Pesanan {id} selesai', pesan: 'Halo {nama},\nPesanan *{id}* sudah selesai. {catatan}\nTerima kasih sudah berbelanja di {toko}!' },
    PESANAN_DIBATALKAN: { label: 'Pesanan dibatalkan', untuk: 'customer', wa: true, email: true, subjek: 'Pesanan {id} dibatalkan', pesan: 'Halo {nama},\nPesanan *{id}* dibatalkan. {catatan}\nHubungi kami bila ada pertanyaan.' },
    ADMIN_PESANAN_BARU: { label: 'Admin: pesanan baru', untuk: 'admin', wa: true, email: false, subjek: 'Pesanan baru {id}', pesan: '🛒 Pesanan baru *{id}*\n{nama} ({hp})\nTotal: *{total}* · {metode}\nStatus bayar: {statusBayar}' },
    ADMIN_BUKTI_MASUK: { label: 'Admin: bukti transfer masuk', untuk: 'admin', wa: true, email: false, subjek: 'Bukti transfer {id}', pesan: '🧾 Bukti transfer untuk *{id}* ({total}) masuk. Mohon diverifikasi di dashboard.' }
  };

  /* ------------------------------------------------------------- utilitas */
  function galat(code, message, fields) { var e = new Error(message); e.code = code; if (fields) e.fields = fields; return e; }
  CC.galat = galat;
  function teks(v, maks) { v = v == null ? '' : String(v).trim(); return maks ? v.slice(0, maks) : v; }
  function angka(v, def) { var n = Number(v); return isFinite(n) ? n : (def === undefined ? 0 : def); }
  function bulat(v) { return Math.round(angka(v)); }
  function json(s, def) { if (s && typeof s === 'object') return s; try { return s ? JSON.parse(s) : def; } catch (e) { return def; } }
  function pad(n, k) { n = String(n); while (n.length < k) n = '0' + n; return n; }
  function rupiah(n) { n = bulat(n); return 'Rp ' + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  CC.rupiah = rupiah;
  function waktu() { return E().fmt(E().now(), 'yyyy-MM-dd HH:mm:ss'); }
  function tglKe(ms) { return E().fmt(ms, 'yyyy-MM-dd'); }
  function hp08(v) {
    var s = String(v == null ? '' : v).replace(/[^\d+]/g, '');
    if (s.indexOf('+62') === 0) s = '0' + s.slice(3); else if (s.indexOf('62') === 0) s = '0' + s.slice(2); else if (s.indexOf('8') === 0) s = '0' + s;
    return s.replace(/\D/g, '');
  }
  function hpValid(v) { return /^08\d{7,12}$/.test(hp08(v)); }
  function emailValid(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim()); }
  CC.hp08 = hp08; CC.hpValid = hpValid; CC.emailValid = emailValid;
  function samarHp(v) { v = hp08(v); return v.length < 8 ? '••••' : v.slice(0, 4) + '••••' + v.slice(-4); }
  function samarEmail(v) { v = String(v || ''); var i = v.indexOf('@'); return i < 1 ? '' : v.slice(0, Math.min(2, i)) + '•••' + v.slice(i); }
  function samarNama(v) { var p = teks(v).split(/\s+/); return p[0] + (p[1] ? ' ' + p[1].charAt(0) + '.' : ''); }
  function wajib(p, daftar) {
    var f = {}; daftar.forEach(function (k) { if (p[k] === undefined || p[k] === null || String(p[k]).trim() === '') f[k] = 'Wajib diisi.'; });
    if (Object.keys(f).length) throw galat('VALIDATION', 'Lengkapi isian yang ditandai.', f);
  }
  function ya(v) { return v === true || /^(ya|true|1|aktif)$/i.test(String(v)); }
  function db() { return E().db; }
  function kunci(fn) { return E().kunci(fn); }
  function antre(rows) { if (!rows.length) return; rows.forEach(function (r) { r.id = 'ANT-' + E().uuid().slice(0, 12); r.status = 'Antri'; r.percobaan = 0; r.dibuat = waktu(); }); db().insert('AntrianNotif', rows); E().antre(); }
  function catat(ctx, aksi, ref, detail) { db().insert('Log', [{ id: 'LOG-' + E().uuid().slice(0, 12), waktu: waktu(), oleh: ctx && ctx.user ? ctx.user.email || ctx.user.id : 'publik', aksi: aksi, ref: ref || '', detail: detail ? JSON.stringify(detail).slice(0, 900) : '' }]); }

  /* ------------------------------------------------------------- pengaturan */
  function set(k, def) {
    var r = db().get('Pengaturan', k);
    if (r && r.nilai !== '' && r.nilai !== undefined && r.nilai !== null) return r.nilai;
    if (def !== undefined) return def;
    return CC.PENGATURAN_AWAL[k] ? CC.PENGATURAN_AWAL[k][0] : '';
  }
  CC.set = set;
  function setTulis(k, v) {
    var nilai = typeof v === 'object' ? JSON.stringify(v) : v;
    if (db().get('Pengaturan', k)) db().update('Pengaturan', k, { nilai: nilai, diubah: waktu() });
    else db().insert('Pengaturan', [{ id: k, nilai: nilai, keterangan: CC.PENGATURAN_AWAL[k] ? CC.PENGATURAN_AWAL[k][1] : '', diubah: waktu() }]);
  }
  function rekening() { return json(set('REKENING'), []).filter(function (r) { return r && r.bank && r.nomor; }); }
  function pgAktif() { return ya(set('PG_AKTIF')) && E().pg && E().pg.siap(String(set('PG_PROVIDER') || 'midtrans')); }
  function matriks() {
    var m = json(set('NOTIF_MATRIKS'), null) || {}, out = {};
    Object.keys(CC.NOTIF_EVENTS).forEach(function (k) { var d = CC.NOTIF_EVENTS[k], x = m[k] || {}; out[k] = { wa: x.wa === undefined ? d.wa : !!x.wa, email: x.email === undefined ? d.email : !!x.email }; });
    return out;
  }
  function template(k) { var t = json(set('NOTIF_TEMPLATE'), {}) || {}, d = CC.NOTIF_EVENTS[k]; return { subjek: (t[k] && t[k].subjek) || d.subjek, pesan: (t[k] && t[k].pesan) || d.pesan }; }
  function isi(tpl, v) { return String(tpl).replace(/\{(\w+)\}/g, function (m, k) { return v[k] === undefined || v[k] === null ? '' : String(v[k]); }).replace(/\n{3,}/g, '\n\n').trim(); }
  CC.isiTemplate = isi;
  function linkPesanan(t) { var u = teks(set('APP_URL')); return u ? u.replace(/[#?].*$/, '').replace(/\/?$/, '/') + '#/pesanan/' + t.id + '?k=' + t.kode : '(tautan etalase belum diatur)'; }

  /* Notifikasi: tulis ke antrean saja (non-blocking). Pengiriman oleh pemicu / notif.kuras. */
  function notif(event, t, tambahan) {
    var d = CC.NOTIF_EVENTS[event]; if (!d) return 0;
    var m = matriks()[event], waOn = ya(set('NOTIF_WA_AKTIF')), emOn = ya(set('NOTIF_EMAIL_AKTIF'));
    if (!m || (!m.wa && !m.email)) return 0;
    var tpl = template(event), rows = [];
    var v = {
      toko: set('NAMA_TOKO'), id: t.id, nama: t.nama, hp: t.hp, total: rupiah(t.total), metode: t.metode === 'Otomatis' ? 'Bayar otomatis' : 'Transfer manual',
      statusBayar: t.statusBayar, link: linkPesanan(t), invoice: t.invoiceUrl || 'akan dikirim terpisah', catatan: '', alasan: '', instruksi: ''
    };
    if (event === 'PESANAN_BARU') {
      if (t.statusBayar === 'Menunggu Verifikasi') v.instruksi = 'Bukti transfer Anda sedang kami periksa.';
      else if (t.metode === 'Otomatis' && t.pgUrl) v.instruksi = 'Selesaikan pembayaran di: ' + t.pgUrl;
      else if (t.statusBayar !== 'Lunas') { var rk = rekening()[0]; v.instruksi = 'Silakan transfer *' + rupiah(t.total) + '*' + (rk ? ' ke ' + rk.bank + ' ' + rk.nomor + ' a.n. ' + rk.atasNama : '') + ' sebelum ' + String(t.batasBayar).slice(0, 16) + ' WIB, lalu unggah bukti transfer lewat tautan di bawah.'; }
    }
    Object.keys(tambahan || {}).forEach(function (k) { v[k] = tambahan[k]; });
    var tujuanWA = d.untuk === 'admin' ? set('WA_ADMIN') : t.hp, tujuanEmail = d.untuk === 'admin' ? set('EMAIL_ADMIN') : t.email;
    if (waOn && m.wa && hpValid(tujuanWA)) rows.push({ kanal: 'WA', tujuan: hp08(tujuanWA), nama: d.untuk === 'admin' ? 'Admin' : t.nama, subjek: '', pesan: isi(tpl.pesan, v), event: event, refId: t.id, blastId: '' });
    if (emOn && m.email && emailValid(tujuanEmail)) rows.push({ kanal: 'EMAIL', tujuan: String(tujuanEmail).trim().toLowerCase(), nama: d.untuk === 'admin' ? 'Admin' : t.nama, subjek: isi(tpl.subjek, v), pesan: isi(tpl.pesan, v), event: event, refId: t.id, blastId: '' });
    antre(rows); return rows.length;
  }
  CC.notif = notif;

  /* ------------------------------------------------------------- data bantu */
  function kategoriAktif() { return db().all('Kategori').filter(function (k) { return k.status !== 'Dihapus'; }).sort(function (a, b) { return angka(a.urutan) - angka(b.urutan) || String(a.nama).localeCompare(String(b.nama)); }); }
  function petaKategori() { var m = {}; db().all('Kategori').forEach(function (k) { m[k.id] = k; }); return m; }
  function stokStatus(p) {
    if (p.stok === '' || p.stok === null || p.stok === undefined) return 'ada';
    var s = angka(p.stok); return s <= 0 ? 'habis' : s <= angka(set('STOK_MENIPIS'), 5) ? 'menipis' : 'ada';
  }
  function foto(p) { return json(p.foto, []).filter(Boolean); }
  function trx(id) { return db().get('Transaksi', id) || (E().arsip ? E().arsip.get(id) : null); }
  function riwayatTambah(t, s, oleh) { var r = json(t.riwayat, []); r.push({ t: waktu(), s: s, o: oleh || '' }); return JSON.stringify(r); }
  function ringkasTrx(t, lengkap) {
    var o = {
      id: t.id, tanggal: t.tanggal, nama: t.nama, hp: t.hp, email: t.email, jumlahItem: angka(t.jumlahItem), subtotal: angka(t.subtotal), ongkir: angka(t.ongkir), total: angka(t.total),
      metode: t.metode, statusBayar: t.statusBayar, statusPesanan: t.statusPesanan, invoiceNo: t.invoiceNo, invoiceUrl: t.invoiceUrl, batasBayar: t.batasBayar, dibayar: t.dibayar, resi: t.resi,
      item: json(t.item, []).map(function (i) { return { id: i.id, nama: i.nama, harga: i.harga, qty: i.qty, kategori: i.kategori, tipe: i.tipe, foto: i.foto }; })
    };
    if (lengkap) { o.alamat = t.alamat; o.catatan = t.catatan; o.riwayat = json(t.riwayat, []); o.pgUrl = t.pgUrl; o.pgProvider = t.pgProvider; o.pgRef = t.pgRef; o.adaBukti = !!t.buktiBayar; o.catatanAdmin = t.catatanAdmin; o.customerId = t.customerId; o.diubah = t.diubah; o.diubahOleh = t.diubahOleh; }
    return o;
  }

  /* ======================================================================
   * PUBLIK — ETALASE
   * ==================================================================== */
  A['toko.boot'] = { publik: true, fn: function () {
    var kat = kategoriAktif().filter(function (k) { return k.status === 'Aktif'; }), aktif = {};
    kat.forEach(function (k) { aktif[k.id] = 1; });
    var produk = db().all('Produk').filter(function (p) { return p.status === 'Aktif' && aktif[p.kategoriId]; }).map(function (p) {
      return { id: p.id, k: p.kategoriId, n: p.nama, t: p.tipe || 'Fisik', h: angka(p.harga), hc: angka(p.hargaCoret) || 0, s: p.stok === '' ? null : angka(p.stok), st: stokStatus(p), sat: p.satuan || '', d: p.deskripsi || '', f: foto(p), u: ya(p.unggulan) ? 1 : 0, j: angka(p.terjual) };
    });
    var jml = {}; produk.forEach(function (p) { jml[p.k] = (jml[p.k] || 0) + 1; });
    return {
      toko: {
        nama: set('NAMA_TOKO'), tagline: set('TAGLINE'), alamat: set('ALAMAT_TOKO'), wa: hpValid(set('WA_ADMIN')) ? hp08(set('WA_ADMIN')) : '', email: set('EMAIL_ADMIN'),
        ongkir: angka(set('ONGKIR_FLAT')), batasBayarJam: angka(set('BATAS_BAYAR_JAM'), 24), rekening: rekening(), otomatis: !!pgAktif(), versi: CC.VERSI
      },
      kategori: kat.map(function (k) { return { id: k.id, nama: k.nama, ikon: k.ikon || '', jumlah: jml[k.id] || 0 }; }),
      produk: produk
    };
  } };

  /* Hitung pesanan dari isi keranjang. Harga SELALU dari database, tidak pernah dari peramban. */
  function hitungPesanan(item) {
    if (!item || !item.length) throw galat('VALIDATION', 'Keranjang kosong.');
    if (item.length > 50) throw galat('VALIDATION', 'Terlalu banyak jenis produk dalam satu pesanan (maks. 50).');
    var kat = petaKategori(), gabung = {}, baris = [], sub = 0, jumlah = 0, fisik = false;
    item.forEach(function (i) { var id = teks(i.id, 40), q = bulat(i.qty); if (!id || q < 1) return; gabung[id] = (gabung[id] || 0) + q; });
    Object.keys(gabung).forEach(function (id) {
      var p = db().get('Produk', id), q = gabung[id];
      if (!p || p.status !== 'Aktif') throw galat('STOK', 'Produk sudah tidak tersedia. Muat ulang keranjang Anda.', { item: id });
      if (q > 99) throw galat('VALIDATION', 'Jumlah maksimal 99 per produk.', { item: id });
      if (p.stok !== '' && angka(p.stok) < q) throw galat('STOK', 'Stok "' + p.nama + '" tinggal ' + Math.max(0, angka(p.stok)) + '.', { item: id, sisa: Math.max(0, angka(p.stok)) });
      var h = angka(p.harga); sub += h * q; jumlah += q; if ((p.tipe || 'Fisik') === 'Fisik') fisik = true;
      baris.push({ id: p.id, nama: p.nama, harga: h, qty: q, kategori: (kat[p.kategoriId] || {}).nama || '', kategoriId: p.kategoriId, tipe: p.tipe || 'Fisik', foto: foto(p)[0] || '' });
    });
    if (!baris.length) throw galat('VALIDATION', 'Keranjang kosong.');
    var ongkir = fisik ? angka(set('ONGKIR_FLAT')) : 0;
    return { baris: baris, subtotal: sub, ongkir: ongkir, total: sub + ongkir, jumlah: jumlah, fisik: fisik };
  }

  A['pesanan.buat'] = { publik: true, tulis: true, fn: function (ctx, p) {
    if (teks(p.web)) throw galat('VALIDATION', 'Permintaan ditolak.');                     // jebakan bot (honeypot)
    wajib(p, ['nama', 'hp']);
    var f = {};
    if (teks(p.nama).length < 2) f.nama = 'Nama terlalu pendek.';
    if (!hpValid(p.hp)) f.hp = 'Nomor WhatsApp tidak valid (contoh 0812xxxxxxx).';
    if (teks(p.email) && !emailValid(p.email)) f.email = 'Format email tidak valid.';
    if (Object.keys(f).length) throw galat('VALIDATION', 'Periksa kembali data pembeli.', f);
    var hp = hp08(p.hp);
    if (!E().batas('co_' + hp, 6, 600)) throw galat('BATAS', 'Terlalu banyak pesanan dari nomor ini. Coba lagi beberapa menit lagi.');
    var metode = p.metode === 'otomatis' && pgAktif() ? 'Otomatis' : 'Manual';
    var awal = hitungPesanan(p.item);                                                      // validasi cepat sebelum kunci
    if (awal.fisik && teks(p.alamat).length < 8) throw galat('VALIDATION', 'Alamat pengiriman wajib diisi untuk produk fisik.', { alamat: 'Isi alamat lengkap.' });
    var bukti = null;
    if (metode === 'Manual' && p.bukti && p.bukti.data) bukti = E().simpanBerkas(p.bukti, 'bukti');   // Drive di LUAR kunci

    var t = kunci(function () {
      var h = hitungPesanan(p.item), kini = E().now(), hari = E().fmt(kini, 'yyyyMMdd');
      var id = 'ETK-' + hari + '-' + pad(E().seq('TRX', hari), 4);
      var batas = E().fmt(kini + angka(set('BATAS_BAYAR_JAM'), 24) * 3600e3, 'yyyy-MM-dd HH:mm:ss');
      h.baris.forEach(function (b) { var pr = db().get('Produk', b.id); if (pr.stok !== '') db().update('Produk', b.id, { stok: angka(pr.stok) - b.qty }); });
      var row = {
        id: id, tanggal: waktu(), customerId: '', nama: teks(p.nama, 80), hp: hp, email: teks(p.email, 120).toLowerCase(), alamat: teks(p.alamat, 400),
        catatan: teks(p.catatan, 300), item: JSON.stringify(h.baris), jumlahItem: h.jumlah, subtotal: h.subtotal, ongkir: h.ongkir, total: h.total, metode: metode,
        statusBayar: bukti ? 'Menunggu Verifikasi' : 'Menunggu Pembayaran', statusPesanan: 'Baru', buktiBayar: bukti ? bukti.id : '', pgProvider: '', pgRef: '', pgUrl: '',
        kode: E().acak(12), invoiceNo: '', invoiceUrl: '', resi: '', catatanAdmin: '', riwayat: '', batasBayar: batas, dibayar: '', diubah: waktu(), diubahOleh: 'customer'
      };
      row.riwayat = riwayatTambah(row, 'Pesanan dibuat', 'customer');
      if (bukti) row.riwayat = riwayatTambah(row, 'Bukti transfer diunggah', 'customer');
      db().insert('Transaksi', [row]);
      antre([{ kanal: 'CRM', tujuan: hp, nama: row.nama, subjek: '', pesan: '', event: 'CRM_PESANAN', refId: id, blastId: '' }]);
      if (metode === 'Manual') { notif('PESANAN_BARU', row); notif('ADMIN_PESANAN_BARU', row); if (bukti) notif('ADMIN_BUKTI_MASUK', row); }
      return row;
    });

    var pesan = '';
    if (metode === 'Otomatis') {                                                            // panggilan gateway di LUAR kunci
      var pg = null;
      try { pg = E().pg.buat(String(set('PG_PROVIDER')), t, linkPesanan(t)); } catch (e) { pg = null; E().log('PG gagal', t.id, String(e && e.message)); }
      t = kunci(function () {
        var r = db().get('Transaksi', t.id), patch;
        if (pg && pg.url) patch = { pgProvider: pg.provider, pgRef: pg.ref, pgUrl: pg.url, diubah: waktu() };
        else { patch = { metode: 'Manual', diubah: waktu() }; patch.riwayat = riwayatTambah(r, 'Pembayaran otomatis gagal dibuat, beralih ke transfer manual', 'sistem'); pesan = 'Pembayaran otomatis sedang bermasalah. Pesanan dialihkan ke transfer manual.'; }
        db().update('Transaksi', r.id, patch); r = db().get('Transaksi', r.id);
        notif('PESANAN_BARU', r); notif('ADMIN_PESANAN_BARU', r); return r;
      });
    }
    return { id: t.id, kode: t.kode, total: angka(t.total), metode: t.metode, statusBayar: t.statusBayar, pgUrl: t.pgUrl || '', batasBayar: t.batasBayar, pesan: pesan, pesanan: ringkasTrx(t, true), rekening: rekening() };
  } };

  function cekKode(t, kode) { if (!t || !kode || !E().samaAman(String(t.kode), String(kode))) throw galat('NOT_FOUND', 'Pesanan tidak ditemukan atau kode akses salah.'); }

  A['pesanan.lihat'] = { publik: true, fn: function (ctx, p) {
    var t = trx(teks(p.id, 40)); cekKode(t, p.kode);
    var o = ringkasTrx(t, true); delete o.pgRef; delete o.catatanAdmin; delete o.customerId; delete o.diubahOleh;
    o.rekening = t.metode === 'Manual' && t.statusBayar !== 'Lunas' ? rekening() : [];
    o.toko = { nama: set('NAMA_TOKO'), alamat: set('ALAMAT_TOKO'), wa: hpValid(set('WA_ADMIN')) ? hp08(set('WA_ADMIN')) : '' };
    return o;
  } };

  A['pesanan.cari'] = { publik: true, fn: function (ctx, p) {
    var k = teks(p.kontak, 120), email = emailValid(k), hp = hp08(k);
    if (!email && !hpValid(k)) throw galat('VALIDATION', 'Masukkan nomor WhatsApp atau email yang dipakai saat checkout.', { kontak: 'Tidak valid.' });
    var kunciCari = email ? k.toLowerCase() : hp;
    if (!E().batas('cari_' + kunciCari, 8, 600)) throw galat('BATAS', 'Terlalu banyak pencarian. Coba lagi 10 menit lagi.');
    var cocok = function (t) { return email ? String(t.email).toLowerCase() === kunciCari : hp08(t.hp) === kunciCari; };
    var hasil = db().all('Transaksi').filter(cocok), ada = {};
    hasil.forEach(function (t) { ada[t.id] = 1; });
    if (E().arsip) E().arsip.cari(email ? 'email' : 'hp', kunciCari, 30).forEach(function (t) { if (!ada[t.id] && cocok(t)) hasil.push(t); });
    hasil.sort(function (a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)); });
    return hasil.slice(0, 20).map(function (t) {
      return {
        id: t.id, tanggal: t.tanggal, nama: samarNama(t.nama), kontak: email ? samarEmail(t.email) : samarHp(t.hp), total: angka(t.total), jumlahItem: angka(t.jumlahItem),
        item: json(t.item, []).map(function (i) { return { nama: i.nama, qty: i.qty, foto: i.foto }; }), statusBayar: t.statusBayar, statusPesanan: t.statusPesanan,
        riwayat: json(t.riwayat, []).map(function (r) { return { t: r.t, s: r.s }; }), invoice: !!t.invoiceUrl
      };
    });
  } };

  A['pesanan.kirimUlang'] = { publik: true, tulis: true, fn: function (ctx, p) {
    var t = trx(teks(p.id, 40)), k = teks(p.kontak, 120);
    if (!t || !(hp08(k) === hp08(t.hp) || (emailValid(k) && k.toLowerCase() === String(t.email).toLowerCase()))) throw galat('NOT_FOUND', 'Pesanan tidak ditemukan untuk kontak ini.');
    if (!E().batas('ulang_' + t.id, 1, 600)) throw galat('BATAS', 'Tautan sudah dikirim. Tunggu 10 menit sebelum meminta lagi.');
    kunci(function () { notif(t.statusBayar === 'Lunas' ? 'PEMBAYARAN_DITERIMA' : 'PESANAN_BARU', t); });
    return { pesan: 'Tautan pesanan dikirim ulang ke WhatsApp/email yang terdaftar (' + samarHp(t.hp) + ').' };
  } };

  A['pesanan.unggahBukti'] = { publik: true, tulis: true, fn: function (ctx, p) {
    var t0 = db().get('Transaksi', teks(p.id, 40)); cekKode(t0, p.kode);
    if (!p.bukti || !p.bukti.data) throw galat('VALIDATION', 'Pilih berkas bukti transfer.', { bukti: 'Wajib.' });
    if (t0.statusBayar === 'Lunas') throw galat('VALIDATION', 'Pesanan ini sudah lunas.');
    if (t0.statusPesanan === 'Dibatalkan') throw galat('VALIDATION', 'Pesanan ini sudah dibatalkan.');
    var b = E().simpanBerkas(p.bukti, 'bukti');
    var t = kunci(function () {
      var r = db().get('Transaksi', t0.id);
      db().update('Transaksi', r.id, { buktiBayar: b.id, statusBayar: 'Menunggu Verifikasi', metode: 'Manual', riwayat: riwayatTambah(r, 'Bukti transfer diunggah', 'customer'), diubah: waktu(), diubahOleh: 'customer' });
      r = db().get('Transaksi', r.id); notif('ADMIN_BUKTI_MASUK', r); return r;
    });
    return ringkasTrx(t, true);
  } };

  A['pesanan.cekBayar'] = { publik: true, tulis: true, fn: function (ctx, p) {
    var t = db().get('Transaksi', teks(p.id, 40)); cekKode(t, p.kode);
    return { statusBayar: periksaGateway(t), id: t.id };
  } };

  /* Tanya status ke gateway (sumber kebenaran), bukan percaya data webhook. Dipakai webhook, tombol cek, dan pemicu. */
  function periksaGateway(t) {
    if (!t.pgRef || t.statusBayar === 'Lunas' || t.statusBayar === 'Gagal') return t.statusBayar;
    var st = E().pg.status(t.pgProvider, t.pgRef, t);
    if (st === 'LUNAS') kunci(function () { tandaiLunas(db().get('Transaksi', t.id), 'gateway'); });
    else if (st === 'GAGAL') kunci(function () { batalkan(db().get('Transaksi', t.id), 'Pembayaran gagal/kedaluwarsa di gateway', 'gateway', 'Gagal'); });
    var r = db().get('Transaksi', t.id); return r ? r.statusBayar : t.statusBayar;
  }
  CC.periksaGateway = periksaGateway;
  CC.webhookGateway = function (body) {
    var id = body && (body.order_id || body.external_id || (body.data && body.data.external_id)); if (!id) return { ok: false };
    var t = db().get('Transaksi', String(id)); if (!t) return { ok: false };
    return { ok: true, status: periksaGateway(t) };
  };

  /* Dipanggil di DALAM kunci */
  function tandaiLunas(t, oleh) {
    if (!t || t.statusBayar === 'Lunas') return t;
    var kini = E().now(), bln = E().fmt(kini, 'yyyyMM'), inv = 'INV/' + E().fmt(kini, 'yyyy') + '/' + E().fmt(kini, 'MM') + '/' + pad(E().seq('INV', bln), 4);
    db().update('Transaksi', t.id, { statusBayar: 'Lunas', dibayar: waktu(), invoiceNo: inv, riwayat: riwayatTambah(t, 'Pembayaran diterima', oleh), diubah: waktu(), diubahOleh: oleh });
    json(t.item, []).forEach(function (i) { var p = db().get('Produk', i.id); if (p) db().update('Produk', p.id, { terjual: angka(p.terjual) + angka(i.qty) }); });
    antre([
      { kanal: 'PDF', tujuan: '', nama: t.nama, subjek: '', pesan: '', event: 'INVOICE', refId: t.id, blastId: '' },     // invoice PDF dibuat di antrean, lalu notifikasi dikirim
      { kanal: 'CRM', tujuan: t.hp, nama: t.nama, subjek: '', pesan: '', event: 'CRM_LUNAS', refId: t.id, blastId: '' }
    ]);
    return db().get('Transaksi', t.id);
  }
  function batalkan(t, alasan, oleh, statusBayar) {
    if (!t || t.statusPesanan === 'Dibatalkan') return t;
    if (t.statusBayar !== 'Lunas') json(t.item, []).forEach(function (i) { var p = db().get('Produk', i.id); if (p && p.stok !== '') db().update('Produk', p.id, { stok: angka(p.stok) + angka(i.qty) }); });
    var patch = { statusPesanan: 'Dibatalkan', riwayat: riwayatTambah(t, 'Pesanan dibatalkan' + (alasan ? ': ' + alasan : ''), oleh), diubah: waktu(), diubahOleh: oleh };
    if (statusBayar) patch.statusBayar = statusBayar; else if (t.statusBayar !== 'Lunas') patch.statusBayar = 'Gagal';
    db().update('Transaksi', t.id, patch); var r = db().get('Transaksi', t.id); notif('PESANAN_DIBATALKAN', r, { catatan: alasan ? 'Alasan: ' + alasan : '' }); return r;
  }
  CC.tandaiLunas = tandaiLunas; CC.batalkan = batalkan;

  /* ======================================================================
   * AUTENTIKASI ADMIN
   * ==================================================================== */
  CC.verifikasiToken = function (token, sesi) {
    var t = E().token.cek(token); if (!t) return null;
    var u;
    if (t.u === 'darurat') u = { id: 'darurat', nama: 'Akses Darurat', email: 'darurat', peran: 'Owner', izin: CC.IZIN_ADMIN.slice() };
    else {
      var r = db().get('PenggunaAdmin', t.u); if (!r || r.status !== 'Aktif') return null;
      u = { id: r.id, nama: r.nama, email: r.email, peran: r.peran === 'Owner' ? 'Owner' : 'Admin', izin: json(r.izin, []) };
    }
    if (sesi && t.perbarui) sesi.tokenBaru = E().token.buat({ u: u.id, p: u.peran });
    return u;
  };
  /* Satu pintu semua aksi: cek token, RBAC (Owner / izin modul), lalu jalankan. Galat bisnis → {ok:false, error}. */
  CC.handle = function (req) {
    var a = A[req && req.action];
    if (!a) return { ok: false, error: { code: 'VALIDATION', message: 'Aksi tidak dikenal: ' + (req && req.action) } };
    var ctx = { user: null, sesi: {} }, p = req.payload || {};
    try {
      if (!a.publik) {
        var u = CC.verifikasiToken(req.token, ctx.sesi);
        if (!u) return { ok: false, error: { code: 'AUTH_REQUIRED', message: 'Sesi berakhir. Silakan masuk lagi.' } };
        if (a.owner && u.peran !== 'Owner') return { ok: false, error: { code: 'FORBIDDEN', message: 'Bagian ini khusus Owner.' } };
        if (a.izin && u.peran !== 'Owner' && u.izin.indexOf(a.izin) < 0) return { ok: false, error: { code: 'FORBIDDEN', message: 'Anda belum diberi izin membuka modul ini. Hubungi Owner.' } };
        ctx.user = u;
      }
      var res = { ok: true, data: a.fn(ctx, p) };
      if (ctx.sesi.tokenBaru) res.tokenBaru = ctx.sesi.tokenBaru;
      return res;
    } catch (e) {
      if (e && e.code && e.code !== 'SERVER_BUSY') return { ok: false, error: { code: e.code, message: e.message, fields: e.fields || null } };
      if (e && e.code === 'SERVER_BUSY') throw e;
      if (E() && E().log) E().log('GALAT', req.action, String(e && (e.stack || e.message) || e));
      return { ok: false, error: { code: 'SERVER', message: 'Terjadi kesalahan di server. Coba lagi sebentar lagi.' } };
    }
  };

  function cariAdminEmail(email) { email = String(email || '').trim().toLowerCase(); return db().all('PenggunaAdmin').filter(function (a) { return String(a.email).toLowerCase() === email; })[0]; }
  function menuUntuk(u) { return CC.MODUL.filter(function (m) { return u.peran === 'Owner' || (!m.owner && u.izin.indexOf(m.id) >= 0); }).map(function (m) { return { id: m.id, label: m.label, ikon: m.ikon }; }); }
  function profil(u) { return { id: u.id, nama: u.nama, email: u.email, peran: u.peran, izin: u.peran === 'Owner' ? CC.IZIN_ADMIN.concat(['akses', 'integrasi']) : u.izin }; }

  A['auth.config'] = { publik: true, fn: function () { return { nama: set('NAMA_TOKO'), google: E().prop('GOOGLE_CLIENT_ID') || '' }; } };

  A['auth.login'] = { publik: true, tulis: true, fn: function (ctx, p) {
    var u, emailKey;
    if (p.idToken) {
      var g = E().google(String(p.idToken)); if (!g || !g.email) throw galat('AUTH', 'Login Google gagal diverifikasi.');
      var rg = cariAdminEmail(g.email); if (!rg || rg.status !== 'Aktif') throw galat('AUTH', 'Akun Google ' + g.email + ' belum terdaftar sebagai admin toko.');
      u = rg;
    } else {
      wajib(p, ['email', 'sandi']); emailKey = String(p.email).trim().toLowerCase();
      if (!E().batas('gagal_' + emailKey, 5, 900, true)) throw galat('BATAS', 'Terlalu banyak percobaan gagal. Akun dikunci 15 menit.');
      if (emailKey === 'darurat') {
        if (!E().darurat(emailKey, String(p.sandi))) { E().batas('gagal_' + emailKey, 5, 900); throw galat('AUTH', 'Email atau kata sandi salah.'); }
        var tok = E().token.buat({ u: 'darurat', p: 'Owner' }), ud = CC.verifikasiToken(tok);
        kunci(function () { catat({ user: ud }, 'auth.darurat', 'darurat'); });
        return { token: tok, me: profil(ud) };
      }
      var r = cariAdminEmail(emailKey);
      if (!r || r.status !== 'Aktif' || !E().sandi.cek(r.id, String(p.sandi))) { E().batas('gagal_' + emailKey, 5, 900); throw galat('AUTH', 'Email atau kata sandi salah.'); }
      u = r;
    }
    kunci(function () { db().update('PenggunaAdmin', u.id, { loginTerakhir: waktu() }); });
    var token = E().token.buat({ u: u.id, p: u.peran }), me = CC.verifikasiToken(token);
    return { token: token, me: profil(me) };
  } };

  A['auth.boot'] = { fn: function (ctx) {
    var u = ctx.user, semua = db().all('Transaksi');
    return {
      me: profil(u), menu: menuUntuk(u), toko: { nama: set('NAMA_TOKO'), appUrl: set('APP_URL') }, versi: CC.VERSI,
      badge: {
        pesanan: semua.filter(function (t) { return t.statusPesanan === 'Baru'; }).length,
        verifikasi: semua.filter(function (t) { return t.statusBayar === 'Menunggu Verifikasi' && t.statusPesanan !== 'Dibatalkan'; }).length
      }
    };
  } };

  A['auth.gantiSandi'] = { tulis: true, fn: function (ctx, p) {
    if (ctx.user.id === 'darurat') throw galat('VALIDATION', 'Sandi akses darurat diganti lewat editor Apps Script (resetAksesDarurat).');
    wajib(p, ['lama', 'baru']);
    if (!E().sandi.cek(ctx.user.id, String(p.lama))) throw galat('VALIDATION', 'Kata sandi lama salah.', { lama: 'Salah.' });
    if (String(p.baru).length < 8 || !/\d/.test(p.baru) || !/[A-Za-z]/.test(p.baru)) throw galat('VALIDATION', 'Sandi baru minimal 8 karakter, berisi huruf dan angka.', { baru: 'Terlalu lemah.' });
    E().sandi.simpan(ctx.user.id, String(p.baru));
    kunci(function () { catat(ctx, 'auth.gantiSandi', ctx.user.id); });
    return { pesan: 'Kata sandi diperbarui.' };
  } };

  /* ======================================================================
   * DASHBOARD
   * ==================================================================== */
  function laporanHarian() { var m = {}; db().all('LaporanPenjualan').forEach(function (r) { m[r.tanggal] = r; }); return m; }
  /* kelompokkan Transaksi per tanggal SEKALI, supaya rekap 30 hari tidak memindai tabel 30 kali */
  function perHari() { var g = {}; db().all('Transaksi').forEach(function (t) { var k = String(t.tanggal).slice(0, 10); (g[k] = g[k] || []).push(t); }); return g; }
  function rekapLive(tgl, grup) {
    var o = { tanggal: tgl, transaksi: 0, lunas: 0, itemTerjual: 0, pendapatan: 0, batal: 0, perKategori: {}, perProduk: {} };
    ((grup || perHari())[tgl] || []).forEach(function (t) {
      o.transaksi++;
      if (t.statusPesanan === 'Dibatalkan') { o.batal++; return; }
      if (t.statusBayar !== 'Lunas') return;
      o.lunas++; o.pendapatan += angka(t.total);
      json(t.item, []).forEach(function (i) { o.itemTerjual += angka(i.qty); o.perKategori[i.kategori || 'Lainnya'] = (o.perKategori[i.kategori || 'Lainnya'] || 0) + angka(i.harga) * angka(i.qty); o.perProduk[i.id] = (o.perProduk[i.id] || 0) + angka(i.qty); });
    });
    return o;
  }
  CC.rekapLive = rekapLive;
  /* Data per hari: hari ini & kemarin dihitung langsung dari Transaksi, sisanya dari rekap LaporanPenjualan. */
  function seriHarian(dari, sampai) {
    var lap = laporanHarian(), out = [], kmrn = tglKe(E().now() - 864e5), d = Date.parse(dari + 'T00:00:00Z'), akhir = Date.parse(sampai + 'T00:00:00Z'), grup = perHari();
    for (var x = d; x <= akhir && out.length < 400; x += 864e5) {
      var tgl = new Date(x).toISOString().slice(0, 10), live = (tgl >= kmrn || !lap[tgl]) ? rekapLive(tgl, grup) : null;
      var r = live && (live.transaksi || !lap[tgl]) ? live : lap[tgl];
      var cb = lap[tgl] ? angka(lap[tgl].customerBaru) : 0;
      out.push({ tanggal: tgl, transaksi: angka(r.transaksi), lunas: angka(r.lunas), itemTerjual: angka(r.itemTerjual), pendapatan: angka(r.pendapatan), batal: angka(r.batal), customerBaru: cb, perKategori: json(r.perKategori, {}), perProduk: json(r.perProduk, {}) });
    }
    return out;
  }
  function persen(a, b) { return b ? Math.round((a - b) / b * 100) : (a ? 100 : 0); }

  A['dash.data'] = { izin: 'dashboard', fn: function (ctx, p) {
    var n = angka(p.hari) === 30 ? 30 : 7, kini = E().now(), sampai = tglKe(kini), dari = tglKe(kini - (n - 1) * 864e5);
    var seri = seriHarian(dari, sampai), hIni = seri[seri.length - 1], hKmrn = seri[seri.length - 2] || {};
    var semua = db().all('Transaksi'), produk = db().all('Produk').filter(function (x) { return x.status !== 'Dihapus'; });
    var baruHariIni = semua.filter(function (t) { return t.statusPesanan === 'Baru'; }).length;
    var terlaris = {}; seri.forEach(function (s) { Object.keys(s.perProduk).forEach(function (k) { terlaris[k] = (terlaris[k] || 0) + s.perProduk[k]; }); });
    var petaP = {}; produk.forEach(function (x) { petaP[x.id] = x; });
    return {
      kpi: {
        penjualan: hIni.pendapatan, penjualanDelta: persen(hIni.pendapatan, hKmrn.pendapatan || 0),
        transaksi: hIni.transaksi, transaksiDelta: persen(hIni.transaksi, hKmrn.transaksi || 0),
        pesananBaru: baruHariIni, customerBaru: hIni.customerBaru, customerDelta: persen(hIni.customerBaru, hKmrn.customerBaru || 0)
      },
      grafik: seri.filter(function (s) { return s.tanggal >= dari; }).map(function (s) { return { tanggal: s.tanggal, nilai: s.pendapatan, transaksi: s.transaksi }; }),
      terbaru: semua.slice().sort(function (a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)); }).slice(0, 6).map(function (t) { return { id: t.id, nama: t.nama, total: angka(t.total), statusPesanan: t.statusPesanan, statusBayar: t.statusBayar, tanggal: t.tanggal }; }),
      tindakan: {
        verifikasi: semua.filter(function (t) { return t.statusBayar === 'Menunggu Verifikasi' && t.statusPesanan !== 'Dibatalkan'; }).slice(0, 6).map(function (t) { return { id: t.id, total: angka(t.total), nama: t.nama, tanggal: t.diubah || t.tanggal, metode: t.metode }; }),
        stok: produk.filter(function (x) { return x.status === 'Aktif' && stokStatus(x) !== 'ada'; }).slice(0, 6).map(function (x) { return { id: x.id, nama: x.nama, stok: angka(x.stok), foto: foto(x)[0] || '' }; })
      },
      terlaris: Object.keys(terlaris).filter(function (k) { return petaP[k]; }).sort(function (a, b) { return terlaris[b] - terlaris[a]; }).slice(0, 4).map(function (k) { return { id: k, nama: petaP[k].nama, harga: angka(petaP[k].harga), terjual: terlaris[k], foto: foto(petaP[k])[0] || '' }; })
    };
  } };

  /* ======================================================================
   * PRODUK & KATEGORI
   * ==================================================================== */
  function produkAdmin(p, kat) { return { id: p.id, kategoriId: p.kategoriId, kategori: (kat[p.kategoriId] || {}).nama || '-', nama: p.nama, tipe: p.tipe || 'Fisik', harga: angka(p.harga), hargaCoret: angka(p.hargaCoret) || 0, stok: p.stok === '' ? null : angka(p.stok), satuan: p.satuan || '', deskripsi: p.deskripsi || '', foto: foto(p), status: p.status, unggulan: ya(p.unggulan), terjual: angka(p.terjual), stokStatus: stokStatus(p), diubah: p.diubah }; }
  A['produk.list'] = { izin: 'produk', fn: function () {
    var kat = petaKategori(), jml = {};
    var produk = db().all('Produk').filter(function (p) { return p.status !== 'Dihapus'; });
    produk.forEach(function (p) { jml[p.kategoriId] = (jml[p.kategoriId] || 0) + 1; });
    return {
      produk: produk.map(function (p) { return produkAdmin(p, kat); }).sort(function (a, b) { return String(b.diubah).localeCompare(String(a.diubah)); }),
      kategori: kategoriAktif().map(function (k) { return { id: k.id, nama: k.nama, ikon: k.ikon, urutan: angka(k.urutan), status: k.status, jumlah: jml[k.id] || 0 }; })
    };
  } };

  A['produk.simpan'] = { izin: 'produk', tulis: true, fn: function (ctx, p) {
    wajib(p, ['nama', 'kategoriId', 'harga']);
    var f = {};
    if (!db().get('Kategori', p.kategoriId)) f.kategoriId = 'Pilih kategori.';
    if (angka(p.harga, -1) < 0) f.harga = 'Harga tidak valid.';
    if (p.stok !== null && p.stok !== '' && p.stok !== undefined && (angka(p.stok, -1) < 0 || bulat(p.stok) !== angka(p.stok))) f.stok = 'Stok harus bilangan bulat ≥ 0, atau kosong untuk tanpa batas.';
    if (CC.TIPE_PRODUK.indexOf(p.tipe || 'Fisik') < 0) f.tipe = 'Tipe tidak dikenal.';
    if (Object.keys(f).length) throw galat('VALIDATION', 'Periksa kembali isian produk.', f);
    var lama = json(p.foto, []).filter(function (x) { return typeof x === 'string' && x; }).slice(0, 8);
    var baru = (p.fotoBaru || []).slice(0, Math.max(0, 8 - lama.length)).map(function (b) { return E().simpanBerkas(b, 'produk').url; });   // Drive di LUAR kunci
    return kunci(function () {
      var id = teks(p.id, 40), ada = id ? db().get('Produk', id) : null, now = waktu();
      var data = { kategoriId: p.kategoriId, nama: teks(p.nama, 120), tipe: p.tipe || 'Fisik', harga: bulat(p.harga), hargaCoret: bulat(p.hargaCoret) || '', stok: p.stok === null || p.stok === '' || p.stok === undefined ? '' : bulat(p.stok), satuan: teks(p.satuan, 30), deskripsi: teks(p.deskripsi, 3000), foto: JSON.stringify(lama.concat(baru)), status: p.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif', unggulan: ya(p.unggulan) ? 'YA' : '', diubah: now };
      if (ada) db().update('Produk', id, data);
      else { id = 'PRD-' + E().acak(6).toUpperCase(); data.id = id; data.terjual = 0; data.dibuat = now; db().insert('Produk', [data]); }
      catat(ctx, ada ? 'produk.ubah' : 'produk.tambah', id, { nama: data.nama, harga: data.harga });
      return produkAdmin(db().get('Produk', id), petaKategori());
    });
  } };

  A['produk.status'] = { izin: 'produk', tulis: true, fn: function (ctx, p) {
    var st = p.status === 'Aktif' ? 'Aktif' : 'Nonaktif';
    return kunci(function () { if (!db().get('Produk', p.id)) throw galat('NOT_FOUND', 'Produk tidak ditemukan.'); db().update('Produk', p.id, { status: st, diubah: waktu() }); return { id: p.id, status: st }; });
  } };
  A['produk.hapus'] = { izin: 'produk', tulis: true, fn: function (ctx, p) {
    return kunci(function () { var r = db().get('Produk', p.id); if (!r) throw galat('NOT_FOUND', 'Produk tidak ditemukan.'); db().update('Produk', p.id, { status: 'Dihapus', diubah: waktu() }); catat(ctx, 'produk.hapus', p.id, { nama: r.nama }); return { id: p.id }; });
  } };
  A['produk.stok'] = { izin: 'produk', tulis: true, fn: function (ctx, p) {
    return kunci(function () { var r = db().get('Produk', p.id); if (!r) throw galat('NOT_FOUND', 'Produk tidak ditemukan.'); var s = Math.max(0, bulat(p.stok)); db().update('Produk', p.id, { stok: s, diubah: waktu() }); catat(ctx, 'produk.stok', p.id, { stok: s }); return { id: p.id, stok: s }; });
  } };

  A['kategori.simpan'] = { izin: 'produk', tulis: true, fn: function (ctx, p) {
    wajib(p, ['nama']);
    return kunci(function () {
      var nama = teks(p.nama, 40), id = teks(p.id, 40), dup = kategoriAktif().filter(function (k) { return k.nama.toLowerCase() === nama.toLowerCase() && k.id !== id; })[0];
      if (dup) throw galat('VALIDATION', 'Kategori "' + nama + '" sudah ada.', { nama: 'Sudah dipakai.' });
      var data = { nama: nama, ikon: teks(p.ikon, 30), urutan: bulat(p.urutan) || kategoriAktif().length + 1, status: p.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif', diubah: waktu() };
      if (id && db().get('Kategori', id)) db().update('Kategori', id, data); else { id = 'KAT-' + E().acak(5).toUpperCase(); data.id = id; data.dibuat = waktu(); db().insert('Kategori', [data]); }
      catat(ctx, 'kategori.simpan', id, { nama: nama }); return db().get('Kategori', id);
    });
  } };
  A['kategori.hapus'] = { izin: 'produk', tulis: true, fn: function (ctx, p) {
    return kunci(function () {
      var n = db().all('Produk').filter(function (x) { return x.kategoriId === p.id && x.status !== 'Dihapus'; }).length;
      if (n) throw galat('VALIDATION', 'Kategori masih dipakai ' + n + ' produk. Pindahkan atau hapus produknya dulu.');
      db().update('Kategori', p.id, { status: 'Dihapus', diubah: waktu() }); catat(ctx, 'kategori.hapus', p.id); return { id: p.id };
    });
  } };

  /* ======================================================================
   * PESANAN (E-KASIR)
   * ==================================================================== */
  A['pesanan.list'] = { izin: 'pesanan', fn: function (ctx, p) {
    var semua = db().all('Transaksi'), q = teks(p.q).toLowerCase(), qhp = hp08(q), st = p.status || 'Semua', by = p.bayar || 'Semua';
    if (p.arsip && E().arsip && q) E().arsip.cari(/^etk-/i.test(q) ? 'id' : /@/.test(q) ? 'email' : 'hp', /^etk-/i.test(q) ? q.toUpperCase() : /@/.test(q) ? q : qhp, 50).forEach(function (t) { t._arsip = 1; semua.push(t); });
    var saring = semua.filter(function (t) {
      if (by !== 'Semua' && t.statusBayar !== by) return false;
      if (p.dari && String(t.tanggal).slice(0, 10) < p.dari) return false;
      if (p.sampai && String(t.tanggal).slice(0, 10) > p.sampai) return false;
      if (q && String(t.id).toLowerCase().indexOf(q) < 0 && String(t.nama).toLowerCase().indexOf(q) < 0 && !(qhp.length > 5 && hp08(t.hp).indexOf(qhp) >= 0) && String(t.email).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var hitung = { Semua: saring.length }; CC.STATUS_PESANAN.forEach(function (s) { hitung[s] = 0; });
    saring.forEach(function (t) { hitung[t.statusPesanan] = (hitung[t.statusPesanan] || 0) + 1; });
    if (st !== 'Semua') saring = saring.filter(function (t) { return t.statusPesanan === st; });
    saring.sort(function (a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)); });
    var per = Math.min(100, angka(p.per) || 25), hal = Math.max(1, bulat(p.hal) || 1);
    return {
      total: saring.length, hal: hal, per: per, hitung: hitung,
      rows: saring.slice((hal - 1) * per, hal * per).map(function (t) { return { id: t.id, tanggal: t.tanggal, nama: t.nama, hp: samarHp(t.hp), jumlahItem: angka(t.jumlahItem), item1: (json(t.item, [])[0] || {}).nama || '', total: angka(t.total), metode: t.metode, statusBayar: t.statusBayar, statusPesanan: t.statusPesanan, arsip: !!t._arsip }; })
    };
  } };

  A['pesanan.detail'] = { izin: 'pesanan', fn: function (ctx, p) {
    var t = trx(teks(p.id, 40)); if (!t) throw galat('NOT_FOUND', 'Pesanan tidak ditemukan.');
    var o = ringkasTrx(t, true); o.alamat = t.alamat; o.linkCustomer = linkPesanan(t); return o;
  } };
  A['pesanan.bukti'] = { izin: 'pesanan', fn: function (ctx, p) {
    var t = trx(teks(p.id, 40)); if (!t || !t.buktiBayar) throw galat('NOT_FOUND', 'Bukti transfer belum ada.');
    return { data: E().bacaBerkas(t.buktiBayar) };
  } };

  var ALUR = { Baru: ['Diproses', 'Selesai', 'Dibatalkan'], Diproses: ['Selesai', 'Dibatalkan', 'Baru'], Selesai: ['Diproses'], Dibatalkan: [] };
  A['pesanan.ubahStatus'] = { izin: 'pesanan', tulis: true, fn: function (ctx, p) {
    var st = teks(p.status);
    if (CC.STATUS_PESANAN.indexOf(st) < 0) throw galat('VALIDATION', 'Status tidak dikenal.');
    return ringkasTrx(kunci(function () {
      var t = db().get('Transaksi', teks(p.id, 40)); if (!t) throw galat('NOT_FOUND', 'Pesanan tidak ditemukan (pesanan arsip tidak bisa diubah).');
      if (t.statusPesanan === st && !p.resi && !p.catatan) return t;
      if (t.statusPesanan !== st && ALUR[t.statusPesanan].indexOf(st) < 0) throw galat('VALIDATION', 'Status "' + t.statusPesanan + '" tidak bisa diubah ke "' + st + '".');
      var oleh = ctx.user.nama, catatan = teks(p.catatan, 300);
      if (st === 'Dibatalkan') return batalkan(t, catatan, oleh);
      var patch = { statusPesanan: st, diubah: waktu(), diubahOleh: oleh };
      if (p.resi !== undefined) patch.resi = teks(p.resi, 80);
      if (catatan) patch.catatanAdmin = catatan;
      if (st !== t.statusPesanan) patch.riwayat = riwayatTambah(t, st === 'Diproses' ? 'Pesanan diproses' : st === 'Selesai' ? 'Pesanan selesai' : 'Status: ' + st, oleh);
      db().update('Transaksi', t.id, patch); var r = db().get('Transaksi', t.id);
      if (st !== t.statusPesanan) {
        var cat = [catatan, r.resi ? 'No. resi: ' + r.resi : ''].filter(Boolean).join('\n');
        if (st === 'Diproses') notif('PESANAN_DIPROSES', r, { catatan: cat });
        if (st === 'Selesai') notif('PESANAN_SELESAI', r, { catatan: cat });
      }
      catat(ctx, 'pesanan.status', t.id, { dari: t.statusPesanan, ke: st }); return r;
    }), true);
  } };

  A['pesanan.verifikasi'] = { izin: 'pesanan', tulis: true, fn: function (ctx, p) {
    return ringkasTrx(kunci(function () {
      var t = db().get('Transaksi', teks(p.id, 40)); if (!t) throw galat('NOT_FOUND', 'Pesanan tidak ditemukan.');
      if (t.statusBayar === 'Lunas') return t;
      if (t.statusPesanan === 'Dibatalkan') throw galat('VALIDATION', 'Pesanan sudah dibatalkan.');
      if (p.terima) { var r = tandaiLunas(t, ctx.user.nama); catat(ctx, 'pesanan.verifikasi', t.id, { terima: true }); return r; }
      var alasan = teks(p.alasan, 200) || 'Bukti tidak sesuai dengan tagihan.';
      db().update('Transaksi', t.id, { statusBayar: 'Menunggu Pembayaran', riwayat: riwayatTambah(t, 'Bukti transfer ditolak: ' + alasan, ctx.user.nama), diubah: waktu(), diubahOleh: ctx.user.nama });
      var r2 = db().get('Transaksi', t.id); notif('PEMBAYARAN_DITOLAK', r2, { alasan: alasan }); catat(ctx, 'pesanan.verifikasi', t.id, { terima: false, alasan: alasan }); return r2;
    }), true);
  } };

  /* ======================================================================
   * CUSTOMER (CRM)
   * ==================================================================== */
  function custRingkas(c) { return { id: c.id, nama: c.nama, hp: c.hp, email: c.email, totalTransaksi: angka(c.totalTransaksi), totalBelanja: angka(c.totalBelanja), pesananTerakhir: c.pesananTerakhir, pesananPertama: c.pesananPertama, tag: json(c.tag, []), optOut: ya(c.optOut), statusWA: c.statusWA || '' }; }
  A['customer.list'] = { izin: 'customer', fn: function (ctx, p) {
    var q = teks(p.q).toLowerCase(), qhp = hp08(q), tag = teks(p.tag), dari = teks(p.dari), urut = p.urut || 'terakhir';
    var L = db().all('Customer').filter(function (c) {
      if (q && String(c.nama).toLowerCase().indexOf(q) < 0 && !(qhp.length > 4 && hp08(c.hp).indexOf(qhp) >= 0) && String(c.email).toLowerCase().indexOf(q) < 0) return false;
      if (tag && json(c.tag, []).indexOf(tag) < 0) return false;
      if (dari && String(c.pesananTerakhir).slice(0, 10) < dari) return false;
      if (p.minTrx && angka(c.totalTransaksi) < angka(p.minTrx)) return false;
      return true;
    });
    L.sort(urut === 'belanja' ? function (a, b) { return angka(b.totalBelanja) - angka(a.totalBelanja); } : urut === 'nama' ? function (a, b) { return String(a.nama).localeCompare(String(b.nama)); } : function (a, b) { return String(b.pesananTerakhir).localeCompare(String(a.pesananTerakhir)); });
    var tags = {}; db().all('Customer').forEach(function (c) { json(c.tag, []).forEach(function (t) { tags[t] = 1; }); });
    var per = Math.min(100, angka(p.per) || 25), hal = Math.max(1, bulat(p.hal) || 1);
    return { total: L.length, hal: hal, per: per, tags: Object.keys(tags).sort(), rows: L.slice((hal - 1) * per, hal * per).map(custRingkas) };
  } };

  A['customer.detail'] = { izin: 'customer', fn: function (ctx, p) {
    var c = db().get('Customer', teks(p.id, 40)); if (!c) throw galat('NOT_FOUND', 'Customer tidak ditemukan.');
    var hp = hp08(c.hp), L = db().all('Transaksi').filter(function (t) { return hp08(t.hp) === hp; }), ada = {};
    L.forEach(function (t) { ada[t.id] = 1; });
    if (E().arsip) E().arsip.cari('hp', hp, 40).forEach(function (t) { if (!ada[t.id]) L.push(t); });
    L.sort(function (a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)); });
    var lini = [];
    L.slice(0, 15).forEach(function (t) { json(t.riwayat, []).forEach(function (r) { lini.push({ t: r.t, jenis: 'pesanan', teks: r.s + ' · ' + t.id, ref: t.id }); }); });
    db().all('AntrianNotif').forEach(function (n) { if ((n.kanal === 'WA' && hp08(n.tujuan) === hp) || (n.kanal === 'EMAIL' && c.email && String(n.tujuan).toLowerCase() === String(c.email).toLowerCase())) lini.push({ t: n.dikirim || n.dibuat, jenis: n.kanal === 'WA' ? 'wa' : 'email', teks: (CC.NOTIF_EVENTS[n.event] ? CC.NOTIF_EVENTS[n.event].label : n.event === 'BLAST' ? 'Broadcast WA' : n.event) + ' · ' + n.status, ref: n.refId }); });
    db().all('CRM_Interaksi').forEach(function (i) { if (i.customerId === c.id) lini.push({ t: i.tanggal, jenis: 'catatan', teks: i.kanal + ': ' + i.ringkasan, oleh: i.oleh }); });
    lini.sort(function (a, b) { return String(b.t).localeCompare(String(a.t)); });
    var o = custRingkas(c); o.alamat = c.alamat; o.catatan = c.catatan;
    o.rataRata = angka(c.totalTransaksi) ? Math.round(angka(c.totalBelanja) / Math.max(1, L.filter(function (t) { return t.statusBayar === 'Lunas'; }).length || 1)) : 0;
    o.pesanan = L.slice(0, 30).map(function (t) { return { id: t.id, tanggal: t.tanggal, total: angka(t.total), statusBayar: t.statusBayar, statusPesanan: t.statusPesanan, jumlahItem: angka(t.jumlahItem) }; });
    o.lini = lini.slice(0, 60);
    return o;
  } };

  A['customer.simpan'] = { izin: 'customer', tulis: true, fn: function (ctx, p) {
    return custRingkas(kunci(function () {
      var c = db().get('Customer', teks(p.id, 40)); if (!c) throw galat('NOT_FOUND', 'Customer tidak ditemukan.');
      var patch = { diubah: waktu() };
      if (p.tag !== undefined) patch.tag = JSON.stringify((p.tag || []).map(function (t) { return teks(t, 24); }).filter(Boolean).slice(0, 10));
      if (p.catatan !== undefined) patch.catatan = teks(p.catatan, 1000);
      if (p.optOut !== undefined) patch.optOut = p.optOut ? 'YA' : '';
      db().update('Customer', c.id, patch); return db().get('Customer', c.id);
    }));
  } };
  A['customer.interaksi'] = { izin: 'customer', tulis: true, fn: function (ctx, p) {
    wajib(p, ['customerId', 'ringkasan']);
    return kunci(function () {
      if (!db().get('Customer', p.customerId)) throw galat('NOT_FOUND', 'Customer tidak ditemukan.');
      var r = { id: 'INT-' + E().uuid().slice(0, 10), customerId: p.customerId, kanal: teks(p.kanal, 20) || 'Catatan', arah: teks(p.arah, 10) || 'Keluar', ringkasan: teks(p.ringkasan, 500), refId: teks(p.refId, 40), oleh: ctx.user.nama, tanggal: waktu() };
      db().insert('CRM_Interaksi', [r]); return r;
    });
  } };

  /* Broadcast WA ber-batch: menghormati opt-out, nomor tidak valid dilewati */
  function sasaranBlast(s) {
    s = s || {};
    return db().all('Customer').filter(function (c) {
      if (ya(c.optOut) || !hpValid(c.hp) || c.statusWA === 'Tidak Terdaftar') return false;
      if (s.tag && json(c.tag, []).indexOf(s.tag) < 0) return false;
      if (s.minTrx && angka(c.totalTransaksi) < angka(s.minTrx)) return false;
      if (s.dari && String(c.pesananTerakhir).slice(0, 10) < s.dari) return false;
      return true;
    });
  }
  A['crm.blastHitung'] = { izin: 'customer', fn: function (ctx, p) { return { jumlah: sasaranBlast(p.sasaran).length, waAktif: ya(set('NOTIF_WA_AKTIF')) && E().rahasiaAda('FONNTE_TOKEN') }; } };
  A['crm.blast'] = { izin: 'customer', tulis: true, fn: function (ctx, p) {
    wajib(p, ['judul', 'pesan']);
    if (!(ya(set('NOTIF_WA_AKTIF')) && E().rahasiaAda('FONNTE_TOKEN'))) throw galat('VALIDATION', 'WhatsApp Gateway belum aktif. Atur di Pengaturan Integrasi.');
    var batch = [10, 20, 50].indexOf(bulat(p.ukuranBatch)) >= 0 ? bulat(p.ukuranBatch) : 20, jeda = Math.min(30, Math.max(3, bulat(p.jedaDetik) || 5));
    return kunci(function () {
      var L = sasaranBlast(p.sasaran); if (!L.length) throw galat('VALIDATION', 'Tidak ada customer yang cocok dengan sasaran ini.');
      if (L.length > 2000) throw galat('VALIDATION', 'Maksimal 2.000 penerima per broadcast.');
      var id = 'BLW-' + E().uuid().slice(0, 10), toko = set('NAMA_TOKO');
      db().insert('BlastWA', [{ id: id, judul: teks(p.judul, 80), pesan: teks(p.pesan, 2000), sasaran: JSON.stringify(p.sasaran || {}), total: L.length, terkirim: 0, gagal: 0, ukuranBatch: batch, jedaDetik: jeda, status: 'Berjalan', dibuatOleh: ctx.user.nama, tanggal: waktu(), selesai: '' }]);
      antre(L.map(function (c) { return { kanal: 'WA', tujuan: hp08(c.hp), nama: c.nama, subjek: '', pesan: isi(teks(p.pesan, 2000), { nama: c.nama, toko: toko }) + '\n\n_Balas STOP untuk berhenti menerima info._', event: 'BLAST', refId: c.id, blastId: id }; }));
      catat(ctx, 'crm.blast', id, { total: L.length });
      return { id: id, total: L.length };
    });
  } };
  A['crm.blastList'] = { izin: 'customer', fn: function () { return db().all('BlastWA').slice().sort(function (a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)); }).slice(0, 20).map(function (b) { return { id: b.id, judul: b.judul, total: angka(b.total), terkirim: angka(b.terkirim), gagal: angka(b.gagal), status: b.status, tanggal: b.tanggal, oleh: b.dibuatOleh }; }); } };
  A['crm.blastHenti'] = { izin: 'customer', tulis: true, fn: function (ctx, p) {
    return kunci(function () {
      var b = db().get('BlastWA', p.id); if (!b) throw galat('NOT_FOUND', 'Broadcast tidak ditemukan.');
      db().update('BlastWA', b.id, { status: 'Dihentikan', selesai: waktu() });
      db().all('AntrianNotif').forEach(function (n) { if (n.blastId === b.id && n.status === 'Antri') db().update('AntrianNotif', n.id, { status: 'Batal' }); });
      return { id: b.id };
    });
  } };
  A['crm.cekWA'] = { izin: 'customer', tulis: true, fn: function (ctx) {
    if (!E().rahasiaAda('FONNTE_TOKEN')) throw galat('VALIDATION', 'Token Fonnte belum diisi.');
    return kunci(function () { antre([{ kanal: 'CEKWA', tujuan: '', nama: '', subjek: '', pesan: '', event: 'CEKWA', refId: '', blastId: '' }]); return { pesan: 'Pengecekan nomor WhatsApp dijadwalkan. Hasil muncul di kolom status WA dalam beberapa menit.' }; });
  } };

  /* ======================================================================
   * LAPORAN
   * ==================================================================== */
  A['laporan.data'] = { izin: 'laporan', fn: function (ctx, p) {
    var kini = E().now(), sampai = teks(p.sampai) || tglKe(kini), dari = teks(p.dari) || tglKe(kini - 29 * 864e5);
    if (dari > sampai) { var x = dari; dari = sampai; sampai = x; }
    var seri = seriHarian(dari, sampai), kat = p.kategori && p.kategori.length ? p.kategori : null;
    if (kat) seri.forEach(function (s) { var tot = 0; kat.forEach(function (k) { tot += angka(s.perKategori[k]); }); s.pendapatan = tot; });
    var mingguan = p.mode === 'mingguan', baris = [];
    if (mingguan) {
      var m = {};
      seri.forEach(function (s) {
        var d = new Date(s.tanggal + 'T00:00:00Z'), hari = (d.getUTCDay() + 6) % 7, senin = new Date(d.getTime() - hari * 864e5).toISOString().slice(0, 10);
        var r = m[senin] = m[senin] || { periode: senin, label: 'Minggu ' + senin, transaksi: 0, lunas: 0, itemTerjual: 0, pendapatan: 0, batal: 0 };
        ['transaksi', 'lunas', 'itemTerjual', 'pendapatan', 'batal'].forEach(function (k) { r[k] += s[k]; });
      });
      baris = Object.keys(m).sort().map(function (k) { return m[k]; });
    } else baris = seri.map(function (s) { return { periode: s.tanggal, label: s.tanggal, transaksi: s.transaksi, lunas: s.lunas, itemTerjual: s.itemTerjual, pendapatan: s.pendapatan, batal: s.batal }; });
    var perKat = {}; seri.forEach(function (s) { Object.keys(s.perKategori).forEach(function (k) { if (!kat || kat.indexOf(k) >= 0) perKat[k] = (perKat[k] || 0) + angka(s.perKategori[k]); }); });
    var sum = function (k) { return seri.reduce(function (a, s) { return a + s[k]; }, 0); };
    var lunas = sum('lunas');
    return {
      dari: dari, sampai: sampai, mode: mingguan ? 'mingguan' : 'harian',
      ringkas: { pendapatan: sum('pendapatan'), transaksi: sum('transaksi'), lunas: lunas, rataRata: lunas ? Math.round(sum('pendapatan') / lunas) : 0, itemTerjual: sum('itemTerjual'), batal: sum('batal') },
      baris: baris, perKategori: Object.keys(perKat).map(function (k) { return { nama: k, nilai: perKat[k] }; }).sort(function (a, b) { return b.nilai - a.nilai; }),
      kategori: kategoriAktif().map(function (k) { return k.nama; }),
      rekapTerakhir: (db().all('LaporanPenjualan').map(function (r) { return r.dibuat; }).sort().pop()) || ''
    };
  } };

  /* ======================================================================
   * HAK AKSES (khusus Owner)
   * ==================================================================== */
  function adminRingkas(a) { return { id: a.id, nama: a.nama, email: a.email, peran: a.peran, izin: json(a.izin, []), status: a.status, loginTerakhir: a.loginTerakhir }; }
  A['akses.list'] = { owner: true, fn: function () { return { admin: db().all('PenggunaAdmin').map(adminRingkas), modul: CC.MODUL.filter(function (m) { return !m.owner; }) }; } };
  A['akses.simpan'] = { owner: true, tulis: true, fn: function (ctx, p) {
    wajib(p, ['nama', 'email']);
    if (!emailValid(p.email)) throw galat('VALIDATION', 'Format email tidak valid.', { email: 'Tidak valid.' });
    var sandi = p.sandi ? String(p.sandi) : '';
    if (sandi && (sandi.length < 8 || !/\d/.test(sandi) || !/[A-Za-z]/.test(sandi))) throw galat('VALIDATION', 'Sandi minimal 8 karakter berisi huruf dan angka.', { sandi: 'Terlalu lemah.' });
    var hasil = kunci(function () {
      var id = teks(p.id, 40), email = teks(p.email, 120).toLowerCase(), dup = cariAdminEmail(email);
      if (dup && dup.id !== id) throw galat('VALIDATION', 'Email sudah dipakai admin lain.', { email: 'Sudah dipakai.' });
      var lama = id ? db().get('PenggunaAdmin', id) : null;
      if (lama && lama.peran === 'Owner' && (p.status === 'Nonaktif' || p.peran === 'Admin') && db().all('PenggunaAdmin').filter(function (a) { return a.peran === 'Owner' && a.status === 'Aktif'; }).length < 2) throw galat('VALIDATION', 'Harus ada minimal satu Owner aktif.');
      var data = { nama: teks(p.nama, 80), email: email, peran: p.peran === 'Owner' ? 'Owner' : 'Admin', izin: JSON.stringify((p.izin || []).filter(function (m) { return CC.IZIN_ADMIN.indexOf(m) >= 0; })), status: p.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif', diubah: waktu() };
      if (lama) db().update('PenggunaAdmin', id, data);
      else { if (!sandi) sandi = E().acak(12) + '7'; id = 'ADM-' + E().acak(6).toUpperCase(); data.id = id; data.dibuat = waktu(); data.loginTerakhir = ''; db().insert('PenggunaAdmin', [data]); }
      catat(ctx, lama ? 'akses.ubah' : 'akses.tambah', id, { email: email, peran: data.peran, izin: data.izin, status: data.status });
      return { id: id, baru: !lama };
    });
    if (sandi) E().sandi.simpan(hasil.id, sandi);
    if (p.status === 'Nonaktif' && E().cabutSesi) E().cabutSesi(hasil.id);
    var out = adminRingkas(db().get('PenggunaAdmin', hasil.id)); if (hasil.baru || p.sandi) out.sandiSementara = hasil.baru && !p.sandi ? sandi : undefined; return out;
  } };
  A['akses.izinMassal'] = { owner: true, tulis: true, fn: function (ctx, p) {
    return kunci(function () {
      (p.perubahan || []).forEach(function (x) { var a = db().get('PenggunaAdmin', x.id); if (a && a.peran !== 'Owner') db().update('PenggunaAdmin', a.id, { izin: JSON.stringify((x.izin || []).filter(function (m) { return CC.IZIN_ADMIN.indexOf(m) >= 0; })), diubah: waktu() }); });
      catat(ctx, 'akses.izinMassal', '', { jumlah: (p.perubahan || []).length });
      return db().all('PenggunaAdmin').map(adminRingkas);
    });
  } };
  A['akses.resetSandi'] = { owner: true, tulis: true, fn: function (ctx, p) {
    var a = db().get('PenggunaAdmin', teks(p.id, 40)); if (!a) throw galat('NOT_FOUND', 'Admin tidak ditemukan.');
    var s = E().acak(10) + '7'; E().sandi.simpan(a.id, s); if (E().cabutSesi) E().cabutSesi(a.id);
    kunci(function () { catat(ctx, 'akses.resetSandi', a.id); });
    return { sandiSementara: s, pesan: 'Sampaikan sandi sementara ini langsung ke ' + a.nama + '. Sandi tidak bisa dilihat lagi.' };
  } };

  /* ======================================================================
   * PENGATURAN INTEGRASI (khusus Owner)
   * ==================================================================== */
  CC.RAHASIA_DASHBOARD = ['MIDTRANS_SERVER_KEY', 'XENDIT_SECRET_KEY', 'FONNTE_TOKEN'];
  CC.KONFIG_DASHBOARD = ['GOOGLE_CLIENT_ID'];
  A['integrasi.data'] = { owner: true, fn: function () {
    var r = function (k) { return { ada: E().rahasiaAda(k), samar: E().samarkan(E().prop(k)) }; };
    return {
      toko: { NAMA_TOKO: set('NAMA_TOKO'), TAGLINE: set('TAGLINE'), ALAMAT_TOKO: set('ALAMAT_TOKO'), WA_ADMIN: set('WA_ADMIN'), EMAIL_ADMIN: set('EMAIL_ADMIN'), APP_URL: set('APP_URL'), ONGKIR_FLAT: angka(set('ONGKIR_FLAT')), BATAS_BAYAR_JAM: angka(set('BATAS_BAYAR_JAM'), 24), STOK_MENIPIS: angka(set('STOK_MENIPIS'), 5), ARSIP_HARI: angka(set('ARSIP_HARI'), 7) },
      pg: { aktif: ya(set('PG_AKTIF')), provider: set('PG_PROVIDER') || 'midtrans', mode: set('PG_MODE') || 'sandbox', siap: !!pgAktif(), midtrans: r('MIDTRANS_SERVER_KEY'), xendit: r('XENDIT_SECRET_KEY'), webhook: E().webhookUrl ? E().webhookUrl() : '' },
      wa: { aktif: ya(set('NOTIF_WA_AKTIF')), fonnte: r('FONNTE_TOKEN') },
      email: { aktif: ya(set('NOTIF_EMAIL_AKTIF')), sisaKuota: E().kuotaEmail ? E().kuotaEmail() : null },
      rekening: rekening(),
      notif: { matriks: matriks(), event: Object.keys(CC.NOTIF_EVENTS).map(function (k) { var d = CC.NOTIF_EVENTS[k], t = template(k); return { id: k, label: d.label, untuk: d.untuk, subjek: t.subjek, pesan: t.pesan }; }) },
      google: { clientId: E().prop('GOOGLE_CLIENT_ID') || '' },
      antrean: (function () { var h = { Antri: 0, Gagal: 0, Terkirim: 0 }; db().all('AntrianNotif').forEach(function (n) { if (h[n.status] !== undefined) h[n.status]++; }); return h; })()
    };
  } };
  A['integrasi.simpan'] = { owner: true, tulis: true, fn: function (ctx, p) {
    var v = p.nilai || {}, bag = p.bagian;
    var rahasia = {}; Object.keys(p.rahasia || {}).forEach(function (k) {
      if (CC.RAHASIA_DASHBOARD.indexOf(k) < 0 && CC.KONFIG_DASHBOARD.indexOf(k) < 0) throw galat('VALIDATION', 'Kunci "' + k + '" tidak boleh diubah dari dashboard.');
      var x = String(p.rahasia[k] == null ? '' : p.rahasia[k]).trim(); if (x !== '') rahasia[k] = x;          // kosong = tidak berubah, "__HAPUS__" = hapus (R5)
    });
    if (Object.keys(rahasia).length) E().simpanRahasia(rahasia);
    kunci(function () {
      if (bag === 'toko') {
        var f = {};
        if (v.WA_ADMIN && !hpValid(v.WA_ADMIN)) f.WA_ADMIN = 'Nomor tidak valid.';
        if (v.EMAIL_ADMIN && !emailValid(v.EMAIL_ADMIN)) f.EMAIL_ADMIN = 'Email tidak valid.';
        if (v.APP_URL && !/^https:\/\//.test(v.APP_URL)) f.APP_URL = 'Harus diawali https://';
        if (Object.keys(f).length) throw galat('VALIDATION', 'Periksa pengaturan toko.', f);
        ['NAMA_TOKO', 'TAGLINE', 'ALAMAT_TOKO', 'APP_URL', 'EMAIL_ADMIN'].forEach(function (k) { if (v[k] !== undefined) setTulis(k, teks(v[k], 400)); });
        if (v.WA_ADMIN !== undefined) setTulis('WA_ADMIN', v.WA_ADMIN ? hp08(v.WA_ADMIN) : '');
        ['ONGKIR_FLAT', 'BATAS_BAYAR_JAM', 'STOK_MENIPIS', 'ARSIP_HARI'].forEach(function (k) { if (v[k] !== undefined) setTulis(k, Math.max(0, bulat(v[k]))); });
      }
      if (bag === 'pg') { if (v.aktif !== undefined) setTulis('PG_AKTIF', v.aktif ? 'YA' : 'TIDAK'); if (v.provider) setTulis('PG_PROVIDER', v.provider === 'xendit' ? 'xendit' : 'midtrans'); if (v.mode) setTulis('PG_MODE', v.mode === 'produksi' ? 'produksi' : 'sandbox'); }
      if (bag === 'wa' && v.aktif !== undefined) setTulis('NOTIF_WA_AKTIF', v.aktif ? 'YA' : 'TIDAK');
      if (bag === 'email' && v.aktif !== undefined) setTulis('NOTIF_EMAIL_AKTIF', v.aktif ? 'YA' : 'TIDAK');
      if (bag === 'rekening') setTulis('REKENING', (v.rekening || []).slice(0, 6).map(function (r) { return { bank: teks(r.bank, 30), nomor: teks(r.nomor, 30).replace(/[^\d-]/g, ''), atasNama: teks(r.atasNama, 60) }; }).filter(function (r) { return r.bank && r.nomor; }));
      if (bag === 'notif') {
        if (v.matriks) { var m = {}; Object.keys(CC.NOTIF_EVENTS).forEach(function (k) { var x = v.matriks[k] || {}; m[k] = { wa: !!x.wa, email: !!x.email }; }); setTulis('NOTIF_MATRIKS', m); }
        if (v.template) { var t = {}; Object.keys(v.template).forEach(function (k) { if (CC.NOTIF_EVENTS[k]) t[k] = { subjek: teks(v.template[k].subjek, 150), pesan: teks(v.template[k].pesan, 2000) }; }); setTulis('NOTIF_TEMPLATE', t); }
      }
      catat(ctx, 'integrasi.simpan', bag, { kunciRahasia: Object.keys(rahasia) });
    });
    return A['integrasi.data'].fn(ctx, {});
  } };
  A['integrasi.tes'] = { owner: true, fn: function (ctx, p) {
    if (p.jenis === 'wa') {
      var tuju = hp08(p.tujuan || set('WA_ADMIN')); if (!hpValid(tuju)) throw galat('VALIDATION', 'Isi nomor WhatsApp tujuan tes.', { tujuan: 'Tidak valid.' });
      var r = E().kirimWA(tuju, 'Tes notifikasi dari ' + set('NAMA_TOKO') + '. WhatsApp Gateway terhubung ✅');
      return { ok: !!(r && r.ok), pesan: r && r.ok ? 'Pesan tes terkirim ke ' + tuju + '.' : 'Gagal: ' + ((r && r.pesan) || 'tidak ada respons') };
    }
    if (p.jenis === 'pg') { var s = E().pg.tes(String(p.provider || set('PG_PROVIDER'))); return { ok: !!s.ok, pesan: s.pesan }; }
    throw galat('VALIDATION', 'Jenis tes tidak dikenal.');
  } };

  /* ======================================================================
   * ANTREAN — dipanggil klien setelah ada `nq` (diam-diam). Pengiriman nyata ada di adaptor server.
   * ==================================================================== */
  A['notif.kuras'] = { publik: true, fn: function () { return { diproses: E().kurasAntrean ? E().kurasAntrean() : 0 }; } };
  A['sistem.segarkan'] = { owner: true, fn: function () { if (E().bersihkanCache) E().bersihkanCache(); return { pesan: 'Cache server dibersihkan. Data dibaca ulang dari Google Sheets.' }; } };

  /* ======================================================================
   * PEKERJAAN LATAR (dipanggil adaptor: pemicu menit / jam / harian)
   * ==================================================================== */
  /* CRM: upsert kontak dari pesanan. Dipanggil di DALAM kunci oleh pemroses antrean. */
  CC.crmDariPesanan = function (refId, jenis) {
    var t = trx(refId); if (!t) return 'pesanan hilang';
    var hp = hp08(t.hp), semua = db().all('Customer'), c = null;
    for (var i = 0; i < semua.length; i++) if (hp08(semua[i].hp) === hp) { c = semua[i]; break; }
    var now = waktu();
    if (!c) {
      c = { id: 'CUS-' + E().acak(8).toUpperCase(), nama: t.nama, hp: hp, email: t.email, alamat: t.alamat, totalTransaksi: 0, totalBelanja: 0, pesananPertama: t.tanggal, pesananTerakhir: t.tanggal, tag: '[]', catatan: '', optOut: '', statusWA: '', cekWA: '', dibuat: now, diubah: now };
      db().insert('Customer', [c]); tambahHarian(String(t.tanggal).slice(0, 10), 'customerBaru', 1);
    }
    var patch = { diubah: now, nama: t.nama || c.nama };
    if (t.email) patch.email = t.email; if (t.alamat) patch.alamat = t.alamat;
    if (jenis === 'CRM_PESANAN') { patch.totalTransaksi = angka(c.totalTransaksi) + 1; if (String(t.tanggal) > String(c.pesananTerakhir)) patch.pesananTerakhir = t.tanggal; }
    if (jenis === 'CRM_LUNAS') patch.totalBelanja = angka(c.totalBelanja) + angka(t.total);
    db().update('Customer', c.id, patch);
    if (!t.customerId && db().get('Transaksi', t.id)) db().update('Transaksi', t.id, { customerId: c.id });
    return 'ok';
  };
  function tambahHarian(tgl, kolom, n) {
    var id = 'H-' + tgl, r = db().get('LaporanPenjualan', id);
    if (!r) { var o = { id: id, tanggal: tgl, transaksi: 0, lunas: 0, itemTerjual: 0, pendapatan: 0, batal: 0, customerBaru: 0, perKategori: '{}', perProduk: '{}', dibuat: waktu() }; o[kolom] = n; db().insert('LaporanPenjualan', [o]); }
    else { var p = {}; p[kolom] = angka(r[kolom]) + n; db().update('LaporanPenjualan', id, p); }
  }
  /* Rekap harian ke LaporanPenjualan (dipanggil pemicu per jam, di DALAM kunci) */
  CC.rekapHari = function (tgl) {
    var o = rekapLive(tgl), id = 'H-' + tgl, r = db().get('LaporanPenjualan', id);
    var top = {}; Object.keys(o.perProduk).sort(function (a, b) { return o.perProduk[b] - o.perProduk[a]; }).slice(0, 60).forEach(function (k) { top[k] = o.perProduk[k]; });
    var data = { tanggal: tgl, transaksi: o.transaksi, lunas: o.lunas, itemTerjual: o.itemTerjual, pendapatan: o.pendapatan, batal: o.batal, perKategori: JSON.stringify(o.perKategori), perProduk: JSON.stringify(top), dibuat: waktu() };
    if (r) { if (!o.transaksi && angka(r.transaksi)) return r; db().update('LaporanPenjualan', id, data); }       // jangan timpa rekap lama bila transaksinya sudah diarsipkan
    else { data.id = id; data.customerBaru = 0; db().insert('LaporanPenjualan', [data]); }
    return db().get('LaporanPenjualan', id);
  };
  /* Batalkan pesanan manual yang melewati batas bayar (pemicu per jam, di DALAM kunci) */
  CC.batalkanKedaluwarsa = function () {
    var kini = waktu(), n = 0;
    db().all('Transaksi').forEach(function (t) {
      if (n >= 50 || t.statusPesanan === 'Dibatalkan' || t.statusBayar !== 'Menunggu Pembayaran' || !t.batasBayar || String(t.batasBayar) > kini) return;
      batalkan(t, 'Melewati batas waktu pembayaran', 'sistem', 'Gagal'); n++;
    });
    return n;
  };
})(CC);
