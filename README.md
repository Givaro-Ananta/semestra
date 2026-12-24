# Semestra Studio — Next.js

Website katalog jasa digital berdasarkan **Semestra Studio - guidebook layanan (desain).pdf**, Price List dan Katalog 2027.

## Jalankan

Persyaratan: Node.js 22.13+ dan npm.

```bash
npm ci
npm run dev
```

Akses http://localhost:3000.

## Ekspor HTML untuk Android (offline)

```bash
npm run export:android
```

Kirim file `semestra-android.html` ke HP, unduh ke penyimpanan perangkat, lalu buka dengan browser yang mengizinkan JavaScript untuk file lokal. CSS, font, gambar, data katalog dan runtime React sudah tertanam di file tersebut. Tidak perlu menjalankan server Next.js.

Menu, katalog, pencarian, tema, rencana pesanan dan estimasi tarif dapat digunakan tanpa internet. Jika penampil HTML Android memblokir JavaScript, halaman beranda tetap tampil dengan desainnya, tetapi fitur interaktif tidak berjalan. Penyimpanan rencana pesanan bergantung pada dukungan penyimpanan lokal browser.

QRIS Midtrans tidak tersedia dalam versi offline. Checkout diarahkan ke konsultasi WhatsApp saat pengguna terhubung ke internet. Versi server tetap menggunakan pembayaran Midtrans seperti sebelumnya.

## Build dan deploy

```bash
npm run build
npm start
```

Jalankan di server Next.js dengan penyimpanan persisten. Server menyajikan halaman katalog dan endpoint pembayaran dalam satu aplikasi.

## Konten dan fungsi

- Enam katalog: Desain Informatif, Laporan & Makalah, Website, Analisis Data & Statistik, Dashboard & Excel, Machine Learning & AI.
- Rincian seluruh sub-jasa, harga, lama pengerjaan, surcharge, hasil dan ketentuan masing-masing katalog di `lib/content.ts`.
- Rencana pesanan menyimpan sub-jasa dan jumlah slide atau halaman di browser. Checkout menghitung tarif reguler atau kilat untuk layanan harga tetap. Pesanan kustom dan layanan berharga rentang atau “mulai dari” memakai QR WhatsApp admin untuk konsultasi.
- Halaman cara order, ketentuan umum, jaminan, FAQ, privasi, dan panduan pelanggan.
- Visual lama dipakai sebagai ilustrasi, bukan bukti pekerjaan klien.

## QRIS Midtrans

1. Ambil **Server Key** dari Dashboard Midtrans pada **Sandbox → Settings → Access Keys**. Atur `MIDTRANS_SERVER_KEY` di `.env.local` untuk pengujian lokal atau di environment server.
2. Mulai ulang aplikasi setelah environment diubah. QRIS ditagihkan melalui GoPay sebagai acquirer. Server menghitung total lunas sampai Rp100.000 dan DP 50% untuk total di atas Rp100.000.
3. Di pengaturan Midtrans, daftarkan alamat publik endpoint notifikasi `https://domain-semestra/api/payments/midtrans/`. Server akan memeriksa status langsung ke Midtrans sebelum memperbarui pesanan.
4. Setelah pengujian sandbox lulus dan QRIS produksi aktif, atur `MIDTRANS_MODE=production` dan gunakan Server Key produksi.

Pesanan tersimpan dalam SQLite di `.data` secara default. Set `SEMESTRA_DATA_DIR` ke direktori persisten yang hanya dapat diakses server. Basis data sandbox dan produksi menggunakan file terpisah. Status pembayaran mencatat pelunasan atau DP untuk tagihan awal. Untuk pesanan yang perlu penawaran, admin mengonfirmasi harga dan cara pembayaran via WhatsApp.

Konten utama: `lib/content.ts`; komponen: `components/`; tampilan: `app/globals.css`.
