/* panggung3d.js — mesin panggung putar 3D TANPA pustaka (Canvas 2D, flat-shading, painter's algorithm).
 * Antarmuka sama dengan mesin three.js di skill landing-panggung-3d, jadi js/panggung.js dipakai apa adanya:
 *   window.Panggung3D.buat(kanvas, daftarNama, opsi) → { ke, ukur, langkah, etalase, siapkan, urai, tata, miring,
 *   putarBenda, tarik, lepas, tampil, label, loncat, potret, info, hancur }
 * Benda E-TOKO (mode etalase): Elektronik, Fashion, Digital, Jasa, FnB. Bentuk benda ada di bagian MODEL di bawah. */
(function (W) {
  'use strict';
  var PI = Math.PI, PUTAR = PI * 2, JARAK = 4.7, R = 7.1, sin = Math.sin, cos = Math.cos;
  var jepit = function (x, a, b) { a = a === undefined ? 0 : a; b = b === undefined ? 1 : b; return Math.min(b, Math.max(a, x)); };
  var halus = function (x) { x = jepit(x); return x * x * (3 - 2 * x); }, antara = function (a, b, t) { return a + (b - a) * t; };
  var dekat = function (a) { a = (a + PI) % PUTAR; return (a < 0 ? a + PUTAR : a) - PI; };
  var t15 = Math.tan(PI / 12), EL = function (tegak) { return tegak ? .27 : .2; };

  /* ================= matriks affine 3×4 (baris), Euler XYZ seperti three.js ================= */
  function matLokal(p, r, s) {
    var cx = cos(r[0]), sx = sin(r[0]), cy = cos(r[1]), sy = sin(r[1]), cz = cos(r[2]), sz = sin(r[2]);
    return [cy * cz * s, -cy * sz * s, sy * s, p[0], (cx * sz + sx * sy * cz) * s, (cx * cz - sx * sy * sz) * s, -sx * cy * s, p[1], (sx * sz - cx * sy * cz) * s, (sx * cz + cx * sy * sz) * s, cx * cy * s, p[2]];
  }
  function kali(a, b) {
    var o = new Array(12);
    for (var r = 0; r < 3; r++) { var i = r * 4; for (var c = 0; c < 4; c++) o[i + c] = a[i] * b[c] + a[i + 1] * b[4 + c] + a[i + 2] * b[8 + c] + (c === 3 ? a[i + 3] : 0); }
    return o;
  }
  function terap(m, v) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2] + m[3], m[4] * v[0] + m[5] * v[1] + m[6] * v[2] + m[7], m[8] * v[0] + m[9] * v[1] + m[10] * v[2] + m[11]]; }
  var IDENTITAS = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

  /* ================= simpul & jala ================= */
  function Simpul(jala) { this.p = [0, 0, 0]; this.r = [0, 0, 0]; this.s = 1; this.anak = []; this.jala = jala || null; this.tampak = true; }
  Simpul.prototype.tambah = function () { for (var i = 0; i < arguments.length; i++) { var a = arguments[i]; if (Array.isArray(a)) a.forEach(function (x) { this.tambah(x); }, this); else if (a) this.anak.push(a); } return this; };
  function grup() { var g = new Simpul(); return g.tambah([].slice.call(arguments)); }
  function taruh(o, x, y, z, rx, ry, rz) { o.p = [x || 0, y || 0, z || 0]; o.r = [rx || 0, ry || 0, rz || 0]; return o; }
  function lapis(o, n) { [].concat(o).forEach(function (x) { x.lapis = n; }); return o; }   /* tempelan (layar, label) digambar di atas permukaannya */
  function hex(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  /* jala: v = titik, f = [{i:[indeks], w:[r,g,b], g:ganda?, c:cahaya-sendiri?}] — sisi diarahkan keluar otomatis (benda cembung) */
  function jala(v, f, ganda) {
    var c = [0, 0, 0]; v.forEach(function (p) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; }); c = c.map(function (x) { return x / v.length; });
    f.forEach(function (s) {
      var n = normal(s.i.map(function (k) { return v[k]; })), t = pusat(s.i.map(function (k) { return v[k]; }));
      if ((t[0] - c[0]) * n[0] + (t[1] - c[1]) * n[1] + (t[2] - c[2]) * n[2] < 0) s.i.reverse();
      if (ganda) s.g = 1;
    });
    return new Simpul({ v: v, f: f });
  }
  function normal(P) { var n = [0, 0, 0]; for (var i = 0; i < P.length; i++) { var a = P[i], b = P[(i + 1) % P.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } var l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; }
  function pusat(P) { var c = [0, 0, 0]; P.forEach(function (p) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; }); return [c[0] / P.length, c[1] / P.length, c[2] / P.length]; }
  var W_ = function (w) { return typeof w === 'string' ? hex(w) : w; };

  /* ---------- bentuk dasar ---------- */
  function kotak(w, h, d, warna, atas) {                                    // pusat di tengah; `atas` = warna sisi atas (opsional)
    var x = w / 2, y = h / 2, z = d / 2, v = [[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]], c = W_(warna);
    return jala(v, [{ i: [0, 1, 2, 3], w: c }, { i: [4, 5, 6, 7], w: c }, { i: [0, 1, 5, 4], w: c }, { i: [3, 2, 6, 7], w: atas ? W_(atas) : c }, { i: [0, 3, 7, 4], w: c }, { i: [1, 2, 6, 5], w: c }]);
  }
  function persegiBulat(w, h, r, n) { var P = [], k = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, PI / 2], [-w / 2 + r, -h / 2 + r, PI], [w / 2 - r, -h / 2 + r, PI * 1.5]]; n = n || 4; k.forEach(function (q) { for (var i = 0; i <= n; i++) { var a = q[2] + i / n * PI / 2; P.push([q[0] + cos(a) * r, q[1] + sin(a) * r]); } }); return P; }
  function ekstrusi(P, d, depan, sisi, belakang) {                          // bentuk 2D (XY) ditarik sepanjang Z; depan di +z
    var v = [], f = [], n = P.length, z = d / 2;
    P.forEach(function (p) { v.push([p[0], p[1], z]); }); P.forEach(function (p) { v.push([p[0], p[1], -z]); });
    f.push({ i: P.map(function (p, i) { return i; }), w: W_(depan) }); f.push({ i: P.map(function (p, i) { return n + i; }), w: W_(belakang || sisi) });
    for (var i = 0; i < n; i++) { var j = (i + 1) % n; f.push({ i: [i, j, n + j, n + i], w: W_(sisi) }); }
    return jala(v, f);
  }
  function bubut(profil, seg, warna, tutup) {                               // putar profil [r,y] mengelilingi sumbu Y
    var v = [], f = [], m = profil.length, c = W_(warna);
    for (var s = 0; s < seg; s++) { var a = s / seg * PUTAR; profil.forEach(function (p) { v.push([cos(a) * p[0], p[1], sin(a) * p[0]]); }); }
    for (s = 0; s < seg; s++) { var t = (s + 1) % seg; for (var k = 0; k < m - 1; k++) { if (profil[k][0] === 0 && profil[k + 1][0] === 0) continue; f.push({ i: [s * m + k, t * m + k, t * m + k + 1, s * m + k + 1], w: Array.isArray(warna) && Array.isArray(warna[0]) ? W_(warna[k]) : c }); } }
    if (tutup) { [0, m - 1].forEach(function (k) { if (profil[k][0] > 0) { var L = []; for (var s2 = 0; s2 < seg; s2++) L.push(s2 * m + k); f.push({ i: L, w: c }); } }); }
    return jala(v, f);
  }
  function silinder(r1, r2, h, seg, warna) { return bubut([[0, 0], [r1, 0], [r2, h], [0, h]], seg || 24, warna); }
  function cincin(R0, r, seg, warna) { var P = []; for (var i = 0; i < 8; i++) { var a = i / 8 * PUTAR; P.push([R0 + cos(a) * r, sin(a) * r]); } P.push(P[0]); return bubut(P, seg || 22, warna); }
  function garisTeks(w, tebal, warna) { return kotak(w, tebal, .012, warna); }

  /* ================= MODEL BENDA E-TOKO ================= */
  var TINTA = '#0F172A', PUTIH = '#F8FAFC', UTAMA = '#4F46E5', HIJAU = '#10B981', KUNING = '#F59E0B';
  function kertas(w, h, isi) { var g = grup(kotak(w, h, .02, '#FFFFFF')); if (isi) g.tambah(isi); return g; }
  var MODEL = {
    'Elektronik': { serong: -.42, sisi: 'rrll', buat: function () {
      var dasar = grup(taruh(kotak(2.7, .5, 2.0, '#1E293B', '#273449'), 0, .25, 0), taruh(kotak(2.42, .04, 1.72, '#334155'), 0, .51, 0));
      var layar = [taruh(kotak(1.08, 2.2, .012, '#EEF2FF'), 0, 0, .081), taruh(kotak(1.08, .5, .014, UTAMA), 0, .85, .085), taruh(kotak(.6, .08, .016, '#FFFFFF'), -.15, .9, .092), taruh(kotak(.94, .38, .016, '#FFFFFF'), 0, .26, .09), taruh(kotak(.22, .22, .02, KUNING), -.3, .26, .098), taruh(kotak(.22, .22, .02, HIJAU), 0, .26, .098), taruh(kotak(.22, .22, .02, UTAMA), .3, .26, .098)];
      [-.3, -.6, -.9].forEach(function (y, i) { layar.push(taruh(kotak(.94, .24, .016, '#FFFFFF'), 0, y, .09), taruh(kotak(.18, .18, .02, ['#F472B6', HIJAU, KUNING][i]), -.33, y, .098), taruh(kotak(.5, .05, .02, '#94A3B8'), .08, y + .03, .098)); });
      lapis(layar.slice(0, 1), 1); lapis(layar.slice(1), 2); layar.forEach(function (l, i) { if (i >= 4 && i <= 6 || i > 7 && (i - 8) % 3 > 0) l.lapis = 3; });
      var ponsel = taruh(grup(ekstrusi(persegiBulat(1.24, 2.46, .18, 4), .15, '#111827', TINTA), layar, taruh(kotak(.22, .05, .02, '#334155'), 0, 1.1, .085)), 0, 1.78, -.3, -.2, 0, 0);
      var charger = taruh(grup(kotak(.56, .56, .56, PUTIH, '#FFFFFF'), taruh(kotak(.07, .24, .04, '#CBD5E1'), -.12, .38, 0), taruh(kotak(.07, .24, .04, '#CBD5E1'), .12, .38, 0)), .9, .82, .45, 0, .5, 0);
      var kabel = taruh(grup(cincin(.34, .07, 20, PUTIH), taruh(cincin(.24, .06, 18, '#E2E8F0'), 0, .12, 0)), -.82, .58, .42);
      return { obj: grup(dasar, ponsel, charger, kabel), tinggi: 3.1, skala: 1, bagian: [{ n: 'Ponsel', o: ponsel, y: 1.5, z: .5 }, { n: 'Charger', o: charger, x: .85, y: 1.15, z: .3 }, { n: 'Kabel data', o: kabel, x: -.95, y: .95, z: .3 }, { n: 'Kotak & segel', o: dasar, y: 0 }] };
    } },
    'Fashion': { serong: -.5, sisi: 'rlrl', buat: function () {
      var kraft = '#D6A86E', tas = grup(taruh(kotak(2.3, 2.1, 1.05, kraft, '#C99A5E'), 0, 1.05, 0), taruh(kotak(2.32, .22, 1.07, '#C08A4F'), 0, 1.98, 0), lapis(taruh(kotak(1.0, .62, .02, '#FFFFFF'), 0, 1.0, .54), 1), lapis(taruh(kotak(.7, .1, .025, UTAMA), 0, 1.12, .55), 2), lapis(taruh(kotak(.5, .06, .025, '#94A3B8'), 0, .92, .55), 2));
      [-1, 1].forEach(function (s) { for (var i = 0; i <= 8; i++) { var a = i / 8 * PI; tas.tambah(taruh(kotak(.06, .19, .05, '#3F3F46'), cos(a) * .42, 2.1 + sin(a) * .42, s * .42, 0, 0, a)); } });
      var kemeja = taruh(grup(kotak(1.5, 1.1, .2, '#93C5FD'), taruh(kotak(.56, .2, .22, '#FFFFFF'), 0, .5, .02), taruh(kotak(.05, .7, .21, '#60A5FA'), 0, .05, .01), [.25, -.05, -.35].map(function (y) { return taruh(kotak(.07, .07, .23, '#FFFFFF'), 0, y, .01); })), 0, 2.05, .2, -.08, 0, .04);
      var kaus = taruh(grup(kotak(1.45, 1.05, .18, '#334155'), taruh(silinder(.2, .2, .2, 16, '#1E293B'), 0, .43, 0, PI / 2, 0, 0)), .1, 2.1, -.22, .1, 0, -.06);
      var label = taruh(grup(kotak(.42, .62, .03, '#FFFFFF'), taruh(kotak(.28, .06, .035, '#BE185D'), 0, .12, 0), taruh(kotak(.2, .05, .035, '#94A3B8'), 0, -.04, 0), taruh(kotak(.02, .5, .02, '#3F3F46'), 0, .52, 0)), 1.25, 1.35, .45, 0, 0, -.25);
      return { obj: grup(tas, kemeja, kaus, label), tinggi: 2.9, skala: 1, bagian: [{ n: 'Kemeja', o: kemeja, y: 1.5, z: .45, x: -.35 }, { n: 'Kaus', o: kaus, x: .45, y: 1.0, z: -.2 }, { n: 'Label ukuran', o: label, x: .7, y: .6 }, { n: 'Tas belanja', o: tas, y: 0 }] };
    } },
    'Digital': { serong: -.38, sisi: 'lrrl', buat: function () {
      var abu = '#CBD5E1', dasar = grup(taruh(kotak(2.8, .12, 1.9, abu, '#D7DEE8'), 0, .06, 0), taruh(kotak(2.4, .02, 1.0, '#94A3B8'), 0, .13, -.15), taruh(kotak(.8, .02, .45, '#B6C2D1'), 0, .13, .58));
      var layarUI = [taruh(kotak(2.42, 1.52, .02, '#1E1B4B'), 0, 0, .05), taruh(kotak(2.42, .2, .022, UTAMA), 0, .66, .052), taruh(kotak(.55, 1.1, .022, '#312E81'), -.9, -.08, .053)];
      [[-.2, .25, '#A855F7'], [.55, .25, '#22D3EE'], [-.2, -.35, HIJAU], [.55, -.35, KUNING]].forEach(function (k) { layarUI.push(taruh(kotak(.62, .42, .024, k[2]), k[0], k[1], .055)); });
      lapis(layarUI[0], 1); lapis(layarUI.slice(1), 2);
      var tutup = taruh(grup(taruh(kotak(2.8, 1.8, .08, abu), 0, .9, 0), taruh(grup(layarUI), 0, .92, 0)), 0, .12, -.92, -.22, 0, 0);
      var file = function (warna, kepala, garis) { var g = grup(kotak(.9, 1.15, .04, warna), lapis(taruh(kotak(.9, .22, .045, kepala), 0, .46, 0), 1)); for (var i = 0; i < 4; i++) g.tambah(lapis(taruh(kotak(i === 3 ? .4 : .66, .05, .05, garis), i === 3 ? -.13 : 0, .18 - i * .17, 0), 1)); return g; };
      var fProduk = taruh(file('#F3E8FF', '#A855F7', '#C4B5FD'), -.95, 1.55, .25, 0, .25, .08), fPanduan = taruh(file('#FFFFFF', '#0EA5E9', '#CBD5E1'), .95, 1.45, .3, 0, -.25, -.08), fInvoice = taruh(file('#FFFFFF', '#DC2626', '#CBD5E1'), .05, 1.15, .75, -.1, 0, 0);
      return { obj: grup(dasar, tutup, fProduk, fPanduan, fInvoice), tinggi: 2.6, skala: .98, bagian: [{ n: 'File produk', o: fProduk, x: -.5, y: 1.35, z: .3 }, { n: 'Panduan', o: fPanduan, x: .55, y: 1.15, z: .3 }, { n: 'Invoice PDF', o: fInvoice, y: .95, z: .75 }, { n: 'Perangkat Anda', o: [dasar, tutup], y: 0 }] };
    } },
    'Jasa': { serong: -.32, sisi: 'rlrl', buat: function () {
      var papan = grup(ekstrusi(persegiBulat(2.0, 2.7, .14, 3), .09, '#C08A52', '#A87542'), taruh(kotak(.85, .3, .16, '#94A3B8', '#B8C2CF'), 0, 1.28, .04), taruh(kotak(.4, .12, .2, '#64748B'), 0, 1.38, .06));
      var nLembar = 0, lembar = function (z, warna, isi) { nLembar++; return lapis(taruh(grup(kotak(1.7, 2.2, .02, '#FFFFFF'), lapis(taruh(kotak(1.7, .16, .022, warna), 0, .98, 0), 1), lapis(grup(isi), 1)), 0, -.05, z), nLembar * 2); };
      var garis = function (n, y0) { var L = []; for (var i = 0; i < n; i++) L.push(taruh(garisTeks(i === n - 1 ? .8 : 1.3, .05, '#CBD5E1'), i === n - 1 ? -.25 : 0, y0 - i * .16, .012)); return L; };
      var brief = lembar(.06, '#64748B', garis(7, .6));
      var draf = lembar(.09, '#0EA5E9', [taruh(silinder(.32, .32, .02, 20, '#BAE6FD'), -.35, .35, .02, PI / 2, 0, 0), taruh(kotak(.6, .6, .02, '#7DD3FC'), .4, .35, .02, 0, 0, .3)].concat(garis(3, -.3)));
      var hasil = lembar(.12, '#4F46E5', [taruh(silinder(.42, .42, .03, 24, UTAMA), 0, .2, .02, PI / 2, 0, 0), taruh(kotak(.36, .36, .035, '#FFFFFF'), 0, .2, .03, 0, 0, PI / 4), taruh(garisTeks(1.0, .08, '#1E293B'), 0, -.45, .015), taruh(garisTeks(.6, .05, '#94A3B8'), 0, -.62, .015)]);
      var badan = taruh(grup(papan, brief, draf, hasil), 0, 1.55, -.2, -.2, 0, 0);
      var catatan = taruh(grup(kotak(.62, .62, .03, '#FDE047'), taruh(garisTeks(.4, .05, '#A16207'), 0, .1, .02), taruh(garisTeks(.3, .05, '#A16207'), -.04, -.06, .02)), 1.05, 1.0, .35, -.15, -.3, .12);
      var pena = taruh(grup(silinder(.07, .07, 1.3, 14, '#4F46E5'), taruh(silinder(.07, .01, .2, 12, '#CBD5E1'), 0, -.2, 0), taruh(silinder(.075, .075, .25, 12, '#312E81'), 0, 1.05, 0)), -.75, .09, .95, 0, .6, PI / 2);
      return { obj: grup(badan, catatan, pena), tinggi: 3.0, skala: .97, bagian: [{ n: 'Hasil akhir', o: hasil, y: 1.5, z: .7, x: .1 }, { n: 'Draf konsep', o: draf, x: -1.15, y: .8, z: .4 }, { n: 'Revisi', o: catatan, x: .85, y: .95, z: .25 }, { n: 'Brief kebutuhan', o: brief, x: .9, y: .1, z: .1 }, { n: '', o: [papan, pena], y: 0 }] };
    } },
    'FnB': { serong: -.45, sisi: 'rlrl', buat: function () {
      var gelas = bubut([[0, 0], [.52, 0], [.6, .1], [.68, 1.95], [0, 1.95]], 26, '#FAFAF9', true);
      var sleeve = bubut([[.645, .62], [.675, 1.3]], 26, '#B7794A');
      var tutup = grup(bubut([[0, 1.93], [.74, 1.93], [.74, 2.03], [.62, 2.16], [0, 2.2]], 26, '#3F3F46', true), taruh(silinder(.08, .08, .12, 10, '#27272A'), .32, 2.18, 0));
      var minum = grup(taruh(silinder(.6, .6, .3, 24, '#6B3A1E'), 0, 1.55, 0), taruh(silinder(.6, .58, .08, 24, '#E8CDA8'), 0, 1.85, 0));
      var cangkir = taruh(grup(gelas, sleeve, minum, tutup), -.35, 0, 0);
      var kantong = taruh(grup(kotak(.95, 1.35, .45, '#78350F', '#6B2F0D'), lapis(taruh(kotak(.68, .55, .02, '#FEF3C7'), 0, .05, .235), 1), lapis(taruh(kotak(.5, .08, .025, '#92400E'), 0, .14, .24), 2), lapis(taruh(kotak(.36, .05, .025, '#B45309'), 0, -.02, .24), 2), taruh(kotak(.97, .08, .47, '#4A2108'), 0, .62, 0)), 1.0, .675, .25, 0, -.35, 0);
      return { obj: grup(cangkir, kantong), tinggi: 2.6, skala: 1.08, bagian: [{ n: 'Tutup gelas', o: tutup, y: 1.25 }, { n: 'Minuman', o: minum, y: .75, x: -.05 }, { n: 'Kemasan biji', o: kantong, x: .65, y: .7, z: .2 }, { n: 'Pelindung panas', o: sleeve, y: .25 }, { n: '', o: gelas, y: 0 }] };
    } }
  };

  /* ================= alas: meja putar netral dengan cincin & titik (ikut berputar) ================= */
  var ALAS = { atas: hex('#F1F5F9'), sisi: hex('#CBD5E1'), garis: 'rgba(100,116,139,.55)', titik: 'rgba(148,163,184,.85)', cincin: 'rgba(15,23,42,.75)' };
  var CAHAYA = (function () { var d = [-4, 8.2, 5], l = Math.hypot(d[0], d[1], d[2]); return [d[0] / l, d[1] / l, d[2] / l]; })();

  function buat(kanvas, daftar, op) {
    op = op || {};
    var hp = op.ringan, x = kanvas.getContext('2d'), n = daftar.length, langkah = PUTAR / Math.max(n, 3);
    var slot = daftar.map(function (id, i) { return { id: id, a: i * langkah, buka: 0, d: null }; });
    var pilih = 0, sudut = 0, laju = 0, tujuan = 0, tarik = false, u = 0, uKini = 0, w = 1, h = 1, tampil = false, kotor = 3, minta = 0, lalu = 0;
    var miringX = 0, miringT = 0, putD = 0, putT = 0, geser = [0, 0], geserT = [0, 0], jauh = 1, jauhT = 1, naik = op.diam ? 1 : 0;
    var dpr = Math.min(W.devicePixelRatio || 1, hp ? 1.75 : 2), lambat = 0, berat = 0, kam = null, sisiGambar = 0;

    function siapkan(i) {
      var s = slot[i]; if (!s || s.d) return s;
      var M = MODEL[s.id]; if (!M) return s;
      var d = M.buat(op.nama || ''); d.sk = d.skala || 1; d.serong = M.serong || 0;
      d.bagian.forEach(function (b) { b.o = [].concat(b.o); b.asal = b.o.map(function (o) { return o.p.slice(); }); b.rx = b.o.map(function (o) { return o.r[0]; }); b.tengah = tengahLokal(b.o[0]); });
      s.d = d; return s;
    }
    /* pusat kotak pembatas simpul, dalam koordinat lokal simpul itu */
    function tengahLokal(o) {
      var mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      (function jalan(s, m) { var ml = s === o ? IDENTITAS : kali(m, matLokal(s.p, s.r, s.s)); if (s.jala) s.jala.v.forEach(function (v) { var p = terap(ml, v); for (var k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); } }); s.anak.forEach(function (a) { jalan(a, ml); }); })(o, IDENTITAS);
      return [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
    }
    function urai(d, t) { d.bagian.forEach(function (b, i) { var k = halus(t * 1.35 - i * .05); b.o.forEach(function (o, j) { var a = b.asal[j]; o.p = [a[0] + (b.x || 0) * k, a[1] + (b.y || 0) * k, a[2] + (b.z || 0) * k]; if (b.putar) o.r[0] = b.rx[j] + b.putar * k; }); }); }

    /* ---------- kamera: rumus sama dengan mesin three.js skill (bingkai & gambar pengganti cocok) ---------- */
    function bingkai(atas, bawah) {
      var tegak = w / h < .8, el = EL(tegak), b = -2.05 * sin(el), tinggi = 2.6 * cos(el) - b, k = Math.min((bawah - atas) / tinggi, w / (tegak ? (w > 600 ? 6 : 4.7) : 9)), jr = h / (2 * t15 * k), dS = Math.max(10.6, 2.45 / (t15 * w / h));
      return { x: 0, y: (bawah - h / 2 - (1.3 * cos(el) - b) * k) / h, jauh: jr / dS };
    }
    function kamera() {
      var asp = w / h, tegak = asp < .8, e = halus(uKini), dS = Math.max(10.6, 2.45 / (t15 * asp)), dU = Math.max(tegak ? 15.5 : 14.2, 2.7 / (t15 * asp)), jr = antara(dS, dU, e) * jauh, y = antara(1.3, 2.55, e), el = antara(EL(tegak), .2, e);
      var pos = [miringX * .5, y + sin(el) * jr, JARAK + cos(el) * jr], tgt = [0, y, JARAK];
      var f = [tgt[0] - pos[0], tgt[1] - pos[1], tgt[2] - pos[2]], lf = Math.hypot(f[0], f[1], f[2]); f = [f[0] / lf, f[1] / lf, f[2] / lf];
      var r = [f[1] * 0 - f[2] * 1, f[2] * 0 - f[0] * 0, f[0] * 1 - f[1] * 0], lr = Math.hypot(r[0], r[1], r[2]); r = [r[0] / lr, r[1] / lr, r[2] / lr];   // r = f × (0,1,0)
      var up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      kam = { pos: pos, f: f, r: r, u: up, fx: 1 / (t15 * asp), fy: 1 / t15, gx: geser[0] * w, gy: geser[1] * h };
    }
    function proyek(p) {
      var d = [p[0] - kam.pos[0], p[1] - kam.pos[1], p[2] - kam.pos[2]], z = d[0] * kam.f[0] + d[1] * kam.f[1] + d[2] * kam.f[2];
      if (z < .1) z = .1;
      var xc = d[0] * kam.r[0] + d[1] * kam.r[1] + d[2] * kam.r[2], yc = d[0] * kam.u[0] + d[1] * kam.u[1] + d[2] * kam.u[2];
      return [(xc / z * kam.fx * .5 + .5) * w + kam.gx, (-yc / z * kam.fy * .5 + .5) * h + kam.gy, z];
    }

    /* ---------- satu benda di meja ---------- */
    function aturSlot(s, i, dt) {
      var inti = i === pilih, mau = inti && Math.abs(dekat(s.a + sudut)) < .3 && naik > .55 ? 1 : 0, berubah = false;
      if (s.buka !== mau) { s.buka = op.diam ? mau : jepit(s.buka + (mau ? 1 : -1.5) * dt / .75); berubah = true; }
      if (!s.d) return berubah;
      var b = halus(s.buka), um = inti ? uKini : 0, minggir = 1 - halus(uKini * 2.6), blk = Math.abs(dekat(s.a + sudut));
      var k = antara(.8, 1, b) * (inti ? 1 : minggir) * (1 - halus((blk - 2.2) / .45));
      s.d.tampak = k > .02; s.d.k = k; if (!s.d.tampak) return berubah;
      s.d.rotY = antara(s.d.serong, s.d.serong * .35, um) + (inti ? putD : 0);
      urai(s.d, um); return berubah;
    }

    /* ---------- menggambar ---------- */
    function warnaSisi(c, n, sendiri) {
      if (sendiri) return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
      var dif = Math.max(0, n[0] * CAHAYA[0] + n[1] * CAHAYA[1] + n[2] * CAHAYA[2]), t = .58 + .5 * dif + .08 * n[1] + .04 * n[2];
      return 'rgb(' + Math.min(255, c[0] * t * 1.02 + 6) + ',' + Math.min(255, c[1] * t + 4) + ',' + Math.min(255, c[2] * t * .98 + 2) + ')';
    }
    function kumpulkan(simpul, m, keluar, lp) {
      if (!simpul.tampak) return; lp = (lp || 0) + (simpul.lapis || 0);
      var ml = kali(m, matLokal(simpul.p, simpul.r, simpul.s));
      if (simpul.jala) {
        var vw = simpul.jala.v.map(function (v) { return terap(ml, v); }), vs = vw.map(proyek);
        simpul.jala.f.forEach(function (fc) {
          var P = fc.i.map(function (k) { return vw[k]; }), nrm = normal(P), c = pusat(P);
          var ke = [kam.pos[0] - c[0], kam.pos[1] - c[1], kam.pos[2] - c[2]], hadap = nrm[0] * ke[0] + nrm[1] * ke[1] + nrm[2] * ke[2];
          if (hadap <= 0) { if (!fc.g) return; nrm = [-nrm[0], -nrm[1], -nrm[2]]; }
          var dz = 0; fc.i.forEach(function (k) { dz += vs[k][2]; }); dz /= fc.i.length;
          keluar.push({ z: dz - lp * .045, t: fc.i.map(function (k) { return vs[k]; }), w: warnaSisi(fc.w, nrm, fc.c) });
        });
      }
      simpul.anak.forEach(function (a) { kumpulkan(a, ml, keluar, lp); });
    }
    function poli(t) { x.beginPath(); x.moveTo(t[0][0], t[0][1]); for (var i = 1; i < t.length; i++) x.lineTo(t[i][0], t[i][1]); x.closePath(); }
    function lingkar(cx, cy, cz, r, seg, rot) { var L = []; for (var i = 0; i < seg; i++) { var a = i / seg * PUTAR + (rot || 0); L.push(proyek([cx + cos(a) * r, cy, cz + sin(a) * r])); } return L; }
    function gambarAlas(oy) {
      var pusatM = [Math.sin(-sudut) * 0, oy, 0], seg = hp ? 64 : 96, atas = lingkar(0, oy, 0, R, seg), bawah = lingkar(0, oy - .32, 0, R * .985, seg);
      /* sisi depan (yang menghadap kamera) */
      for (var i = 0; i < seg; i++) { var j = (i + 1) % seg, a = (i + .5) / seg * PUTAR, nz = sin(a); if (nz <= -.05) continue; var t = .55 + .45 * Math.max(0, nz); x.fillStyle = 'rgb(' + Math.round(ALAS.sisi[0] * t) + ',' + Math.round(ALAS.sisi[1] * t) + ',' + Math.round(ALAS.sisi[2] * t) + ')'; poli([atas[i], atas[j], bawah[j], bawah[i]]); x.fill(); x.strokeStyle = x.fillStyle; x.lineWidth = .8; x.stroke(); }
      var g = x.createLinearGradient(0, atas[Math.round(seg * .75)][1], 0, atas[Math.round(seg * .25)][1]); g.addColorStop(0, '#E8EDF3'); g.addColorStop(1, '#F8FAFC');
      x.fillStyle = g; poli(atas); x.fill();
      x.lineWidth = Math.max(1.5, w / 520); x.strokeStyle = ALAS.cincin; poli(lingkar(0, oy, 0, R * .955, seg)); x.stroke();
      x.lineWidth = 1; x.strokeStyle = ALAS.garis; poli(lingkar(0, oy, 0, R * .3, 48)); x.stroke();
      x.fillStyle = ALAS.titik; var tt = lingkar(0, oy, 0, R * .86, 72, -sudut);
      tt.forEach(function (p) { var rr = Math.max(1, 30 / p[2] * w / 900); x.beginPath(); x.ellipse(p[0], p[1], rr, rr * .45, 0, 0, PUTAR); x.fill(); });
      return pusatM;
    }
    function bayangan(px, pz, oy, r, k) {
      var c = proyek([px, oy + .002, pz]), kx = proyek([px + r, oy, pz]), kz = proyek([px, oy, pz + r]);
      var rx = Math.max(4, Math.hypot(kx[0] - c[0], kx[1] - c[1])), ry = Math.max(2, Math.abs(kz[1] - c[1]));
      x.save(); x.translate(c[0], c[1]); x.scale(1, ry / rx);
      var g = x.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, 'rgba(15,23,42,' + (.28 * k).toFixed(3) + ')'); g.addColorStop(.6, 'rgba(15,23,42,' + (.12 * k).toFixed(3) + ')'); g.addColorStop(1, 'rgba(15,23,42,0)');
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, PUTAR); x.fill(); x.restore();
    }
    function gambar(t) {
      minta = 0; if (!tampil) return;
      var dt = Math.min(.05, (t - lalu) / 1000 || .016), g = kotor > 0; lalu = t; if (kotor > 0) kotor--;
      if (naik < 1) { naik = Math.min(1, naik + dt / .9); g = true; }
      if (!tarik) { var beda = tujuan - sudut; if (Math.abs(beda) > .0004 || Math.abs(laju) > .0006) { if (op.diam) { sudut = tujuan; laju = 0; } else { laju += (beda * 62 - laju * 13.5) * dt; sudut += laju * dt; } g = true; } }
      if (Math.abs(u - uKini) > .0005) { uKini = op.diam ? u : antara(uKini, u, 1 - Math.pow(.0008, dt)); if (Math.abs(u - uKini) <= .0005) uKini = u; g = true; }
      var susul = function (mau, kini) { if (Math.abs(mau - kini) <= .0004) return kini; g = true; return op.diam ? mau : antara(kini, mau, 1 - Math.pow(.004, dt)); };
      miringX = susul(miringT, miringX); putD = susul(putT, putD); geser = [susul(geserT[0], geser[0]), susul(geserT[1], geser[1])]; jauh = susul(jauhT, jauh);
      slot.forEach(function (s, i) { if (aturSlot(s, i, dt)) g = true; });
      if (g) {
        var t0 = performance.now();
        kamera(); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h); x.lineJoin = 'round';
        var oy = -Math.pow(1 - naik, 3) * 5.5;
        gambarAlas(oy);
        var sisi = [], mDunia = matLokal([0, oy, 0], [0, 0, 0], 1);
        slot.forEach(function (s) {
          if (!s.d || !s.d.tampak) return;
          var a = s.a + sudut, px = sin(a) * JARAK, pz = cos(a) * JARAK, sk = s.d.sk * s.d.k;
          bayangan(px, pz, oy, 1.35 * sk, Math.min(1, s.d.k));
          var m = kali(mDunia, matLokal([px, 0, pz], [0, a + s.d.rotY, 0], sk));
          kumpulkan(s.d.obj, m, sisi); s.d.mDunia = m;
        });
        sisi.sort(function (p, q) { return q.z - p.z; });
        x.lineWidth = .7;
        for (var i = 0; i < sisi.length; i++) { var sf = sisi[i]; x.fillStyle = x.strokeStyle = sf.w; poli(sf.t); x.fill(); x.stroke(); }
        sisiGambar = sisi.length;
        if (op.saatGambar) op.saatGambar(uKini);
        /* perangkat lambat: turunkan ketajaman dulu, lalu menyerah ke gambar statis */
        var lama = (performance.now() - t0) / 1000;
        if (!op.diam && dt < .05) { lambat = antara(lambat, Math.max(dt, lama), .06); if (lambat > .03 && dpr > 1) { dpr = Math.max(1, dpr - .35); lambat = .018; ukur(); } else if (lambat > .048 && ++berat > 24 && op.saatBerat) { berat = -1e9; op.saatBerat(); } }
        jalan();
      }
    }
    function jalan() { if (!minta && tampil) minta = requestAnimationFrame(gambar); }
    function bangun(k) { kotor = Math.max(kotor, k || 2); jalan(); }
    function ukur() { var b = kanvas.parentNode.getBoundingClientRect(); w = Math.max(1, Math.round(b.width)); h = Math.max(1, Math.round(b.height)); kanvas.width = Math.round(w * dpr); kanvas.height = Math.round(h * dpr); bangun(); }
    function ke(i) { pilih = ((i % n) + n) % n; siapkan(pilih); tujuan = sudut + dekat(-slot[pilih].a - sudut); putT = 0; bangun(); return pilih; }
    var terdepan = function (v) { return slot.reduce(function (a, s, k) { return Math.abs(dekat(s.a + sudut + v)) < Math.abs(dekat(slot[a].a + sudut + v)) ? k : a; }, 0); };
    siapkan(0); ukur();

    return {
      ke: ke, ukur: ukur, langkah: langkah, etalase: true,
      siapkan: function (i) { siapkan(((i % n) + n) % n); bangun(1); },
      urai: function (v) { v = jepit(v); if (v !== u) { u = v; if (v < .02) putT = 0; bangun(1); } },
      tata: function (o) { if (o.atas !== undefined) o = bingkai(o.atas, o.bawah); if (o.x !== undefined) geserT = [o.x, o.y || 0]; if (o.jauh) jauhT = o.jauh; bangun(1); },
      miring: function (v) { miringT = v; bangun(1); }, putarBenda: function (d) { putT += d; bangun(1); },
      tarik: function (d) { if (!tarik) { tarik = true; laju = 0; } sudut += d; bangun(1); },
      lepas: function (v) { tarik = false; laju = v || 0; return ke(terdepan(jepit(laju * .16, -langkah * .8, langkah * .8))); },
      tampil: function (v) { if (v === tampil) return; tampil = v; if (v) { lalu = performance.now(); bangun(); } },
      label: function () {
        var s = slot[pilih], d = s.d, S = (MODEL[s.id] || {}).sisi || ''; if (!d || !d.mDunia || !kam) return [];
        var hasil = [], i = 0;
        d.bagian.forEach(function (b) {
          if (!b.n) return;
          var m = d.mDunia, jalur = cariJalur(d.obj, b.o[0]); if (!jalur) return;
          jalur.forEach(function (sp) { m = kali(m, matLokal(sp.p, sp.r, sp.s)); });
          var p = proyek(terap(m, b.tengah)); hasil.push({ n: b.n, s: (S[i] || 'rl'[i % 2]) === 'l' ? -1 : 1, x: p[0], y: p[1] }); i++;
        });
        return hasil;
      },
      loncat: function () { naik = 1; sudut = tujuan; laju = 0; slot[pilih].buka = 1; geser = geserT.slice(); jauh = jauhT; bangun(1); },
      potret: function (i) { op.diam = true; naik = 1; tampil = false; slot.forEach(function (s, k) { siapkan(k); }); var pd = putT; ke(i); putT = putD = pd; sudut = tujuan; laju = 0; uKini = u; geser = geserT; jauh = jauhT; slot.forEach(function (s, k) { s.buka = k === i ? 1 : 0; }); tampil = true; kotor = 2; gambar(performance.now()); gambar(performance.now() + 20); },
      info: function () { return { dpr: dpr, w: w, h: h, segitiga: sisiGambar, gambar: 1 }; },
      hancur: function () { tampil = false; if (minta) cancelAnimationFrame(minta); x.clearRect(0, 0, kanvas.width, kanvas.height); }
    };
  }
  /* jalur dari akar benda ke simpul (untuk titik label) — tidak termasuk akar */
  function cariJalur(akar, sasaran) {
    if (akar === sasaran) return [akar];
    for (var i = 0; i < akar.anak.length; i++) { var j = cariJalur(akar.anak[i], sasaran); if (j) return [akar].concat(j); }
    return null;
  }
  function periksa(id) {
    var d = MODEL[id].buat(''), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], sisi = 0, benda = 0;
    (function jalan(s, m) { var ml = kali(m, matLokal(s.p, s.r, s.s)); if (s.jala) { benda++; sisi += s.jala.f.length; s.jala.v.forEach(function (v) { var p = terap(ml, v); for (var k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); } }); } s.anak.forEach(function (a) { jalan(a, ml); }); })(d.obj, matLokal([0, 0, 0], [0, 0, 0], d.skala || 1));
    return { id: id, lebar: +(mx[0] - mn[0]).toFixed(2), tinggi: +(mx[1] - mn[1]).toFixed(2), dalam: +(mx[2] - mn[2]).toFixed(2), alas: +mn[1].toFixed(2), sisi: sisi, segitiga: sisi, benda: benda, bagian: d.bagian.filter(function (b) { return b.n; }).map(function (b) { return b.n; }) };
  }
  W.Panggung3D = { buat: buat, periksa: periksa, daftar: Object.keys(MODEL), ada: function (k) { return k in MODEL; }, etalase: true };
})(window);
