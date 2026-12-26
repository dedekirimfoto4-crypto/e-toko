/* admin-pengaturan.js — Hak Akses Admin (US-09) & Pengaturan Integrasi (khusus Owner).
 * Rahasia (server key, token Fonnte) hanya dikirim saat diisi, disimpan di Script Properties, ditampilkan tersamar. */
(function (W, D) {
  'use strict';
  var $ = U.$, $$ = U.$$, esc = U.esc, A = W.ADM;
  var MODUL = [['dashboard', 'Dashboard'], ['produk', 'Produk & Kategori'], ['pesanan', 'Pesanan'], ['customer', 'Customer'], ['laporan', 'Laporan']];

  /* ===================== HAK AKSES ===================== */
  Router.daftar('akses', {
    judul: 'Hak Akses Admin',
    muat: function () { return [['akses.list', {}]]; },
    kerangka: function () { return '<div class="kartu isi"><div class="sk" style="height:220px"></div></div>'; },
    render: function (ctx) {
      return Q('akses.list', {}).then(function (d) {
        if (ctx.basi()) return;
        var ubah = {}, admin = d.admin.filter(function (a) { return a.peran !== 'Owner'; });
        ctx.el.innerHTML = '<div class="hal-kepala"><div><h2>Hak Akses Admin <span class="lencana l-utama" style="vertical-align:middle">' + ikon('gembok', 'k') + 'Khusus Owner</span></h2><p>Atur siapa yang boleh membuka modul apa. Admin tidak pernah bisa membuka Hak Akses dan Pengaturan Integrasi.</p></div><button class="btn" data-tambah>' + ikon('orangtambah', 'k') + 'Tambah Admin</button></div>' +
          '<section class="kartu"><div class="tabel-bungkus"><table class="tabel responsif"><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status</th><th>Login terakhir</th><th class="ka">Aksi</th></tr></thead><tbody>' +
          d.admin.map(function (a) { return '<tr data-id="' + esc(a.id) + '"><td class="utama-sel"><div class="baris" style="gap:10px"><span class="avatar" style="background:var(--utama-tint);color:var(--utama)">' + esc(U.inisial(a.nama)) + '</span><b style="font-weight:600">' + esc(a.nama) + '</b></div></td><td data-label="Email">' + esc(a.email) + '</td><td data-label="Peran"><span class="lencana ' + (a.peran === 'Owner' ? 'l-utama' : 'l-tint') + '">' + a.peran + '</span></td><td data-label="Status"><span class="lencana ' + (a.status === 'Aktif' ? 'l-ada' : 'l-habis') + '">' + a.status + '</span></td><td data-label="Login">' + (a.loginTerakhir ? U.relatif(a.loginTerakhir) : '<span class="redup">Belum pernah</span>') + '</td><td data-label="Aksi" class="ka"><button class="btn hantu kecil" data-ubah>' + ikon('ubah', 'k') + 'Ubah</button><button class="btn hantu kecil" data-reset>' + ikon('gembok', 'k') + 'Reset sandi</button></td></tr>'; }).join('') + '</tbody></table></div></section>' +
          '<section class="kartu" style="margin-top:20px"><div class="kartu-kepala"><div><h3>Matriks Izin Modul</h3><p class="redup kecil">Centang modul yang boleh dibuka tiap admin. Perubahan berlaku pada permintaan berikutnya.</p></div></div>' +
          (admin.length ? '<div class="tabel-bungkus"><table class="tabel matriks"><thead><tr><th>Admin</th>' + MODUL.map(function (m) { return '<th>' + m[1] + '</th>'; }).join('') + '<th class="terkunci" title="Hanya Owner">' + ikon('gembok', 'k') + ' Hak Akses</th><th class="terkunci" title="Hanya Owner">' + ikon('gembok', 'k') + ' Integrasi</th></tr></thead><tbody>' +
            admin.map(function (a) { return '<tr data-izin="' + esc(a.id) + '"><td><b style="font-weight:600">' + esc(a.nama) + '</b>' + (a.status !== 'Aktif' ? ' <span class="lencana l-habis">Nonaktif</span>' : '') + '</td>' + MODUL.map(function (m) { return '<td><input type="checkbox" class="centang" data-m="' + m[0] + '"' + (a.izin.indexOf(m[0]) >= 0 ? ' checked' : '') + ' aria-label="' + esc(a.nama + ' — ' + m[1]) + '"></td>'; }).join('') + '<td class="terkunci">—</td><td class="terkunci">—</td></tr>'; }).join('') + '</tbody></table></div>'
            : UI.kosong('Belum ada admin', 'Tambahkan staf toko lalu atur modul yang boleh mereka buka.')) + '</section><div data-bilah></div>';
        function bilah() { var n = Object.keys(ubah).length; $('[data-bilah]', ctx.el).innerHTML = n ? '<div class="bilah-simpan">' + ikon('info', 'k') + '<span class="dorong">Ada ' + n + ' perubahan izin yang belum disimpan</span><button class="btn hantu kecil" style="color:#CBD5E1" data-batal>Batalkan</button><button class="btn kecil" data-simpan-izin>Simpan Perubahan</button></div>' : ''; }
        ctx.el.onchange = function (e) { var c = e.target.closest('[data-m]'); if (!c) return; var tr = c.closest('[data-izin]'); ubah[tr.dataset.izin] = $$('[data-m]', tr).filter(function (x) { return x.checked; }).map(function (x) { return x.dataset.m; }); bilah(); };
        ctx.el.onclick = function (e) {
          if (e.target.closest('[data-batal]')) { Router.tampilkan({ diam: true }); return; }
          var s = e.target.closest('[data-simpan-izin]'); if (s) { UI.tombolMuat(s, true); T('akses.izinMassal', { perubahan: Object.keys(ubah).map(function (id) { return { id: id, izin: ubah[id] }; }) }, { sesudah: [['akses.list', {}]] }).then(function () { UI.toast('Izin admin disimpan.', 'sukses'); Router.muatUlang(); }, function (er) { UI.tombolMuat(s, false); UI.galat(er); }); return; }
          if (e.target.closest('[data-tambah]')) return formAdmin(null);
          var tr = e.target.closest('[data-id]'), a = tr && d.admin.filter(function (x) { return x.id === tr.dataset.id; })[0];
          if (e.target.closest('[data-ubah]') && a) return formAdmin(a);
          if (e.target.closest('[data-reset]') && a) return UI.konfirmasi({ judul: 'Reset sandi ' + a.nama + '?', pesan: 'Sandi sementara baru dibuat dan semua sesi ' + esc(a.nama) + ' langsung berakhir.', ya: 'Reset sandi' }).then(function (ok) { if (ok) T('akses.resetSandi', { id: a.id }).then(tampilSandi, UI.galat); });
        };
      });
    }
  });
  function tampilSandi(r) { UI.buka({ judul: 'Sandi sementara', isi: '<p class="redup" style="margin-bottom:12px">' + esc(r.pesan || 'Sampaikan sandi ini langsung ke admin yang bersangkutan. Sandi tidak bisa dilihat lagi.') + '</p><div class="salin-kotak" style="font-size:18px;font-weight:700"><span class="dorong mono">' + esc(r.sandiSementara) + '</span><button class="btn kedua kecil" data-salin="' + esc(r.sandiSementara) + '">' + ikon('salin', 'k') + 'Salin</button></div>', kaki: '<button class="btn" data-tutup>Sudah dicatat</button>' }); }
  function formAdmin(a) {
    a = a || { nama: '', email: '', peran: 'Admin', izin: ['pesanan'], status: 'Aktif' };
    var m = UI.buka({ judul: a.id ? 'Ubah Admin' : 'Tambah Admin', isi: '<form data-f novalidate><div class="medan"><label>Nama</label><input class="input" name="nama" value="' + esc(a.nama) + '"></div><div class="medan"><label>Email login</label><input class="input" name="email" type="email" value="' + esc(a.email) + '" placeholder="staf@toko.id"></div>' +
      '<div class="grid-2"><div class="medan"><label>Peran</label><select class="select" name="peran"><option' + (a.peran === 'Admin' ? ' selected' : '') + '>Admin</option><option' + (a.peran === 'Owner' ? ' selected' : '') + '>Owner</option></select></div><div class="medan"><label>Status</label><select class="select" name="status"><option' + (a.status === 'Aktif' ? ' selected' : '') + '>Aktif</option><option' + (a.status === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div></div>' +
      '<div class="medan"><label>Kata sandi ' + (a.id ? '<span class="opsional">(kosongkan bila tidak diubah)</span>' : '<span class="opsional">(kosongkan untuk dibuatkan otomatis)</span>') + '</label><input class="input" name="sandi" type="password" autocomplete="new-password" placeholder="Minimal 8 karakter, huruf & angka"></div>' +
      '<div class="medan" data-izin-wadah><label>Modul yang boleh dibuka</label>' + MODUL.map(function (x) { return '<label class="baris kecil" style="gap:8px;cursor:pointer;margin:4px 0"><input type="checkbox" class="centang" name="izin" value="' + x[0] + '"' + (a.izin.indexOf(x[0]) >= 0 ? ' checked' : '') + '> ' + x[1] + '</label>'; }).join('') + '</div><p class="redup kecil">Owner otomatis bisa membuka semua modul, termasuk Hak Akses dan Integrasi.</p></form>', kaki: '<button class="btn kedua" data-tutup>Batal</button><button class="btn" data-simpan>Simpan</button>' });
    var f = $('[data-f]', m.el), cek = function () { $('[data-izin-wadah]', m.el).hidden = f.peran.value === 'Owner'; }; cek(); f.peran.onchange = cek;
    $('[data-simpan]', m.el).onclick = function () {
      var b = this, data = { id: a.id || '', nama: f.nama.value.trim(), email: f.email.value.trim(), peran: f.peran.value, status: f.status.value, sandi: f.sandi.value, izin: $$('[name=izin]', f).filter(function (x) { return x.checked; }).map(function (x) { return x.value; }) };
      UI.tombolMuat(b, true);
      T('akses.simpan', data, { sesudah: [['akses.list', {}]] }).then(function (r) { m.tutup(); UI.toast('Admin ' + r.nama + ' disimpan.', 'sukses'); Router.muatUlang(); if (r.sandiSementara) tampilSandi({ sandiSementara: r.sandiSementara, pesan: 'Akun ' + r.email + ' dibuat. Sampaikan sandi sementara ini langsung ke ' + r.nama + '.' }); }, function (er) { UI.tombolMuat(b, false); if (!UI.tandaiGalat(f, er)) UI.galat(er); });
    };
  }

  /* ===================== PENGATURAN INTEGRASI ===================== */
  function statusLencana(ok, aktif) { return ok && aktif ? '<span class="lencana l-ada">' + ikon('sukses', 'k') + 'Terhubung</span>' : aktif ? '<span class="lencana l-menipis">Belum lengkap</span>' : '<span class="lencana">Nonaktif</span>'; }
  function kunciInput(nama, label, r) { return '<div class="medan"><label>' + label + '</label><div style="position:relative"><input class="input mono" name="' + nama + '" type="password" autocomplete="off" placeholder="' + (r.ada ? esc(r.samar) + ' (tersimpan)' : 'Belum diisi') + '" style="padding-right:44px"><button type="button" class="btn hantu ikon kecil" data-lihat style="position:absolute;right:3px;top:3px" aria-label="Tampilkan">' + ikon('mata', 'k') + '</button></div><span class="redup kecil baris" style="gap:6px">' + ikon('perisai', 'k') + 'Tersimpan aman di Script Properties. Kosongkan bila tidak diubah.' + (r.ada ? ' <button type="button" class="btn hantu kecil" style="color:var(--bahaya);padding:0 4px;height:auto" data-hapus-kunci="' + nama + '">Hapus</button>' : '') + '</span></div>'; }
  Router.daftar('integrasi', {
    judul: 'Pengaturan Integrasi',
    muat: function () { return [['integrasi.data', {}]]; },
    kerangka: function () { return '<div class="grid-integrasi">' + [1, 2, 3, 4].map(function () { return '<div class="kartu isi"><div class="sk" style="height:220px"></div></div>'; }).join('') + '</div>'; },
    render: function (ctx) {
      return Q('integrasi.data', {}, { ttl: 5000 }).then(function (d) {
        if (ctx.basi()) return;
        var t = d.toko, pg = d.pg, prov = pg.provider === 'xendit' ? 'xendit' : 'midtrans';
        var kartu = function (id, ik, warna, judul, sub, status, isi, aksi) { return '<section class="kartu kartu-int" data-kartu="' + id + '"><div class="kartu-kepala"><div class="baris" style="gap:12px"><span class="ikon-bulat" style="background:' + warna[0] + ';color:' + warna[1] + '">' + ikon(ik) + '</span><div><h3>' + judul + '</h3><span class="redup kecil">' + sub + '</span></div></div>' + (status || '') + '</div><form style="padding:18px 20px" novalidate data-form="' + id + '">' + isi + '<div class="baris" style="gap:8px;justify-content:flex-end;margin-top:8px">' + (aksi || '') + '<button class="btn" data-simpan="' + id + '">Simpan</button></div></form></section>'; };
        var saklar = function (nama, judul, sub, on) { return '<div class="baris-saklar"><div><b>' + judul + '</b>' + (sub ? '<div class="redup kecil">' + sub + '</div>' : '') + '</div><label class="saklar"><input type="checkbox" name="' + nama + '"' + (on ? ' checked' : '') + '><span></span></label></div>'; };
        ctx.el.innerHTML = '<div class="hal-kepala"><div><h2>Pengaturan Integrasi <span class="lencana l-utama" style="vertical-align:middle">' + ikon('gembok', 'k') + 'Khusus Owner</span></h2><p>Payment Gateway, WhatsApp Gateway, email, rekening, dan pengaturan toko.</p></div><button class="btn kedua" data-segarkan-server title="Baca ulang data setelah mengedit langsung di Google Sheets">' + ikon('segar', 'k') + 'Segarkan data dari Sheets</button></div><div class="grid-integrasi">' +
          kartu('pg', 'dompet', ['#EEF2FF', '#4F46E5'], 'Payment Gateway', 'Pembayaran otomatis (QRIS, VA, e-wallet, kartu)', statusLencana(pg.siap, pg.aktif),
            saklar('aktif', 'Aktifkan pembayaran otomatis', 'Jika nonaktif atau gagal, checkout otomatis beralih ke Transfer Manual.', pg.aktif) +
            '<div class="grid-2" style="margin-top:12px"><div class="medan"><label>Penyedia</label><select class="select" name="provider"><option value="midtrans"' + (prov === 'midtrans' ? ' selected' : '') + '>Midtrans (Snap)</option><option value="xendit"' + (prov === 'xendit' ? ' selected' : '') + '>Xendit (Invoice)</option></select></div><div class="medan"><label>Mode</label><select class="select" name="mode"><option value="sandbox"' + (pg.mode !== 'produksi' ? ' selected' : '') + '>Sandbox (uji coba)</option><option value="produksi"' + (pg.mode === 'produksi' ? ' selected' : '') + '>Produksi</option></select></div></div>' +
            '<div data-prov="midtrans"' + (prov === 'midtrans' ? '' : ' hidden') + '>' + kunciInput('MIDTRANS_SERVER_KEY', 'Midtrans Server Key', pg.midtrans) + '</div><div data-prov="xendit"' + (prov === 'xendit' ? '' : ' hidden') + '>' + kunciInput('XENDIT_SECRET_KEY', 'Xendit Secret Key', pg.xendit) + '</div>' +
            '<div class="medan"><label>URL notifikasi (webhook)</label><div class="salin-kotak"><span class="dorong">' + esc(pg.webhook || '-') + '</span>' + (pg.webhook ? '<button type="button" class="btn hantu ikon kecil" data-salin="' + esc(pg.webhook) + '">' + ikon('salin', 'k') + '</button>' : '') + '</div><span class="redup kecil">Tempel di dashboard Midtrans (Payment Notification URL) atau Xendit (Invoice callback). Status tetap dicek ulang ke gateway.</span></div>',
            '<button type="button" class="btn kedua" data-tes="pg">' + ikon('petir', 'k') + 'Tes Koneksi</button>') +
          kartu('wa', 'wa', ['#DCFCE7', '#047857'], 'WhatsApp Gateway', 'Fonnte · notifikasi & broadcast', statusLencana(d.wa.fonnte.ada, d.wa.aktif),
            saklar('aktif', 'Kirim notifikasi WhatsApp', 'Diproses lewat antrean tiap menit, tidak memperlambat checkout.', d.wa.aktif) + kunciInput('FONNTE_TOKEN', 'Token perangkat Fonnte', d.wa.fonnte) +
            '<div class="medan"><label>Nomor tujuan tes</label><input class="input" name="tujuan" inputmode="tel" placeholder="08…" value="' + esc(t.WA_ADMIN || '') + '"></div>',
            '<button type="button" class="btn kedua" data-tes="wa">' + ikon('kirim', 'k') + 'Kirim Tes</button>') +
          kartu('toko', 'tas', ['#FCE7F3', '#BE185D'], 'Pengaturan Toko', 'Tampil di etalase, invoice, dan notifikasi', '',
            '<div class="medan"><label>Nama toko</label><input class="input" name="NAMA_TOKO" value="' + esc(t.NAMA_TOKO) + '"></div><div class="medan"><label>Tagline etalase</label><input class="input" name="TAGLINE" value="' + esc(t.TAGLINE) + '"></div><div class="medan"><label>Alamat toko</label><input class="input" name="ALAMAT_TOKO" value="' + esc(t.ALAMAT_TOKO) + '"></div>' +
            '<div class="grid-2"><div class="medan"><label>WhatsApp admin</label><input class="input" name="WA_ADMIN" value="' + esc(t.WA_ADMIN) + '" placeholder="08…"></div><div class="medan"><label>Email admin</label><input class="input" name="EMAIL_ADMIN" type="email" value="' + esc(t.EMAIL_ADMIN) + '"></div></div>' +
            '<div class="medan"><label>Alamat etalase (GitHub Pages)</label><input class="input" name="APP_URL" value="' + esc(t.APP_URL) + '" placeholder="https://username.github.io/e-toko/"><span class="redup kecil">Dipakai untuk tautan pesanan di WhatsApp & email.</span></div>' +
            '<div class="grid-2"><div class="medan"><label>Ongkos kirim tetap</label><div class="gabung"><span class="awalan">Rp</span><input class="input" name="ONGKIR_FLAT" inputmode="numeric" value="' + t.ONGKIR_FLAT + '"></div></div><div class="medan"><label>Batas bayar (jam)</label><input class="input" name="BATAS_BAYAR_JAM" type="number" min="1" value="' + t.BATAS_BAYAR_JAM + '"></div></div>' +
            '<div class="grid-2"><div class="medan"><label>Batas "stok menipis"</label><input class="input" name="STOK_MENIPIS" type="number" min="0" value="' + t.STOK_MENIPIS + '"></div><div class="medan"><label>Arsipkan pesanan final setelah (hari)</label><input class="input" name="ARSIP_HARI" type="number" min="2" value="' + t.ARSIP_HARI + '"></div></div>') +
          kartu('rekening', 'bank', ['#FEF3C7', '#B45309'], 'Rekening Transfer Manual', 'Ditampilkan saat customer memilih transfer', '',
            '<div data-rek>' + (d.rekening.length ? d.rekening : [{ bank: '', nomor: '', atasNama: '' }]).map(barisRek).join('') + '</div><button type="button" class="btn hantu kecil" data-tambah-rek>' + ikon('tambah', 'k') + 'Tambah rekening</button>') +
          kartu('notif', 'lonceng', ['#E0F2FE', '#0369A1'], 'Notifikasi Otomatis', 'Kejadian × kanal. Antrean: ' + d.antrean.Antri + ' menunggu · ' + d.antrean.Terkirim + ' terkirim · ' + d.antrean.Gagal + ' gagal', '',
            saklar('emailAktif', 'Kirim notifikasi email', 'Kuota harian MailApp tersisa: ' + (d.email.sisaKuota === null ? '-' : d.email.sisaKuota), d.email.aktif) +
            '<table class="tabel" style="margin-top:10px"><thead><tr><th>Kejadian</th><th class="tengah">WhatsApp</th><th class="tengah">Email</th><th></th></tr></thead><tbody>' + d.notif.event.map(function (e) { var m = d.notif.matriks[e.id] || {}; return '<tr data-ev="' + e.id + '"><td>' + esc(e.label) + '<span class="sub">' + (e.untuk === 'admin' ? 'ke admin' : 'ke customer') + '</span></td><td class="tengah"><input type="checkbox" class="centang" data-k="wa"' + (m.wa ? ' checked' : '') + ' aria-label="WhatsApp: ' + esc(e.label) + '"></td><td class="tengah"><input type="checkbox" class="centang" data-k="email"' + (m.email ? ' checked' : '') + ' aria-label="Email: ' + esc(e.label) + '"></td><td class="ka"><button type="button" class="btn hantu kecil" data-tpl="' + e.id + '">Template</button></td></tr>'; }).join('') + '</tbody></table>') +
          kartu('google', 'orang', ['#F1F5F9', '#475569'], 'Login dengan Google', 'Opsional · admin masuk memakai akun Google terdaftar', '',
            '<div class="medan"><label>Google OAuth Client ID</label><input class="input mono" name="GOOGLE_CLIENT_ID" value="' + esc(d.google.clientId) + '" placeholder="xxxx.apps.googleusercontent.com"><span class="redup kecil">Daftarkan alamat GitHub Pages sebagai Authorized JavaScript origin. Kosongkan untuk mematikan.</span></div>') +
          '</div>';
        var tpl = {}; d.notif.event.forEach(function (e) { tpl[e.id] = { subjek: e.subjek, pesan: e.pesan }; });
        ctx.el.onchange = function (e) { if (e.target.name === 'provider') $$('[data-prov]', ctx.el).forEach(function (x) { x.hidden = x.dataset.prov !== e.target.value; }); };
        ctx.el.onclick = function (e) {
          var lh = e.target.closest('[data-lihat]'); if (lh) { var i = lh.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password'; return; }
          if (e.target.closest('[data-tambah-rek]')) { $('[data-rek]', ctx.el).insertAdjacentHTML('beforeend', barisRek({ bank: '', nomor: '', atasNama: '' })); return; }
          var hr = e.target.closest('[data-hapus-rek]'); if (hr) { hr.closest('.baris-rek').remove(); return; }
          var hk = e.target.closest('[data-hapus-kunci]'); if (hk) { var kn = hk.dataset.hapusKunci; return UI.konfirmasi({ judul: 'Hapus kunci tersimpan?', pesan: 'Integrasi terkait berhenti bekerja sampai kunci baru diisi.', bahaya: true, ya: 'Hapus' }).then(function (ok) { if (ok) { var r = {}; r[kn] = '__HAPUS__'; simpan('pg', {}, r, hk); } }); }
          var tp = e.target.closest('[data-tpl]'); if (tp) return editTemplate(tp.dataset.tpl, tpl, d);
          var ts = e.target.closest('[data-tes]'); if (ts) { e.preventDefault(); var fm = ts.closest('form'); UI.tombolMuat(ts, true); API.panggil('integrasi.tes', ts.dataset.tes === 'wa' ? { jenis: 'wa', tujuan: fm.tujuan.value } : { jenis: 'pg', provider: fm.provider.value }).then(function (r) { UI.toast(r.pesan, r.ok ? 'sukses' : 'galat', 6000); }, UI.galat).then(function () { UI.tombolMuat(ts, false); }); return; }
          var sv = e.target.closest('[data-segarkan-server]'); if (sv) { UI.tombolMuat(sv, true); API.panggil('sistem.segarkan', {}).then(function (r) { Data.hapusSemua(); UI.toast(r.pesan, 'sukses'); Router.muatUlang(); }, UI.galat).then(function () { UI.tombolMuat(sv, false); }); return; }
          var s = e.target.closest('[data-simpan]'); if (!s) return; e.preventDefault();
          var id = s.dataset.simpan, f = $('[data-form="' + id + '"]', ctx.el), nilai = {}, rahasia = {};
          if (id === 'pg') { nilai = { aktif: f.aktif.checked, provider: f.provider.value, mode: f.mode.value }; rahasia = { MIDTRANS_SERVER_KEY: f.MIDTRANS_SERVER_KEY.value, XENDIT_SECRET_KEY: f.XENDIT_SECRET_KEY.value }; }
          if (id === 'wa') { nilai = { aktif: f.aktif.checked }; rahasia = { FONNTE_TOKEN: f.FONNTE_TOKEN.value }; }
          if (id === 'toko') ['NAMA_TOKO', 'TAGLINE', 'ALAMAT_TOKO', 'WA_ADMIN', 'EMAIL_ADMIN', 'APP_URL', 'ONGKIR_FLAT', 'BATAS_BAYAR_JAM', 'STOK_MENIPIS', 'ARSIP_HARI'].forEach(function (k) { nilai[k] = f[k].value.trim(); });
          if (id === 'rekening') nilai = { rekening: $$('.baris-rek', f).map(function (r) { return { bank: $('[data-b]', r).value.trim(), nomor: $('[data-n]', r).value.trim(), atasNama: $('[data-a]', r).value.trim() }; }) };
          if (id === 'notif') { var mt = {}; $$('[data-ev]', f).forEach(function (r) { mt[r.dataset.ev] = { wa: $('[data-k=wa]', r).checked, email: $('[data-k=email]', r).checked }; }); nilai = { matriks: mt, template: tpl }; simpan('email', { aktif: f.emailAktif.checked }, {}, null, true); }
          if (id === 'google') { rahasia = { GOOGLE_CLIENT_ID: f.GOOGLE_CLIENT_ID.value.trim() || (d.google.clientId ? '__HAPUS__' : '') }; }
          simpan(id, nilai, rahasia, s);
        };
        function simpan(bagian, nilai, rahasia, tombol, diam) {
          if (tombol) UI.tombolMuat(tombol, true);
          return T('integrasi.simpan', { bagian: bagian, nilai: nilai, rahasia: rahasia }, { sesudah: [['integrasi.data', {}]] }).then(function () { if (!diam) { UI.toast('Pengaturan disimpan.', 'sukses'); Router.muatUlang(); } }, function (er) { if (tombol) UI.tombolMuat(tombol, false); var f = tombol && tombol.closest('form'); if (!f || !UI.tandaiGalat(f, er)) UI.galat(er); });
        }
      });
    }
  });
  function barisRek(r) { return '<div class="baris-rek"><input class="input" data-b placeholder="Bank" value="' + esc(r.bank) + '"><input class="input" data-n placeholder="No. rekening" inputmode="numeric" value="' + esc(r.nomor) + '"><input class="input" data-a placeholder="Atas nama" value="' + esc(r.atasNama) + '"><button type="button" class="btn hantu ikon" data-hapus-rek aria-label="Hapus rekening" style="color:var(--bahaya)">' + ikon('hapus', 'k') + '</button></div>'; }
  function editTemplate(id, tpl, d) {
    var e = d.notif.event.filter(function (x) { return x.id === id; })[0];
    var m = UI.buka({ judul: 'Template: ' + e.label, lebar: true, isi: '<div class="medan"><label>Subjek email</label><input class="input" data-s value="' + esc(tpl[id].subjek) + '"></div><div class="medan"><label>Isi pesan (WhatsApp & email)</label><textarea class="textarea" rows="8" data-p>' + esc(tpl[id].pesan) + '</textarea><span class="redup kecil">Variabel: {nama} {id} {total} {toko} {link} {invoice} {instruksi} {catatan} {alasan} {hp} {metode} {statusBayar}. Gunakan *teks* untuk huruf tebal di WhatsApp.</span></div>', kaki: '<button class="btn kedua" data-tutup>Batal</button><button class="btn" data-ok>Terapkan</button>' });
    $('[data-ok]', m.el).onclick = function () { tpl[id] = { subjek: $('[data-s]', m.el).value, pesan: $('[data-p]', m.el).value }; m.tutup(); UI.toast('Template diterapkan. Tekan Simpan pada kartu Notifikasi.', 'info'); };
  }
})(window, document);
