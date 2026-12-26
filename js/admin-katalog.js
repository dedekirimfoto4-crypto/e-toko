/* admin-katalog.js — Manajemen Produk & Kategori (US-01 data etalase). Foto diunggah ke Google Drive lewat API. */
(function (W, D) {
  'use strict';
  var $ = U.$, $$ = U.$$, esc = U.esc, rp = U.rp, A = W.ADM;
  var IKON_KAT = ['jasa', 'fashion', 'elektronik', 'digital', 'fnb', 'paket', 'tas', 'label', 'bintang', 'uang'];

  function lencanaStok(p) { return p.stok === null ? '<span class="lencana">Tanpa batas</span>' : p.stokStatus === 'habis' ? '<span class="lencana l-batal">Habis</span>' : p.stokStatus === 'menipis' ? '<span class="lencana l-menipis">Menipis</span>' : '<span class="lencana l-ada">Tersedia</span>'; }
  function saring(L, st) {
    var q = String(st.q || '').toLowerCase();
    return L.filter(function (p) { return (!st.kat || p.kategoriId === st.kat) && (!st.status || p.status === st.status) && (!q || (p.nama + ' ' + p.kategori + ' ' + p.id).toLowerCase().indexOf(q) >= 0); });
  }
  Router.daftar('produk', {
    judul: 'Produk & Kategori',
    muat: function () { return [['produk.list', {}]]; },
    kerangka: function () { return '<div class="kartu"><div class="alat"><div class="sk" style="height:40px;flex:1"></div></div>' + [1, 2, 3, 4, 5].map(function () { return '<div style="padding:12px 16px;display:flex;gap:12px"><div class="sk" style="width:44px;height:44px"></div><div class="sk" style="height:44px;flex:1"></div></div>'; }).join('') + '</div>'; },
    render: function (ctx) {
      var st = ctx.st; st.tab = st.tab || 'produk'; st.hal = st.hal || 1;
      return Q('produk.list', {}).then(function (d) {
        if (ctx.basi()) return;
        var L = saring(d.produk, st), per = 20, hal = Math.min(st.hal, Math.max(1, Math.ceil(L.length / per)));
        ctx.el.innerHTML = '<div class="hal-kepala"><div><h2>Produk & Kategori</h2><p>' + d.produk.length + ' produk dalam ' + d.kategori.length + ' kategori. Perubahan langsung tampil di etalase.</p></div><button class="btn" data-tambah>' + ikon('tambah', 'k') + (st.tab === 'produk' ? 'Tambah Produk' : 'Tambah Kategori') + '</button></div>' +
          '<div class="tab-garis" style="margin-bottom:16px"><button class="' + (st.tab === 'produk' ? 'aktif' : '') + '" data-tab="produk">Produk</button><button class="' + (st.tab === 'kategori' ? 'aktif' : '') + '" data-tab="kategori">Kategori</button></div>' +
          (st.tab === 'produk' ? '<section class="kartu"><div class="alat"><div class="cari">' + ikon('cari') + '<input class="input" type="search" placeholder="Cari nama atau ID produk…" value="' + esc(st.q || '') + '" data-q></div><select class="select" data-kat aria-label="Kategori"><option value="">Semua kategori</option>' + d.kategori.map(function (k) { return '<option value="' + esc(k.id) + '"' + (st.kat === k.id ? ' selected' : '') + '>' + esc(k.nama) + '</option>'; }).join('') + '</select><select class="select" data-status aria-label="Status"><option value="">Semua status</option><option' + (st.status === 'Aktif' ? ' selected' : '') + '>Aktif</option><option' + (st.status === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div>' +
            (L.length ? '<div class="tabel-bungkus"><table class="tabel responsif"><thead><tr><th>Produk</th><th>Kategori</th><th class="ka">Harga</th><th>Stok</th><th>Terjual</th><th>Aktif</th><th class="ka">Aksi</th></tr></thead><tbody>' +
              L.slice((hal - 1) * per, hal * per).map(function (p) {
                return '<tr data-id="' + esc(p.id) + '"><td class="utama-sel"><div class="baris" style="gap:12px"><img class="thumb" src="' + esc(U.gambar(p, 120, p.kategori)) + '" alt="" loading="lazy"><div style="min-width:0"><b style="font-weight:600">' + esc(p.nama) + '</b>' + (p.unggulan ? ' ' + ikon('bintang', 'k') : '') + '<span class="sub">' + esc(p.id) + ' · ' + esc(p.tipe) + '</span></div></div></td>' +
                  '<td data-label="Kategori"><span class="lencana ' + U.lKategori(p.kategori) + '">' + esc(p.kategori) + '</span></td><td data-label="Harga" class="ka rp">' + rp(p.harga) + (p.hargaCoret ? '<span class="sub" style="text-decoration:line-through">' + rp(p.hargaCoret) + '</span>' : '') + '</td>' +
                  '<td data-label="Stok"><div class="baris" style="gap:6px"><b class="angka">' + (p.stok === null ? '∞' : p.stok) + '</b>' + lencanaStok(p) + '</div></td><td data-label="Terjual" class="angka">' + U.angka(p.terjual) + '</td>' +
                  '<td data-label="Aktif"><label class="saklar" title="Tampil di etalase"><input type="checkbox" data-aktif' + (p.status === 'Aktif' ? ' checked' : '') + ' aria-label="Aktifkan ' + esc(p.nama) + '"><span></span></label></td>' +
                  '<td data-label="Aksi" class="ka"><button class="btn hantu ikon kecil" data-ubah aria-label="Ubah">' + ikon('ubah', 'k') + '</button><button class="btn hantu ikon kecil" data-hapus aria-label="Hapus" style="color:var(--bahaya)">' + ikon('hapus', 'k') + '</button></td></tr>';
              }).join('') + '</tbody></table></div>' + UI.halNav(L.length, hal, per) : UI.kosong(d.produk.length ? 'Tidak ada produk yang cocok' : 'Belum ada produk', d.produk.length ? 'Ubah kata kunci atau filter.' : 'Tambahkan produk pertama agar etalase terisi.', '<button class="btn" data-tambah>' + ikon('tambah', 'k') + 'Tambah Produk Pertama</button>')) + '</section>'
            : '<section class="kartu"><div class="grid-kategori">' + d.kategori.map(function (k) { return '<div class="kartu kartu-kat"><span class="ikon-bulat ' + U.lKategori(k.nama) + '">' + ikon(k.ikon || U.ikonKategori(k.nama)) + '</span><div class="dorong"><b>' + esc(k.nama) + '</b><div class="redup kecil">' + k.jumlah + ' produk · urutan ' + k.urutan + (k.status !== 'Aktif' ? ' · <span style="color:var(--bahaya)">nonaktif</span>' : '') + '</div></div><button class="btn hantu ikon kecil" data-ubah-kat="' + esc(k.id) + '" aria-label="Ubah">' + ikon('ubah', 'k') + '</button><button class="btn hantu ikon kecil" data-hapus-kat="' + esc(k.id) + '" aria-label="Hapus" style="color:var(--bahaya)">' + ikon('hapus', 'k') + '</button></div>'; }).join('') + '</div><p class="redup kecil" style="padding:0 16px 16px">Nama kategori yang sama dengan panggung 3D (Jasa, Fashion, Elektronik, Digital, FnB) ikut tampil di halaman depan.</p></section>');
        var cari = U.debounce(function (v) { st.q = v; st.hal = 1; Router.tampilkan({ diam: true }); }, 250);
        ctx.el.oninput = function (e) { if (e.target.matches('[data-q]')) cari(e.target.value); };
        ctx.el.onchange = function (e) {
          if (e.target.matches('[data-kat]')) { st.kat = e.target.value; st.hal = 1; Router.tampilkan({ diam: true }); }
          if (e.target.matches('[data-status]')) { st.status = e.target.value; st.hal = 1; Router.tampilkan({ diam: true }); }
          if (e.target.matches('[data-aktif]')) { var id = e.target.closest('[data-id]').dataset.id, on = e.target.checked; T('produk.status', { id: id, status: on ? 'Aktif' : 'Nonaktif' }, { sesudah: [['produk.list', {}]] }).then(function () { UI.toast(on ? 'Produk tampil di etalase.' : 'Produk disembunyikan dari etalase.', 'sukses', 2000); }, function (er) { e.target.checked = !on; UI.galat(er); }); }
        };
        ctx.el.onclick = function (e) {
          var t = e.target.closest('[data-tab]'); if (t) { st.tab = t.dataset.tab; Router.tampilkan({ diam: true }); return; }
          var h = e.target.closest('[data-hal]'); if (h && !h.disabled) { st.hal = +h.dataset.hal; Router.tampilkan({ diam: true }); return; }
          if (e.target.closest('[data-tambah]')) { st.tab === 'produk' ? formProduk(null, d) : formKategori(null); return; }
          var r = e.target.closest('[data-id]'); var p = r && d.produk.filter(function (x) { return x.id === r.dataset.id; })[0];
          if (e.target.closest('[data-ubah]') && p) return formProduk(p, d);
          if (e.target.closest('[data-hapus]') && p) return UI.konfirmasi({ judul: 'Hapus produk ini?', pesan: '<b>' + esc(p.nama) + '</b> akan dihapus dari etalase dan daftar produk. Riwayat pesanan lama tetap tersimpan.', bahaya: true, ya: 'Hapus' }).then(function (ok) { if (ok) T('produk.hapus', { id: p.id }, { sesudah: [['produk.list', {}]] }).then(function () { UI.toast('Produk dihapus.', 'sukses'); Router.muatUlang(); }, UI.galat); });
          var uk = e.target.closest('[data-ubah-kat]'); if (uk) return formKategori(d.kategori.filter(function (k) { return k.id === uk.dataset.ubahKat; })[0]);
          var hk = e.target.closest('[data-hapus-kat]'); if (hk) { var k = d.kategori.filter(function (x) { return x.id === hk.dataset.hapusKat; })[0]; UI.konfirmasi({ judul: 'Hapus kategori ' + k.nama + '?', pesan: 'Kategori yang masih berisi produk tidak bisa dihapus.', bahaya: true, ya: 'Hapus' }).then(function (ok) { if (ok) T('kategori.hapus', { id: k.id }, { sesudah: [['produk.list', {}]] }).then(function () { UI.toast('Kategori dihapus.', 'sukses'); Router.muatUlang(); }, UI.galat); }); }
        };
      });
    }
  });

  /* ---------- laci tambah/ubah produk ---------- */
  function formProduk(p, d) {
    p = p || { nama: '', kategoriId: (d.kategori[0] || {}).id, tipe: 'Fisik', harga: '', hargaCoret: 0, stok: 0, satuan: 'pcs', deskripsi: '', foto: [], status: 'Aktif', unggulan: false };
    var foto = p.foto.map(function (u) { return { url: u }; });
    var m = UI.laci = UI.buka({
      laci: true, judulHtml: '<h3>' + (p.id ? 'Ubah Produk' : 'Tambah Produk') + '</h3>' + (p.id ? '<span class="redup kecil mono">' + esc(p.id) + '</span>' : ''),
      isi: '<form data-f novalidate><div class="medan"><label>Foto produk <span class="opsional">(maks. 8, foto pertama jadi sampul)</span></label><div class="galeri-ubah" data-galeri></div><label class="unggah" data-zona>' + ikon('unggah', 'b') + '<div><b>Unggah foto</b><br><span class="kecil">JPG/PNG, otomatis diperkecil · disimpan di Google Drive</span></div><input type="file" accept="image/*" multiple data-file></label></div>' +
        '<div class="medan"><label>Nama produk</label><input class="input" name="nama" value="' + esc(p.nama) + '" maxlength="120" placeholder="Contoh: Kemeja Linen Lengan Panjang"></div>' +
        '<div class="grid-2"><div class="medan"><label>Kategori</label><select class="select" name="kategoriId">' + d.kategori.map(function (k) { return '<option value="' + esc(k.id) + '"' + (k.id === p.kategoriId ? ' selected' : '') + '>' + esc(k.nama) + '</option>'; }).join('') + '</select></div><div class="medan"><label>Tipe</label><select class="select" name="tipe">' + ['Fisik', 'Digital', 'Jasa'].map(function (t) { return '<option' + (t === p.tipe ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="grid-2"><div class="medan"><label>Harga</label><div class="gabung"><span class="awalan">Rp</span><input class="input" name="harga" inputmode="numeric" value="' + (p.harga === '' ? '' : p.harga) + '" placeholder="0"></div></div><div class="medan"><label>Harga coret <span class="opsional">(opsional)</span></label><div class="gabung"><span class="awalan">Rp</span><input class="input" name="hargaCoret" inputmode="numeric" value="' + (p.hargaCoret || '') + '" placeholder="Harga sebelum diskon"></div></div></div>' +
        '<div class="grid-2"><div class="medan"><label>Stok</label><input class="input" name="stok" type="number" min="0" step="1" value="' + (p.stok === null ? '' : p.stok) + '"' + (p.stok === null ? ' disabled' : '') + '><label class="baris kecil" style="gap:8px;cursor:pointer"><input type="checkbox" class="centang" name="tanpaBatas"' + (p.stok === null ? ' checked' : '') + '> Tanpa batas stok (jasa/digital)</label></div><div class="medan"><label>Satuan</label><input class="input" name="satuan" value="' + esc(p.satuan) + '" maxlength="30" placeholder="pcs, unit, paket, lisensi"></div></div>' +
        '<div class="medan"><label>Deskripsi</label><textarea class="textarea" name="deskripsi" rows="5" maxlength="3000" placeholder="Bahan, ukuran, isi paket, cara pakai…">' + esc(p.deskripsi) + '</textarea></div>' +
        '<div class="baris-saklar"><div><b>Tampil di etalase</b><div class="redup kecil">Nonaktif = disembunyikan, data tetap ada</div></div><label class="saklar"><input type="checkbox" name="aktif"' + (p.status === 'Aktif' ? ' checked' : '') + '><span></span></label></div>' +
        '<div class="baris-saklar"><div><b>Produk unggulan</b><div class="redup kecil">Ditampilkan lebih dulu di katalog</div></div><label class="saklar"><input type="checkbox" name="unggulan"' + (p.unggulan ? ' checked' : '') + '><span></span></label></div></form>',
      kaki: '<button class="btn kedua" data-tutup>Batal</button><button class="btn" data-simpan>Simpan Produk</button>'
    });
    var f = $('[data-f]', m.el), gal = $('[data-galeri]', m.el);
    function gambarGaleri() { gal.innerHTML = foto.map(function (x, i) { return '<div class="f"><img src="' + esc(x.pratinjau || U.foto(x.url, 300)) + '" alt="">' + (i === 0 ? '<span class="utama-f">Sampul</span>' : '') + '<div class="aksi-f">' + (i ? '<button type="button" data-sampul="' + i + '" title="Jadikan sampul">' + ikon('bintang', 'k') + '</button>' : '') + '<button type="button" data-buang="' + i + '" title="Hapus foto">' + ikon('x', 'k') + '</button></div>' + (x.memuat ? '<div class="progres" style="position:absolute;left:6px;right:6px;bottom:6px"><i style="width:60%"></i></div>' : '') + '</div>'; }).join(''); $('[data-zona]', m.el).hidden = foto.length >= 8; }
    gambarGaleri();
    function tambahFile(files) { [].slice.call(files).slice(0, 8 - foto.length).forEach(function (fl) { Berkas.baca(fl, 1400).then(function (b) { foto.push({ baru: b, pratinjau: b.pratinjau }); gambarGaleri(); }, UI.galat); }); }
    $('[data-file]', m.el).onchange = function () { tambahFile(this.files); this.value = ''; };
    var zona = $('[data-zona]', m.el); ['dragover', 'dragenter'].forEach(function (ev) { zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.add('seret'); }); }); ['dragleave', 'drop'].forEach(function (ev) { zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.remove('seret'); if (ev === 'drop') tambahFile(e.dataTransfer.files); }); });
    gal.onclick = function (e) { var s = e.target.closest('[data-sampul]'), b = e.target.closest('[data-buang]'); if (s) { var x = foto.splice(+s.dataset.sampul, 1)[0]; foto.unshift(x); gambarGaleri(); } if (b) { foto.splice(+b.dataset.buang, 1); gambarGaleri(); } };
    f.tanpaBatas.onchange = function () { f.stok.disabled = this.checked; if (!this.checked && f.stok.value === '') f.stok.value = 0; };
    f.tipe.onchange = function () { if (this.value !== 'Fisik' && !p.id) { f.tanpaBatas.checked = true; f.stok.disabled = true; } };
    $('[data-simpan]', m.el).onclick = function () {
      var b = this, angka = function (v) { return String(v).replace(/[^\d]/g, ''); };
      var data = { id: p.id || '', nama: f.nama.value.trim(), kategoriId: f.kategoriId.value, tipe: f.tipe.value, harga: angka(f.harga.value), hargaCoret: angka(f.hargaCoret.value) || 0, stok: f.tanpaBatas.checked ? null : f.stok.value, satuan: f.satuan.value.trim(), deskripsi: f.deskripsi.value.trim(), status: f.aktif.checked ? 'Aktif' : 'Nonaktif', unggulan: f.unggulan.checked };
      var fl = {}; if (!data.nama) fl.nama = 'Isi nama produk.'; if (data.harga === '') fl.harga = 'Isi harga.'; if (Object.keys(fl).length) return UI.tandaiGalat(f, { fields: fl });
      /* urutan foto: yang lama dikirim apa adanya, yang baru diunggah server lalu disusun ulang sesuai posisi */
      var lama = foto.filter(function (x) { return !x.baru; }).map(function (x) { return x.url; }), baru = foto.filter(function (x) { return x.baru; }).map(function (x) { return { nama: x.baru.nama, tipe: x.baru.tipe, data: x.baru.data }; });
      if (foto.length && foto[0].baru && lama.length) { /* sampul baru: server menaruh foto baru di belakang, jadi kirim urutan setelah simpan */ data._sampulBaru = 1; }
      data.foto = lama; data.fotoBaru = baru;
      UI.tombolMuat(b, true);
      T('produk.simpan', data, { sesudah: [['produk.list', {}]] }).then(function (r) {
        if (data._sampulBaru && r.foto.length > lama.length) { var u = r.foto.slice(lama.length).concat(lama); return T('produk.simpan', Object.assign({}, data, { id: r.id, foto: u, fotoBaru: [] }), { sesudah: [['produk.list', {}]] }); }
        return r;
      }).then(function () { m.tutup(); UI.toast(p.id ? 'Produk diperbarui.' : 'Produk ditambahkan ke etalase.', 'sukses'); Router.muatUlang(); }, function (er) { UI.tombolMuat(b, false); if (!UI.tandaiGalat(f, er)) UI.galat(er); });
    };
  }
  function formKategori(k) {
    k = k || { nama: '', ikon: 'paket', urutan: '', status: 'Aktif' };
    var m = UI.buka({ judul: k.id ? 'Ubah Kategori' : 'Tambah Kategori', isi: '<form data-f novalidate><div class="medan"><label>Nama kategori</label><input class="input" name="nama" value="' + esc(k.nama) + '" maxlength="40" placeholder="Contoh: Aksesori"></div><div class="medan"><label>Ikon</label><div class="baris bungkus" style="gap:8px" data-ikon>' + IKON_KAT.map(function (i) { return '<button type="button" class="btn ' + (i === (k.ikon || 'paket') ? 'tint' : 'kedua') + ' ikon" data-pilih="' + i + '" aria-label="' + i + '">' + ikon(i) + '</button>'; }).join('') + '</div></div><div class="grid-2"><div class="medan"><label>Urutan tampil</label><input class="input" name="urutan" type="number" min="1" value="' + esc(k.urutan) + '"></div><div class="medan"><label>Status</label><select class="select" name="status"><option' + (k.status === 'Aktif' ? ' selected' : '') + '>Aktif</option><option' + (k.status === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div></div></form>', kaki: '<button class="btn kedua" data-tutup>Batal</button><button class="btn" data-simpan>Simpan</button>' });
    var f = $('[data-f]', m.el), ik = k.ikon || 'paket';
    $('[data-ikon]', m.el).onclick = function (e) { var b = e.target.closest('[data-pilih]'); if (!b) return; ik = b.dataset.pilih; $$('[data-pilih]', m.el).forEach(function (x) { x.className = 'btn ' + (x === b ? 'tint' : 'kedua') + ' ikon'; }); };
    $('[data-simpan]', m.el).onclick = function () { var b = this; UI.tombolMuat(b, true); T('kategori.simpan', { id: k.id || '', nama: f.nama.value.trim(), ikon: ik, urutan: f.urutan.value, status: f.status.value }, { sesudah: [['produk.list', {}]] }).then(function () { m.tutup(); UI.toast('Kategori disimpan.', 'sukses'); Router.muatUlang(); }, function (er) { UI.tombolMuat(b, false); if (!UI.tandaiGalat(f, er)) UI.galat(er); }); };
  }
})(window, document);
