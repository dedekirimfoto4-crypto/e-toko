/* admin-pesanan.js — Manajemen Pesanan & E-Kasir (US-05): status baru → diproses → selesai, verifikasi bukti, notifikasi otomatis. */
(function (W, D) {
  'use strict';
  var $ = U.$, $$ = U.$$, esc = U.esc, rp = U.rp, A = W.ADM;
  var STATUS = ['Semua', 'Baru', 'Diproses', 'Selesai', 'Dibatalkan'], ALUR = { Baru: ['Diproses', 'Selesai', 'Dibatalkan'], Diproses: ['Selesai', 'Dibatalkan', 'Baru'], Selesai: ['Diproses'], Dibatalkan: [] };
  function kueri(st) { return { status: st.status || 'Semua', bayar: st.bayar || 'Semua', q: st.q || '', dari: st.dari || '', sampai: st.sampai || '', hal: +st.hal || 1, arsip: !!st.arsip }; }

  Router.daftar('pesanan', {
    judul: 'Manajemen Pesanan & E-Kasir',
    muat: function (q) { return [['pesanan.list', kueri(q)]]; },
    kerangka: function () { return '<div class="tab-status">' + [1, 2, 3, 4, 5].map(function () { return '<div class="sk" style="height:38px;width:110px;border-radius:99px"></div>'; }).join('') + '</div><div class="kartu">' + [1, 2, 3, 4, 5, 6].map(function () { return '<div style="padding:14px 16px"><div class="sk" style="height:40px"></div></div>'; }).join('') + '</div>'; },
    render: function (ctx) {
      var st = ctx.st, k = kueri(st);
      return Q('pesanan.list', k, { ttl: 15000 }).then(function (d) {
        if (ctx.basi()) return;
        ctx.el.innerHTML = '<div class="hal-kepala"><div><h2>Daftar Pesanan</h2><p>Pantau pesanan masuk, verifikasi bukti transfer, dan perbarui status. Customer otomatis menerima notifikasi.</p></div></div>' +
          '<div class="tab-status">' + STATUS.map(function (s) { return '<button class="chip' + (k.status === s ? ' aktif' : '') + '" data-status="' + s + '">' + s + (d.hitung[s] ? '<span class="jml">' + d.hitung[s] + '</span>' : '') + '</button>'; }).join('') + '</div>' +
          '<div class="pil-baru" data-pil-baru hidden><button class="btn kecil" data-muat-baru>' + ikon('segar', 'k') + '<span></span></button></div>' +
          '<section class="kartu"><div class="alat"><div class="cari">' + ikon('cari') + '<input class="input" type="search" data-q placeholder="Cari ID pesanan, nama customer, atau no. HP…" value="' + esc(k.q) + '"></div>' +
          '<select class="select" data-bayar aria-label="Status pembayaran">' + ['Semua', 'Menunggu Pembayaran', 'Menunggu Verifikasi', 'Lunas', 'Gagal'].map(function (s) { return '<option value="' + s + '"' + (k.bayar === s ? ' selected' : '') + '>' + (s === 'Semua' ? 'Semua pembayaran' : s) + '</option>'; }).join('') + '</select>' +
          '<input class="input" type="date" data-dari value="' + esc(k.dari) + '" aria-label="Dari tanggal" style="width:auto"><span class="redup">–</span><input class="input" type="date" data-sampai value="' + esc(k.sampai) + '" aria-label="Sampai tanggal" style="width:auto">' +
          '<label class="baris kecil" style="gap:6px;cursor:pointer" title="Cari juga di pesanan lama yang sudah diarsipkan (perlu kata kunci)"><input type="checkbox" class="centang" data-arsip' + (k.arsip ? ' checked' : '') + '> Termasuk arsip</label></div>' +
          (d.rows.length ? '<div class="tabel-bungkus"><table class="tabel responsif"><thead><tr><th>ID Pesanan</th><th>Tanggal</th><th>Customer</th><th>Item</th><th class="ka">Total</th><th>Pembayaran</th><th>Status</th></tr></thead><tbody>' +
            d.rows.map(function (t) { return '<tr class="klik" data-buka-pesanan="' + esc(t.id) + '"><td class="utama-sel"><b class="mono" style="color:var(--utama)">' + esc(t.id) + '</b>' + (t.arsip ? ' <span class="lencana">arsip</span>' : '') + '</td><td data-label="Tanggal">' + U.tgl(t.tanggal) + '</td><td data-label="Customer">' + esc(t.nama) + '<span class="sub">' + esc(t.hp) + '</span></td><td data-label="Item">' + t.jumlahItem + ' item<span class="sub">' + esc(t.item1.length > 28 ? t.item1.slice(0, 28) + '…' : t.item1) + '</span></td><td data-label="Total" class="ka rp"><b>' + rp(t.total) + '</b><span class="sub">' + (t.metode === 'Otomatis' ? 'Otomatis' : 'Transfer') + '</span></td><td data-label="Pembayaran">' + A.lencana(t.statusBayar) + '</td><td data-label="Status">' + A.lencana(t.statusPesanan) + '</td></tr>'; }).join('') + '</tbody></table></div>' + UI.halNav(d.total, d.hal, d.per)
            : UI.kosong('Tidak ada pesanan', k.q || k.status !== 'Semua' || k.bayar !== 'Semua' ? 'Coba ubah filter atau kata kunci.' : 'Pesanan dari etalase akan muncul di sini.')) + '</section>';
        var ganti = function (patch) { Object.keys(patch).forEach(function (x) { st[x] = patch[x]; }); if (!('hal' in patch)) st.hal = 1; Router.tampilkan({ diam: true }); };
        var cari = U.debounce(function (v) { ganti({ q: v }); }, 350);
        ctx.el.oninput = function (e) { if (e.target.matches('[data-q]')) cari(e.target.value); };
        ctx.el.onchange = function (e) { if (e.target.matches('[data-bayar]')) ganti({ bayar: e.target.value }); if (e.target.matches('[data-dari]')) ganti({ dari: e.target.value }); if (e.target.matches('[data-sampai]')) ganti({ sampai: e.target.value }); if (e.target.matches('[data-arsip]')) ganti({ arsip: e.target.checked }); };
        ctx.el.onclick = function (e) {
          var s = e.target.closest('[data-status]'); if (s) return ganti({ status: s.dataset.status });
          var h = e.target.closest('[data-hal]'); if (h && !h.disabled) return ganti({ hal: +h.dataset.hal });
          if (e.target.closest('[data-muat-baru]')) { $('[data-pil-baru]', ctx.el).hidden = true; Q('pesanan.list', k, { paksa: true }).then(function () { Router.muatUlang(); }); return; }
          var r = e.target.closest('[data-buka-pesanan]'); if (r) A.bukaPesanan(r.dataset.bukaPesanan);
        };
      });
    }
  });
  /* polling menemukan pesanan baru → tombol "x pesanan baru" di atas tabel */
  A.pesananBaru = function (n) { var p = $('[data-pil-baru]'); if (!p || Router.kini.id !== 'pesanan') return; p.hidden = false; $('span', p).textContent = n + ' pesanan baru — muat ulang'; };

  /* ---------- laci detail pesanan ---------- */
  A.bukaPesanan = function (id) {
    var m = UI.buka({ laci: true, judulHtml: '<h3 class="mono">' + esc(id) + '</h3>', isi: '<div class="sk" style="height:90px;margin-bottom:14px"></div><div class="sk" style="height:200px;margin-bottom:14px"></div><div class="sk" style="height:160px"></div>', kaki: '<span class="redup kecil">Memuat…</span>' });
    function sesudah() { var L = [['pesanan.detail', { id: id }]]; if (Router.kini.id === 'pesanan') L.push(['pesanan.list', kueri(Router.HST.pesanan || {})]); if (Router.kini.id === 'dashboard') L.push(['dash.data', { hari: (Router.HST.dashboard || {}).hari || 7 }]); return L; }
    function selesai(pesan) { UI.toast(pesan, 'sukses'); isi(); if (Router.kini.id !== 'pesanan' && Router.kini.id !== 'dashboard') return; Router.muatUlang(); }
    function isi() {
      Q('pesanan.detail', { id: id }).then(function (o) {
        var bisa = ALUR[o.statusPesanan] || [], fisik = (o.item || []).some(function (i) { return i.tipe === 'Fisik'; }), tahap = ['Baru', 'Diproses', 'Selesai'], posisi = tahap.indexOf(o.statusPesanan);
        $('.modal-kepala div', m.el).innerHTML = '<div class="baris bungkus" style="gap:8px"><h3 class="mono">' + esc(o.id) + '</h3>' + A.lencana(o.statusPesanan) + A.lencana(o.statusBayar) + '</div><span class="redup kecil">Dibuat ' + U.tgl(o.tanggal) + ' WIB' + (o.diubahOleh ? ' · diubah oleh ' + esc(o.diubahOleh) : '') + '</span>';
        var wa = '62' + String(o.hp).replace(/^0/, '');
        m.isi.innerHTML = (o.statusPesanan === 'Dibatalkan' ? '<div class="kotak-info kuning">' + ikon('awas') + '<div><b>Pesanan dibatalkan</b>' + esc(((o.riwayat || []).filter(function (r) { return /dibatalkan/i.test(r.s); }).pop() || {}).s || '') + '</div></div>' :
          '<div class="langkah-mini">' + tahap.map(function (s, i) { return (i ? '<span class="g' + (i <= posisi ? ' on' : '') + '"></span>' : '') + '<span class="l' + (i <= posisi ? ' on' : '') + '"><span class="b">' + (i < posisi ? ikon('centang', 'k') : i + 1) + '</span>' + s + '</span>'; }).join('') + '</div>') +
          '<div class="kartu-cust"><span class="avatar" style="background:var(--utama-tint);color:var(--utama)">' + esc(U.inisial(o.nama)) + '</span><div class="dorong" style="min-width:0"><b>' + esc(o.nama) + '</b><div class="redup kecil">' + esc(o.hp) + (o.email ? ' · ' + esc(o.email) : '') + '</div>' + (o.alamat ? '<div class="redup kecil">' + esc(o.alamat) + '</div>' : '') + '</div><a class="btn aksen kecil" href="https://wa.me/' + esc(wa) + '" target="_blank" rel="noopener">' + ikon('wa', 'k') + 'WhatsApp</a></div>' +
          '<div class="blok"><h4>Rincian Produk (' + o.jumlahItem + ' item)</h4><div class="kartu">' + o.item.map(function (i) { return '<div class="item-ringkas" style="padding:10px 14px"><img src="' + esc(i.foto ? U.foto(i.foto, 120) : U.ilustrasi(i.nama, i.kategori)) + '" alt=""><div style="min-width:0"><b>' + esc(i.nama) + '</b><span class="redup kecil">' + esc(i.kategori) + ' · ' + i.qty + ' × ' + rp(i.harga) + '</span></div><span class="rp">' + rp(i.harga * i.qty) + '</span></div>'; }).join('') +
          '<div style="padding:12px 14px"><div class="baris antara kecil"><span class="redup">Subtotal</span><span class="rp">' + rp(o.subtotal) + '</span></div><div class="baris antara kecil"><span class="redup">Ongkos kirim</span><span class="rp">' + rp(o.ongkir) + '</span></div><div class="baris antara" style="margin-top:6px"><b>Total Pembayaran</b><b class="rp" style="font-size:18px">' + rp(o.total) + '</b></div></div></div>' + (o.catatan ? '<p class="kecil" style="margin-top:8px"><b>Catatan customer:</b> ' + esc(o.catatan) + '</p>' : '') + '</div>' +
          '<div class="blok"><h4>Pembayaran · ' + (o.metode === 'Otomatis' ? 'Payment Gateway' : 'Transfer Manual') + '</h4><div class="kartu isi" style="padding:14px">' +
          (o.metode === 'Otomatis' ? '<p class="kecil">Gateway: <b>' + esc(o.pgProvider || '-') + '</b> · Ref: <span class="mono">' + esc(o.pgRef || '-') + '</span></p>' + (o.statusBayar !== 'Lunas' && o.statusPesanan !== 'Dibatalkan' ? '<p class="redup kecil" style="margin-top:6px">Status diperbarui otomatis dari gateway.</p>' : '') : '') +
          (o.adaBukti ? '<div data-bukti><button class="btn kedua penuh" data-lihat-bukti>' + ikon('gambar', 'k') + 'Lihat bukti transfer</button></div>' : (o.metode === 'Manual' && o.statusBayar !== 'Lunas' ? '<p class="redup kecil">Customer belum mengunggah bukti transfer.</p>' : '')) +
          (o.statusBayar !== 'Lunas' && o.statusPesanan !== 'Dibatalkan' && o.metode === 'Manual' ? '<div class="grid-2" style="margin-top:12px"><button class="btn aksen" data-verif="1">' + ikon('sukses', 'k') + (o.adaBukti ? 'Verifikasi Pembayaran' : 'Tandai Lunas') + '</button>' + (o.statusBayar === 'Menunggu Verifikasi' ? '<button class="btn garis-bahaya" data-verif="0">' + ikon('gagal', 'k') + 'Tolak</button>' : '') + '</div>' : '') +
          (o.statusBayar === 'Lunas' ? '<div class="baris antara" style="margin-top:8px"><span class="kecil">Lunas ' + U.tgl(o.dibayar) + ' · <b>' + esc(o.invoiceNo || '') + '</b></span>' + (o.invoiceUrl ? '<a class="btn tint kecil" href="' + esc(o.invoiceUrl) + '" target="_blank" rel="noopener">' + ikon('unduh', 'k') + 'Invoice PDF</a>' : '<span class="redup kecil">' + (W.MODE_DEMO ? 'PDF dibuat setelah backend dipasang' : 'PDF sedang dibuat…') + '</span>') + '</div>' : '') +
          '</div></div>' +
          '<div class="blok"><h4>Tautan untuk customer</h4><div class="salin-kotak"><span class="dorong">' + esc(o.linkCustomer) + '</span><button class="btn hantu ikon kecil" data-salin="' + esc(o.linkCustomer) + '" aria-label="Salin">' + ikon('salin', 'k') + '</button></div></div>' +
          '<div class="blok"><h4>Riwayat</h4><ul class="lini-adm">' + (o.riwayat || []).slice().reverse().map(function (r) { return '<li><span class="ik">' + ikon(/bayar|Pembayaran|Lunas/i.test(r.s) ? 'dompet' : /batal/i.test(r.s) ? 'gagal' : 'jam', 'k') + '</span><div>' + esc(r.s) + '<small>' + U.tgl(r.t) + (r.o ? ' · ' + esc(r.o) : '') + '</small></div></li>'; }).join('') + '</ul></div>';
        m.kaki.innerHTML = bisa.length ? '<div style="flex:1;display:grid;gap:8px"><div class="baris" style="gap:8px"><select class="select" data-ke aria-label="Ubah status">' + bisa.map(function (s) { return '<option value="' + s + '">Ubah status: ' + s + '</option>'; }).join('') + '</select><button class="btn" data-simpan-status>Simpan</button></div>' + (fisik ? '<input class="input" data-resi placeholder="No. resi pengiriman (opsional)" value="' + esc(o.resi || '') + '">' : '') + '<input class="input" data-catatan placeholder="Catatan untuk customer (opsional)"><span class="redup kecil baris" style="gap:6px">' + ikon('wa', 'k') + ikon('surat', 'k') + 'Customer akan menerima notifikasi WhatsApp & email.</span></div>' : '<span class="redup kecil">Pesanan ini sudah final.</span>';
        m.el.onclick = function (e) {
          if (e.target.closest('[data-lihat-bukti]')) { var w = $('[data-bukti]', m.el); w.innerHTML = '<div class="sk" style="height:240px"></div>'; API.panggil('pesanan.bukti', { id: o.id }).then(function (r) { w.innerHTML = /^data:application\/pdf/.test(r.data) ? '<a class="btn kedua penuh" href="' + r.data + '" download="bukti-' + esc(o.id) + '.pdf">' + ikon('unduh', 'k') + 'Unduh bukti (PDF)</a>' : '<img class="bukti-gambar" src="' + r.data + '" alt="Bukti transfer" data-zoom>'; }, function (er) { w.innerHTML = ''; UI.galat(er); }); return; }
          var z = e.target.closest('[data-zoom]'); if (z) { UI.buka({ judul: 'Bukti transfer ' + o.id, lebar: true, isi: '<img src="' + z.src + '" alt="" style="width:100%">' }); return; }
          var v = e.target.closest('[data-verif]'); if (v) {
            if (v.dataset.verif === '1') return UI.konfirmasi({ judul: 'Konfirmasi pembayaran ' + o.id + '?', pesan: 'Pesanan ditandai <b>Lunas</b> sebesar <b>' + rp(o.total) + '</b>. Invoice PDF dibuat otomatis dan dikirim ke customer.', ya: 'Ya, Lunas' }).then(function (ok) { if (!ok) return; UI.tombolMuat(v, true); T('pesanan.verifikasi', { id: o.id, terima: true }, { sesudah: sesudah() }).then(function () { selesai('Pembayaran ' + o.id + ' terverifikasi.'); }, function (er) { UI.tombolMuat(v, false); UI.galat(er); }); });
            return UI.konfirmasi({ judul: 'Tolak bukti transfer?', pesan: 'Customer diminta mengunggah ulang bukti transfer.', alasan: 'Alasan penolakan (dikirim ke customer)', contoh: 'Nominal tidak sesuai / bukti tidak terbaca', bahaya: true, ya: 'Tolak' }).then(function (r) { if (!r) return; UI.tombolMuat(v, true); T('pesanan.verifikasi', { id: o.id, terima: false, alasan: r.alasan }, { sesudah: sesudah() }).then(function () { selesai('Bukti ditolak, customer diminta unggah ulang.'); }, function (er) { UI.tombolMuat(v, false); UI.galat(er); }); });
          }
        };
        var tb = $('[data-simpan-status]', m.el); if (tb) tb.onclick = function () {
          var ke = $('[data-ke]', m.el).value, cat = ($('[data-catatan]', m.el) || {}).value || '', resi = $('[data-resi]', m.el) ? $('[data-resi]', m.el).value : undefined, kirim = function (alasan) { UI.tombolMuat(tb, true); T('pesanan.ubahStatus', { id: o.id, status: ke, catatan: alasan || cat, resi: resi }, { sesudah: sesudah() }).then(function () { selesai('Status ' + o.id + ' → ' + ke + '.'); }, function (er) { UI.tombolMuat(tb, false); UI.galat(er); }); };
          if (ke === 'Dibatalkan') return UI.konfirmasi({ judul: 'Batalkan pesanan ' + o.id + '?', pesan: o.statusBayar === 'Lunas' ? 'Pesanan ini <b>sudah lunas</b>. Proses pengembalian dana dilakukan manual di luar aplikasi.' : 'Stok produk dikembalikan otomatis.', alasan: 'Alasan pembatalan (dikirim ke customer)', bahaya: true, ya: 'Batalkan pesanan' }).then(function (r) { if (r) kirim(r.alasan); });
          kirim();
        };
      }, function (er) { m.isi.innerHTML = UI.galatHalaman(er); });
    }
    isi();
  };
})(window, document);
