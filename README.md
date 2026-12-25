# Semestra Studio (Next.js)

<div align="justify">

Website katalog jasa digital berdasarkan **Semestra Studio - guidebook layanan.pdf**, Price List dan Katalog 2027.

## Jalankan

Persyaratan: Node.js 22.13+ dan npm.

```bash
npm ci
npm run siapkan
npm run dev
```

Akses http://localhost:3000. Website berjalan di tiruan Cloudflare di komputer sendiri dalam mode uji coba, dan datanya tersimpan di `.wrangler/`. Setelah kode diubah, hentikan dengan Ctrl+C lalu jalankan `npm run dev` lagi.

`npm run siapkan` membuat dua berkas pengaturan: `.dev.vars` untuk uji di komputer dan `.env.produksi` untuk website online. Keduanya berisi kunci rahasia dan tidak boleh diunggah. Daftar isinya ada di `.env.example`.

## Ekspor HTML untuk Android (offline)

```bash
npm run export:android
```

Kirim file `semestra-android.html` ke HP, unduh ke penyimpanan perangkat, lalu buka dengan browser yang mengizinkan JavaScript untuk file lokal. CSS, font, gambar, data katalog dan runtime React sudah tertanam di file tersebut. Tidak perlu menjalankan server Next.js.

Menu, katalog, pencarian, tema, rencana pesanan dan estimasi tarif dapat digunakan tanpa internet. Jika penampil HTML Android memblokir JavaScript, halaman beranda tetap tampil dengan desainnya, tetapi fitur interaktif tidak berjalan. Penyimpanan rencana pesanan bergantung pada dukungan penyimpanan lokal browser.

Pengiriman pesanan, cek pesanan, pembayaran, dan ulasan memerlukan versi server. Di versi offline, checkout menawarkan tombol WhatsApp setelah pengiriman gagal.

## Build dan deploy

```bash
npm run deploy
```

Website dipasang di paket gratis Cloudflare. Halaman menjadi berkas statis, sedangkan `/api/` dijalankan `worker/index.ts` bersama satu Durable Object yang menyimpan pesanan, akun, dan file di SQLite. Langkah pertama kali, batas gratis, dan cara mengatasi gangguan ada di `docs/CLOUDFLARE.md`.

## Konten dan fungsi

- Enam katalog: Desain Informatif, Laporan & Makalah, Website, Analisis Data & Statistik, Dashboard & Excel, Machine Learning & AI.
- Rincian seluruh sub-jasa, harga, lama pengerjaan, surcharge, hasil dan ketentuan masing-masing katalog di `lib/content.ts`.
- Rencana pesanan menyimpan sub-jasa dan jumlah slide atau halaman di browser. Paket reguler atau kilat ditentukan otomatis dari tenggat sesuai katalog (kurang dari 7 hari termasuk kilat), dan totalnya dihitung untuk layanan harga tetap. Pesanan kustom dan layanan berharga rentang atau “mulai dari” dikonfirmasi harganya oleh admin. Semua pesanan dari website berstatus Menunggu diterima, dan tagihan DP terbit setelah admin menerimanya.
- Halaman cara order, ketentuan umum, jaminan, FAQ, privasi, dan panduan pelanggan.
- Ilustrasi layanan digambar sebagai vektor, bukan bukti pekerjaan klien. Foto lama di `public/images` tidak lagi ditampilkan.
- Nomor WhatsApp admin diatur di `adminWhatsAppUrl` (`lib/content.ts`). Jika nomornya diganti, buat ulang `public/images/whatsapp-admin-qr.png` dengan tautan yang sama.

## QRIS Midtrans

