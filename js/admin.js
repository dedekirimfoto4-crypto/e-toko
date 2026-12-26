/* admin.js — dashboard E-TOKO: sesi, cangkang (sidebar RBAC), login 1 panggilan, dashboard ringkasan, grafik SVG, polling adaptif.
 * Pola gas-scale-turbo2 §4.3–4.6: boot tunggal, F5 tanpa menunggu, prefetch per niat, Q()/T() saja. */
(function (W, D) {
  'use strict';
  var $ = U.$, $$ = U.$$, esc = U.esc, rp = U.rp;
  var A = W.ADM = { halaman: {} };

  /* ================= sesi admin ================= */
  var Sesi = W.Sesi = {
    uid: 'anon', me: null, boot: null, _t: '',
    token: function () { return this._t; },
    muat: function () { try { this._t = sessionStorage.getItem('etoko_tok') || localStorage.getItem('etoko_tok') || ''; this.uid = sessionStorage.getItem('etoko_uid') || localStorage.getItem('etoko_uid') || 'anon'; } catch (e) { } return !!this._t; },
    simpanToken: function (t) { this._t = t; try { (localStorage.getItem('etoko_tok') ? localStorage : sessionStorage).setItem('etoko_tok', t); } catch (e) { } },
    simpan: function (t, me, ingat) { this._t = t; this.uid = me.id; try { var s = ingat ? localStorage : sessionStorage; s.setItem('etoko_tok', t); s.setItem('etoko_uid', me.id); } catch (e) { } },
    terapkanBoot: function (b) { this.boot = b; this.me = b.me; this.uid = b.me.id; try { sessionStorage.setItem('boot_' + b.me.id, JSON.stringify(b)); } catch (e) { } Cangkang.gambar(); },
    bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('boot_' + this.uid) || 'null'); } catch (e) { return null; } },
    hapus: function () { Data.hapusSemua(); try { ['etoko_tok', 'etoko_uid'].forEach(function (k) { sessionStorage.removeItem(k); localStorage.removeItem(k); }); sessionStorage.removeItem('boot_' + this.uid); } catch (e) { } this._t = ''; this.me = null; this.boot = null; this.uid = 'anon'; Router.HST = {}; },
    berakhir: function (pesan) { if (!this._t && !this.me) return; this.hapus(); UI.toast(pesan || 'Sesi berakhir. Silakan masuk lagi.', 'peringatan'); Router.ke('#/masuk'); },
    bisa: function (id) { return !!(this.boot && this.boot.menu.some(function (m) { return m.id === id; })); }
  };

  /* ================= cangkang: sidebar, topbar, lonceng ================= */
  var Cangkang = W.Cangkang = {
    gambar: function () {
      var b = Sesi.boot; if (!b) return;
      $$('[data-nama-toko]').forEach(function (e) { e.textContent = b.toko.nama; }); W.NAMA_TOKO = b.toko.nama;
      $('[data-peran]').textContent = b.me.peran === 'Owner' ? 'Owner' : 'Admin';
      var badge = { pesanan: b.badge.pesanan };
      $('#menu').innerHTML = b.menu.map(function (m) { return '<a href="#/' + m.id + '" data-menu="' + m.id + '">' + ikon(m.ikon) + '<span>' + esc(m.label) + '</span>' + (badge[m.id] ? '<b class="badge">' + badge[m.id] + '</b>' : '') + '</a>'; }).join('');
      $('#profil').innerHTML = '<span class="avatar">' + esc(U.inisial(b.me.nama)) + '</span><div><b>' + esc(b.me.nama) + '</b><small>' + esc(b.me.email) + '</small></div>';
      var n = b.badge.pesanan + b.badge.verifikasi; $('.titik-merah').hidden = !n;
      $('#lonceng-menu').innerHTML = (b.badge.pesanan ? '<a href="#/pesanan?status=Baru">' + ikon('pesanan') + '<span><b>' + b.badge.pesanan + ' pesanan baru</b><br><span class="redup kecil">Menunggu diproses</span></span></a>' : '') + (b.badge.verifikasi ? '<a href="#/pesanan?bayar=Menunggu%20Verifikasi">' + ikon('struk') + '<span><b>' + b.badge.verifikasi + ' bukti transfer</b><br><span class="redup kecil">Perlu diverifikasi</span></span></a>' : '') + (n ? '' : '<p class="redup kecil" style="padding:10px">Tidak ada pemberitahuan baru.</p>');
      if (W.MODE_DEMO && !$('.samping .demo-adm')) $('.samping-kepala div').insertAdjacentHTML('beforeend', ' <span class="lencana l-proses demo-adm" style="margin-top:4px">Mode demo</span>');
      this.aktif();
    },
    aktif: function () { var id = Router.kini && Router.kini.id; $$('#menu a').forEach(function (a) { a.classList.toggle('aktif', a.dataset.menu === id); }); },
    waktu: function () { var e = $('#diperbarui'); if (e) e.textContent = Cangkang.t ? 'Diperbarui ' + U.relatif(new Date(Cangkang.t + 7 * 3600e3).toISOString().slice(0, 19).replace('T', ' ')) : ''; }
  };
  setInterval(function () { Cangkang.waktu(); }, 30000);
  D.addEventListener('click', function (e) {
    if (e.target.closest('[data-buka-samping]')) D.body.classList.add('buka-menu');
    if (e.target.closest('[data-tutup-samping]') || e.target.closest('#menu a')) D.body.classList.remove('buka-menu');
    if (e.target.closest('[data-keluar]')) { UI.konfirmasi({ judul: 'Keluar dari dashboard?', pesan: 'Anda perlu masuk lagi untuk membuka dashboard.', ya: 'Keluar' }).then(function (ok) { if (ok) { Sesi.hapus(); Router.ke('#/masuk'); } }); }
    var l = e.target.closest('[data-lonceng]'), m = $('#lonceng-menu'); if (l) { m.hidden = !m.hidden; return; } if (m && !m.hidden && !e.target.closest('#lonceng-menu')) m.hidden = true;
    if (e.target.closest('[data-segarkan]')) segarkan(e.target.closest('[data-segarkan]'));
    if (e.target.closest('#profil')) gantiSandi();
  });
  function segarkan(b) {
    var h = Router.hal[Router.kini.id]; if (!h || !h.muat) return Router.muatUlang();
    b.classList.add('memuat');
    var daftar = h.muat(Router.HST[Router.kini.id] || {});
    Promise.all(daftar.map(function (x) { return API.panggil(x[0], Object.assign({ _fresh: true }, x[1]), { diam: true }).then(function (d) { Data.isi(x[0], x[1], d); }); }))
      .then(function () { Cangkang.t = Date.now(); Cangkang.waktu(); Router.muatUlang(); UI.toast('Data diperbarui.', 'info', 1600); }, UI.galat).then(function () { b.classList.remove('memuat'); });
    API.panggil('auth.boot', { _fresh: true }, { diam: true }).then(function (bt) { Sesi.terapkanBoot(bt); }).catch(function () { });
  }
  function gantiSandi() {
    if (Sesi.me && Sesi.me.id === 'darurat') return UI.toast('Sandi akses darurat diganti lewat editor Apps Script.', 'info');
    var m = UI.buka({ judul: 'Ganti kata sandi', isi: '<form data-f novalidate><div class="medan"><label>Kata sandi lama</label><input class="input" type="password" name="lama" autocomplete="current-password"></div><div class="medan"><label>Kata sandi baru</label><input class="input" type="password" name="baru" autocomplete="new-password" placeholder="Minimal 8 karakter, huruf & angka"></div></form>', kaki: '<button class="btn kedua" data-tutup>Batal</button><button class="btn" data-ok>Simpan</button>' });
    $('[data-ok]', m.el).onclick = function () { var f = $('[data-f]', m.el), b = this; UI.tombolMuat(b, true); T('auth.gantiSandi', { lama: f.lama.value, baru: f.baru.value }).then(function (r) { m.tutup(); UI.toast(r.pesan, 'sukses'); }, function (er) { UI.tombolMuat(b, false); if (!UI.tandaiGalat(f, er)) UI.galat(er); }); };
  }

  /* ================= grafik SVG (dataviz: satu warna, garis 2px, kisi samar, tooltip) ================= */
  var Grafik = W.Grafik = {
    skala: function (maks) { if (maks <= 0) return { maks: 1, langkah: [0, 1] }; var p = Math.pow(10, Math.floor(Math.log10(maks))), n = maks / p, s = n <= 1.2 ? 1.2 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 4 ? 4 : n <= 5 ? 5 : n <= 6 ? 6 : n <= 8 ? 8 : 10, m = s * p; return { maks: m, langkah: [0, m / 4, m / 2, m * 3 / 4, m] }; },
    garis: function (el, seri, o) {
      o = o || {}; var W_ = el.clientWidth || 600, H = o.tinggi || 260, kiri = 58, kanan = 12, atas = 14, bawah = 28, w = W_ - kiri - kanan, h = H - atas - bawah;
      var sk = Grafik.skala(Math.max.apply(null, seri.map(function (d) { return d.nilai; }).concat([0]))), n = seri.length;
      var x = function (i) { return kiri + (n < 2 ? w / 2 : i * w / (n - 1)); }, y = function (v) { return atas + h - v / sk.maks * h; };
      var titik = seri.map(function (d, i) { return [x(i), y(d.nilai)]; }), jalur = titik.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
      var tiap = Math.max(1, Math.ceil(n / (W_ < 520 ? 5 : 10)));
      el.innerHTML = '<svg viewBox="0 0 ' + W_ + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Grafik') + '"><defs><linearGradient id="gradien-seri" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4F46E5" stop-opacity=".18"/><stop offset="1" stop-color="#4F46E5" stop-opacity="0"/></linearGradient></defs>' +
        '<g class="kisi">' + sk.langkah.map(function (v) { return '<line x1="' + kiri + '" x2="' + (W_ - kanan) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>'; }).join('') + '</g>' +
        '<g class="sumbu">' + sk.langkah.map(function (v) { return '<text x="' + (kiri - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + esc(o.fmt ? o.fmt(v) : v) + '</text>'; }).join('') + seri.map(function (d, i) { return i % tiap ? '' : '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(d.label) + '</text>'; }).join('') + '</g>' +
        (n > 1 ? '<path class="isian" d="' + jalur + 'L' + x(n - 1) + ' ' + y(0) + 'L' + x(0) + ' ' + y(0) + 'Z"/>' : '') + '<path class="garis-seri" d="' + jalur + '"/>' +
        '<line class="silang" x1="0" x2="0" y1="' + atas + '" y2="' + (atas + h) + '" visibility="hidden"/><circle class="titik" r="5" visibility="hidden"/><rect class="sasaran" x="' + kiri + '" y="' + atas + '" width="' + w + '" height="' + h + '"/></svg><div class="tip" hidden></div>';
      var svg = el.querySelector('svg'), tip = el.querySelector('.tip'), sil = el.querySelector('.silang'), bul = el.querySelector('.titik');
      function gerak(ev) {
        var r = svg.getBoundingClientRect(), px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left, sx = px * W_ / r.width, i = Math.max(0, Math.min(n - 1, Math.round((sx - kiri) / (w / Math.max(1, n - 1)))));
        var p = titik[i]; sil.setAttribute('x1', p[0]); sil.setAttribute('x2', p[0]); sil.setAttribute('visibility', 'visible'); bul.setAttribute('cx', p[0]); bul.setAttribute('cy', p[1]); bul.setAttribute('visibility', 'visible');
        tip.hidden = false; tip.style.left = (p[0] * r.width / W_) + 'px'; tip.style.top = (p[1] * r.height / H) + 'px'; tip.innerHTML = esc(seri[i].judul || seri[i].label) + '<b>' + esc(o.fmtTip ? o.fmtTip(seri[i].nilai) : seri[i].nilai) + '</b>' + (seri[i].ket ? '<span style="color:#94A3B8">' + esc(seri[i].ket) + '</span>' : '');
      }
      function keluar() { tip.hidden = true; sil.setAttribute('visibility', 'hidden'); bul.setAttribute('visibility', 'hidden'); }
      var s = el.querySelector('.sasaran'); s.addEventListener('mousemove', gerak); s.addEventListener('touchstart', gerak, { passive: true }); s.addEventListener('touchmove', gerak, { passive: true }); s.addEventListener('mouseleave', keluar); s.addEventListener('touchend', function () { setTimeout(keluar, 1500); });
    },
    batang: function (el, seri, o) {
      o = o || {}; var W_ = el.clientWidth || 600, H = o.tinggi || 280, kiri = 58, kanan = 8, atas = 14, bawah = 28, w = W_ - kiri - kanan, h = H - atas - bawah, n = Math.max(1, seri.length);
      var sk = Grafik.skala(Math.max.apply(null, seri.map(function (d) { return d.nilai; }).concat([0]))), slot = w / n, lb = Math.max(2, Math.min(44, slot - 2)), y = function (v) { return atas + h - v / sk.maks * h; };
      var tiap = Math.max(1, Math.ceil(n / (W_ < 520 ? 5 : 12)));
      el.innerHTML = '<svg viewBox="0 0 ' + W_ + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Grafik batang') + '"><g class="kisi">' + sk.langkah.map(function (v) { return '<line x1="' + kiri + '" x2="' + (W_ - kanan) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>'; }).join('') + '</g>' +
        '<g class="sumbu">' + sk.langkah.map(function (v) { return '<text x="' + (kiri - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + esc(o.fmt ? o.fmt(v) : v) + '</text>'; }).join('') + seri.map(function (d, i) { return i % tiap ? '' : '<text x="' + (kiri + slot * i + slot / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(d.label) + '</text>'; }).join('') + '</g>' +
        seri.map(function (d, i) { var x0 = kiri + slot * i + (slot - lb) / 2, y0 = y(d.nilai), tg = atas + h - y0, r = Math.min(4, lb / 2, tg); return tg <= 0 ? '' : '<path class="batang" data-i="' + i + '" d="M' + x0 + ' ' + (atas + h) + 'V' + (y0 + r) + 'Q' + x0 + ' ' + y0 + ' ' + (x0 + r) + ' ' + y0 + 'H' + (x0 + lb - r) + 'Q' + (x0 + lb) + ' ' + y0 + ' ' + (x0 + lb) + ' ' + (y0 + r) + 'V' + (atas + h) + 'Z"/>'; }).join('') +
        seri.map(function (d, i) { return '<rect class="sasaran" data-i="' + i + '" x="' + (kiri + slot * i) + '" y="' + atas + '" width="' + slot + '" height="' + h + '"/>'; }).join('') + '</svg><div class="tip" hidden></div>';
      var svg = el.querySelector('svg'), tip = el.querySelector('.tip');
      svg.addEventListener('mousemove', function (ev) {
        var t = ev.target.closest('.sasaran'); if (!t) return; var i = +t.dataset.i, d = seri[i], r = svg.getBoundingClientRect();
        $$('.batang', svg).forEach(function (b) { b.classList.toggle('redup', +b.dataset.i !== i); });
        tip.hidden = false; tip.style.left = ((kiri + slot * i + slot / 2) * r.width / W_) + 'px'; tip.style.top = (y(d.nilai) * r.height / H) + 'px'; tip.innerHTML = esc(d.judul || d.label) + '<b>' + esc(o.fmtTip ? o.fmtTip(d.nilai) : d.nilai) + '</b>' + (d.ket ? '<span style="color:#94A3B8">' + esc(d.ket) + '</span>' : '');
      });
      svg.addEventListener('mouseleave', function () { tip.hidden = true; $$('.batang', svg).forEach(function (b) { b.classList.remove('redup'); }); });
    }
  };

  /* ================= halaman: MASUK ================= */
  var MASUK_HTML = function (g) {
    return '<div class="masuk"><div class="masuk-kiri"><span class="logo-kotak" style="width:48px;height:48px;font-size:18px">ET</span><div><h2>Kelola toko Anda dari satu tempat</h2><p>Produk, pesanan, pembayaran, pelanggan, dan laporan penjualan E-TOKO dalam satu dashboard.</p></div><p class="kecil">© ' + new Date().getFullYear() + ' <span data-nama-toko>E-TOKO</span></p>' +
      '<svg class="pola" viewBox="0 0 200 200" fill="none" stroke="#fff" stroke-width="3"><path d="M50 70h100l-10 100H60Z"/><path d="M75 70V55a25 25 0 0 1 50 0v15"/><circle cx="100" cy="115" r="18"/><path d="M20 20h40M140 180h40M170 30v40"/></svg></div>' +
      '<div class="masuk-kanan"><form class="form-masuk" data-masuk novalidate><span class="logo-kotak" style="margin-bottom:18px">ET</span><h1>Masuk ke Dashboard</h1><p class="redup" style="margin-bottom:22px">Khusus Owner dan staf toko.</p><div data-galat></div>' +
      '<div class="medan"><label for="m-email">Email</label><input class="input" id="m-email" name="email" type="email" autocomplete="username" required placeholder="nama@toko.id"></div>' +
      '<div class="medan"><label for="m-sandi">Kata sandi</label><div style="position:relative"><input class="input" id="m-sandi" name="sandi" type="password" autocomplete="current-password" required style="padding-right:44px"><button type="button" class="btn hantu ikon kecil" data-lihat aria-label="Tampilkan sandi" style="position:absolute;right:3px;top:3px">' + ikon('mata', 'k') + '</button></div></div>' +
      '<label class="baris kecil" style="gap:8px;margin:-4px 0 18px;cursor:pointer"><input type="checkbox" class="centang" name="ingat"> Ingat saya di perangkat ini</label>' +
      '<button class="btn besar penuh" data-btn-masuk>Masuk</button>' + (g ? '<div class="pemisah">atau</div><div id="tombol-google" style="display:flex;justify-content:center"></div>' : '') +
      (W.MODE_DEMO ? '<div class="akun-demo"><b>Mode demo.</b> Coba: <button type="button" data-demo="owner@etoko.demo">Owner</button> · <button type="button" data-demo="staf@etoko.demo">Admin (Produk & Pesanan)</button> · <button type="button" data-demo="gudang@etoko.demo">Admin (Pesanan)</button> — sandi <code>demo12345</code></div>' : '') +
      '<p class="redup kecil" style="margin-top:20px;text-align:center"><a href="./index.html">← Kembali ke etalase</a></p></form></div></div>';
  };
  function tampilkanMasuk() {
    $('#cangkang').hidden = true; var L = $('#layar-masuk'); L.hidden = false; D.title = 'Masuk — Dashboard';
    API.hangatkan('admin');                                                  // mesin GAS bangun selagi user mengetik
    Q('auth.config', {}, { ttl: 3600e3 }).then(function (c) { $$('[data-nama-toko]').forEach(function (e) { e.textContent = c.nama; }); if (c.google) pasangGoogle(c.google); }).catch(function () { });
    L.innerHTML = MASUK_HTML(false);
    var f = $('[data-masuk]', L);
    setTimeout(function () { f.email.focus(); }, 50);
    L.onclick = function (e) {
      var d = e.target.closest('[data-demo]'); if (d) { f.email.value = d.dataset.demo; f.sandi.value = 'demo12345'; f.requestSubmit(); }
      var lh = e.target.closest('[data-lihat]'); if (lh) { f.sandi.type = f.sandi.type === 'password' ? 'text' : 'password'; lh.innerHTML = ikon(f.sandi.type === 'password' ? 'mata' : 'matatutup', 'k'); }
    };
    f.onsubmit = function (e) {
      e.preventDefault(); var b = $('[data-btn-masuk]', f); $('[data-galat]', f).innerHTML = '';
      if (!U.emailValid(f.email.value) && f.email.value.trim() !== 'darurat') return UI.tandaiGalat(f, { fields: { email: 'Masukkan email yang valid.' } });
      if (!f.sandi.value) return UI.tandaiGalat(f, { fields: { sandi: 'Masukkan kata sandi.' } });
      UI.tombolMuat(b, true); masuk({ email: f.email.value.trim(), sandi: f.sandi.value }, f.ingat.checked).catch(function (er) { UI.tombolMuat(b, false); $('[data-galat]', f).innerHTML = '<div class="alert-galat">' + ikon('awas', 'k') + '<span>' + esc(er.message) + '</span></div>'; });
    };
  }
  /* [turbo2] login → boot → halaman awal dalam SATU panggilan */
  function masuk(kred, ingat) {
    Data.hapusSemua();
    var tujuan = (Router.HST._tujuan || 'dashboard'), muat = (Router.hal[tujuan] && Router.hal[tujuan].muat) ? Router.hal[tujuan].muat({}) : [];
    return T('auth.login', kred, { lengkap: true, sesudah: [['auth.boot', {}]].concat(muat) }).then(function (res) {
      Sesi.simpan(res.data.token, res.data.me, ingat);
      var boot = res.sesudah && res.sesudah[0];
      if (boot && boot.ok) Sesi.terapkanBoot(boot.data); else return Q('auth.boot', {}).then(function (b) { Sesi.terapkanBoot(b); });
    }).then(function () { Cangkang.t = Date.now(); var t = Sesi.bisa(tujuan) ? tujuan : Sesi.boot.menu[0].id; UI.toast('Selamat datang, ' + Sesi.me.nama + '!', 'sukses', 2200); Router.ke('#/' + t); });
  }
  function pasangGoogle(clientId) {
    var f = $('[data-masuk]'); if (!f || $('#tombol-google')) return;
    $('[data-btn-masuk]', f).insertAdjacentHTML('afterend', '<div class="pemisah">atau</div><div id="tombol-google" style="display:flex;justify-content:center"></div>');
    var s = D.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = function () { try { google.accounts.id.initialize({ client_id: clientId, callback: function (r) { masuk({ idToken: r.credential }, false).catch(function (er) { $('[data-galat]').innerHTML = '<div class="alert-galat">' + ikon('awas', 'k') + '<span>' + esc(er.message) + '</span></div>'; }); } }); google.accounts.id.renderButton(D.getElementById('tombol-google'), { theme: 'outline', size: 'large', text: 'signin_with', locale: 'id', width: 320 }); } catch (e) { } };
    D.head.appendChild(s);
  }

  /* ================= halaman: DASHBOARD ================= */
  function delta(v) { return '<span class="delta ' + (v > 0 ? 'naik' : v < 0 ? 'turun' : 'datar') + '">' + (v > 0 ? '+' : '') + v + '% vs kemarin</span>'; }
  function kpi(label, nilai, ik, warna, d) { return '<div class="kartu kartu-kpi"><div class="baris antara"><span class="label-kpi">' + label + '</span><span class="ikon-bulat" style="background:' + warna[0] + ';color:' + warna[1] + '">' + ikon(ik) + '</span></div><div class="nilai">' + nilai + '</div>' + (d === null ? '<span class="delta datar">Total saat ini</span>' : delta(d)) + '</div>'; }
  A.lencana = function (s) { return '<span class="lencana ' + U.lStatus(s) + '">' + esc(s) + '</span>'; };
  Router.daftar('dashboard', {
    judul: 'Dashboard Ringkasan',
    muat: function (q) { return [['dash.data', { hari: q.hari || 7 }]]; },
    kerangka: function () { return '<div class="kpi">' + [1, 2, 3, 4].map(function () { return '<div class="kartu kartu-kpi"><div class="sk" style="height:14px;width:60%"></div><div class="sk" style="height:30px;width:80%;margin:12px 0"></div><div class="sk" style="height:18px;width:50%"></div></div>'; }).join('') + '</div><div class="kartu isi"><div class="sk" style="height:280px"></div></div>'; },
    render: function (ctx) {
      var st = ctx.st; st.hari = st.hari || 7;
      return Q('dash.data', { hari: st.hari }).then(function (d) {
        if (ctx.basi()) return; var k = d.kpi;
        ctx.el.innerHTML = '<div class="kpi">' + kpi('Penjualan Hari Ini', rp(k.penjualan), 'uang', ['#EEF2FF', '#4F46E5'], k.penjualanDelta) + kpi('Transaksi Hari Ini', U.angka(k.transaksi), 'struk', ['#DCFCE7', '#047857'], k.transaksiDelta) + kpi('Pesanan Baru', U.angka(k.pesananBaru), 'truk', ['#FEF3C7', '#B45309'], null) + kpi('Customer Baru', U.angka(k.customerBaru), 'orangtambah', ['#E0F2FE', '#0369A1'], k.customerDelta) + '</div>' +
          '<section class="kartu"><div class="kartu-kepala"><div><h3>Grafik Penjualan</h3><p class="redup kecil">Pendapatan dari pesanan lunas per hari</p></div><div class="baris" style="gap:8px"><div class="segmen" data-hari><button class="' + (st.hari === 7 ? 'aktif' : '') + '" data-h="7">7 Hari</button><button class="' + (st.hari === 30 ? 'aktif' : '') + '" data-h="30">30 Hari</button></div><button class="btn hantu kecil" data-tabel-grafik>' + ikon('grid', 'k') + 'Tabel</button></div></div><div style="padding:16px 18px 12px"><div class="grafik" data-grafik></div><div data-tabel hidden></div></div></section>' +
          '<div class="dua"><section class="kartu"><div class="kartu-kepala"><h3>Pesanan Terbaru</h3>' + (Sesi.bisa('pesanan') ? '<a href="#/pesanan" class="kecil tebal">Lihat semua</a>' : '') + '</div><div class="tabel-bungkus"><table class="tabel responsif"><thead><tr><th>ID Pesanan</th><th>Customer</th><th class="ka">Total</th><th>Status</th></tr></thead><tbody>' +
          (d.terbaru.length ? d.terbaru.map(function (t) { return '<tr class="klik" data-buka-pesanan="' + esc(t.id) + '"><td class="utama-sel mono">' + esc(t.id) + '</td><td data-label="Customer">' + esc(t.nama) + '</td><td data-label="Total" class="ka rp">' + rp(t.total) + '</td><td data-label="Status">' + A.lencana(t.statusPesanan) + '</td></tr>'; }).join('') : '<tr><td colspan="4">' + UI.kosong('Belum ada pesanan', '') + '</td></tr>') + '</tbody></table></div></section>' +
          '<section class="kartu"><div class="kartu-kepala"><h3>Perlu Tindakan</h3><span class="lencana">' + (d.tindakan.verifikasi.length + d.tindakan.stok.length) + ' item</span></div><div style="padding:16px">' +
          d.tindakan.verifikasi.map(function (t) { return '<div class="item-tindakan"><div class="dorong"><span class="lencana l-verif">Verifikasi Pembayaran</span><b style="margin-top:6px">' + esc(t.id) + ' · ' + rp(t.total) + '</b><span class="redup kecil">' + esc(t.nama) + ' · ' + U.relatif(t.tanggal) + '</span></div><button class="btn kecil" data-buka-pesanan="' + esc(t.id) + '">Cek</button></div>'; }).join('') +
          d.tindakan.stok.map(function (p) { return '<div class="item-tindakan"><div class="dorong"><span class="lencana ' + (p.stok > 0 ? 'l-menipis' : 'l-batal') + '">' + (p.stok > 0 ? 'Stok Menipis' : 'Stok Habis') + '</span><b style="margin-top:6px">' + esc(p.nama) + '</b><span class="redup kecil">Sisa ' + p.stok + ' unit</span></div>' + (Sesi.bisa('produk') ? '<button class="btn kedua kecil" data-restok="' + esc(p.id) + '" data-nama="' + esc(p.nama) + '" data-stok="' + p.stok + '">Restok</button>' : '') + '</div>'; }).join('') +
          (d.tindakan.verifikasi.length + d.tindakan.stok.length ? '' : UI.kosong('Semua beres', 'Tidak ada pembayaran yang menunggu atau stok yang menipis.')) + '</div></section></div>' +
          '<section class="kartu" style="margin-top:20px"><div class="kartu-kepala"><h3>Produk Terlaris</h3><span class="redup kecil">' + st.hari + ' hari terakhir</span></div><div style="padding:16px">' + (d.terlaris.length ? '<div class="terlaris">' + d.terlaris.map(function (p) { return '<div class="kartu-laris"><img src="' + esc(U.gambar(p, 120)) + '" alt=""><div style="min-width:0"><b>' + esc(p.nama) + '</b><span class="redup kecil">' + rp(p.harga) + '</span></div><span class="jumlah">' + p.terjual + '<small>terjual</small></span></div>'; }).join('') + '</div>' : UI.kosong('Belum ada penjualan', 'Produk terlaris muncul setelah ada pesanan lunas.')) + '</div></section>';
        var seri = d.grafik.map(function (g) { return { label: U.tglPendek(g.tanggal), judul: U.hariKe(g.tanggal) + ', ' + U.tgl(g.tanggal, false), nilai: g.nilai, ket: g.transaksi + ' transaksi' }; });
        ctx.nanti(function () { Grafik.garis($('[data-grafik]', ctx.el), seri, { label: 'Pendapatan per hari', fmt: U.rpRingkas, fmtTip: rp }); });
        $('[data-tabel]', ctx.el).innerHTML = '<table class="tabel"><thead><tr><th>Tanggal</th><th class="ka">Transaksi</th><th class="ka">Pendapatan</th></tr></thead><tbody>' + d.grafik.map(function (g) { return '<tr><td>' + U.tgl(g.tanggal, false) + '</td><td class="ka">' + g.transaksi + '</td><td class="ka rp">' + rp(g.nilai) + '</td></tr>'; }).join('') + '</tbody></table>';
        ctx.el.onclick = function (e) {
          var h = e.target.closest('[data-h]'); if (h) { st.hari = +h.dataset.h; Router.tampilkan({ diam: true }); return; }
          if (e.target.closest('[data-tabel-grafik]')) { var t = $('[data-tabel]', ctx.el), g = $('[data-grafik]', ctx.el); t.hidden = !t.hidden; g.hidden = !t.hidden; return; }
          var p = e.target.closest('[data-buka-pesanan]'); if (p && Sesi.bisa('pesanan')) { A.bukaPesanan(p.dataset.bukaPesanan); return; }
          var r = e.target.closest('[data-restok]'); if (r) A.restok(r.dataset.restok, r.dataset.nama, +r.dataset.stok);
        };
      });
    }
  });
  A.restok = function (id, nama, stok) {
    var m = UI.buka({ judul: 'Restok ' + nama, isi: '<div class="medan"><label>Stok baru</label><input class="input" type="number" min="0" step="1" value="' + Math.max(stok, 0) + '" data-stok autofocus></div><p class="redup kecil">Isi jumlah stok yang tersedia sekarang (bukan penambahan).</p>', kaki: '<button class="btn kedua" data-tutup>Batal</button><button class="btn" data-ok>Simpan</button>' });
    $('[data-ok]', m.el).onclick = function () { var b = this; UI.tombolMuat(b, true); T('produk.stok', { id: id, stok: +$('[data-stok]', m.el).value }, { sesudah: Router.hal[Router.kini.id].muat(Router.HST[Router.kini.id] || {}) }).then(function () { m.tutup(); UI.toast('Stok ' + nama + ' diperbarui.', 'sukses'); Router.muatUlang(); }, function (er) { UI.tombolMuat(b, false); UI.galat(er); }); };
  };

  /* ================= router admin, prefetch niat, polling adaptif ================= */
  Router.cadangan = 'dashboard';
  Router.daftar('masuk', { judul: 'Masuk', render: function () { tampilkanMasuk(); } });
  Router.penjaga = function (id) {
    if (!Sesi._t) { if (id !== 'masuk') { Router.HST._tujuan = id; Router.ke('#/masuk'); return false; } return true; }
    if (id === 'masuk') { Router.ke('#/' + (Sesi.boot ? Sesi.boot.menu[0].id : 'dashboard')); return false; }
    if (Sesi.boot && !Sesi.bisa(id)) { Router.ke('#/' + Sesi.boot.menu[0].id); UI.toast('Anda belum diberi izin membuka modul ini.', 'peringatan'); return false; }
    return true;
  };
  Router.sebelum = function (id, r, def) {
    var masukL = id === 'masuk'; $('#cangkang').hidden = masukL; $('#layar-masuk').hidden = !masukL; if (!masukL) $('#layar-masuk').innerHTML = '';
    if (!masukL) { $('#judul-hal').textContent = typeof def.judul === 'function' ? def.judul({ q: r.q }) : def.judul; Object.keys(r.q).forEach(function (k) { (Router.HST[id] = Router.HST[id] || {})[k] = r.q[k]; }); }
    Cangkang.aktif();
  };
  Router.sesudah = function () { Cangkang.t = Cangkang.t || Date.now(); Cangkang.waktu(); };
  var niat = {};
  ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
    D.addEventListener(ev, function (e) {
      var a = e.target.closest && e.target.closest('#menu a'); if (!a) return;
      var id = a.dataset.menu, d = Router.hal[id]; if (!d || !d.muat || Date.now() - (niat[id] || 0) < 30000) return;
      niat[id] = Date.now(); Data.prefetch(d.muat(Router.HST[id] || {}), true);
    }, { passive: true });
  });
  /* polling ringan: 60 dtk saat aktif, 180 dtk saat diam > 2 menit; hanya bila tab terlihat */
  var aktifTerakhir = Date.now(), pesananTerakhir = null;
  ['mousemove', 'keydown', 'touchstart', 'scroll'].forEach(function (ev) { addEventListener(ev, function () { aktifTerakhir = Date.now(); }, { passive: true }); });
  (function cek() {
    var jeda = Date.now() - aktifTerakhir > 120000 ? 180000 : 60000;
    setTimeout(function () {
      if (Sesi._t && Sesi.boot && !D.hidden) API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
        if (pesananTerakhir !== null && b.badge.pesanan > pesananTerakhir) { UI.toast((b.badge.pesanan - pesananTerakhir) + ' pesanan baru masuk.', 'info'); if (A.pesananBaru) A.pesananBaru(b.badge.pesanan - pesananTerakhir); }
        pesananTerakhir = b.badge.pesanan; if (U.hash(b) !== U.hash(Sesi.boot)) Sesi.terapkanBoot(b);
      }).catch(function () { });
      cek();
    }, jeda);
  })();

  /* ================= mulai: F5 tanpa menunggu (boot tersimpan) ================= */
  D.addEventListener('DOMContentLoaded', function () {
    Inti.siap().then(function () {
      var ada = Sesi.muat(), bootLama = ada && Sesi.bootTersimpan();
      if (ada && bootLama) {
        Sesi.terapkanBoot(bootLama); pesananTerakhir = bootLama.badge.pesanan; Data.pulihkanSesi(); Router.mulai();
        API.panggil('auth.boot', {}, { diam: true }).then(function (b) { pesananTerakhir = b.badge.pesanan; if (U.hash(b) !== U.hash(bootLama)) Sesi.terapkanBoot(b); }).catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
      } else if (ada) {
        API.panggil('auth.boot', {}).then(function (b) { Sesi.terapkanBoot(b); pesananTerakhir = b.badge.pesanan; Router.mulai(); }, function () { Sesi.hapus(); Router.mulai(); });
      } else Router.mulai();
      if (Sesi.boot) setTimeout(function () { Data.prefetch(Sesi.boot.menu.slice(0, 5).reduce(function (a, m) { var d = Router.hal[m.id]; return d && d.muat ? a.concat(d.muat(Router.HST[m.id] || {})) : a; }, [])); }, 1200);
      PWA.daftar();
    });
  });
})(window, document);
