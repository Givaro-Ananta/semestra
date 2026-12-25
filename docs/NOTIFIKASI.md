# Notifikasi pesanan untuk tim

<div align="justify">

Setiap pesanan baru, bukti bayar, pengajuan pembatalan, dan pembayaran yang diterima dikabarkan lewat tiga jalur gratis. Isinya hanya nomor pesanan, jasa, tenggat, dan nominal, tanpa nama atau nomor pelanggan.

| Jalur | Kapan sampai | Yang perlu diatur |
|---|---|---|
| Halaman admin, menu **Kabar** | Selama halaman admin terbuka | Tekan **Nyalakan notifikasi** di perangkat masing-masing |
| Grup Telegram | Langsung ke HP bertiga | Bagian di bawah ini |
| Email | Beberapa menit | Google Sheets sudah tersambung, lalu isi `email_tim` |

## Grup Telegram, sekitar 5 menit

Cukup dikerjakan satu orang.

1. Buat grup Telegram berisi kalian bertiga.
2. Di Telegram, buka **@BotFather** (yang bercentang biru), kirim `/newbot`, lalu ikuti petunjuknya. BotFather memberikan token.
3. Tempel token itu ke `TELEGRAM_BOT_TOKEN=` di berkas `.env.produksi`. Token sama seperti kata sandi, jadi jangan dikirim lewat chat atau GitHub.
4. Masukkan bot ke grup tim, lalu kirim `/mulai@nama_bot` di grup itu.
5. Di folder website, jalankan:

```powershell
npm run notifikasi
```

6. Salin baris `TELEGRAM_CHAT_ID=...` yang muncul ke `.env.produksi`, lalu jalankan perintah yang sama sekali lagi. Pesan uji masuk ke grup.
7. Jalankan `npm run deploy` supaya website memakai pengaturan baru.

Notifikasi dikirim dari Cloudflare, jadi komputer kalian boleh mati. Pemberitahuan yang gagal dikirim diulang otomatis sampai 24 jam.

Isi `SITE_URL` di `.env.produksi` dengan alamat website supaya setiap pesan memuat tautan ke pesanannya di halaman admin.

## Email bertiga

Selesaikan dulu `docs/GOOGLE-SHEETS.md`. Di Apps Script, buka **Setelan proyek**, lalu **Properti skrip**, dan tambahkan properti `email_tim` berisi alamat email kalian yang dipisahkan koma. Akun Google yang memasang skrip selalu ikut menerima.

## Bila gagal

- **Grup belum ditemukan**: bot belum masuk grup, atau belum ada pesan `/mulai@nama_bot` setelah bot masuk.
- **Token bot ditolak**: token tidak tersalin utuh, atau sudah diganti di BotFather.
- Statusnya terlihat di halaman admin, menu **Kabar**.

</div>
