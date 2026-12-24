# Semestra Studio

Jasa digital untuk mahasiswa dan UMKM. Beranda menampilkan jalur ke layanan untuk mahasiswa dan proyek usaha, mengacu pada Katalog 2027.

Tipografi Manrope dan palet Petrol & Aqua. Semua warna diambil dari token di awal `app/globals.css`, termasuk versi mode gelap, jadi komponen tidak menulis kode warna sendiri.

Bentuk utama mengikuti logo Curved S: dua sudut melengkung dan dua sudut tegas (`--cut-s`, `--cut-m`, `--cut-l`) pada panel, ikon, tombol, dan formulir. Isi halaman mengalir satu arah dari atas ke bawah, dengan paragraf rata kanan kiri.

Logo di website adalah vektor dari `public/images/semestra-logo-final-transparent.png` (`components/logo.tsx`). Warna logo selalu sama. Di latar gelap, logo diberi alas terang (`--logo-paper`), bukan diganti warnanya. Ikon layanan ada di `components/service-grid.tsx`, dan ilustrasi tiap kategori digambar sebagai vektor di `components/service-scene.tsx`. Kuning `#f2b84b` hanya dipakai di ilustrasi.

Gerak mengambil bentuk pita logo: pita di beranda beriak dan mengikuti kursor, benda di atasnya mengapung, penanda menu meluncur, gambar kartu miring mengikuti kursor, isi halaman muncul berurutan saat digulir, dan ganti tema melebar dari tombolnya (`components/motion.tsx`, `components/hero-scene.tsx`). Ada dua tingkat di `data-motion`: `full`, dan `calm` untuk perangkat yang meminta pengurangan gerak. Tingkat `calm` tetap memudar dan bergeser sedikit tanpa gerak berulang. Pengunjung bisa menggantinya lewat tombol di bagian bawah halaman.

Menu atas berubah menjadi tombol hamburger di bawah 1080 piksel. Tema terang dikunci (`color-scheme: only light` dan `darkreader-lock`) supaya peramban atau ekstensi tidak mengubah warna logo; tema gelap hanya dari tombol situs.

Latar halaman memakai sepuluh bentuk melayang dari potongan logo dengan opasitas 9 sampai 10 persen (`components/backdrop.tsx`). Bentuk itu diam pada tingkat `calm` dan tidak ikut tercetak. Tombol **Tanya** (`components/assistant.tsx`) menetap di kanan bawah. Guidebook PDF, invoice, dan nota memakai palet, sudut, dan font yang sama dengan website.
