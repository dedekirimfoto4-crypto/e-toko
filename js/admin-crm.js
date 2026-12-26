/* admin-crm.js — Manajemen Customer / CRM (US-07) + Broadcast WhatsApp ber-batch (gas-notifikasi-wa-crm). */
(function (W, D) {
  'use strict';
  var $ = U.$, $$ = U.$$, esc = U.esc, rp = U.rp, A = W.ADM;
  function kueri(st) { return { q: st.q || '', tag: st.tag || '', urut: st.urut || 'terakhir', dari: st.dari || '', hal: +st.hal || 1 }; }
  function lencanaWA(s) { return s === 'Terdaftar' ? '<span class="lencana l-ada">' + ikon('wa', 'k') + 'WA aktif</span>' : s === 'Tidak Terdaftar' ? '<span class="lencana l-batal">Bukan WA</span>' : '<span class="lencana">Belum dicek</span>'; }

  Router.daftar('customer', {
    judul: 'Manajemen Customer (CRM)',
    muat: function (q) { return (q.tab || 'daftar') === 'daftar' ? [['customer.list', kueri(q)]] : [['crm.blastList', {}]]; },
    kerangka: function () { return '<div class="kartu">' + [1, 2, 3, 4, 5, 6].map(function () { return '<div style="padding:14px 16px;display:flex;gap:12px"><div class="sk" style="width:40px;height:40px;border-radius:50%"></div><div class="sk" style="height:40px;flex:1"></div></div>'; }).join('') + '</div>'; },
    render: function (ctx) {
      var st = ctx.st; st.tab = st.tab || 'daftar';
      var kepala = '<div class="hal-kepala"><div><h2>Customer</h2><p>Data pelanggan terkumpul otomatis dari setiap pesanan. Tag, catatan, dan opt-out tidak tertimpa sinkronisasi.</p></div></div><div class="tab-garis" style="margin-bottom:16px"><button class="' + (st.tab === 'daftar' ? 'aktif' : '') + '" data-tab="daftar">Daftar Customer</button><button class="' + (st.tab === 'blast' ? 'aktif' : '') + '" data-tab="blast">Broadcast WhatsApp</button></div>';
      ctx.el.onclick = function (e) { var t = e.target.closest('[data-tab]'); if (t) { st.tab = t.dataset.tab; Router.tampilkan({ diam: true }); } };
      if (st.tab === 'blast') return halBlast(ctx, kepala);
      var k = kueri(st);
      return Q('customer.list', k).then(function (d) {
        if (ctx.basi()) return;
        ctx.el.innerHTML = kepala + '<section class="kartu"><div class="alat"><div class="cari">' + ikon('cari') + '<input class="input" type="search" data-q placeholder="Cari nama, no. HP, atau email…" value="' + esc(k.q) + '"></div>' +
          '<select class="select" data-tag aria-label="Tag"><option value="">Semua tag</option>' + d.tags.map(function (t) { return '<option' + (t === k.tag ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>' +
          '<select class="select" data-urut aria-label="Urutkan"><option value="terakhir"' + (k.urut === 'terakhir' ? ' selected' : '') + '>Pesanan terbaru</option><option value="belanja"' + (k.urut === 'belanja' ? ' selected' : '') + '>Total belanja terbesar</option><option value="nama"' + (k.urut === 'nama' ? ' selected' : '') + '>Nama A–Z</option></select>' +
          '<label class="baris kecil" style="gap:6px">Aktif sejak <input class="input" type="date" data-dari value="' + esc(k.dari) + '" style="width:auto"></label><button class="btn kedua kecil" data-cek-wa title="Validasi nomor lewat Fonnte (maks. 50 per menit)">' + ikon('wa', 'k') + 'Cek nomor WA</button></div>' +
          (d.rows.length ? '<div class="tabel-bungkus"><table class="tabel responsif"><thead><tr><th>Customer</th><th>Kontak</th><th class="ka">Transaksi</th><th class="ka">Total Belanja</th><th>Pesanan Terakhir</th><th>Status WA</th></tr></thead><tbody>' +
            d.rows.map(function (c) { return '<tr class="klik" data-cust="' + esc(c.id) + '"><td class="utama-sel"><div class="baris" style="gap:10px"><span class="avatar" style="background:var(--utama-tint);color:var(--utama)">' + esc(U.inisial(c.nama)) + '</span><div><b style="font-weight:600">' + esc(c.nama) + '</b>' + c.tag.map(function (t) { return ' <span class="lencana l-tint">' + esc(t) + '</span>'; }).join('') + (c.optOut ? ' <span class="lencana l-batal">opt-out</span>' : '') + '</div></div></td><td data-label="Kontak">' + esc(c.hp) + '<span class="sub">' + esc(c.email || '-') + '</span></td><td data-label="Transaksi" class="ka angka">' + c.totalTransaksi + '</td><td data-label="Total belanja" class="ka rp"><b>' + rp(c.totalBelanja) + '</b></td><td data-label="Terakhir">' + U.relatif(c.pesananTerakhir) + '</td><td data-label="Status WA">' + lencanaWA(c.statusWA) + '</td></tr>'; }).join('') + '</tbody></table></div>' + UI.halNav(d.total, d.hal, d.per)
            : UI.kosong(k.q || k.tag || k.dari ? 'Tidak ada customer yang cocok' : 'Belum ada data customer', k.q || k.tag || k.dari ? 'Ubah kata kunci atau filter.' : 'Customer tercatat otomatis setelah pesanan pertama masuk.')) + '</section>';
        var ganti = function (p) { Object.keys(p).forEach(function (x) { st[x] = p[x]; }); if (!('hal' in p)) st.hal = 1; Router.tampilkan({ diam: true }); };
        var cari = U.debounce(function (v) { ganti({ q: v }); }, 300);
        ctx.el.oninput = function (e) { if (e.target.matches('[data-q]')) cari(e.target.value); };
        ctx.el.onchange = function (e) { if (e.target.matches('[data-tag]')) ganti({ tag: e.target.value }); if (e.target.matches('[data-urut]')) ganti({ urut: e.target.value }); if (e.target.matches('[data-dari]')) ganti({ dari: e.target.value }); };
        ctx.el.onclick = function (e) {
          var t = e.target.closest('[data-tab]'); if (t) { st.tab = t.dataset.tab; Router.tampilkan({ diam: true }); return; }
          var h = e.target.closest('[data-hal]'); if (h && !h.disabled) return ganti({ hal: +h.dataset.hal });
          var w = e.target.closest('[data-cek-wa]'); if (w) { UI.tombolMuat(w, true); T('crm.cekWA', {}).then(function (r) { UI.toast(r.pesan, 'info', 5000); }, UI.galat).then(function () { UI.tombolMuat(w, false); }); return; }
          var c = e.target.closest('[data-cust]'); if (c) bukaCustomer(c.dataset.cust);
        };
      });
    }
  });

  function bukaCustomer(id) {
    var m = UI.buka({ laci: true, judul: 'Detail Customer', isi: '<div class="sk" style="height:80px;margin-bottom:14px"></div><div class="sk" style="height:140px;margin-bottom:14px"></div><div class="sk" style="height:220px"></div>' });
    function isi() {
      Q('customer.detail', { id: id }).then(function (c) {
        var tags = c.tag.slice(), wa = '62' + String(c.hp).replace(/^0/, '');
        m.isi.innerHTML = '<div class="baris" style="gap:14px"><span class="avatar" style="width:56px;height:56px;font-size:18px;background:var(--utama-tint);color:var(--utama)">' + esc(U.inisial(c.nama)) + '</span><div class="dorong"><h3>' + esc(c.nama) + '</h3><div class="baris bungkus" style="gap:6px;margin-top:6px"><span class="lencana">' + ikon('telepon', 'k') + esc(c.hp) + '</span>' + (c.email ? '<span class="lencana">' + ikon('surat', 'k') + esc(c.email) + '</span>' : '') + lencanaWA(c.statusWA) + '</div></div><a class="btn aksen kecil" href="https://wa.me/' + esc(wa) + '" target="_blank" rel="noopener">' + ikon('wa', 'k') + 'Chat</a></div>' +
          (c.alamat ? '<p class="redup kecil" style="margin-top:10px">' + ikon('rumah', 'k') + ' ' + esc(c.alamat) + '</p>' : '') +
          '<div class="stat-mini"><div><small>Total transaksi</small><b>' + c.totalTransaksi + '</b></div><div><small>Total belanja (lunas)</small><b>' + rp(c.totalBelanja) + '</b></div><div><small>Rata-rata per pesanan</small><b>' + rp(c.rataRata) + '</b></div><div><small>Pelanggan sejak</small><b>' + U.tgl(c.pesananPertama, false) + '</b></div></div>' +
          '<div class="blok"><h4>Tag & catatan</h4><div class="tag-ubah" data-tags></div><div class="baris" style="gap:8px;margin-top:8px"><input class="input" data-tag-baru placeholder="Tambah tag, mis. Reseller" maxlength="24"><button class="btn kedua" data-tag-tambah>Tambah</button></div><div class="medan" style="margin-top:12px"><textarea class="textarea" data-catatan rows="3" placeholder="Catatan internal tentang customer ini">' + esc(c.catatan || '') + '</textarea></div><div class="baris-saklar"><div><b>Opt-out broadcast</b><div class="redup kecil">Tidak menerima pesan promosi (notifikasi pesanan tetap terkirim)</div></div><label class="saklar"><input type="checkbox" data-optout' + (c.optOut ? ' checked' : '') + '><span></span></label></div><button class="btn penuh" data-simpan-cust style="margin-top:8px">Simpan perubahan</button></div>' +
          '<div class="blok"><h4>Catat interaksi</h4><div class="baris" style="gap:8px"><select class="select" data-kanal style="width:130px"><option>Telepon</option><option>WhatsApp</option><option>Kunjungan</option><option>Email</option><option>Catatan</option></select><input class="input" data-ringkas placeholder="Ringkasan, mis. tanya restok ukuran L"><button class="btn kedua" data-catat>Catat</button></div></div>' +
          '<div class="blok"><h4>Riwayat pesanan</h4>' + (c.pesanan.length ? '<div class="kartu"><table class="tabel"><tbody>' + c.pesanan.map(function (p) { return '<tr class="klik" data-buka-pesanan="' + esc(p.id) + '"><td><b class="mono kecil">' + esc(p.id) + '</b><span class="sub">' + U.tgl(p.tanggal) + '</span></td><td class="ka rp">' + rp(p.total) + '</td><td>' + A.lencana(p.statusPesanan) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="redup kecil">Belum ada pesanan.</p>') + '</div>' +
          '<div class="blok"><h4>Linimasa interaksi</h4><ul class="lini-adm">' + (c.lini.length ? c.lini.map(function (l) { return '<li><span class="ik ' + l.jenis + '">' + ikon(l.jenis === 'wa' ? 'wa' : l.jenis === 'email' ? 'surat' : l.jenis === 'catatan' ? 'ubah' : 'pesanan', 'k') + '</span><div>' + esc(l.teks) + '<small>' + U.tgl(l.t) + (l.oleh ? ' · ' + esc(l.oleh) : '') + '</small></div></li>'; }).join('') : '<li class="redup">Belum ada interaksi.</li>') + '</ul></div>';
        function gambarTag() { $('[data-tags]', m.el).innerHTML = tags.length ? tags.map(function (t, i) { return '<span class="lencana l-tint">' + esc(t) + '<button type="button" data-hapus-tag="' + i + '" aria-label="Hapus tag">' + ikon('x', 'k') + '</button></span>'; }).join('') : '<span class="redup kecil">Belum ada tag.</span>'; }
        gambarTag();
        m.el.onclick = function (e) {
          var h = e.target.closest('[data-hapus-tag]'); if (h) { tags.splice(+h.dataset.hapusTag, 1); gambarTag(); return; }
          if (e.target.closest('[data-tag-tambah]')) { var v = $('[data-tag-baru]', m.el).value.trim(); if (v && tags.indexOf(v) < 0) { tags.push(v); gambarTag(); } $('[data-tag-baru]', m.el).value = ''; return; }
          var s = e.target.closest('[data-simpan-cust]'); if (s) { UI.tombolMuat(s, true); T('customer.simpan', { id: c.id, tag: tags, catatan: $('[data-catatan]', m.el).value, optOut: $('[data-optout]', m.el).checked }, { sesudah: [['customer.detail', { id: c.id }], ['customer.list', kueri(Router.HST.customer || {})]] }).then(function () { UI.toast('Data customer disimpan.', 'sukses'); Router.muatUlang(); isi(); }, function (er) { UI.tombolMuat(s, false); UI.galat(er); }); return; }
          var ct = e.target.closest('[data-catat]'); if (ct) { var r = $('[data-ringkas]', m.el).value.trim(); if (!r) return; UI.tombolMuat(ct, true); T('customer.interaksi', { customerId: c.id, kanal: $('[data-kanal]', m.el).value, ringkasan: r }, { sesudah: [['customer.detail', { id: c.id }]] }).then(function () { UI.toast('Interaksi dicatat.', 'sukses'); isi(); }, function (er) { UI.tombolMuat(ct, false); UI.galat(er); }); return; }
          var p = e.target.closest('[data-buka-pesanan]'); if (p) { if (Sesi.bisa('pesanan')) A.bukaPesanan(p.dataset.bukaPesanan); else UI.toast('Anda belum diberi izin modul Pesanan.', 'peringatan'); }
        };
        $('[data-tag-baru]', m.el).onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); $('[data-tag-tambah]', m.el).click(); } };
      }, function (er) { m.isi.innerHTML = UI.galatHalaman(er); });
    }
    isi();
  }

  /* ---------- Broadcast WA ber-batch (menghormati opt-out) ---------- */
  function halBlast(ctx, kepala) {
    var st = ctx.st;
    return Promise.all([Q('crm.blastList', {}), Q('customer.list', { q: '', tag: '', urut: 'terakhir', dari: '', hal: 1 })]).then(function (h) {
      if (ctx.basi()) return; var L = h[0], tags = h[1].tags;
      ctx.el.innerHTML = kepala + '<div class="dua" style="margin-top:0"><section class="kartu"><div class="kartu-kepala"><h3>' + ikon('toa') + 'Buat Broadcast</h3></div><form style="padding:20px" data-f novalidate>' +
        '<div class="medan"><label>Judul (internal)</label><input class="input" name="judul" maxlength="80" placeholder="Promo akhir bulan"></div>' +
        '<div class="medan"><label>Pesan WhatsApp</label><textarea class="textarea" name="pesan" rows="6" maxlength="2000" placeholder="Halo {nama}, ada promo spesial di {toko} minggu ini…"></textarea><span class="redup kecil">Gunakan {nama} dan {toko}. Kalimat berhenti langganan ditambahkan otomatis.</span></div>' +
        '<div class="grid-2"><div class="medan"><label>Sasaran tag</label><select class="select" name="tag"><option value="">Semua customer</option>' + tags.map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('') + '</select></div><div class="medan"><label>Minimal transaksi</label><input class="input" type="number" min="0" name="minTrx" value="0"></div></div>' +
        '<div class="medan"><label>Aktif sejak <span class="opsional">(opsional)</span></label><input class="input" type="date" name="dari"></div>' +
        '<div class="grid-2"><div class="medan"><label>Ukuran batch per menit</label><div class="segmen" data-batch>' + [10, 20, 50].map(function (n) { return '<button type="button" data-n="' + n + '" class="' + (n === 20 ? 'aktif' : '') + '">' + n + '</button>'; }).join('') + '</div></div><div class="medan"><label>Jeda antar pesan (detik)</label><input class="input" type="number" min="3" max="30" name="jeda" value="5"></div></div>' +
        '<div class="kotak-info" data-hitung>' + ikon('customer') + '<div>Menghitung penerima…</div></div><button class="btn penuh besar" style="margin-top:14px" data-kirim>' + ikon('kirim', 'k') + 'Kirim Broadcast</button><p class="redup kecil" style="margin-top:8px">Pesan dikirim bertahap per menit untuk melindungi nomor WhatsApp toko dari pemblokiran.</p></form></section>' +
        '<section class="kartu"><div class="kartu-kepala"><h3>Riwayat Broadcast</h3></div><div style="padding:16px">' + (L.length ? L.map(function (b) { var p = b.total ? Math.round((b.terkirim + b.gagal) / b.total * 100) : 0; return '<div class="item-tindakan" style="display:block"><div class="baris antara"><b>' + esc(b.judul) + '</b><span class="lencana ' + (b.status === 'Selesai' ? 'l-selesai' : b.status === 'Berjalan' ? 'l-proses' : 'l-batal') + '">' + esc(b.status) + '</span></div><div class="redup kecil" style="margin:4px 0 8px">' + U.tgl(b.tanggal) + ' · ' + esc(b.oleh) + ' · ' + b.terkirim + ' terkirim' + (b.gagal ? ', ' + b.gagal + ' gagal' : '') + ' dari ' + b.total + '</div><div class="progres"><i style="width:' + p + '%"></i></div>' + (b.status === 'Berjalan' ? '<button class="btn garis-bahaya kecil" style="margin-top:10px" data-henti="' + esc(b.id) + '">Hentikan</button>' : '') + '</div>'; }).join('') : UI.kosong('Belum ada broadcast', 'Riwayat pengiriman massal tampil di sini.')) + '</div></section></div>';
      var f = $('[data-f]', ctx.el), ukuran = 20;
      function sasaran() { return { tag: f.tag.value, minTrx: +f.minTrx.value || 0, dari: f.dari.value }; }
      var hitung = U.debounce(function () { API.panggil('crm.blastHitung', { sasaran: sasaran() }, { diam: true }).then(function (r) { $('[data-hitung]', ctx.el).innerHTML = ikon('customer') + '<div><b>' + r.jumlah + ' penerima</b> (nomor valid, tidak opt-out)' + (r.waAktif ? '' : '<br><span style="color:var(--bahaya)">WhatsApp Gateway belum aktif — atur di Pengaturan Integrasi.</span>') + '</div>'; }).catch(function () { }); }, 300);
      hitung(); f.onchange = hitung; f.oninput = function (e) { if (e.target.name === 'minTrx') hitung(); };
      ctx.el.onclick = function (e) {
        var t = e.target.closest('[data-tab]'); if (t) { st.tab = t.dataset.tab; Router.tampilkan({ diam: true }); return; }
        var n = e.target.closest('[data-n]'); if (n) { ukuran = +n.dataset.n; $$('[data-n]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === n); }); return; }
        var hh = e.target.closest('[data-henti]'); if (hh) return UI.konfirmasi({ judul: 'Hentikan broadcast?', pesan: 'Pesan yang belum terkirim dibatalkan.', bahaya: true, ya: 'Hentikan' }).then(function (ok) { if (ok) T('crm.blastHenti', { id: hh.dataset.henti }, { sesudah: [['crm.blastList', {}]] }).then(function () { Router.muatUlang(); }, UI.galat); });
        var k = e.target.closest('[data-kirim]'); if (k) {
          e.preventDefault(); var fl = {}; if (!f.judul.value.trim()) fl.judul = 'Isi judul.'; if (f.pesan.value.trim().length < 5) fl.pesan = 'Tulis isi pesan.'; if (Object.keys(fl).length) return UI.tandaiGalat(f, { fields: fl });
          UI.konfirmasi({ judul: 'Kirim broadcast sekarang?', pesan: 'Pesan "<b>' + esc(f.judul.value) + '</b>" dikirim bertahap ' + ukuran + ' pesan per menit ke customer sasaran.', ya: 'Kirim' }).then(function (ok) {
            if (!ok) return; UI.tombolMuat(k, true);
            T('crm.blast', { judul: f.judul.value.trim(), pesan: f.pesan.value.trim(), sasaran: sasaran(), ukuranBatch: ukuran, jedaDetik: +f.jeda.value || 5 }, { sesudah: [['crm.blastList', {}]] }).then(function (r) { UI.toast('Broadcast dijadwalkan ke ' + r.total + ' customer.', 'sukses'); Router.muatUlang(); }, function (er) { UI.tombolMuat(k, false); UI.galat(er); });
          });
        }
      };
    });
  }
})(window, document);
