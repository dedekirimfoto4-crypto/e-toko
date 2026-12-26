/* isi-panggung.js — teks, warna, dan urutan panggung 3D halaman depan. Boleh diubah tanpa merakit ulang apa pun.
 * Harga & nama produk TIDAK ditulis di sini: dikirim etalase lewat Panggung.isi({...}) dari database (toko.boot).
 * 'Nama' harus sama persis dengan nama kategori di dashboard dan kunci MODEL di js/panggung3d.js. */
window.PANGGUNG = {
  awal: 'Elektronik',
  merek: 'E-TOKO',
  font: "800 60px 'Plus Jakarta Sans'",
  tujuan: '#katalog',
  tujuanSemua: '#katalog',
  teks: { mulai: 'Mulai', harga: 'Harga', panel: 'Pilihan {nama}', pilih: 'Lihat', semua: 'Lihat semua {n} produk', lain: 'Lihat di katalog' },
  daftar: {
    'Elektronik': { latar: '#4F46E5', teks: '#FFFFFF', kalimat: 'Gawai dan aksesori dengan stok tercatat langsung, jadi yang Anda pesan memang tersedia.', bagian: ['Ponsel', 'Charger', 'Kabel data', 'Kotak & segel'], poin: ['Stok diperbarui setiap ada pesanan', 'Bayar otomatis atau transfer manual', 'Invoice PDF dikirim setelah lunas'] },
    'Fashion': { latar: '#BE185D', teks: '#FFFFFF', kalimat: 'Pakaian dan tas harian. Pesan tanpa daftar akun, cukup nomor WhatsApp.', bagian: ['Kemeja', 'Kaus', 'Label ukuran', 'Tas belanja'], poin: ['Tanpa daftar akun', 'Status pesanan dikirim lewat WhatsApp'] },
    'Digital': { latar: '#7E22CE', teks: '#FFFFFF', kalimat: 'Template, e-book, dan file siap pakai. Invoice PDF terkirim otomatis setelah lunas.', bagian: ['File produk', 'Panduan', 'Invoice PDF', 'Perangkat Anda'], poin: ['Tanpa ongkos kirim', 'Invoice PDF otomatis'] },
    'Jasa': { latar: '#0369A1', teks: '#FFFFFF', kalimat: 'Pesan jasa kreatif, lalu detail pengerjaan dibahas bersama admin lewat WhatsApp.', bagian: ['Hasil akhir', 'Draf konsep', 'Revisi', 'Brief kebutuhan'], poin: ['Tanpa alamat pengiriman', 'Admin menghubungi lewat WhatsApp'] },
    'FnB': { latar: '#FED7AA', teks: '#1E293B', kalimat: 'Makanan dan minuman kemasan, dikirim langsung ke alamat Anda.', bagian: ['Tutup gelas', 'Minuman', 'Kemasan biji', 'Pelindung panas'], poin: ['Dikirim ke alamat Anda', 'Lacak status lewat nomor WhatsApp'] }
  }
};
