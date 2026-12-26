/* admin-laporan.js — Laporan Penjualan (US-10): grafik & tabel harian/mingguan yang bisa difilter dan dicari. */
(function (W, D) {
  'use strict';
  var $ = U.$, $$ = U.$$, esc = U.esc, rp = U.rp;
  function kueri(st) { return { dari: st.dari || U.hariIni(-29), sampai: st.sampai || U.hariIni(0), mode: st.mode || 'harian', kategori: st.kategori || [] }; }
  Router.daftar('laporan', {
    judul: 'Laporan Penjualan',
    muat: function (q) { return [['laporan.data', kueri(q)]]; },
    kerangka: function () { return '<div class="kartu isi" style="margin-bottom:16px"><div class="sk" style="height:40px"></div></div><div class="kpi">' + [1, 2, 3, 4].map(function () { return '<div class="kartu kartu-kpi"><div class="sk" style="height:56px"></div></div>'; }).join('') + '</div><div class="kartu isi"><div class="sk" style="height:300px"></div></div>'; },
    render: function (ctx) {
      var st = ctx.st, k = kueri(st);
      return Q('laporan.data', k).then(function (d) {
        if (ctx.basi()) return;
        var r = d.ringkas, kat = k.kategori, maksKat = Math.max.apply(null, d.perKategori.map(function (x) { return x.nilai; }).concat([1])), totKat = d.perKategori.reduce(function (a, x) { return a + x.nilai; }, 0) || 1;
        var preset = function (n, t) { return '<button type="button" class="chip" data-preset="' + n + '">' + t + '</button>'; };
        ctx.el.innerHTML = '<div class="hal-kepala"><div><h2>Laporan Penjualan</h2><p>Pendapatan dihitung dari pesanan lunas, menurut tanggal pesanan.' + (d.rekapTerakhir ? ' Rekap otomatis terakhir: ' + U.tgl(d.rekapTerakhir) + '.' : '') + '</p></div><button class="btn kedua" data-csv>' + ikon('unduh', 'k') + 'Unduh CSV</button></div>' +
          '<section class="kartu" style="margin-bottom:16px"><div class="alat" style="border:0"><label class="baris kecil" style="gap:6px">Dari <input class="input" type="date" data-dari value="' + k.dari + '" style="width:auto"></label><label class="baris kecil" style="gap:6px">Sampai <input class="input" type="date" data-sampai value="' + k.sampai + '" style="width:auto"></label>' + preset(7, '7 hari') + preset(30, '30 hari') + preset(90, '90 hari') +
          '<div class="segmen ml-auto" data-mode><button class="' + (k.mode === 'harian' ? 'aktif' : '') + '" data-m="harian">Harian</button><button class="' + (k.mode === 'mingguan' ? 'aktif' : '') + '" data-m="mingguan">Mingguan</button></div></div>' +
          '<div class="baris bungkus" style="gap:8px;padding:0 16px 14px"><span class="redup kecil">Kategori:</span>' + d.kategori.map(function (n) { return '<button type="button" class="chip' + (kat.indexOf(n) >= 0 ? ' aktif' : '') + '" data-kat="' + esc(n) + '" style="height:32px">' + esc(n) + '</button>'; }).join('') + (kat.length ? '<button class="btn hantu kecil" data-semua-kat>Semua</button>' : '') + '</div></section>' +
          '<div class="kpi">' + [['Total Penjualan', rp(r.pendapatan), 'uang', ['#EEF2FF', '#4F46E5']], ['Jumlah Transaksi', U.angka(r.transaksi) + '<span class="redup kecil" style="font-size:13px;font-weight:500"> · ' + U.angka(r.lunas) + ' lunas</span>', 'struk', ['#DCFCE7', '#047857']], ['Rata-rata Nilai Pesanan', rp(r.rataRata), 'dompet', ['#FEF3C7', '#B45309']], ['Produk Terjual', U.angka(r.itemTerjual), 'paket', ['#E0F2FE', '#0369A1']]].map(function (x) { return '<div class="kartu kartu-kpi"><div class="baris antara"><span class="label-kpi">' + x[0] + '</span><span class="ikon-bulat" style="background:' + x[3][0] + ';color:' + x[3][1] + '">' + ikon(x[2]) + '</span></div><div class="nilai">' + x[1] + '</div><span class="redup kecil">' + U.tgl(d.dari, false) + ' – ' + U.tgl(d.sampai, false) + '</span></div>'; }).join('') + '</div>' +
          '<div class="dua" style="margin-top:0"><section class="kartu"><div class="kartu-kepala"><div><h3>Pendapatan ' + (k.mode === 'mingguan' ? 'per Minggu' : 'per Hari') + '</h3><p class="redup kecil">' + (kat.length ? 'Kategori: ' + esc(kat.join(', ')) : 'Semua kategori') + '</p></div></div><div style="padding:16px 18px 10px"><div class="grafik" data-grafik></div></div></section>' +
          '<section class="kartu"><div class="kartu-kepala"><h3>Pendapatan per Kategori</h3></div><div style="padding:18px">' + (d.perKategori.length ? d.perKategori.map(function (x) { return '<div class="batang-h"><span>' + esc(x.nama) + '</span><span class="rel" title="' + esc(rp(x.nilai)) + '"><i style="width:' + Math.max(2, x.nilai / maksKat * 100) + '%"></i></span><b>' + Math.round(x.nilai / totKat * 100) + '%</b></div>'; }).join('') + '<p class="redup kecil" style="margin-top:12px">Persentase dari total pendapatan periode ini.</p>' : UI.kosong('Belum ada penjualan', 'Belum ada pesanan lunas pada periode ini.')) + '</div></section></div>' +
          '<section class="kartu" style="margin-top:20px"><div class="alat"><h3 class="dorong">Rincian ' + (k.mode === 'mingguan' ? 'Mingguan' : 'Harian') + '</h3><div class="cari" style="max-width:260px">' + ikon('cari') + '<input class="input" type="search" data-cari placeholder="Cari tanggal, mis. Des" value="' + esc(st.cari || '') + '"></div></div><div class="tabel-bungkus" data-tabel></div></section>';
        var seri = d.baris.map(function (b) { return { label: k.mode === 'mingguan' ? U.tglPendek(b.periode) : U.tglPendek(b.periode), judul: k.mode === 'mingguan' ? 'Minggu mulai ' + U.tgl(b.periode, false) : U.hariKe(b.periode) + ', ' + U.tgl(b.periode, false), nilai: b.pendapatan, ket: b.lunas + ' pesanan lunas' }; });
        ctx.nanti(function () { Grafik.batang($('[data-grafik]', ctx.el), seri, { label: 'Pendapatan per periode', fmt: U.rpRingkas, fmtTip: rp }); });
        var urut = st.urut || { k: 'periode', a: -1 };
        function tabel() {
          var q = String(st.cari || '').toLowerCase(), L = d.baris.filter(function (b) { return !q || (U.tgl(b.periode, false) + ' ' + b.periode).toLowerCase().indexOf(q) >= 0; }).slice().sort(function (a, b) { var x = a[urut.k], y = b[urut.k]; return (x > y ? 1 : x < y ? -1 : 0) * urut.a; });
          var th = function (key, label, ka) { return '<th class="' + (ka ? 'ka' : '') + '" style="cursor:pointer" data-urut="' + key + '">' + label + (urut.k === key ? (urut.a > 0 ? ' ▲' : ' ▼') : '') + '</th>'; };
          $('[data-tabel]', ctx.el).innerHTML = L.length ? '<table class="tabel responsif"><thead><tr>' + th('periode', k.mode === 'mingguan' ? 'Minggu mulai' : 'Tanggal') + th('transaksi', 'Transaksi', 1) + th('lunas', 'Lunas', 1) + th('itemTerjual', 'Item terjual', 1) + th('batal', 'Batal', 1) + th('pendapatan', 'Pendapatan', 1) + '</tr></thead><tbody>' + L.map(function (b) { return '<tr><td class="utama-sel">' + (k.mode === 'mingguan' ? '' : U.hariKe(b.periode) + ', ') + U.tgl(b.periode, false) + '</td><td data-label="Transaksi" class="ka angka">' + b.transaksi + '</td><td data-label="Lunas" class="ka angka">' + b.lunas + '</td><td data-label="Item" class="ka angka">' + b.itemTerjual + '</td><td data-label="Batal" class="ka angka">' + b.batal + '</td><td data-label="Pendapatan" class="ka rp"><b>' + rp(b.pendapatan) + '</b></td></tr>'; }).join('') + '</tbody></table>' : UI.kosong('Tidak ada data', 'Ubah rentang tanggal atau kata kunci.');
        }
        tabel();
        var ganti = function (p) { Object.keys(p).forEach(function (x) { st[x] = p[x]; }); Router.tampilkan({ diam: true }); };
        ctx.el.oninput = U.debounce(function (e) { if (e.target.matches('[data-cari]')) { st.cari = e.target.value; tabel(); } }, 200);
        ctx.el.onchange = function (e) { if (e.target.matches('[data-dari]')) ganti({ dari: e.target.value }); if (e.target.matches('[data-sampai]')) ganti({ sampai: e.target.value }); };
        ctx.el.onclick = function (e) {
          var p = e.target.closest('[data-preset]'); if (p) return ganti({ dari: U.hariIni(-(+p.dataset.preset - 1)), sampai: U.hariIni(0) });
          var m = e.target.closest('[data-m]'); if (m) return ganti({ mode: m.dataset.m });
          var c = e.target.closest('[data-kat]'); if (c) { var L = kat.slice(), i = L.indexOf(c.dataset.kat); if (i >= 0) L.splice(i, 1); else L.push(c.dataset.kat); return ganti({ kategori: L }); }
          if (e.target.closest('[data-semua-kat]')) return ganti({ kategori: [] });
          var u = e.target.closest('[data-urut]'); if (u) { urut = st.urut = { k: u.dataset.urut, a: urut.k === u.dataset.urut ? -urut.a : -1 }; tabel(); return; }
          if (e.target.closest('[data-csv]')) {
            var baris = [['Periode', 'Transaksi', 'Lunas', 'Item terjual', 'Batal', 'Pendapatan']].concat(d.baris.map(function (b) { return [b.periode, b.transaksi, b.lunas, b.itemTerjual, b.batal, b.pendapatan]; }));
            var csv = '\ufeff' + baris.map(function (r) { return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
            var a = D.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'laporan-penjualan-' + k.dari + '-sd-' + k.sampai + '.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
          }
        };
      });
    }
  });
})(window, document);
