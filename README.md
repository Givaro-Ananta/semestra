# Semestra Studio (Next.js)

<div align="justify">

Website katalog jasa digital berdasarkan **Semestra Studio - guidebook layanan.pdf**, Price List dan Katalog 2027.

## Jalankan

Persyaratan: Node.js 22.13+ dan npm.

```bash
npm ci
npm run dev
```

Akses http://localhost:3000. Tanpa pengaturan apa pun website berjalan dalam mode uji coba. Untuk mengatur pembayaran, Google, dan notifikasi, salin `.env.example` menjadi `.env.local`, lalu isi nilainya. Berkas `.env.local` tidak boleh diunggah.

## Ekspor HTML untuk Android (offline)

```bash
npm run export:android
```

Kirim file `semestra-android.html` ke HP, unduh ke penyimpanan perangkat, lalu buka dengan browser yang mengizinkan JavaScript untuk file lokal. CSS, font, gambar, data katalog dan runtime React sudah tertanam di file tersebut. Tidak perlu menjalankan server Next.js.

Menu, katalog, pencarian, tema, rencana pesanan dan estimasi tarif dapat digunakan tanpa internet. Jika penampil HTML Android memblokir JavaScript, halaman beranda tetap tampil dengan desainnya, tetapi fitur interaktif tidak berjalan. Penyimpanan rencana pesanan bergantung pada dukungan penyimpanan lokal browser.

Pengiriman pesanan, cek pesanan, pembayaran, dan ulasan memerlukan versi server. Di versi offline, checkout menawarkan tombol WhatsApp setelah pengiriman gagal.

## Build dan deploy

```bash
npm run build
npm start
```

Jalankan satu proses Next.js di server dengan disk persisten dan HTTPS. Hosting serverless seperti Vercel tidak cocok karena pesanan disimpan di SQLite dan file pelanggan di disk yang sama.

## Konten dan fungsi

- Enam katalog: Desain Informatif, Laporan & Makalah, Website, Analisis Data & Statistik, Dashboard & Excel, Machine Learning & AI.
- Rincian seluruh sub-jasa, harga, lama pengerjaan, surcharge, hasil dan ketentuan masing-masing katalog di `lib/content.ts`.
- Rencana pesanan menyimpan sub-jasa dan jumlah slide atau halaman di browser. Checkout menghitung tarif reguler atau kilat untuk layanan harga tetap. Pesanan kustom dan layanan berharga rentang atau “mulai dari” dikonfirmasi harganya oleh admin. Semua pesanan dari website berstatus Menunggu diterima, dan tagihan DP terbit setelah admin menerimanya.
- Halaman cara order, ketentuan umum, jaminan, FAQ, privasi, dan panduan pelanggan.
- Ilustrasi layanan digambar sebagai vektor, bukan bukti pekerjaan klien. Foto lama di `public/images` tidak lagi ditampilkan.
- Nomor WhatsApp admin diatur di `adminWhatsAppUrl` (`lib/content.ts`). Jika nomornya diganti, buat ulang `public/images/whatsapp-admin-qr.png` dengan tautan yang sama.

## QRIS Midtrans

1. Ambil **Server Key** dari Dashboard Midtrans pada **Sandbox**, menu **Settings**, lalu **Access Keys**. Atur `MIDTRANS_SERVER_KEY` di `.env.local` untuk pengujian lokal atau di environment server.
2. Mulai ulang aplikasi setelah environment diubah. QRIS ditagihkan melalui GoPay sebagai acquirer. Server menagih DP 50% untuk semua pesanan, sesuai guidebook.
3. Di pengaturan Midtrans, daftarkan alamat publik endpoint notifikasi `https://domain-semestra/api/payments/midtrans/`. Server akan memeriksa status langsung ke Midtrans sebelum memperbarui pesanan. Notifikasi tanpa tanda tangan Midtrans yang benar ditolak. Bila Server Key baru dibuat setelah 28 Oktober 2026, isi juga `MIDTRANS_SIGNATURE_KEY` dengan Signature Secret Key dari dashboard.
4. Setelah pengujian sandbox lulus dan QRIS produksi aktif, atur `MIDTRANS_MODE=production` dan gunakan Server Key produksi.

## QR dan transfer GoPay tanpa Midtrans

Tanpa Server Key, halaman pesanan menawarkan dua metode, yaitu QR tetap dan transfer ke nomor GoPay. Pelanggan membayar, mengunggah bukti untuk DP atau pelunasan, lalu admin mencocokkannya dengan mutasi. Bukti yang tidak cocok bisa ditolak beserta alasannya.

