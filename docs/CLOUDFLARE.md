# Memasang website di Cloudflare gratis

<div align="justify">

Tidak perlu membeli domain. Alamat website berbentuk `https://semestra-studio.nama-akun.workers.dev`. Semua perintah dijalankan di PowerShell dari folder proyek ini.

## Pertama kali

1. Buat akun di https://dash.cloudflare.com/sign-up dengan email Semestra Studio, lalu verifikasi emailnya. Pilih paket **Free** dan jangan memasukkan kartu. Aktifkan verifikasi dua langkah, karena siapa pun yang bisa masuk ke akun ini bisa mengubah website dan melihat datanya.
2. Pasang kebutuhan proyek dan buat berkas pengaturan. Hasilnya `.env.produksi` dan `.dev.vars`:

```powershell
npm ci
npm run siapkan
```

3. Sambungkan komputer ini ke akun Cloudflare. Browser terbuka, lalu tekan **Allow**:

```powershell
npx wrangler login
```

4. Unggah website. Saat pertama kali, Cloudflare meminta nama untuk alamat `workers.dev`. Nama ini terlihat pelanggan, jadi pakai nama usaha:

```powershell
npm run deploy
```

5. Salin alamat yang muncul ke baris `SITE_URL=` di `.env.produksi`, hapus tanda `#` di depannya, lalu jalankan `npm run deploy` sekali lagi.
6. Buat akun admin. Kirim tiap tautan langsung ke pemiliknya. Tautan berlaku 24 jam dan sekali pakai:

```powershell
npm run admin -- tambah namapengguna "Nama Tampil" keuangan
```

7. Coba satu pesanan dari awal sampai selesai. Website masih dalam mode uji coba, jadi QR yang tampil tidak bisa dibayar.

## Membuka untuk pelanggan

1. Isi `.env.produksi`: `QRIS_IMAGE`, `QRIS_NAME`, `GOPAY_NUMBER`, `GOPAY_NAME`, `HONOR_SPLIT`, serta sambungan Google dan Telegram bila sudah ada. Hapus tanda `#` di depan setiap baris yang dipakai.
2. Ubah `MIDTRANS_MODE=sandbox` menjadi `MIDTRANS_MODE=production`, lalu jalankan `npm run deploy`.
3. Buat lagi akun admin dengan langkah 6 di atas. Data uji coba dan data asli terpisah, termasuk akunnya.

## Memperbarui website

Jalankan `npm run deploy`. Pesanan yang sudah masuk tidak ikut berubah. Menghapus satu baris dari `.env.produksi` tidak menghapus nilainya di Cloudflare. Hapus juga dengan `npx wrangler secret delete NAMA_PENGATURAN`.

## Batas paket gratis

| Yang dibatasi | Jatah per hari | Bila habis |
|---|---|---|
| Membuka halaman, gambar, dan katalog | Tidak dibatasi | |
| Permintaan ke `/api/` (pesan, cek pesanan, admin) | 100.000 | Pesanan dan admin berhenti sampai pukul 07.00 WIB, halaman tetap terbuka |
| Baris database yang ditulis | 100.000, pengunjung dibatasi 60.000 | Pengunjung diarahkan ke WhatsApp, admin tetap bekerja |
| Penyimpanan | Dihitung 1 GB, file dibatasi 800 MB | Unggahan ditolak dan diarahkan ke WhatsApp |

Dokumen Cloudflare menyebut penyimpanan gratis 5 GB per akun, tetapi di bagian lain 1 GB per database. Website memakai angka yang lebih kecil. Sumber: [batas Workers](https://developers.cloudflare.com/workers/platform/limits/), [batas Durable Objects](https://developers.cloudflare.com/durable-objects/platform/limits/), [harga Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/), [halaman statis](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/). Diperiksa 24 Desember 2026.

## Bila ada gangguan

- **Diserang atau jatah habis**: katalog dan tombol WhatsApp tetap berfungsi. Terima pesanan lewat WhatsApp sampai pukul 07.00 WIB.
- **Kunci bocor atau komputer hilang**: ganti `ADMIN_SECRET` di `.env.produksi` dengan 64 huruf dan angka acak yang baru, ganti juga kunci Google dan Telegram, lalu jalankan `npm run deploy`. Setelah itu cabut akses komputer lama di dashboard Cloudflare.
- **Akun admin dicurigai dipakai orang lain**: jalankan `npm run admin -- nonaktif namapengguna`. Orang itu langsung keluar.
- **PowerShell menolak npm** (`running scripts is disabled`): tulis `npm.cmd` sebagai pengganti `npm`.
- **Melihat galat**: buka dashboard Cloudflare, pilih `semestra-studio`, lalu **Logs**. Data pelanggan tidak ikut tercatat.

## Cadangan dan pemulihan

Cadangan berisi seluruh pesanan, akun admin, invoice, nota, dan file. Buat seminggu sekali, dan setiap kali sebelum memperbarui website.

**Membuat cadangan.** Ketik kata sandi baru dua kali saat diminta. Hurufnya tidak tampil di layar:

```powershell
npm run cadangkan
```

Berkasnya tersimpan di folder `cadangan`, misalnya `semestra-2026-12-25-20-00-00.cadangan`. Salin ke flashdisk atau Drive Semestra Studio, karena cadangan yang hanya ada di satu komputer ikut hilang bila komputernya rusak. Simpan kata sandinya di tempat berbeda. Tanpa kata sandi itu, cadangan tidak bisa dibuka oleh siapa pun.

**Memulihkan.** Taruh berkasnya di folder `cadangan`, lalu tulis namanya:

```powershell
npm run pulihkan -- semestra-2026-12-25-20-00-00.cadangan
```

Perintah ini memeriksa keutuhan berkas, menampilkan isi cadangan dan isi website, lalu menunggu kamu mengetik `PULIHKAN`. Yang perlu diketahui:

- Seluruh isi website diganti. Pesanan yang masuk setelah cadangan dibuat hilang dari website, tetapi catatannya masih ada di Sheets bila Google tersambung.
- Isi website sebelum dipulihkan disimpan dulu sebagai cadangan berakhiran `-sebelum-dipulihkan`, dengan kata sandi yang sama.
- Semua admin perlu masuk lagi memakai kata sandi yang berlaku saat cadangan dibuat.
- Data pelanggan yang sudah lewat 30 hari sejak pesanannya ditutup langsung dihapus lagi.
- Bila koneksi terputus, jalankan perintah yang sama sekali lagi. File yang sudah terkirim tidak diulang.

**Latihan.** Coba pulihkan sekali di komputer sendiri supaya yakin cadangannya bisa dipakai. Jalankan `npm run dev` di satu jendela, lalu di jendela lain:

```powershell
npm run pulihkan -- semestra-2026-12-25-20-00-00.cadangan lokal
```

Pastikan baris **Tujuan** yang muncul bertuliskan `http://localhost:3000` sebelum mengetik `PULIHKAN`.

Setelah latihan, hentikan `npm run dev`, lalu hapus folder `.wrangler` karena berisi salinan data pelanggan. Hapus juga cadangan yang berumur lebih dari 30 hari supaya sejalan dengan janji di halaman Privasi. Perintahnya mengingatkan bila ada.

</div>