1. Ambil **Server Key** dari Dashboard Midtrans pada **Sandbox**, menu **Settings**, lalu **Access Keys**. Atur `MIDTRANS_SERVER_KEY` di `.dev.vars` untuk pengujian lokal atau di `.env.produksi` untuk website online.
2. Jalankan ulang `npm run dev` atau `npm run deploy` setelah pengaturan diubah. QRIS ditagihkan melalui GoPay sebagai acquirer. Server menagih DP 50% untuk semua pesanan, sesuai guidebook.
3. Di pengaturan Midtrans, daftarkan alamat publik endpoint notifikasi `https://domain-semestra/api/payments/midtrans/`. Server akan memeriksa status langsung ke Midtrans sebelum memperbarui pesanan. Notifikasi tanpa tanda tangan Midtrans yang benar ditolak. Pembayaran yang belum pasti juga dicek ulang otomatis, jadi notifikasi yang tidak sampai tetap tertangkap. Uang yang masuk untuk tagihan yang sudah ditutup diberi tanda **Pembayaran perlu ditinjau** di admin. Bila Server Key baru dibuat setelah 28 Oktober 2026, isi juga `MIDTRANS_SIGNATURE_KEY` dengan Signature Secret Key dari dashboard.
4. Setelah pengujian sandbox lulus dan QRIS produksi aktif, atur `MIDTRANS_MODE=production` dan gunakan Server Key produksi.

## QR dan transfer GoPay tanpa Midtrans

Tanpa Server Key, halaman pesanan menawarkan dua metode, yaitu QR tetap dan transfer ke nomor GoPay. Pelanggan memilih salah satunya, membayar, lalu mengunggah bukti untuk DP atau pelunasan. Pilihan itu tercatat di halaman admin dan di nota. Admin hanya mencocokkan uangnya dengan mutasi. Bukti yang tidak cocok bisa ditolak beserta alasannya.

QRIS asli ada di `public/images/qris-semestra.png`. Atur `QRIS_IMAGE=/images/qris-semestra.png` dan isi `QRIS_NAME` dengan nama merchant yang muncul saat dipindai. Tanpa pengaturan itu, mode uji coba menampilkan `qris-uji-coba.svg`, yaitu QR tiruan yang tidak bisa dibayar. Mode production menolak QR tiruan. Nomor GoPay diisi di `GOPAY_NUMBER` dan nama pemiliknya di `GOPAY_NAME`. Metode yang belum diisi mengarahkan pelanggan ke WhatsApp admin dengan pesan yang sudah terisi.

## Google Sheets dan Drive

Pesanan, pemasukan, dan bukti bayar dicatat otomatis di akun Google Semestra Studio lewat Apps Script. Pemasangan dan aturan datanya ada di `docs/GOOGLE-SHEETS.md`. Database website tetap menjadi sumber utama, dan pengiriman yang gagal diulang otomatis (`lib/google.ts`).

## Notifikasi tim

Pesanan baru, bukti bayar, pembatalan, dan pembayaran yang diterima muncul di halaman admin menu **Kabar**, grup Telegram, dan email. Pemasangannya ada di `docs/NOTIFIKASI.md`.

## Pembatalan

- Belum ada pembayaran: pelanggan membatalkan sendiri dan langsung berlaku.
- Setelah DP dibayar: pelanggan mengajukan, pengerjaan berhenti, lalu pemegang keuangan menyetujui atau menolak. Paling banyak 3 pengajuan per pesanan.
- Dibatalkan Semestra Studio atau terlambat karena Semestra Studio: server selalu mengembalikan 100%.
- Terlambat dihitung dari giliran tim saja. Waktu menunggu DP, bahan, jawaban draf, pelunasan, biaya tambahan setelah lunas, dan pengajuan pembatalan memundurkan tenggat. Aturannya ada di `lib/lateness.ts`.
- Pesanan lunas hanya bisa diajukan batal bila melewati tenggat. Pesanan selesai tidak bisa dibatalkan.
- Pengembalian dana dicatat keluar setelah ditandai sudah dikirim. Aturannya ada di `lib/cancel.ts`.

## Asisten

Tombol **Tanya** menjawab dari isi `lib/content.ts` tanpa layanan AI berbayar. Aturan jawabannya ada di `lib/assistant.ts`. Pertanyaan yang tidak dikenali diteruskan ke WhatsApp admin.

## Pesanan dan data pelanggan

Pesanan, akun, dan file unggahan tersimpan di Durable Object Cloudflare yang tidak punya alamat publik. Data uji coba dan data asli terpisah, termasuk akun adminnya.