QRIS asli ada di `public/images/qris-semestra.png`. Atur `QRIS_IMAGE=/images/qris-semestra.png` dan isi `QRIS_NAME` dengan nama merchant yang muncul saat dipindai. Tanpa pengaturan itu, mode uji coba menampilkan `qris-uji-coba.svg`, yaitu QR tiruan yang tidak bisa dibayar. Mode production menolak QR tiruan. Nomor GoPay diisi di `GOPAY_NUMBER` dan nama pemiliknya di `GOPAY_NAME`. Metode yang belum diisi mengarahkan pelanggan ke WhatsApp admin dengan pesan yang sudah terisi.

## Google Sheets dan Drive

Pesanan, pemasukan, dan bukti bayar dicatat otomatis di akun Google Semestra Studio lewat Apps Script. Pemasangan dan aturan datanya ada di `docs/GOOGLE-SHEETS.md`. Database website tetap menjadi sumber utama, dan pengiriman yang gagal diulang otomatis (`lib/google.ts`).

## Notifikasi tim

Pesanan baru, bukti bayar, pembatalan, dan pembayaran yang diterima muncul di halaman admin menu **Kabar**, grup Telegram, dan email. Pemasangannya ada di `docs/NOTIFIKASI.md`.

## Pembatalan

- Belum ada pembayaran: pelanggan membatalkan sendiri dan langsung berlaku.
- Setelah DP dibayar: pelanggan mengajukan, pengerjaan berhenti, lalu pemegang keuangan menyetujui atau menolak. Paling banyak 3 pengajuan per pesanan.
- Dibatalkan Semestra Studio atau terlambat karena Semestra Studio: server selalu mengembalikan 100%.
- Pesanan lunas hanya bisa diajukan batal bila melewati tenggat. Pesanan selesai tidak bisa dibatalkan.
- Pengembalian dana dicatat keluar setelah ditandai sudah dikirim. Aturannya ada di `lib/cancel.ts`.

## Asisten

Tombol **Tanya** menjawab dari isi `lib/content.ts` tanpa layanan AI berbayar. Aturan jawabannya ada di `lib/assistant.ts`. Pertanyaan yang tidak dikenali diteruskan ke WhatsApp admin.

## Pesanan dan data pelanggan

Pesanan tersimpan dalam SQLite dan file unggahan di `.data`. Set `SEMESTRA_DATA_DIR` ke direktori persisten yang hanya dapat diakses server, dan cadangkan direktori itu. Data sandbox dan produksi terpisah.

- Pelanggan membuka `/pesanan/` dengan kode pesanan dan 4 angka terakhir nomor WhatsApp, atau dengan tautan pribadi dari admin. Siapa pun yang memegang tautan itu bisa melihat pesanannya.
- Invoice (`SS/INV/tahun/nomor`) dan nota (`SS/NT/tahun/nomor`) terbit berurutan dan bisa disimpan sebagai PDF. Invoice yang sudah terbit tidak diubah, melainkan dibatalkan dan diganti.
- Bahan yang diterima: PDF, gambar, DOCX, XLSX, PPTX, CSV, TXT, dan ZIP, maksimal 10 MB per file. Isinya dicocokkan dengan ekstensi, tetapi tidak dipindai antivirus.
- Data diri dan file dihapus otomatis 30 hari setelah pesanan selesai atau batal. Pengecekan berjalan saat server mulai dan setiap 6 jam. Cadangan lama perlu dihapus dengan jadwal yang sama.
- Ulasan hanya bisa dikirim dari pesanan yang selesai dan tampil setelah disetujui admin.

## Halaman admin

Akun dibuat di server, lalu pemiliknya membuat kata sandi sendiri lewat tautan sekali pakai yang berlaku 24 jam.

```bash
npm run admin -- tambah namapengguna "Nama Tampil" keuangan
npm run admin -- tambah namapengguna "Nama Tampil" anggota
npm run admin -- reset namapengguna
npm run admin -- nonaktif namapengguna
npm run admin -- daftar
```

Peran `keuangan` bisa menerbitkan invoice, memverifikasi pembayaran, dan membatalkan pesanan. Peran `anggota` mengelola pengerjaan. Nama Tampil tercantum di nota sebagai pemeriksa pembayaran. Pakai nama pengguna yang tidak mudah ditebak dan aktifkan verifikasi dua langkah di menu Akun. Isi `HONOR_SPLIT` di environment supaya rincian bagi hasil muncul.

## Keamanan

Header keamanan ada di `next.config.mjs`. Batas ukuran data dan pembatas permintaan ada di `lib/guard.ts`; hitungannya tersimpan di memori satu proses server. Isi `TRUSTED_PROXY_HOPS` sesuai jumlah proxy di depan aplikasi, dan jangan membuka port Next.js langsung ke internet. Contoh environment: `.env.example`.

Konten utama: `lib/content.ts`; komponen: `components/`; tampilan: `app/globals.css`.

</div>
