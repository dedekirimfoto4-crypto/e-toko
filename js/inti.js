/* inti.js — inti bersama etalase & dashboard (gas-scale-turbo2 §4)
 *   Util · bilah muat · klien API (POST text/plain, ulang otomatis, token diperbarui) · lapisan data SWR
 *   (dedupe, epoch tulis, batcher per tik, prefetch, sessionStorage) · router instan · toast/modal/laci
 *   · kompres gambar · mode demo (bila GAS_API_URL kosong) · PWA. */
(function (W, D) {
  'use strict';
  var CFG = W.CONFIG || {};
  var VERSI = '1.0.0';

  /* ================= util ================= */
  var U = W.U = {
    esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
    rp: function (n) { n = Math.round(Number(n) || 0); return (n < 0 ? '-' : '') + 'Rp ' + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); },
    rpRingkas: function (n) { n = Number(n) || 0; return n >= 1e9 ? 'Rp ' + (n / 1e9).toFixed(1).replace('.', ',') + ' M' : n >= 1e6 ? 'Rp ' + (n / 1e6).toFixed(1).replace('.', ',') + ' jt' : n >= 1e3 ? 'Rp ' + Math.round(n / 1e3) + ' rb' : U.rp(n); },
    angka: function (n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); },
    BULAN: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
    HARI: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'],
    tgl: function (s, jam) { if (!s) return '-'; var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/); if (!m) return String(s); return +m[3] + ' ' + U.BULAN[+m[2] - 1] + ' ' + m[1] + (jam !== false && m[4] ? ', ' + m[4] + ':' + m[5] : ''); },
    tglPendek: function (s) { var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? +m[3] + ' ' + U.BULAN[+m[2] - 1] : s; },
    hariKe: function (s) { var d = new Date(String(s).slice(0, 10) + 'T00:00:00'); return U.HARI[d.getDay()]; },
    relatif: function (s) {
      if (!s) return '-'; var t = Date.parse(String(s).replace(' ', 'T') + '+07:00'), d = (Date.now() - t) / 1000;
      if (!isFinite(d)) return s; if (d < 60) return 'baru saja'; if (d < 3600) return Math.floor(d / 60) + ' menit lalu'; if (d < 86400) return Math.floor(d / 3600) + ' jam lalu'; if (d < 172800) return 'kemarin'; return U.tgl(s, false);
    },
    hariIni: function (geser) { var d = new Date(Date.now() + 7 * 3600e3 + (geser || 0) * 864e5); return d.toISOString().slice(0, 10); },
    debounce: function (fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; },
    jeda: function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); },
    $: function (s, r) { return (r || D).querySelector(s); }, $$: function (s, r) { return [].slice.call((r || D).querySelectorAll(s)); },
    inisial: function (n) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase(); },
    hp: function (v) { var s = String(v || '').replace(/[^\d+]/g, ''); if (s.indexOf('+62') === 0) s = '0' + s.slice(3); else if (s.indexOf('62') === 0) s = '0' + s.slice(2); else if (s.indexOf('8') === 0) s = '0' + s; return s.replace(/\D/g, ''); },
    hpValid: function (v) { return /^08\d{7,12}$/.test(U.hp(v)); },
    emailValid: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim()); },
    hash: function (d) { var s = JSON.stringify(d), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; },
    slug: function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); },
    salin: function (teks, pesan) { var ok = function () { UI.toast(pesan || 'Disalin ke papan klip.', 'sukses'); }; if (navigator.clipboard) navigator.clipboard.writeText(teks).then(ok, function () { cadangan(); }); else cadangan(); function cadangan() { var t = D.createElement('textarea'); t.value = teks; D.body.appendChild(t); t.select(); try { D.execCommand('copy'); ok(); } catch (e) { } t.remove(); } },
    simpanLokal: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
    ambilLokal: function (k, def) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } },
    /* kelas lencana untuk status */
    lStatus: function (s) { return { 'Baru': 'l-baru', 'Diproses': 'l-proses', 'Selesai': 'l-selesai', 'Dibatalkan': 'l-batal', 'Menunggu Pembayaran': 'l-tunggu', 'Menunggu Verifikasi': 'l-verif', 'Lunas': 'l-lunas', 'Gagal': 'l-gagal' }[s] || ''; },
    lKategori: function (nama) { var k = U.slug(nama); return ['jasa', 'fashion', 'elektronik', 'digital', 'fnb'].indexOf(k) >= 0 ? 'l-k-' + k : 'l-k-lain'; },
    ikonKategori: function (nama) { var k = U.slug(nama); return W.IKON_ADA && W.IKON_ADA(k) ? k : 'paket'; },
    /* Foto: Drive thumbnail diperkecil sesuai kebutuhan; tanpa foto → ilustrasi SVG per kategori */
    foto: function (url, lebar) { return url ? String(url).replace(/([?&]sz=w)\d+/, '$1' + (lebar || 600)) : ''; },
    WARNA_KAT: { jasa: ['#0EA5E9', '#0369A1'], fashion: ['#EC4899', '#BE185D'], elektronik: ['#6366F1', '#3730A3'], digital: ['#A855F7', '#6B21A8'], fnb: ['#F97316', '#C2410C'] },
    ilustrasi: function (nama, kategori) {
      var k = U.slug(kategori), w = U.WARNA_KAT[k] || ['#94A3B8', '#475569'], ik = { jasa: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z', fashion: 'M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z', elektronik: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 18h.01', digital: 'M12 13v8l-4-4M12 21l4-4M4.393 15.269A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.436 8.284', fnb: 'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7' }[k] || 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.29 7 12 12l8.71-5M12 22V12';
      var huruf = U.esc(U.inisial(nama));
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + w[0] + '" stop-opacity=".16"/><stop offset="1" stop-color="' + w[1] + '" stop-opacity=".30"/></linearGradient></defs><rect width="400" height="400" fill="#F8FAFC"/><rect width="400" height="400" fill="url(#g)"/><circle cx="330" cy="70" r="90" fill="' + w[0] + '" opacity=".10"/><circle cx="60" cy="350" r="120" fill="' + w[1] + '" opacity=".08"/><g transform="translate(140 110) scale(5)" fill="none" stroke="' + w[1] + '" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" opacity=".75"><path d="' + ik + '"/></g><text x="200" y="318" text-anchor="middle" font-family="Plus Jakarta Sans,Arial,sans-serif" font-size="40" font-weight="800" fill="' + w[1] + '" opacity=".55">' + huruf + '</text></svg>';
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    },
    gambar: function (p, lebar, kategori) { var f = (p.f || p.foto || [])[0]; return f ? U.foto(f, lebar) : U.ilustrasi(p.n || p.nama, kategori || p.kategori); }
  };

  /* ================= bilah muat (hanya untuk panggilan yang terlihat) ================= */
  var Muat = W.Muat = {
    n: 0, el: null,
    mulai: function () { if (!this.el) { this.el = D.getElementById('muat'); } this.n++; if (this.el) { this.el.classList.add('jalan'); this.el.style.width = '35%'; var s = this; clearTimeout(this.t); this.t = setTimeout(function () { if (s.n) s.el.style.width = '75%'; }, 400); } },
    selesai: function () { this.n = Math.max(0, this.n - 1); if (!this.n && this.el) { var e = this.el; e.style.width = '100%'; setTimeout(function () { e.classList.remove('jalan'); e.style.width = '0'; }, 250); } }
  };

  /* ================= sesi (bawaan: publik; dashboard menimpa) ================= */
  W.Sesi = W.Sesi || { uid: 'publik', token: function () { return ''; }, simpanToken: function () { }, berakhir: function () { } };

  /* ================= klien API (§4.1) ================= */
  var MODE_DEMO = W.MODE_DEMO = !CFG.GAS_API_URL || /XXXX|GANTI|ISI_URL/i.test(CFG.GAS_API_URL);
  var BACA = {};
  function aksiBaca(daftar) { daftar.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
  aksiBaca('toko.boot pesanan.lihat pesanan.cari auth.config auth.boot dash.data produk.list pesanan.list pesanan.detail pesanan.bukti customer.list customer.detail crm.blastHitung crm.blastList laporan.data akses.list integrasi.data integrasi.tes notif.kuras sistem.segarkan');
  function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
  ApiError.prototype = Object.create(Error.prototype);
  W.ApiError = ApiError;

  var API = W.API = {
    putus: false, lastMs: 0, versiServer: '',
    panggil: function (action, payload, o) {
      o = o || {};
      var self = this, req = { action: action, token: Sesi.token(), payload: payload || {} };
      if (o.sesudah) req.payload._sesudah = o.sesudah;
      if (!o.diam) Muat.mulai();
      return this._kirim(req, o, 0).then(function (res) {
        if (!o.diam) Muat.selesai();
        if (self.putus) { self.putus = false; UI.putus(false); }
        if (res.tokenBaru) Sesi.simpanToken(res.tokenBaru);
        if (res.ms != null) self.lastMs = res.ms;
        if (res.v) self.versiServer = res.v;
        if (res.nq > 0) kurasNotif();
        if (!res.ok) {
          var er = res.error || {};
          if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
          throw new ApiError(er.code, er.message, er.fields);
        }
        if (!BACA[action] && action !== 'batch') Data.setelahTulis(o.sesudah, res.sesudah);
        return o.lengkap ? res : res.data;
      }, function (err) {
        if (!o.diam) Muat.selesai();
        throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
      });
    },
    _kirim: function (req, o, coba) {
      var self = this, bolehUlang = BACA[req.action] || req.action === 'batch';
      if (MODE_DEMO) return W.Demo.kirim(req);
      var ctrl = W.AbortController ? new AbortController() : null, batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
      return fetch(CFG.GAS_API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Respons server bukan JSON. Periksa URL /exec dan akses "Anyone".'); } })
        .then(function (res) {
          if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return U.jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
          return res;
        }, function (err) {
          clearTimeout(batas);
          if (bolehUlang && coba < 2) return U.jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
          self.putus = true; UI.putus(true);
          throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internet.');
        });
    },
    hangatkan: function (lingkup) {
      if (MODE_DEMO) return;
      try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return; sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
    }
  };
  var kurasNotif = U.debounce(function () { API.panggil('notif.kuras', {}, { diam: true }).catch(function () { }); }, 600);

  /* ================= lapisan data SWR (§4.2) ================= */
  var Data = W.Data = {
    c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
    kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
    ambil: function (a, p, o) {
      o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
      this.dipakai[k] = 1;
      if (e && !o.paksa && !e.tulis) { if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true); return Promise.resolve(e.d); }
      return this._jaringan(a, p, k, false);
    },
    ada: function (a, p) { var e = this.c[this.kunci(a, p)]; return e && !e.tulis ? e.d : null; },
    isi: function (a, p, d) { this.c[this.kunci(a, p)] = { d: d, t: Date.now(), h: U.hash(d) }; this.simpanSesi(); },
    _jaringan: function (a, p, k, latar) {
      var self = this, ep = this.epoch;
      if (this.inflight[k]) return this.inflight[k];
      var pr = this._antre(a, p, latar).then(function (d) {
        delete self.inflight[k];
        if (ep !== self.epoch && latar) return d;
        var lama = self.c[k], h = U.hash(d);
        self.c[k] = { d: d, t: Date.now(), h: h };
        self.simpanSesi();
        if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
        return d;
      }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
      this.inflight[k] = pr; return pr;
    },
    _antre: function (a, p, diam) {
      var self = this;
      return new Promise(function (ok, gagal) {
        if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
        self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
      });
    },
    _kirimAntre: function () {
      var q = this.antre; this.antre = null;
      while (q && q.length) {
        var paket = q.splice(0, 10);
        if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
        (function (paket) {
          API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
            .then(function (hasil) {
              paket.forEach(function (j, i) {
                var r = hasil[i] || {};
                if (r.tokenBaru) Sesi.simpanToken(r.tokenBaru);
                if (r.ok) j.ok(r.data);
                else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
              });
            }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
        })(paket);
      }
    },
    setelahTulis: function (minta, hasil) {
      this.epoch++; var c = this.c, self = this;
      Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
      (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: U.hash(r.data) }; });
      if (hasil && hasil.length) this.simpanSesi();   // hasil _sesudah (mis. login) ikut tersimpan → F5 sesaat setelahnya tetap 0 menunggu
    },
    hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid); } catch (e) { } },
    prefetch: function (daftar, segera) {
      var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
      if (segera) f(); else if (W.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
    },
    simpanSesi: U.debounce(function () { try { var o = {}; Object.keys(Data.c).filter(function (k) { return !/^pesanan\.bukti|^integrasi/.test(k); }).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid, JSON.stringify(o)); } catch (e) { } }, 1200),
    pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
  };
  W.Q = function (a, p, o) { return Data.ambil(a, p, o); };
  W.T = function (a, p, o) { return API.panggil(a, p, o); };

  /* ================= router instan (§4.5) ================= */
  var Router = W.Router = {
    hal: {}, seq: 0, kini: null, el: null, segarTunda: null, HST: {},
    daftar: function (id, def) { this.hal[id] = def; },
    urai: function () {
      var h = location.hash.replace(/^#\/?/, ''), bagian = h.split('?'), jalur = bagian[0].split('/').filter(Boolean), q = {};
      (bagian[1] || '').split('&').forEach(function (x) { if (!x) return; var kv = x.split('='); q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); });
      return { id: jalur[0] || '', param: jalur.slice(1), q: q };
    },
    ke: function (h) { if (location.hash === h) this.tampilkan(); else location.hash = h; },
    tampilkan: function (o) {
      o = o || {};
      var self = this, r = this.urai(), id = this.hal[r.id] ? r.id : (this.cadangan || ''), def = this.hal[id];
      if (!def) return;
      if (this.penjaga && !this.penjaga(id, r)) return;
      var seq = ++this.seq, wadah = this.el || (this.el = D.getElementById('isi')), lama = this.kini;
      this.kini = { id: id, r: r };
      var baru = D.createElement('div'); baru.className = 'isi-hal';
      var ctx = {
        el: baru, q: r.q, param: r.param, id: id, diam: !!o.diam,
        basi: function () { return seq !== self.seq; },
        nanti: function (fn) { requestAnimationFrame(function () { if (seq === self.seq) fn(); }); },
        st: self.HST[id] = self.HST[id] || {}
      };
      if (this.sebelum) this.sebelum(id, r, def);
      var tampil = false, sk = setTimeout(function () {
        if (seq !== self.seq || tampil || o.diam) return;
        if (def.kerangka) { wadah.innerHTML = '<div class="isi-hal">' + def.kerangka(ctx) + '</div>'; }
      }, 90);
      if (o.diam && wadah.firstElementChild) wadah.firstElementChild.classList.add('memuat-ulang');
      Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
        tampil = true; clearTimeout(sk);
        if (seq !== self.seq) return;
        if (o.diam) { var y = scrollY; wadah.replaceChildren(baru); baru.classList.remove('isi-hal'); scrollTo(0, y); }
        else { wadah.replaceChildren(baru); if (!lama || lama.id !== id || o.atas) scrollTo({ top: def.gulirAwal ? def.gulirAwal(ctx) : 0, behavior: 'instant' }); }
        if (def.judul) D.title = (typeof def.judul === 'function' ? def.judul(ctx) : def.judul) + ' — ' + (W.NAMA_TOKO || 'E-TOKO');
        if (self.sesudah) self.sesudah(id, r, ctx);
        if (ctx._siap) ctx._siap.forEach(function (fn) { fn(); });
      }, function (er) {
        tampil = true; clearTimeout(sk); if (seq !== self.seq) return;
        if (er && er.code === 'AUTH_REQUIRED') return;
        wadah.innerHTML = '<div class="isi-hal">' + UI.galatHalaman(er) + '</div>';
        var b = wadah.querySelector('[data-ulang]'); if (b) b.onclick = function () { Router.muatUlang(); };
      });
    },
    muatUlang: function () { this.tampilkan({ diam: true }); },
    segarkanDiam: function () { var s = this; clearTimeout(this.segarTunda); this.segarTunda = setTimeout(function () { if (!D.querySelector('.lapis')) s.tampilkan({ diam: true }); }, 120); },
    mulai: function () { var s = this; addEventListener('hashchange', function () { s.tampilkan(); }); this.tampilkan(); }
  };
  /* tunggu fungsi setelah elemen halaman terpasang */
  W.setelahPasang = function (ctx, fn) { (ctx._siap = ctx._siap || []).push(fn); };

  /* ================= UI: toast, modal, laci, konfirmasi ================= */
  var UI = W.UI = {
    toast: function (pesan, jenis, ms) {
      var w = D.getElementById('toast'); if (!w) { w = D.createElement('div'); w.id = 'toast'; w.setAttribute('aria-live', 'polite'); D.body.appendChild(w); }
      var t = D.createElement('div'), ik = { sukses: 'sukses', galat: 'gagal', info: 'info', peringatan: 'awas' }[jenis || 'info'];
      t.className = 'toast ' + (jenis || 'info'); t.innerHTML = ikon(ik) + '<div>' + U.esc(pesan) + '</div>'; w.appendChild(t);
      setTimeout(function () { t.classList.add('keluar'); setTimeout(function () { t.remove(); }, 260); }, ms || (jenis === 'galat' ? 5200 : 3600));
    },
    galat: function (er) { UI.toast((er && er.message) || 'Terjadi kesalahan.', er && er.code === 'BATAS' ? 'peringatan' : 'galat'); },
    galatHalaman: function (er) { return '<div class="kosong">' + ikon(er && er.code === 'JARINGAN' ? 'putus' : 'awas', 'b') + '<h3>' + (er && er.code === 'FORBIDDEN' ? 'Akses dibatasi' : 'Halaman gagal dimuat') + '</h3><p>' + U.esc((er && er.message) || '') + '</p>' + (er && er.code === 'FORBIDDEN' ? '' : '<button class="btn kedua" data-ulang>' + ikon('segar') + 'Coba lagi</button>') + '</div>'; },
    putus: function (ya) { var p = D.getElementById('pita-putus'); if (ya && !p) { p = D.createElement('div'); p.id = 'pita-putus'; p.className = 'pita-putus'; p.innerHTML = ikon('putus', 'k') + 'Koneksi terputus — mencoba lagi saat online'; D.body.appendChild(p); } if (!ya && p) p.remove(); },
    /* jendela (modal tengah) atau laci (kanan). Mengembalikan {el, tutup}. */
    buka: function (o) {
      var l = D.createElement('div'); l.className = 'lapis'; l.setAttribute('role', 'dialog'); l.setAttribute('aria-modal', 'true');
      l.innerHTML = '<div class="' + (o.laci ? 'laci' : 'modal' + (o.lebar ? ' lebar' : '')) + '"><div class="modal-kepala"><div>' + (o.judulHtml || '<h3>' + U.esc(o.judul || '') + '</h3>') + '</div><button class="btn hantu ikon" data-tutup aria-label="Tutup">' + ikon('x') + '</button></div><div class="modal-isi">' + (o.isi || '') + '</div>' + (o.kaki ? '<div class="modal-kaki">' + o.kaki + '</div>' : '') + '</div>';
      var fokusLama = D.activeElement, selesai = false;
      function tutup(v) { if (selesai) return; selesai = true; l.remove(); D.removeEventListener('keydown', esc); D.body.style.overflow = ''; if (fokusLama && fokusLama.focus) fokusLama.focus(); if (o.saatTutup) o.saatTutup(v); }
      function esc(e) { if (e.key === 'Escape' && D.querySelectorAll('.lapis').length && D.querySelectorAll('.lapis')[D.querySelectorAll('.lapis').length - 1] === l) tutup(); }
      l.addEventListener('click', function (e) { if (e.target === l || e.target.closest('[data-tutup]')) tutup(); });
      D.addEventListener('keydown', esc); D.body.appendChild(l); D.body.style.overflow = 'hidden';
      setTimeout(function () { var f = l.querySelector('[autofocus]') || l.querySelector('input:not([type=hidden]):not([type=file]),select,textarea,button:not([data-tutup])'); if (f && !o.tanpaFokus) f.focus(); }, 30);
      return { el: l, tutup: tutup, isi: l.querySelector('.modal-isi'), kaki: l.querySelector('.modal-kaki') };
    },
    konfirmasi: function (o) {
      return new Promise(function (ok) {
        var m = UI.buka({ judul: o.judul, isi: '<div class="baris atas"><div class="ikon-bulat" style="background:' + (o.bahaya ? '#FEE2E2;color:#DC2626' : '#EEF2FF;color:#4F46E5') + '">' + ikon(o.bahaya ? 'awas' : 'info') + '</div><div><p>' + (o.pesan || '') + '</p>' + (o.alasan ? '<div class="medan" style="margin:14px 0 0"><label for="alasan-k">' + U.esc(o.alasan) + '</label><textarea id="alasan-k" class="textarea" rows="3" placeholder="' + U.esc(o.contoh || '') + '"></textarea></div>' : '') + '</div></div>', kaki: '<button class="btn kedua" data-tutup>Batal</button><button class="btn ' + (o.bahaya ? 'bahaya' : '') + '" data-ya>' + U.esc(o.ya || 'Ya, lanjutkan') + '</button>', saatTutup: function (v) { ok(v || false); } });
        m.el.querySelector('[data-ya]').onclick = function () { var a = m.el.querySelector('#alasan-k'); m.tutup(a ? { alasan: a.value } : true); };
      });
    },
    tandaiGalat: function (form, er) {
      U.$$('.medan.salah', form).forEach(function (m) { m.classList.remove('salah'); var g = m.querySelector('.galat-medan'); if (g) g.remove(); });
      if (!er || !er.fields) return false; var pertama = null;
      Object.keys(er.fields).forEach(function (k) { var i = form.querySelector('[name="' + k + '"]'); if (!i) return; var m = i.closest('.medan'); if (!m) return; m.classList.add('salah'); m.insertAdjacentHTML('beforeend', '<span class="galat-medan">' + U.esc(er.fields[k]) + '</span>'); pertama = pertama || i; });
      if (pertama) pertama.focus(); return !!pertama;
    },
    tombolMuat: function (btn, ya) { if (!btn) return; btn.classList.toggle('memuat', !!ya); btn.disabled = !!ya; },
    kosong: function (judul, pesan, aksi) { return '<div class="kosong">' + ilus() + '<h3>' + U.esc(judul) + '</h3><p>' + U.esc(pesan || '') + '</p>' + (aksi || '') + '</div>'; },
    halNav: function (total, hal, per) {
      var n = Math.max(1, Math.ceil(total / per)); if (n < 2) return '<div class="halaman-nav"><span class="redup kecil">' + U.angka(total) + ' data</span></div>';
      var b = [], d = Math.max(1, hal - 2), s = Math.min(n, d + 4); d = Math.max(1, s - 4);
      for (var i = d; i <= s; i++) b.push('<button data-hal="' + i + '" class="' + (i === hal ? 'aktif' : '') + '">' + i + '</button>');
      return '<div class="halaman-nav"><span class="redup kecil">Menampilkan ' + ((hal - 1) * per + 1) + '–' + Math.min(total, hal * per) + ' dari ' + U.angka(total) + '</span><div class="pil-nav"><button data-hal="' + (hal - 1) + '" ' + (hal < 2 ? 'disabled' : '') + ' aria-label="Sebelumnya">‹</button>' + b.join('') + '<button data-hal="' + (hal + 1) + '" ' + (hal >= n ? 'disabled' : '') + ' aria-label="Berikutnya">›</button></div></div>';
    }
  };
  function ilus() { return '<svg class="ilus" viewBox="0 0 120 96" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M30 30 22 42v40a6 6 0 0 0 6 6h64a6 6 0 0 0 6-6V42l-8-12Z"/><path d="M22 42h76"/><path d="M76 54a16 16 0 0 1-32 0"/><path d="M48 14l4 8M72 14l-4 8M60 8v12" opacity=".6"/></svg>'; }

  /* ================= kompres gambar sebelum unggah ================= */
  W.Berkas = {
    baca: function (file, maks) {
      maks = maks || 1600;
      return new Promise(function (ok, gagal) {
        if (!file) return gagal(new ApiError('VALIDATION', 'Pilih berkas.'));
        if (file.size > 10 * 1024 * 1024) return gagal(new ApiError('VALIDATION', 'Ukuran berkas maksimal 10 MB.'));
        var r = new FileReader();
        r.onload = function () {
          if (!/^image\/(jpeg|png|webp)/.test(file.type)) { if (file.type === 'application/pdf' && file.size <= 5 * 1024 * 1024) return ok({ nama: file.name, tipe: file.type, data: r.result, pratinjau: '' }); return gagal(new ApiError('VALIDATION', 'Format harus JPG, PNG, WEBP' + (file.type === 'application/pdf' ? ' (PDF maks. 5 MB)' : '') + '.')); }
          var img = new Image();
          img.onload = function () {
            var s = Math.min(1, maks / Math.max(img.width, img.height)), c = D.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
            var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
            var data = c.toDataURL('image/jpeg', .84); ok({ nama: file.name.replace(/\.\w+$/, '') + '.jpg', tipe: 'image/jpeg', data: data, pratinjau: data });
          };
          img.onerror = function () { gagal(new ApiError('VALIDATION', 'Gambar tidak bisa dibaca.')); };
          img.src = r.result;
        };
        r.onerror = function () { gagal(new ApiError('VALIDATION', 'Berkas tidak bisa dibaca.')); };
        r.readAsDataURL(file);
      });
    }
  };

  /* ================= PWA: service worker + tombol pasang ================= */
  var pasangPrompt = null;
  W.PWA = {
    daftar: function () { if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () { }); }); },
    bisa: function () { return !!pasangPrompt; },
    pasang: function () { if (!pasangPrompt) return; pasangPrompt.prompt(); pasangPrompt.userChoice.then(function () { pasangPrompt = null; U.$$('[data-pasang]').forEach(function (b) { b.hidden = true; }); }); }
  };
  /* galat isian hilang begitu pengguna memperbaikinya */
  D.addEventListener('input', function (e) { var m = e.target.closest && e.target.closest('.medan.salah'); if (m) { m.classList.remove('salah'); var g = m.querySelector('.galat-medan'); if (g) g.remove(); } });
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); pasangPrompt = e; U.$$('[data-pasang]').forEach(function (b) { b.hidden = false; }); });
  D.addEventListener('click', function (e) { if (e.target.closest('[data-pasang]')) PWA.pasang(); });

  /* ================= mode demo: muat logika + data contoh di peramban ================= */
  W.Inti = {
    versi: VERSI,
    siap: function () {
      if (!MODE_DEMO) return Promise.resolve();
      var muat = function (src) { return new Promise(function (ok, gagal) { var s = D.createElement('script'); s.src = src + '?v=' + VERSI; s.onload = ok; s.onerror = gagal; D.head.appendChild(s); }); };
      return muat('js/logika.js').then(function () { return muat('js/demo.js'); }).then(function () {
        U.$$('.logo').slice(0, 1).forEach(function (l) { l.insertAdjacentHTML('afterend', '<span class="lencana l-proses tanda-demo" title="Data contoh tersimpan di peramban ini. Isi js/config.js dengan URL Apps Script untuk memakai data asli.">Demo</span>'); });
      });
    }
  };
})(window, document);
