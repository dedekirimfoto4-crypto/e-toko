/* toko.js — etalase publik E-TOKO (Open Access): beranda+panggung 3D, detail, keranjang, checkout, konfirmasi & invoice, cek pesanan.
 * Semua data lewat Q()/T() (gas-scale-turbo2): data publik terakhir disimpan di localStorage, jadi kunjungan kedua langsung tampil. */
(function (W, D) {
  'use strict';
  var $ = U.$, $$ = U.$$, esc = U.esc, rp = U.rp;
  var TK = W.TK = { boot: null, kat: {}, prod: {}, keranjang: U.ambilLokal('etoko_keranjang', []), pesananku: U.ambilLokal('etoko_pesananku', []), pembeli: U.ambilLokal('etoko_pembeli', null) };
  var UTAMA_KAT = ['jasa', 'fashion', 'elektronik', 'digital', 'fnb'];

  /* ================= data publik ================= */
  function terapkanBoot(b) {
    if (!b || TK.boot === b) return;
    TK.boot = b; TK.kat = {}; TK.prod = {};
    b.kategori.forEach(function (k) { TK.kat[k.id] = k; });
    b.produk.forEach(function (p) { TK.prod[p.id] = p; p.kn = (TK.kat[p.k] || {}).nama || ''; });
    W.NAMA_TOKO = b.toko.nama;
    $$('[data-nama-toko]').forEach(function (e) { e.textContent = b.toko.nama; });
    $$('[data-alamat-toko]').forEach(function (e) { e.textContent = b.toko.alamat || ''; });
    $$('[data-wa-toko]').forEach(function (e) { e.href = b.toko.wa ? 'https://wa.me/62' + b.toko.wa.slice(1) : '#/cek'; e.hidden = !b.toko.wa; });
    var tg = $('[data-tagline]'); if (tg && b.toko.tagline) tg.textContent = b.toko.tagline;
    U.simpanLokal('etoko_boot', b);
    perbaruiBadge();
    if (W.Panggung) W.Panggung.isi({ merek: b.toko.nama, item: b.produk.filter(function (p) { return p.st !== 'habis'; }).map(function (p) { return { id: p.id, grup: p.kn, nama: p.n, ket: ringkas(p.d, 72), harga: p.h, satuan: p.sat ? 'per ' + p.sat : '', catatan: p.st === 'menipis' ? 'stok terbatas' : '' }; }) });
  }
  function ringkas(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s; }
  function boot() { return Q('toko.boot', {}).then(function (b) { terapkanBoot(b); return b; }); }

  /* ================= keranjang (localStorage, PRD US-02) ================= */
  function simpanKeranjang() { U.simpanLokal('etoko_keranjang', TK.keranjang); perbaruiBadge(true); }
  function jumlahKeranjang() { return TK.keranjang.reduce(function (a, x) { return a + x.qty; }, 0); }
  function perbaruiBadge(goyang) { var n = jumlahKeranjang(); $$('.jml-keranjang').forEach(function (b) { b.hidden = !n; b.textContent = n > 99 ? '99+' : n; if (goyang) { b.classList.remove('goyang'); void b.offsetWidth; b.classList.add('goyang'); } }); }
  function tambahKeranjang(id, q, diam) {
    var p = TK.prod[id]; if (!p) return false;
    if (p.st === 'habis') { UI.toast('Maaf, stok ' + p.n + ' sedang habis.', 'peringatan'); return false; }
    var ada = TK.keranjang.filter(function (x) { return x.id === id; })[0], baru = (ada ? ada.qty : 0) + q;
    if (p.s !== null && baru > p.s) { baru = p.s; UI.toast('Stok ' + p.n + ' tinggal ' + p.s + '.', 'peringatan'); }
    baru = Math.min(99, baru);
    if (ada) ada.qty = baru; else TK.keranjang.push({ id: id, qty: baru });
    simpanKeranjang(); if (!diam) UI.toast('Ditambahkan ke keranjang: ' + p.n, 'sukses', 2400);
    return true;
  }
  function isiKeranjang() {
    return TK.keranjang.map(function (x) { var p = TK.prod[x.id]; return { id: x.id, qty: x.qty, p: p, masalah: !p ? 'Produk sudah tidak tersedia' : p.st === 'habis' ? 'Stok habis' : (p.s !== null && x.qty > p.s) ? 'Stok tinggal ' + p.s : '' }; });
  }
  function hitung(L) {
    var sub = 0, fisik = false, n = 0;
    L.forEach(function (x) { if (!x.p || x.masalah === 'Stok habis' || x.masalah === 'Produk sudah tidak tersedia') return; sub += x.p.h * x.qty; n += x.qty; if (x.p.t === 'Fisik') fisik = true; });
    var ongkir = fisik ? (TK.boot ? TK.boot.toko.ongkir : 0) : 0;
    return { sub: sub, ongkir: ongkir, total: sub + ongkir, fisik: fisik, n: n };
  }

  /* ================= potongan tampilan ================= */
  function gbr(p, lebar) { return U.gambar(p, lebar, p.kn); }
  function lencanaStok(p) { return p.st === 'habis' ? '<span class="lencana l-batal">Habis</span>' : p.st === 'menipis' ? '<span class="lencana l-menipis">Stok Menipis</span>' : '<span class="lencana l-ada">Tersedia</span>'; }
  function kartuProduk(p) {
    var habis = p.st === 'habis', diskon = p.hc > p.h ? Math.round((1 - p.h / p.hc) * 100) : 0;
    return '<a class="kartu-produk' + (habis ? ' habis' : '') + '" href="#/produk/' + esc(p.id) + '" data-id="' + esc(p.id) + '">' +
      '<div class="foto"><img src="' + esc(gbr(p, 400)) + '" alt="' + esc(p.n) + '" loading="lazy" width="400" height="400"><span class="lencana">' + esc(p.kn) + '</span>' + (diskon ? '<span class="diskon">-' + diskon + '%</span>' : '') + '</div>' +
      '<h3>' + esc(p.n) + '</h3><div><span class="harga">' + rp(p.h) + '</span>' + (diskon ? '<span class="harga-coret">' + rp(p.hc) + '</span>' : '') + '</div>' +
      '<div class="baris-bawah">' + lencanaStok(p) + '</div>' +
      '<button type="button" class="btn kedua kecil penuh" data-tambah="' + esc(p.id) + '"' + (habis ? ' disabled' : '') + '>' + ikon('tambah', 'k') + 'Keranjang</button></a>';
  }
  function kerangkaGrid(n) { var s = ''; for (var i = 0; i < (n || 10); i++) s += '<div class="sk-kartu"><div class="sk" style="aspect-ratio:1"></div><div class="sk" style="height:14px;width:90%"></div><div class="sk" style="height:14px;width:60%"></div><div class="sk" style="height:20px;width:50%"></div><div class="sk" style="height:34px"></div></div>'; return '<section class="katalog wadah"><div class="sk" style="height:28px;width:220px;margin-bottom:18px"></div><div class="grid-produk">' + s + '</div></section>'; }
  function kerangkaHal() { return '<div class="wadah" style="padding:28px 0"><div class="sk" style="height:28px;width:260px;margin-bottom:18px"></div><div class="dua-kolom"><div class="sk" style="height:320px"></div><div class="sk" style="height:240px"></div></div></div>'; }

  /* ================= 1. BERANDA / ETALASE ================= */
  function saring(st) {
    var q = String(st.q || '').trim().toLowerCase(), L = TK.boot.produk.filter(function (p) {
      if (st.kat && p.k !== st.kat) return false;
      if (q && (p.n + ' ' + p.kn + ' ' + p.d).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var urut = st.urut || 'unggulan';
    L.sort(urut === 'murah' ? function (a, b) { return a.h - b.h; } : urut === 'mahal' ? function (a, b) { return b.h - a.h; } : urut === 'laris' ? function (a, b) { return b.j - a.j; } : function (a, b) { return (b.u - a.u) || ((a.st === 'habis') - (b.st === 'habis')) || b.j - a.j; });
    return L;
  }
  function htmlGrid(st) {
    var L = saring(st);
    var info = '<p class="redup kecil">Menampilkan <b style="color:var(--teks)">' + L.length + ' produk</b>' + (st.q ? ' untuk "' + esc(st.q) + '" <button class="btn hantu kecil" data-hapus-cari>' + ikon('x', 'k') + 'Hapus pencarian</button>' : '') + '</p>';
    var urut = '<select class="select" data-urut aria-label="Urutkan"><option value="unggulan">Urutkan: Pilihan</option><option value="laris">Terlaris</option><option value="murah">Harga Terendah</option><option value="mahal">Harga Tertinggi</option></select>';
    return '<div class="alat-katalog">' + info + urut + '</div>' + (L.length ? '<div class="grid-produk">' + L.map(kartuProduk).join('') + '</div>' : UI.kosong(st.q ? 'Produk tidak ditemukan' : 'Produk belum tersedia di kategori ini', st.q ? 'Coba kata kunci lain atau lihat semua kategori.' : 'Lihat kategori lain atau kembali lagi nanti.', '<button class="btn hantu" data-semua>' + ikon('grid', 'k') + 'Lihat semua produk</button>'));
  }
  Router.daftar('', {
    judul: 'Beranda', kerangka: function () { return kerangkaGrid(10); },
    gulirAwal: function (ctx) { return ctx.st.y || 0; },
    render: function (ctx) {
      return boot().then(function (b) {
        if (ctx.basi()) return; var st = ctx.st;
        if (ctx.q.q !== undefined && st.qDari !== ctx.q.q) { st.q = ctx.q.q; st.qDari = ctx.q.q; }
        var chip = function (id, nama, n, ik) { return '<button class="chip' + ((st.kat || '') === id ? ' aktif' : '') + '" data-kat="' + esc(id) + '">' + ikon(ik, 'k') + esc(nama) + '<span class="jml">' + n + '</span></button>'; };
        ctx.el.innerHTML = '<section class="katalog wadah" id="katalog"><div class="katalog-kepala"><div><h2>Katalog Produk</h2><p class="redup">' + esc(b.toko.tagline || '') + '</p></div></div>' +
          '<div class="chips" role="tablist" aria-label="Kategori">' + chip('', 'Semua', b.produk.length, 'grid') + b.kategori.map(function (k) { return chip(k.id, k.nama, k.jumlah, U.ikonKategori(k.nama)); }).join('') + '</div><div data-grid>' + htmlGrid(st) + '</div></section>';
        var sel = $('[data-urut]', ctx.el); if (sel) sel.value = st.urut || 'unggulan';
        $('#q-cari').value = st.q || '';
        ctx.el.addEventListener('click', function (e) {
          var t = e.target.closest('[data-tambah]'); if (t) { e.preventDefault(); e.stopPropagation(); tambahKeranjang(t.dataset.tambah, 1); return; }
          var c = e.target.closest('[data-kat]'); if (c) { st.kat = c.dataset.kat; $$('[data-kat]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === c); }); gambarUlangGrid(ctx); return; }
          if (e.target.closest('[data-semua]')) { st.kat = ''; st.q = ''; $('#q-cari').value = ''; $$('[data-kat]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', !x.dataset.kat); }); gambarUlangGrid(ctx); }
          if (e.target.closest('[data-hapus-cari]')) { st.q = ''; $('#q-cari').value = ''; gambarUlangGrid(ctx); }
        });
        ctx.el.addEventListener('change', function (e) { if (e.target.matches('[data-urut]')) { st.urut = e.target.value; gambarUlangGrid(ctx); } });
        if (st.keKatalog) { st.keKatalog = false; setelahPasang(ctx, function () { keKatalog(); }); }
      });
    }
  });
  function gambarUlangGrid(ctx) { var g = $('[data-grid]', ctx.el); if (g) { g.innerHTML = htmlGrid(ctx.st); var sel = $('[data-urut]', g); if (sel) sel.value = ctx.st.urut || 'unggulan'; } }
  function keKatalog() {
    var k = D.getElementById('katalog');
    if (!k || !Router.kini || Router.kini.id !== '') { (Router.HST[''] = Router.HST[''] || {}).keKatalog = true; Router.ke('#/'); return; }
    k.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  /* pencarian di kepala halaman */
  var cariLangsung = U.debounce(function (v) { var st = Router.HST[''] = Router.HST[''] || {}; st.q = v; if (Router.kini && Router.kini.id === '') { var el = $('#isi .isi-hal') || $('#isi > div'); if (el) gambarUlangGrid({ el: el, st: st }); } }, 220);
  $('#q-cari').addEventListener('input', function (e) { if (Router.kini && Router.kini.id === '') cariLangsung(e.target.value); });
  $('#form-cari').addEventListener('submit', function (e) { e.preventDefault(); var v = $('#q-cari').value.trim(), st = Router.HST[''] = Router.HST[''] || {}; st.q = v; st.kat = ''; st.keKatalog = true; if (Router.kini && Router.kini.id === '') { Router.tampilkan({ diam: true }); } else Router.ke('#/'); $('#q-cari').blur(); });
  D.addEventListener('click', function (e) { var a = e.target.closest('[data-ke-katalog]'); if (a) { e.preventDefault(); keKatalog(); } });
  /* panggung 3D → etalase */
  D.addEventListener('panggung:pilih', function (e) { e.preventDefault(); Router.ke('#/produk/' + e.detail.id); });
  D.addEventListener('panggung:semua', function (e) { e.preventDefault(); var k = TK.boot && TK.boot.kategori.filter(function (x) { return x.nama === e.detail.grup; })[0]; var st = Router.HST[''] = Router.HST[''] || {}; st.kat = k ? k.id : ''; st.q = ''; if (Router.kini.id === '') { Router.tampilkan({ diam: true }); setTimeout(keKatalog, 60); } else { st.keKatalog = true; Router.ke('#/'); } });

  /* ================= 2. DETAIL PRODUK ================= */
  var INFO_TIPE = {
    Digital: ['biru', 'Produk digital', 'Tidak perlu alamat dan tanpa ongkos kirim. Detail akses dikirim admin ke WhatsApp/email Anda setelah pembayaran lunas.'],
    Jasa: ['hijau', 'Produk jasa', 'Tidak perlu alamat pengiriman. Detail pengerjaan dibahas bersama admin lewat WhatsApp setelah pesanan dibuat.'],
    Fisik: ['', 'Dikirim ke alamat Anda', 'Status pesanan dan nomor resi dikabarkan lewat WhatsApp dan email.']
  };
  Router.daftar('produk', {
    judul: function (ctx) { var p = TK.prod[ctx.param[0]]; return p ? p.n : 'Produk'; }, kerangka: kerangkaHal,
    render: function (ctx) {
      return boot().then(function (b) {
        if (ctx.basi()) return;
        var p = TK.prod[ctx.param[0]];
        if (!p) { ctx.el.innerHTML = '<div class="wadah">' + UI.kosong('Produk tidak ditemukan', 'Produk ini mungkin sudah tidak dijual.', '<a class="btn" href="#/">Kembali ke etalase</a>') + '</div>'; return; }
        var foto = p.f.length ? p.f : [''], habis = p.st === 'habis', maks = p.s === null ? 99 : Math.max(1, Math.min(99, p.s)), info = INFO_TIPE[p.t] || INFO_TIPE.Fisik, diskon = p.hc > p.h;
        var serupa = b.produk.filter(function (x) { return x.k === p.k && x.id !== p.id; }).slice(0, 8);
        ctx.el.innerHTML = '<div class="wadah"><nav class="remah" aria-label="Remah roti"><a href="#/">Beranda</a>/<a href="#katalog" data-ke-katalog data-kat-ke="' + esc(p.k) + '">' + esc(p.kn) + '</a>/<b>' + esc(ringkas(p.n, 40)) + '</b></nav>' +
          '<div class="detail"><div><div class="galeri-utama"><img data-utama src="' + esc(foto[0] ? U.foto(foto[0], 900) : gbr(p, 900)) + '" alt="' + esc(p.n) + '"></div>' +
          (foto.length > 1 ? '<div class="galeri-kecil">' + foto.slice(0, 4).map(function (f, i) { return '<button type="button" class="' + (i ? '' : 'aktif') + '" data-foto="' + esc(U.foto(f, 900)) + '" aria-label="Foto ' + (i + 1) + '"><img src="' + esc(U.foto(f, 200)) + '" alt=""></button>'; }).join('') + '</div>' : '') + '</div>' +
          '<div class="detail-info"><span class="lencana ' + U.lKategori(p.kn) + '">' + esc(p.kn) + '</span><h1>' + esc(p.n) + '</h1>' +
          '<div class="detail-harga"><div><span class="harga">' + rp(p.h) + '</span>' + (diskon ? '<span class="harga-coret" style="font-size:15px">' + rp(p.hc) + '</span>' : '') + (p.sat ? '<span class="redup kecil"> / ' + esc(p.sat) + '</span>' : '') + '</div><div class="baris">' + lencanaStok(p) + (p.s !== null && !habis ? '<span class="redup kecil">Sisa ' + p.s + '</span>' : '') + '</div></div>' +
          '<div style="margin-top:20px"><div class="label" style="margin-bottom:8px">Jumlah</div><div class="baris"><div class="stepper" data-stepper><button type="button" data-q="-1" aria-label="Kurangi">' + ikon('kurang') + '</button><input type="number" inputmode="numeric" min="1" max="' + maks + '" value="1" aria-label="Jumlah"><button type="button" data-q="1" aria-label="Tambah">' + ikon('tambah') + '</button></div><span class="redup kecil">' + (p.s === null ? 'Tanpa batas stok' : 'Maks. ' + maks) + '</span></div></div>' +
          '<div class="aksi-beli"><button class="btn besar" data-beli' + (habis ? ' disabled' : '') + '>Beli Sekarang</button><button class="btn kedua besar" data-tambah-detail' + (habis ? ' disabled' : '') + '>' + ikon('keranjang') + 'Tambah ke Keranjang</button></div>' +
          '<div class="kotak-info ' + info[0] + '">' + ikon('info') + '<div><b>' + info[1] + '</b>' + info[2] + '</div></div>' +
          '<div class="kartu isi deskripsi lipat" data-desk><h3 style="margin-bottom:10px">Deskripsi Produk</h3><p>' + esc(p.d || 'Belum ada deskripsi.') + '</p>' + (String(p.d).length > 220 ? '<button class="btn hantu kecil" style="margin-top:8px;padding:0;color:var(--utama)" data-lipat>Baca selengkapnya ' + ikon('bawah', 'k') + '</button>' : '') + '</div></div></div></div>' +
          (serupa.length ? '<section class="serupa wadah"><div class="baris antara" style="margin-bottom:16px"><h2>Produk Serupa</h2><a href="#katalog" data-ke-katalog data-kat-ke="' + esc(p.k) + '">Lihat semua ' + ikon('kanan', 'k') + '</a></div><div class="baris-gulir">' + serupa.map(kartuProduk).join('') + '</div></section>' : '') +
          '<div class="bilah-beli"><div><div class="redup kecil">Harga</div><span class="harga">' + rp(p.h) + '</span></div><button class="btn kedua ikon besar" data-tambah-detail aria-label="Tambah ke keranjang"' + (habis ? ' disabled' : '') + '>' + ikon('keranjang') + '</button><button class="btn besar" data-beli' + (habis ? ' disabled' : '') + '>Beli Sekarang</button></div>';
        var inp = $('[data-stepper] input', ctx.el), qty = function () { return Math.max(1, Math.min(maks, parseInt(inp.value, 10) || 1)); };
        ctx.el.addEventListener('click', function (e) {
          var s = e.target.closest('[data-q]'); if (s) { inp.value = Math.max(1, Math.min(maks, qty() + +s.dataset.q)); return; }
          var f = e.target.closest('[data-foto]'); if (f) { $('[data-utama]', ctx.el).src = f.dataset.foto; $$('[data-foto]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === f); }); return; }
          if (e.target.closest('[data-beli]')) { if (tambahKeranjang(p.id, qty(), true)) Router.ke('#/checkout'); return; }
          if (e.target.closest('[data-tambah-detail]')) { tambahKeranjang(p.id, qty()); return; }
          if (e.target.closest('[data-lipat]')) { $('[data-desk]', ctx.el).classList.remove('lipat'); e.target.closest('[data-lipat]').remove(); return; }
          var t = e.target.closest('[data-tambah]'); if (t) { e.preventDefault(); tambahKeranjang(t.dataset.tambah, 1); return; }
          var k = e.target.closest('[data-kat-ke]'); if (k) { var st = Router.HST[''] = Router.HST[''] || {}; st.kat = k.dataset.katKe; st.q = ''; }
        });
        inp.addEventListener('change', function () { inp.value = qty(); });
      });
    }
  });

  /* ================= 3. KERANJANG ================= */
  Router.daftar('keranjang', {
    judul: 'Keranjang', kerangka: kerangkaHal,
    render: function (ctx) {
      return boot().then(function () {
        if (ctx.basi()) return;
        var L = isiKeranjang(), h = hitung(L);
        if (!L.length) { ctx.el.innerHTML = '<div class="wadah"><div class="hal-judul"><h1>Keranjang Belanja</h1></div>' + UI.kosong('Keranjangmu masih kosong', 'Yuk, lihat produk pilihan kami.', '<a class="btn" href="#katalog" data-ke-katalog>' + ikon('tas', 'k') + 'Mulai Belanja</a>') + '</div>'; return; }
        ctx.el.innerHTML = '<div class="wadah"><div class="hal-judul"><h1>Keranjang Belanja</h1><p>' + h.n + ' barang dari ' + L.length + ' produk</p></div><div class="dua-kolom"><div class="kartu">' +
          L.map(function (x) {
            var p = x.p || { n: 'Produk tidak tersedia', h: 0, kn: '', f: [] }, maks = p.s === null || p.s === undefined ? 99 : Math.max(1, p.s);
            return '<div class="baris-keranjang' + (x.masalah && x.masalah.indexOf('tinggal') < 0 ? ' tidak-ada' : '') + '" data-baris="' + esc(x.id) + '"><a href="#/produk/' + esc(x.id) + '"><img src="' + esc(gbr(p, 160)) + '" alt=""></a><div style="min-width:0"><h3>' + esc(p.n) + '</h3><div class="baris" style="gap:8px;margin:4px 0"><span class="lencana ' + U.lKategori(p.kn) + '">' + esc(p.kn || '-') + '</span><span class="redup kecil">' + rp(p.h) + ' / ' + esc(p.sat || 'item') + '</span></div>' + (x.masalah ? '<span class="kecil" style="color:var(--peringatan);font-weight:600">' + ikon('awas', 'k') + ' ' + esc(x.masalah) + '</span>' : '') + '</div>' +
              '<div class="kanan"><b class="rp">' + rp(p.h * x.qty) + '</b><div class="baris" style="gap:6px"><div class="stepper kecil"><button type="button" data-ubah="-1" aria-label="Kurangi"' + (x.qty <= 1 ? ' disabled' : '') + '>' + ikon('kurang', 'k') + '</button><input type="number" value="' + x.qty + '" min="1" max="' + maks + '" aria-label="Jumlah" readonly><button type="button" data-ubah="1" aria-label="Tambah"' + (x.qty >= maks ? ' disabled' : '') + '>' + ikon('tambah', 'k') + '</button></div><button class="btn hantu ikon kecil" data-buang aria-label="Hapus">' + ikon('hapus', 'k') + '</button></div></div></div>';
          }).join('') + '</div>' +
          '<aside class="kartu isi ringkasan lengket"><h3 style="margin-bottom:12px">Ringkasan Belanja</h3><div class="baris"><span class="redup">Subtotal (' + h.n + ' barang)</span><span class="rp">' + rp(h.sub) + '</span></div>' + (h.fisik ? '<div class="baris"><span class="redup">Ongkos kirim</span><span class="rp">' + (h.ongkir ? rp(h.ongkir) : 'Gratis') + '</span></div>' : '') + '<div class="baris total"><span>Total</span><span class="rp">' + rp(h.total) + '</span></div>' +
          '<a class="btn besar penuh" style="margin-top:16px" href="#/checkout"' + (h.n ? '' : ' aria-disabled="true"') + '>Lanjut ke Checkout ' + ikon('panah', 'k') + '</a><a class="btn hantu penuh" style="margin-top:8px" href="#katalog" data-ke-katalog>Lanjut belanja</a></aside></div></div>';
        ctx.el.addEventListener('click', function (e) {
          var b = e.target.closest('[data-baris]'); if (!b) return; var id = b.dataset.baris, x = TK.keranjang.filter(function (k) { return k.id === id; })[0]; if (!x) return;
          var u = e.target.closest('[data-ubah]'); if (u) { var p = TK.prod[id], maks = !p || p.s === null ? 99 : p.s; x.qty = Math.max(1, Math.min(maks, x.qty + +u.dataset.ubah)); simpanKeranjang(); Router.tampilkan({ diam: true }); }
          if (e.target.closest('[data-buang]')) { TK.keranjang = TK.keranjang.filter(function (k) { return k.id !== id; }); simpanKeranjang(); Router.tampilkan({ diam: true }); }
        });
      });
    }
  });

  /* ================= 4. CHECKOUT ================= */
  Router.daftar('checkout', {
    judul: 'Checkout', kerangka: kerangkaHal,
    render: function (ctx) {
      return boot().then(function (b) {
        if (ctx.basi()) return;
        var L = isiKeranjang().filter(function (x) { return x.p && x.masalah !== 'Stok habis' && x.masalah !== 'Produk sudah tidak tersedia'; }), h = hitung(L), pb = TK.pembeli || {}, st = ctx.st;
        if (!L.length) { ctx.el.innerHTML = '<div class="wadah">' + UI.kosong('Belum ada yang bisa di-checkout', 'Tambahkan produk ke keranjang dulu.', '<a class="btn" href="#katalog" data-ke-katalog>Mulai Belanja</a>') + '</div>'; return; }
        var otomatis = b.toko.otomatis, metode = st.metode || (otomatis ? 'otomatis' : 'manual'); st.metode = metode;
        var rek = b.toko.rekening || [];
        ctx.el.innerHTML = '<div class="wadah"><div class="kartu kartu-langkah"><div class="langkah" data-langkah><div class="l" data-l1><span class="b">1</span><div class="t"><b>1. Data Pembeli</b><br><span class="kecil">Sedang diisi</span></div></div><div class="garis-l" data-g1></div><div class="l" data-l2><span class="b">2</span><div class="t"><b>2. Pembayaran</b><br><span class="kecil">Pilih metode</span></div></div><div class="garis-l"></div><div class="l"><span class="b">3</span><div class="t"><b>3. Selesai</b><br><span class="kecil">Konfirmasi</span></div></div></div></div>' +
          '<form class="dua-kolom" novalidate data-form><div class="kolom" style="gap:20px">' +
          '<section class="kartu"><div class="kartu-kepala"><h3>' + ikon('orang') + 'Data Pembeli</h3><span class="lencana l-tint">Wajib diisi</span></div><div style="padding:20px 20px 4px">' +
          '<div class="medan"><label for="f-nama">Nama Lengkap</label><input class="input" id="f-nama" name="nama" autocomplete="name" required value="' + esc(pb.nama || '') + '" placeholder="Nama sesuai penerima"></div>' +
          '<div class="grid-2"><div class="medan"><label for="f-hp">Nomor WhatsApp</label><div class="gabung"><span class="awalan">+62</span><input class="input" id="f-hp" name="hp" inputmode="tel" autocomplete="tel-national" required value="' + esc(pb.hp ? pb.hp.replace(/^0/, '') : '') + '" placeholder="812xxxxxxx"></div></div>' +
          '<div class="medan"><label for="f-email">Email <span class="opsional">(opsional, untuk invoice)</span></label><input class="input" id="f-email" name="email" type="email" autocomplete="email" value="' + esc(pb.email || '') + '" placeholder="nama@email.com"></div></div>' +
          (h.fisik ? '<div class="medan"><label for="f-alamat">Alamat Pengiriman</label><textarea class="textarea" id="f-alamat" name="alamat" rows="3" autocomplete="street-address" placeholder="Jalan, nomor, RT/RW, kelurahan, kecamatan, kota, kode pos">' + esc(pb.alamat || '') + '</textarea></div>' : '<div class="kotak-info biru" style="margin-bottom:16px">' + ikon('info') + '<div>Pesanan ini tidak berisi produk fisik, jadi tidak perlu alamat pengiriman.</div></div>') +
          '<div class="medan"><label for="f-catatan">Catatan <span class="opsional">(opsional)</span></label><input class="input" id="f-catatan" name="catatan" maxlength="300" placeholder="Contoh: warna cadangan, titip di pos satpam"></div>' +
          '<label class="baris kecil" style="margin:-4px 0 16px;gap:8px;cursor:pointer"><input type="checkbox" class="centang" name="ingat"' + (TK.pembeli !== null || !U.ambilLokal('etoko_pembeli_tolak') ? ' checked' : '') + '> Ingat data saya di perangkat ini</label>' +
          '<div class="jebakan" aria-hidden="true"><label>Situs web <input name="web" tabindex="-1" autocomplete="off"></label></div></div></section>' +
          '<section class="kartu"><div class="kartu-kepala"><h3>' + ikon('dompet') + 'Metode Pembayaran</h3><span class="kecil" style="color:var(--sukses-tombol);font-weight:600">' + ikon('perisai', 'k') + ' Transaksi aman</span></div><div style="padding:20px" class="metode">' +
          (otomatis ? '' : '<div class="kotak-info biru">' + ikon('info') + '<div>Pembayaran otomatis sedang tidak tersedia. Silakan transfer manual dan unggah bukti pembayaran.</div></div>') +
          (otomatis ? '<label class="opsi-metode' + (metode === 'otomatis' ? ' dipilih' : '') + '"><div class="kepala-opsi"><input type="radio" name="metode" value="otomatis"' + (metode === 'otomatis' ? ' checked' : '') + '><h4>Bayar Otomatis</h4><span class="lencana l-ada ml-auto">' + ikon('petir', 'k') + 'Terverifikasi otomatis</span></div><div class="isi-opsi">Pembayaran langsung dikonfirmasi sistem tanpa perlu unggah bukti transfer.<div class="logo-bayar"><span>QRIS</span><span>Virtual Account</span><span>E-Wallet</span><span>Kartu</span></div></div></label>' : '') +
          '<label class="opsi-metode' + (metode === 'manual' ? ' dipilih' : '') + '"><div class="kepala-opsi"><input type="radio" name="metode" value="manual"' + (metode === 'manual' ? ' checked' : '') + '><h4>Transfer Manual</h4><span class="redup kecil ml-auto">Verifikasi oleh admin</span></div><div class="isi-opsi">Transfer ke rekening toko, lalu unggah bukti pembayaran (sekarang atau nanti dari halaman pesanan).' +
          '<div data-manual' + (metode === 'manual' ? '' : ' hidden') + '>' + (rek.length ? rek.map(kartuRekening).join('') : '<div class="kotak-info kuning" style="margin-top:10px">' + ikon('awas') + '<div>Rekening toko belum diatur. Admin akan menghubungi Anda.</div></div>') +
          '<label class="unggah" style="margin-top:12px" data-zona>' + ikon('unggah', 'b') + '<div><b>Unggah bukti transfer</b> <span class="kecil">(opsional sekarang)</span><br><span class="kecil">JPG, PNG, atau PDF. Seret ke sini atau ketuk untuk memilih.</span></div><input type="file" accept="image/*,application/pdf" data-bukti></label><div data-pratinjau></div></div></div></label>' +
          '</div></section></div>' +
          '<aside class="kartu isi ringkasan lengket"><h3 style="margin-bottom:8px">Ringkasan Pesanan</h3>' + L.map(function (x) { return '<div class="item-ringkas"><img src="' + esc(gbr(x.p, 120)) + '" alt=""><div style="min-width:0"><b>' + esc(x.p.n) + '</b><span class="redup kecil">' + x.qty + ' × ' + rp(x.p.h) + '</span></div><span class="rp">' + rp(x.p.h * x.qty) + '</span></div>'; }).join('') +
          '<div style="margin-top:10px"><div class="baris"><span class="redup">Subtotal (' + h.n + ' barang)</span><span class="rp">' + rp(h.sub) + '</span></div>' + (h.fisik ? '<div class="baris"><span class="redup">Ongkos kirim</span><span class="rp">' + (h.ongkir ? rp(h.ongkir) : 'Gratis') + '</span></div>' : '') + '<div class="baris total"><span>Total</span><span class="rp">' + rp(h.total) + '</span></div></div>' +
          '<button type="submit" class="btn besar penuh" style="margin-top:16px" data-kirim>Buat Pesanan ' + ikon('panah', 'k') + '</button><p class="redup kecil baris atas" style="margin-top:12px;gap:8px">' + ikon('obrolan', 'k') + 'Notifikasi pesanan akan dikirim ke WhatsApp & email Anda.</p></aside></form></div>';
        var form = $('[data-form]', ctx.el), bukti = st.bukti || null;
        if (bukti) tampilBukti();
        function langkah() { var ok = form.nama.value.trim().length > 1 && U.hpValid(form.hp.value) && (!h.fisik || (form.alamat && form.alamat.value.trim().length > 7)); $('[data-l1]', ctx.el).className = 'l ' + (ok ? 'selesai' : 'kini'); $('[data-l1] .b', ctx.el).innerHTML = ok ? ikon('centang', 'k') : '1'; $('[data-l1] .kecil', ctx.el).textContent = ok ? 'Selesai' : 'Sedang diisi'; $('[data-g1]', ctx.el).classList.toggle('penuh', ok); $('[data-l2]', ctx.el).className = 'l ' + (ok ? 'kini' : ''); }
        langkah(); form.addEventListener('input', langkah);
        form.addEventListener('change', function (e) {
          if (e.target.name === 'metode') { st.metode = e.target.value; $$('.opsi-metode', form).forEach(function (o) { o.classList.toggle('dipilih', o.contains(e.target)); }); $('[data-manual]', form).hidden = st.metode !== 'manual'; }
          if (e.target.matches('[data-bukti]')) pilihBukti(e.target.files[0]);
        });
        var zona = $('[data-zona]', form);
        ['dragover', 'dragenter'].forEach(function (ev) { zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.add('seret'); }); });
        ['dragleave', 'drop'].forEach(function (ev) { zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.remove('seret'); if (ev === 'drop' && e.dataTransfer.files[0]) pilihBukti(e.dataTransfer.files[0]); }); });
        function pilihBukti(f) { Berkas.baca(f).then(function (b) { bukti = st.bukti = b; tampilBukti(); }, UI.galat); }
        function tampilBukti() { $('[data-pratinjau]', form).innerHTML = '<div class="pratinjau-bukti">' + (bukti.pratinjau ? '<img src="' + bukti.pratinjau + '" alt="Pratinjau bukti">' : ikon('unduh', 'b')) + '<div class="dorong"><b class="kecil">' + esc(bukti.nama) + '</b><div class="redup kecil">Siap dikirim bersama pesanan</div></div><button type="button" class="btn hantu kecil" data-ganti>Ganti</button></div>'; zona.hidden = true; }
        form.addEventListener('click', function (e) { if (e.target.closest('[data-ganti]')) { e.preventDefault(); bukti = st.bukti = null; $('[data-pratinjau]', form).innerHTML = ''; zona.hidden = false; $('[data-bukti]', form).value = ''; $('[data-bukti]', form).click(); } });
        form.addEventListener('submit', function (e) {
          e.preventDefault(); var tombol = $('[data-kirim]', form);
          var data = { nama: form.nama.value.trim(), hp: U.hp(form.hp.value), email: form.email.value.trim(), alamat: form.alamat ? form.alamat.value.trim() : '', catatan: form.catatan.value.trim(), metode: st.metode, item: L.map(function (x) { return { id: x.id, qty: x.qty }; }), web: form.web.value };
          var f = {}; if (data.nama.length < 2) f.nama = 'Isi nama lengkap.'; if (!U.hpValid(data.hp)) f.hp = 'Nomor WhatsApp tidak valid (contoh 812xxxxxxx).'; if (data.email && !U.emailValid(data.email)) f.email = 'Format email tidak valid.'; if (h.fisik && data.alamat.length < 8) f.alamat = 'Isi alamat lengkap.';
          if (Object.keys(f).length) { UI.tandaiGalat(form, { fields: f }); return; }
          UI.tandaiGalat(form, null);
          if (st.metode === 'manual' && bukti) data.bukti = { nama: bukti.nama, tipe: bukti.tipe, data: bukti.data };
          if (form.ingat.checked) { TK.pembeli = { nama: data.nama, hp: data.hp, email: data.email, alamat: data.alamat || (TK.pembeli || {}).alamat || '' }; U.simpanLokal('etoko_pembeli', TK.pembeli); } else { TK.pembeli = null; try { localStorage.removeItem('etoko_pembeli'); } catch (x) { } U.simpanLokal('etoko_pembeli_tolak', 1); }
          UI.tombolMuat(tombol, true);
          T('pesanan.buat', data).then(function (r) {
            TK.pesananku = [{ id: r.id, kode: r.kode, t: Date.now(), total: r.total }].concat(TK.pesananku.filter(function (x) { return x.id !== r.id; })).slice(0, 20); U.simpanLokal('etoko_pesananku', TK.pesananku);
            TK.keranjang = []; simpanKeranjang(); st.bukti = null;
            var lihat = Object.assign({}, r.pesanan, { rekening: r.rekening, toko: { nama: b.toko.nama, alamat: b.toko.alamat, wa: b.toko.wa } }); Data.isi('pesanan.lihat', { id: r.id, kode: r.kode }, lihat);
            if (r.pesan) UI.toast(r.pesan, 'peringatan', 6000);
            if (r.pgUrl && r.pgUrl.indexOf('http') === 0) { UI.buka({ judul: 'Mengarahkan ke pembayaran…', isi: '<div class="kosong">' + ikon('dompet', 'b') + '<p>Anda akan diarahkan ke halaman pembayaran aman. Jika tidak berpindah, <a href="' + esc(r.pgUrl) + '">ketuk di sini</a>.</p></div>' }); setTimeout(function () { location.href = r.pgUrl; }, 700); return; }
            if (r.pgUrl) { location.href = r.pgUrl; return; }
            Router.ke('#/pesanan/' + r.id + '?k=' + r.kode + '&baru=1');
          }, function (er) {
            UI.tombolMuat(tombol, false);
            if (er.code === 'STOK') { Q('toko.boot', {}, { paksa: true }).then(terapkanBoot); }
            if (!UI.tandaiGalat(form, er)) UI.galat(er);
          });
        });
      });
    }
  });
  function kartuRekening(r) { return '<div class="rekening"><span class="bank">' + esc(String(r.bank).slice(0, 4).toUpperCase()) + '</span><div class="dorong"><div class="redup kecil">' + esc(r.bank) + ' · a.n. ' + esc(r.atasNama) + '</div><div class="nomor">' + esc(r.nomor) + '</div></div><button type="button" class="btn kedua kecil" data-salin="' + esc(r.nomor) + '">' + ikon('salin', 'k') + 'Salin</button></div>'; }
  D.addEventListener('click', function (e) { var s = e.target.closest('[data-salin]'); if (s) { e.preventDefault(); U.salin(s.dataset.salin, 'Disalin: ' + s.dataset.salin); } });

  /* ================= 5. KONFIRMASI & INVOICE ================= */
  function kodeUntuk(id) { var x = TK.pesananku.filter(function (p) { return p.id === id; })[0]; return x ? x.kode : ''; }
  var LANGKAH_STATUS = ['Pesanan dibuat', 'Pembayaran diterima', 'Pesanan diproses', 'Pesanan selesai'];
  Router.daftar('pesanan', {
    judul: function (ctx) { return 'Pesanan ' + ctx.param[0]; }, kerangka: function () { return '<div class="konfirmasi"><div class="sk" style="height:64px;width:64px;border-radius:50%;margin:0 auto 16px"></div><div class="sk" style="height:28px;width:60%;margin:0 auto 24px"></div><div class="sk" style="height:360px"></div></div>'; },
    render: function (ctx) {
      var id = ctx.param[0], kode = ctx.q.k || kodeUntuk(id);
      if (!kode) { ctx.el.innerHTML = '<div class="wadah">' + UI.kosong('Butuh kode akses', 'Buka tautan pesanan dari WhatsApp atau email Anda, atau cari lewat nomor WhatsApp.', '<a class="btn" href="#/cek">Cek Pesanan</a>') + '</div>'; return; }
      if (ctx.q.k && !kodeUntuk(id)) { TK.pesananku = [{ id: id, kode: kode, t: Date.now() }].concat(TK.pesananku).slice(0, 20); U.simpanLokal('etoko_pesananku', TK.pesananku); }
      return Q('pesanan.lihat', { id: id, kode: kode }, { ttl: 15000 }).then(function (o) {
        if (ctx.basi()) return;
        var lunas = o.statusBayar === 'Lunas', batal = o.statusPesanan === 'Dibatalkan', tunggu = o.statusBayar === 'Menunggu Pembayaran' && !batal, verif = o.statusBayar === 'Menunggu Verifikasi';
        var judul = batal ? 'Pesanan Dibatalkan' : lunas ? (o.statusPesanan === 'Selesai' ? 'Pesanan Selesai' : 'Pembayaran Diterima') : ctx.q.baru ? 'Pesanan Berhasil Dibuat' : 'Status Pesanan Anda';
        var ik = batal ? ['gagal', '#FEE2E2', '#DC2626'] : lunas ? ['sukses', '#10B981', '#fff'] : ['jam', '#EEF2FF', '#4F46E5'];
        var riw = o.riwayat || [], selesaiS = {}; riw.forEach(function (r) { LANGKAH_STATUS.forEach(function (s) { if (r.s.indexOf(s) === 0) selesaiS[s] = r.t; }); });
        var lini = batal ? riw.map(function (r) { return '<li>' + esc(r.s) + '<small>' + U.tgl(r.t) + '</small></li>'; }).join('') : LANGKAH_STATUS.map(function (s) { return '<li class="' + (selesaiS[s] ? '' : 'nanti') + '">' + s + (selesaiS[s] ? '<small>' + U.tgl(selesaiS[s]) + '</small>' : '') + '</li>'; }).join('');
        var item = (o.item || []).map(function (i) { return '<tr><td><b style="font-weight:600">' + esc(i.nama) + '</b><br><span class="redup kecil">' + esc(i.kategori || '') + '</span></td><td class="ka">' + i.qty + '</td><td class="ka rp">' + rp(i.harga) + '</td><td class="ka rp">' + rp(i.harga * i.qty) + '</td></tr>'; }).join('');
        var simulasi = (ctx.q.simulasi || W.MODE_DEMO) && o.metode === 'Otomatis' && tunggu;
        ctx.el.innerHTML = '<div class="konfirmasi"><div class="kepala-sukses"><div class="ikon-bulat" style="background:' + ik[1] + ';color:' + ik[2] + '">' + ikon(ik[0], 'b') + '</div><h1>' + judul + '</h1><span class="id-pesanan">' + esc(o.id) + '<button class="btn hantu ikon kecil" data-salin="' + esc(o.id) + '" aria-label="Salin nomor pesanan">' + ikon('salin', 'k') + '</button></span><div class="baris" style="gap:8px"><span class="lencana ' + U.lStatus(o.statusBayar) + '">' + esc(o.statusBayar) + '</span><span class="lencana ' + U.lStatus(o.statusPesanan) + '">' + esc(o.statusPesanan) + '</span></div></div>' +
          (tunggu && o.metode === 'Otomatis' && o.pgUrl ? '<div class="kartu isi" style="margin-bottom:16px"><div class="baris atas">' + ikon('dompet', 'b') + '<div class="dorong"><h3>Selesaikan pembayaran</h3><p class="redup kecil">Total ' + rp(o.total) + '. Batas bayar ' + U.tgl(o.batasBayar) + ' WIB.</p></div></div><div class="aksi-tumpuk' + (simulasi ? ' dua' : '') + '"><a class="btn aksen besar" href="' + esc(o.pgUrl) + '"' + (o.pgUrl.indexOf('http') === 0 ? '' : ' data-simulasi') + '>Lanjutkan Pembayaran ' + ikon('panah', 'k') + '</a>' + (simulasi ? '<button class="btn kedua besar" data-bayar-sim>' + ikon('petir', 'k') + 'Simulasikan bayar berhasil</button>' : '') + '</div></div>' : '') +
          (tunggu && o.metode === 'Manual' ? '<div class="kartu isi" style="margin-bottom:16px"><h3>Transfer ' + rp(o.total) + '</h3><p class="redup kecil">Sebelum ' + U.tgl(o.batasBayar) + ' WIB ke salah satu rekening berikut, lalu unggah bukti transfer.</p>' + (o.rekening || []).map(kartuRekening).join('') + '<label class="unggah" style="margin-top:14px" data-zona>' + ikon('unggah', 'b') + '<div><b>Unggah bukti transfer</b><br><span class="kecil">JPG, PNG, atau PDF</span></div><input type="file" accept="image/*,application/pdf" data-bukti></label><div data-pratinjau></div></div>' : '') +
          (verif ? '<div class="kotak-info" style="margin-bottom:16px">' + ikon('jam') + '<div><b>Bukti transfer sedang diperiksa</b>Admin akan memverifikasi pembayaran Anda. Kabar terbaru dikirim lewat WhatsApp' + (o.email ? ' dan email' : '') + '.</div></div>' : '') +
          '<div class="kartu struk"><div class="struk-kepala"><div><span class="logo">' + esc(o.toko && o.toko.nama || 'E-TOKO') + '</span><div class="redup kecil">' + esc(o.toko && o.toko.alamat || '') + '</div></div><div style="text-align:right"><b>' + (lunas ? 'INVOICE' : 'RINGKASAN PESANAN') + '</b><div class="redup kecil">' + esc(lunas ? o.invoiceNo : o.id) + '</div><div class="redup kecil">' + U.tgl(o.tanggal) + '</div></div></div>' +
          '<div class="struk-info"><div><small>Pembeli</small><b>' + esc(o.nama) + '</b><br>' + esc(o.hp) + (o.email ? '<br>' + esc(o.email) : '') + (o.alamat ? '<br><span class="redup">' + esc(o.alamat) + '</span>' : '') + '</div><div><small>Pembayaran</small>' + (o.metode === 'Otomatis' ? 'Pembayaran otomatis' : 'Transfer manual') + (o.dibayar ? '<br><span class="redup kecil">Dibayar ' + U.tgl(o.dibayar) + '</span>' : '') + (o.resi ? '<br><small style="margin-top:8px">No. resi</small><b class="mono">' + esc(o.resi) + '</b>' : '') + '</div></div>' +
          '<div class="tabel-bungkus"><table><thead><tr><th>Produk</th><th class="ka">Qty</th><th class="ka">Harga</th><th class="ka">Subtotal</th></tr></thead><tbody>' + item + '<tr><td colspan="3" class="ka redup">Subtotal</td><td class="ka rp">' + rp(o.subtotal) + '</td></tr><tr><td colspan="3" class="ka redup">Ongkos kirim</td><td class="ka rp">' + rp(o.ongkir) + '</td></tr><tr class="total"><td colspan="3" class="ka">TOTAL</td><td class="ka rp">' + rp(o.total) + '</td></tr></tbody></table></div></div>' +
          '<div class="kartu isi" style="margin-top:16px"><h3 style="margin-bottom:14px">Riwayat Status</h3><ul class="lini">' + lini + '</ul></div>' +
          '<div class="aksi-tumpuk dua"><button class="btn besar" data-unduh' + (lunas ? '' : ' disabled title="Invoice tersedia setelah pembayaran lunas"') + '>' + ikon('unduh', 'k') + 'Unduh Invoice (PDF)</button><button class="btn kedua besar" data-cek>' + ikon('segar', 'k') + 'Cek Status Pesanan</button></div><a class="btn hantu penuh" style="margin-top:8px" href="#/">Kembali Belanja</a>' +
          '<div class="strip-info">' + ikon('wa', 'k') + ikon('surat', 'k') + (lunas ? 'Invoice dikirim ke WhatsApp' + (o.email ? ' dan email' : '') + ' Anda.' : 'Kabar pesanan dikirim ke WhatsApp' + (o.email ? ' dan email' : '') + ' Anda.') + '</div></div>';
        /* gateway: cek status sekali saat halaman dibuka (pull, bukan percaya redirect) */
        if (tunggu && o.metode === 'Otomatis' && !ctx.diam && !simulasi) T('pesanan.cekBayar', { id: id, kode: kode }, { diam: true }).then(function (r) { if (r.statusBayar !== o.statusBayar && !ctx.basi()) Router.muatUlang(); }).catch(function () { });
        var zona = $('[data-zona]', ctx.el);
        if (zona) {
          var inp = $('[data-bukti]', zona);
          ['dragover', 'dragenter'].forEach(function (ev) { zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.add('seret'); }); });
          ['dragleave', 'drop'].forEach(function (ev) { zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.remove('seret'); if (ev === 'drop' && e.dataTransfer.files[0]) kirimBukti(e.dataTransfer.files[0]); }); });
          inp.addEventListener('change', function () { if (inp.files[0]) kirimBukti(inp.files[0]); });
        }
        function kirimBukti(f) {
          Berkas.baca(f).then(function (b) {
            $('[data-pratinjau]', ctx.el).innerHTML = '<div class="pratinjau-bukti">' + (b.pratinjau ? '<img src="' + b.pratinjau + '" alt="">' : ikon('unduh', 'b')) + '<div class="dorong"><b class="kecil">' + esc(b.nama) + '</b><div class="progres" style="margin-top:6px"><i style="width:70%"></i></div></div></div>'; zona.hidden = true;
            return T('pesanan.unggahBukti', { id: id, kode: kode, bukti: { nama: b.nama, tipe: b.tipe, data: b.data } }, { sesudah: [['pesanan.lihat', { id: id, kode: kode }]] }).then(function () { UI.toast('Bukti transfer terkirim. Admin akan segera memeriksa.', 'sukses'); Router.muatUlang(); });
          }).catch(function (er) { zona.hidden = false; $('[data-pratinjau]', ctx.el).innerHTML = ''; UI.galat(er); });
        }
        ctx.el.addEventListener('click', function (e) {
          if (e.target.closest('[data-unduh]')) { if (o.invoiceUrl) W.open(o.invoiceUrl, '_blank', 'noopener'); else W.print(); }
          if (e.target.closest('[data-cek]')) { var b = e.target.closest('[data-cek]'); UI.tombolMuat(b, true); var p = o.metode === 'Otomatis' && tunggu ? T('pesanan.cekBayar', { id: id, kode: kode }) : Promise.resolve(); p.then(function () { return Q('pesanan.lihat', { id: id, kode: kode }, { paksa: true }); }).then(function () { UI.toast('Status diperbarui.', 'info', 1800); Router.muatUlang(); }, function (er) { UI.tombolMuat(b, false); UI.galat(er); }); }
          if (e.target.closest('[data-simulasi]')) { e.preventDefault(); UI.toast('Mode demo: gunakan tombol "Simulasikan bayar berhasil".', 'info'); }
          if (e.target.closest('[data-bayar-sim]')) { if (W.Demo) W.Demo.bayar(id); T('pesanan.cekBayar', { id: id, kode: kode }).then(function () { UI.toast('Pembayaran (simulasi) berhasil.', 'sukses'); Router.muatUlang(); }, UI.galat); }
        });
      }, function (er) { if (er.code === 'NOT_FOUND') { ctx.el.innerHTML = '<div class="wadah">' + UI.kosong('Pesanan tidak ditemukan', 'Kode akses tidak cocok. Gunakan tautan dari WhatsApp/email, atau cari lewat nomor WhatsApp.', '<a class="btn" href="#/cek">Cek Pesanan</a>') + '</div>'; return; } throw er; });
    }
  });

  /* ================= 6. RIWAYAT / CEK PESANAN (PRD US-04) ================= */
  Router.daftar('cek', {
    judul: 'Cek Pesanan',
    render: function (ctx) {
      var st = ctx.st, milik = TK.pesananku.slice(0, 6);
      ctx.el.innerHTML = '<div class="wadah" style="max-width:760px"><form class="kartu cek-kartu" data-form novalidate><div class="ikon-bulat" style="background:var(--utama-tint);color:var(--utama);margin-bottom:12px">' + ikon('struk') + '</div><h2>Cek Pesanan Anda</h2><p class="redup" style="margin:4px 0 16px">Masukkan nomor WhatsApp atau email yang digunakan saat checkout.</p><div class="medan"><label for="f-kontak" class="sr">Nomor WhatsApp atau email</label><div class="cari">' + ikon('telepon') + '<input class="input" id="f-kontak" name="kontak" inputmode="email" autocomplete="tel" placeholder="0812xxxxxxx atau nama@email.com" value="' + esc(st.kontak || (TK.pembeli && TK.pembeli.hp) || '') + '"></div></div><button class="btn penuh besar" data-cari>Cari Pesanan</button><p class="redup kecil" style="margin-top:12px">Demi privasi, nama dan kontak ditampilkan tersamar.</p></form>' +
        '<div data-hasil>' + (st.hasil ? htmlHasil(st.hasil) : '') + '</div>' +
        (milik.length ? '<section style="margin:8px 0 48px"><h3 style="margin-bottom:12px">Pesanan di perangkat ini</h3>' + milik.map(function (p) { return '<a class="kartu kartu-pesanan baris antara" style="color:inherit" href="#/pesanan/' + esc(p.id) + '?k=' + esc(p.kode) + '"><div><b class="mono">' + esc(p.id) + '</b><div class="redup kecil">' + new Date(p.t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) + (p.total ? ' · ' + rp(p.total) : '') + '</div></div>' + ikon('kanan') + '</a>'; }).join('') + '</section>' : '') + '</div>';
      var form = $('[data-form]', ctx.el);
      form.addEventListener('submit', function (e) {
        e.preventDefault(); var k = form.kontak.value.trim(), b = $('[data-cari]', form);
        if (!U.hpValid(k) && !U.emailValid(k)) { UI.tandaiGalat(form, { fields: { kontak: 'Masukkan nomor WhatsApp (08…) atau email yang valid.' } }); return; }
        UI.tandaiGalat(form, null); UI.tombolMuat(b, true); st.kontak = k;
        $('[data-hasil]', ctx.el).innerHTML = '<div class="sk" style="height:96px;margin-bottom:12px"></div><div class="sk" style="height:96px"></div>';
        API.panggil('pesanan.cari', { kontak: k }).then(function (L) { st.hasil = L; $('[data-hasil]', ctx.el).innerHTML = htmlHasil(L); }, function (er) { $('[data-hasil]', ctx.el).innerHTML = ''; UI.galat(er); }).then(function () { UI.tombolMuat(b, false); });
      });
      ctx.el.addEventListener('click', function (e) {
        var k = e.target.closest('[data-buka]'); if (k && !e.target.closest('button,a')) { var d = k.querySelector('[data-rinci]'); d.hidden = !d.hidden; return; }
        var u = e.target.closest('[data-ulang]'); if (u) { UI.tombolMuat(u, true); T('pesanan.kirimUlang', { id: u.dataset.ulang, kontak: st.kontak }).then(function (r) { UI.toast(r.pesan, 'sukses', 5000); }, UI.galat).then(function () { UI.tombolMuat(u, false); }); }
      });
    }
  });
  function htmlHasil(L) {
    if (!L.length) return UI.kosong('Belum ada pesanan dengan nomor atau email ini', 'Periksa kembali kontak yang dipakai saat checkout.', '<a class="btn hantu" href="#katalog" data-ke-katalog>Mulai Belanja</a>');
    return '<h3 style="margin:8px 0 12px">' + L.length + ' pesanan ditemukan</h3>' + L.map(function (o) {
      var foto = o.item.slice(0, 3).map(function (i) { return '<img src="' + esc(i.foto ? U.foto(i.foto, 120) : U.ilustrasi(i.nama, '')) + '" alt="">'; }).join('') + (o.item.length > 3 ? '<span>+' + (o.item.length - 3) + '</span>' : ''), kode = kodeUntuk(o.id);
      return '<div class="kartu kartu-pesanan" data-buka><div class="baris antara bungkus" style="gap:10px"><div><b class="mono">' + esc(o.id) + '</b><div class="redup kecil">' + U.tgl(o.tanggal) + ' · ' + o.jumlahItem + ' barang · ' + esc(o.nama) + '</div></div><div class="baris" style="gap:6px"><span class="lencana ' + U.lStatus(o.statusBayar) + '">' + esc(o.statusBayar) + '</span><span class="lencana ' + U.lStatus(o.statusPesanan) + '">' + esc(o.statusPesanan) + '</span></div></div>' +
        '<div class="baris antara" style="margin-top:12px"><div class="tumpuk-foto">' + foto + '</div><b class="rp">' + rp(o.total) + '</b></div>' +
        '<div data-rinci hidden style="margin-top:14px;padding-top:14px;border-top:1px solid var(--garis)"><ul class="lini">' + o.riwayat.map(function (r) { return '<li>' + esc(r.s) + '<small>' + U.tgl(r.t) + '</small></li>'; }).join('') + '</ul><p class="kecil redup" style="margin-bottom:10px">' + o.item.map(function (i) { return esc(i.qty + '× ' + i.nama); }).join(', ') + '</p><div class="baris bungkus" style="gap:8px">' + (kode ? '<a class="btn kecil" href="#/pesanan/' + esc(o.id) + '?k=' + esc(kode) + '">Buka detail</a>' : '') + '<button class="btn kedua kecil" data-ulang="' + esc(o.id) + '">' + ikon('wa', 'k') + 'Kirim tautan ke kontak saya</button></div></div></div>';
    }).join('');
  }

  /* ================= router, navigasi bawah, mulai ================= */
  var ruteLalu = '';
  addEventListener('hashchange', function () { if (ruteLalu === '') (Router.HST[''] = Router.HST[''] || {}).y = scrollY; }, true);
  Router.cadangan = '';
  Router.sebelum = function (id) {
    var pg = D.getElementById('panggung'), tampil = id === '', berubah = pg.hidden === tampil;
    pg.hidden = !tampil;
    if (!tampil) D.body.classList.remove('pg-di-panggung');
    if (berubah && tampil && W.Panggung) setTimeout(function () { var m = W.Panggung.data().M; if (m) m.ukur(); if (TK.boot) W.Panggung.isi(W.Panggung.data() && { merek: TK.boot.toko.nama, item: TK.boot.produk.filter(function (p) { return p.st !== 'habis'; }).map(function (p) { return { id: p.id, grup: p.kn, nama: p.n, ket: ringkas(p.d, 72), harga: p.h, satuan: p.sat ? 'per ' + p.sat : '', catatan: p.st === 'menipis' ? 'stok terbatas' : '' }; }) }); dispatchEvent(new Event('scroll')); }, 30);
    D.body.classList.toggle('ada-bilah', id === 'produk'); D.body.classList.toggle('di-beranda', tampil);
    $$('.nav-bawah a').forEach(function (a) { a.classList.toggle('aktif', a.dataset.nav === id); });
    ruteLalu = id;
  };
  Inti.siap().then(function () {
    var lama = U.ambilLokal('etoko_boot', null);
    if (lama && lama.produk) { Data.c[Data.kunci('toko.boot', {})] = { d: lama, t: 0, h: U.hash(lama) }; terapkanBoot(lama); }
    perbaruiBadge();
    $$('[data-tahun]').forEach(function (e) { e.textContent = new Date().getFullYear(); });
    API.hangatkan('toko');
    Router.mulai();
    PWA.daftar();
  });
})(window, document);