- Pelanggan membuka `/pesanan/` dengan kode pesanan dan 4 angka terakhir nomor WhatsApp, atau dengan tautan pribadi dari admin. Siapa pun yang memegang tautan itu bisa melihat pesanannya.
- Invoice (`SS/INV/tahun/nomor`) dan nota (`SS/NT/tahun/nomor`) terbit berurutan dan bisa disimpan sebagai PDF. Invoice yang sudah terbit tidak diubah, melainkan dibatalkan dan diganti.
- File hasil diserahkan setelah lunas: admin menempel tautan Google Drive di langkah terakhir, lalu tombol unduhnya muncul di halaman pelanggan. Tautannya ikut terhapus bersama data pelanggan.
- Bahan dikirim satu kali dari halaman pesanan sebelum pengerjaan dimulai, berupa file, tautan, atau keduanya. Bahan susulan dikirim lewat WhatsApp. File bahan dan bukti bayar tampil dulu sebagai pratinjau, bisa diganti atau dihapus, dan baru terkirim setelah tombol Kirim ditekan. Selama dikerjakan, tim menaruh tautan draf di halaman pesanan. Pelanggan menyetujuinya atau meminta revisi dari sana, dengan lampiran bila perlu. Dua revisi pertama gratis, sedangkan biaya revisi berikutnya harus disetujui dulu dan otomatis masuk ke tagihan pelunasan. Hasil baru bisa masuk cek kualitas setelah draf disetujui, lewat website atau dicatat admin dari WhatsApp. File yang diterima: PDF, gambar, DOCX, XLSX, PPTX, CSV, TXT, dan ZIP, maksimal 10 MB per file. Isinya dicocokkan dengan ekstensi, tetapi tidak dipindai antivirus.
- Data diri dan file dihapus otomatis 30 hari setelah pesanan selesai atau batal. Selama pengembalian dananya belum ditandai terkirim, data itu ditahan supaya pelanggan masih bisa dihubungi. Pengecekan berjalan setiap 6 jam. Cloudflare menyimpan riwayat database sampai 30 hari untuk pemulihan, jadi data yang sudah dihapus baru benar-benar hilang setelah itu.
- Seluruh data bisa diunduh sebagai cadangan terkunci dengan `npm run cadangkan` dan dikembalikan dengan `npm run pulihkan`. Caranya ada di `docs/CLOUDFLARE.md`.
- Ulasan hanya bisa dikirim dari pesanan yang selesai dan tampil setelah disetujui admin.

## Halaman admin

Akun dibuat dari komputer yang memegang `.env.produksi`, lalu pemiliknya membuat kata sandi sendiri lewat tautan sekali pakai yang berlaku 24 jam. Untuk website di komputer sendiri, tambahkan kata `lokal` di akhir perintah.

```bash
npm run admin -- tambah namapengguna "Nama Tampil" keuangan
npm run admin -- tambah namapengguna "Nama Tampil" anggota
npm run admin -- reset namapengguna
npm run admin -- nonaktif namapengguna
npm run admin -- daftar
npm run admin -- daftar lokal
```

Peran `keuangan` bisa menerbitkan invoice, memverifikasi pembayaran, dan membatalkan pesanan. Peran `anggota` mengelola pengerjaan. Nama Tampil tercantum di nota sebagai pemeriksa pembayaran. Pakai nama pengguna yang tidak mudah ditebak dan aktifkan verifikasi dua langkah di menu Akun. Isi `HONOR_SPLIT` di `.env.produksi` supaya rincian bagi hasil muncul. Pembagian kerja menampilkan semua akun aktif, jadi buat akun untuk ketiga anggota.

## Keamanan

- Header keamanan halaman ada di `public/_headers`, untuk `/api/` di `worker/index.ts`.
- Satu alamat internet dibatasi 300 permintaan per menit di `worker/index.ts`. Batas per tindakan, seperti masuk admin, cek pesanan, dan unggah file, ada di `lib/guard.ts`.
- Kata sandi admin diolah di browser (PBKDF2, 600.000 putaran), lalu server menyimpan sidiknya saja. Kata sandi asli tidak pernah dikirim.
- Pengunjung hanya boleh memakai 60% jatah tulis harian dan 800 MB penyimpanan file, supaya admin tetap bisa bekerja saat ada yang iseng.
- Akun admin dan cadangan hanya bisa dibuat dengan perintah bertanda tangan `ADMIN_SECRET`.

Konten utama: `lib/content.ts`; komponen: `components/`; tampilan: `app/globals.css`.

</div>
