# Menyambungkan website ke Google Sheets dan Drive

<div align="justify">

Semua layanan yang dipakai di sini gratis. Website mengirim catatan pesanan ke skrip kecil di akun Google Semestra Studio, lalu skrip itu mengisi spreadsheet dan menyimpan file di Drive. Spreadsheet dan folder tetap privat. Kata sandi Google tidak pernah dimasukkan ke website.

## Pemasangan, sekitar 10 menit

Kerjakan di **jendela penyamaran** (Ctrl+Shift+N) dan masuk hanya ke akun Google Semestra Studio. Bila peramban masuk ke beberapa akun sekaligus, Apps Script sering membuka akun yang salah dan menampilkan "Maaf, saat ini tidak dapat membuka file".

1. Buka https://sheets.new, lalu beri nama `Semestra Studio - Catatan pesanan`.
2. Pilih menu **Ekstensi**, lalu **Apps Script**. Hapus isi `Kode.gs`, tempel seluruh isi berkas `google/Kode.gs` dari proyek ini, lalu simpan.
3. Di panel kiri, tekan tanda **+** di samping **Layanan**, pilih **Drive API**, lalu **Tambahkan**.
4. Di bilah atas, pilih fungsi `siapkan`, lalu tekan **Jalankan**. Google meminta izin. Karena skrip ini buatan sendiri, muncul peringatan bahwa aplikasi belum diverifikasi. Pilih **Lanjutan**, buka proyeknya, lalu **Izinkan**.
5. Log eksekusi menampilkan satu baris `GOOGLE_SYNC_SECRET=...`. Salin ke berkas `.env.local` di folder website. Jangan kirim baris ini lewat chat atau GitHub.
6. Tekan **Deploy**, lalu **Deployment baru**. Pilih jenis **Aplikasi web**, isi **Jalankan sebagai: Saya** dan **Yang memiliki akses: Siapa saja**, lalu **Deploy**.
7. Salin URL aplikasi web yang berakhiran `/exec` ke `.env.local`:

```
GOOGLE_SYNC_URL=https://script.google.com/macros/s/.../exec
```

8. Hentikan website dengan Ctrl+C, lalu jalankan lagi dengan `npm run dev`. Buka halaman admin, menu **Laporan**. Tulisan **Semua pesanan sudah tercatat** berarti sambungan berhasil.

Pilihan **Siapa saja** hanya membuka alamat skripnya, tidak membuka spreadsheet. Skrip menolak semua permintaan yang tidak ditandatangani dengan kunci rahasia.

## Isi spreadsheet

- **Pesanan**: satu baris per pesanan, berisi nomor pesanan, nama, nomor HP, layanan, total, sisa, status pembayaran (Belum lunas, DP, Lunas, Dibatalkan), tautan bukti DP dan pelunasan, status pengerjaan, tindakan berikutnya, tanggal tuntas, serta pembatalan dan pengembalian dananya.
- **Pemasukan**: satu baris per nota, ditambah pengembalian dana yang sudah dikirim.
- **Ringkasan**: jumlah pesanan per status serta uang masuk dan keluar per bulan.

Selama mode uji coba, nama lembarnya diberi tambahan `(uji coba)` supaya tidak bercampur dengan pesanan asli.

Catatan hanya berjalan satu arah, dari website ke spreadsheet. Status diubah di halaman admin. Kolom tambahan di sebelah kanan tabel boleh diisi sendiri dan tidak akan ditimpa. Jangan mengganti nama lembar atau urutan kolom. Bila Google sedang gangguan, pesanan tetap aman di website dan dikirim ulang otomatis.

Pesanan baru, bukti bayar, dan pengajuan pembatalan juga dikabarkan ke Gmail akun yang sama. Emailnya hanya memuat nomor pesanan dan layanan. Supaya anggota lain ikut menerima, isi properti `email_tim` seperti dijelaskan di `docs/NOTIFIKASI.md`.

## Data pelanggan

Bagikan spreadsheet dan folder hanya ke email anggota tim. Jangan memakai pilihan **Siapa saja yang memiliki link**. Setelah 30 hari, website mengosongkan nama dan nomor HP di spreadsheet serta menghapus permanen folder filenya. Versi lama masih bisa terlihat di **Riwayat versi** Google Sheets. Untuk membersihkannya, salin spreadsheet ke berkas baru secara berkala, jalankan `siapkan` di berkas baru itu, lalu hapus yang lama.

## Bila gagal

- **Maaf, saat ini tidak dapat membuka file**: pakai jendela penyamaran seperti di atas. Bila masih muncul, buka https://script.google.com di jendela itu, pilih **Proyek baru**, lalu lanjutkan dari langkah menempel `Kode.gs`. Isi `SHEET_ID` di baris atas dengan kode spreadsheet, yaitu bagian alamat di antara `/d/` dan `/edit`.
- **Kunci rahasia tidak cocok**: `GOOGLE_SYNC_SECRET` di `.env.local` berbeda dengan log fungsi `siapkan`, atau jam komputer meleset lebih dari 5 menit.
- **Jawaban Google tidak dikenali**: akses deployment belum **Siapa saja**, atau alamatnya bukan yang berakhiran `/exec`.
- **Drive is not defined**: langkah 3 belum dilakukan.
- Setelah `Kode.gs` diubah, buka **Deploy**, **Kelola deployment**, ikon pensil, lalu pilih **Versi baru**. Alamatnya tetap sama.

</div>
