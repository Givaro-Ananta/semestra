export type Route={path:string;title:string;kind:string;group:string;id?:string};
const r=(path:string,title:string,kind:string,group:string,id?:string):Route=>({path,title,kind,group,id});
export type PriceRow={name:string;price:string;time:string;note?:string;fixedRate?:{unit:'slide'|'halaman';regular:number;express:number};pack?:{regular:string;express:string;rush?:string}};
export type Service={id:string;title:string;detail:string;from:string;rows:PriceRow[];deliverables:string[];terms:string[];revision:string};
export const money=(value:number)=>'Rp'+new Intl.NumberFormat('id-ID').format(value);
const fixedOrderRow=(name:string,unit:'slide'|'halaman',regular:number,express:number):PriceRow=>({
 name,
 price:`Reguler: ${money(regular)}/${unit}\nKilat: ${money(express)}/${unit}`,
 time:'Reguler: 7 hari\nKilat: kurang dari 7 hari',
 fixedRate:{unit,regular,express},
});
const designRow=(name:string):PriceRow=>({name,price:'Reguler: Rp100.000-150.000\nKilat: Rp130.000-180.000',time:'Reguler: 7 hari\nKilat: 3 hari',note:'Kurang dari 3 hari: +Rp10.000',pack:{regular:'Rp100.000-150.000',express:'Rp130.000-180.000',rush:'Rp10.000'}});
export const services:Service[]=[
 {id:'desain',title:'Desain Informatif',detail:'Poster penelitian, X-banner, infografis, dan PPT yang disusun dari materimu. Tata letaknya dirancang agar informasi utama mudah dibaca dan dipahami.',from:'Mulai Rp2.500/slide',rows:[designRow('Poster'),designRow('X-banner'),designRow('Infografis'),fixedOrderRow('PPT','slide',2500,3500)],deliverables:['File PNG, JPG, PDF, atau PPTX sesuai permintaan','File mentah Canva atau Figma bila disepakati'],terms:['Isi desain berasal dari laporan atau bahan yang kamu kirim atau minta. Kami mengerjakan tata letak, visual, ikon, dan grafik.','Kirim laporan final, logo, ukuran file, dan referensi desain bila ada.','Harga poster, X-banner, dan infografis mengikuti tenggat; PPT dihitung per slide.'],revision:'Rp10.000'},
 {id:'laporan',title:'Laporan & Makalah',detail:'Perapian format laporan dan makalah sesuai pedoman kampus, mulai dari margin, daftar isi, dan tabel hingga penomoran halaman. Kami juga menerima pengetikan ulang dari catatan tulisan tangan.',from:'Mulai Rp2.000/halaman',rows:[fixedOrderRow('Rapikan format laporan','halaman',2000,3000),fixedOrderRow('Pembuatan laporan (pengetikan)','halaman',3000,4000),{name:'Karier dan usaha (custom order/request)',price:'Sesuai diskusi',time:'Sesuai kesepakatan'}],deliverables:['Dokumen Word, PDF, atau format yang disepakati','Format sesuai pedoman atau permintaan'],terms:['Kirim dokumen dan pedoman penulisan kampus atau instansi bila ada.','Untuk pengetikan, isi berasal dari naskah, draf, atau catatan pelanggan.','Harga dihitung per halaman hasil akhir. Dokumen dijaga kerahasiaannya.'],revision:'Rp5.000'},
 {id:'website',title:'Website',detail:'Pembuatan website untuk usaha, organisasi, dan proyek web, termasuk perbaikan bug pada website yang sudah ada. Kode dan akses diserahkan kepadamu setelah pelunasan.',from:'Mulai Rp50.000 (edit & debugging)',rows:[{name:'Front-End',price:'Mulai Rp450.000',time:'Reguler: 7 hari',note:'Kilat < 7 hari: +Rp100.000',pack:{regular:'Mulai Rp450.000',express:'Mulai Rp550.000'}},{name:'Back-End',price:'Mulai Rp350.000',time:'Reguler: 7 hari',note:'Kilat < 7 hari: +Rp100.000',pack:{regular:'Mulai Rp350.000',express:'Mulai Rp450.000'}},{name:'Front + Back-End',price:'Mulai Rp750.000',time:'Reguler: 7 hari',note:'Kilat < 7 hari: +Rp100.000',pack:{regular:'Mulai Rp750.000',express:'Mulai Rp850.000'}},{name:'Website Custom',price:'Mulai Rp1.100.000',time:'Sekitar 30 hari, sesuai ruang lingkup'},{name:'Edit & Debugging',price:'Mulai Rp50.000',time:'Reguler: 7 hari',note:'Kilat < 7 hari: +Rp20.000',pack:{regular:'Mulai Rp50.000',express:'Mulai Rp70.000'}}],deliverables:['Website yang dideploy di subdomain gratis (sesuai platform)','Akses akun, kode sumber, dan panduan edit setelah lunas'],terms:['Kirim teks, foto, logo, dan daftar produk sebelum pengerjaan dimulai.','Harga awal disesuaikan dengan jumlah halaman dan fitur. Keterlambatan bahan dapat menggeser tenggat.','Domain sendiri dan hosting berbayar ditanggung pelanggan.'],revision:'Rp50.000'},
 {id:'analisis-data',title:'Analisis Data & Statistik',detail:'Pengolahan data survei dan uji statistik yang disajikan dalam tabel, grafik, serta penjelasan yang mudah dipahami. Setiap pesanan mendapat tanya jawab gratis selama 3x24 jam.',from:'Mulai Rp50.000 (olah data survei)',rows:[{name:'Analisis deskriptif',price:'Rp75.000-125.000',time:'1-2 hari'},{name:'Uji validitas dan reliabilitas',price:'Rp75.000-125.000',time:'1-2 hari'},{name:'Uji beda (t, ANOVA, non-parametrik)',price:'Rp100.000-175.000',time:'1-2 hari',note:'Belum termasuk uji lanjut (post hoc).'},{name:'Korelasi dan regresi linear',price:'Rp100.000-175.000',time:'1-2 hari'},{name:'Regresi logistik',price:'Rp150.000-200.000',time:'1-2 hari'},{name:'Clustering atau segmentasi',price:'Rp150.000-250.000',time:'1-2 hari'},{name:'Time series atau peramalan',price:'Rp150.000-250.000',time:'1-2 hari'},{name:'Olah data survei',price:'Rp50.000-100.000',time:'1-2 hari'},{name:'Laporan usaha',price:'Rp75.000-150.000',time:'2-4 hari'},{name:'Request',price:'Sesuai diskusi',time:'Sesuai kesepakatan'}],deliverables:['Laporan Word/PDF berisi tabel, grafik, dan interpretasi','File olahan Excel, SPSS, R, atau Python','Tanya jawab gratis selama 3x24 jam setelah hasil dikirim'],terms:['Data disediakan pelanggan dalam Excel, CSV, atau Google Sheets, dan dijaga kerahasiaannya.','Harga mengikuti tingkat kesulitan, jumlah data, dan tenggat. Analisis di luar tabel dihitung setelah konsultasi.'],revision:'Rp10.000'},
 {id:'dashboard',title:'Dashboard & Excel',detail:'Data usaha, survei, atau operasional diringkas dalam satu dashboard agar lebih mudah dipantau. Kami menyertakan panduan untuk memperbarui datanya secara mandiri.',from:'Rp100.000-150.000',rows:[{name:'Dashboard',price:'Rp100.000-150.000',time:'1-2 hari'},{name:'Dashboard Custom/Request',price:'Sesuai diskusi',time:'Sesuai kesepakatan'}],deliverables:['Dashboard sesuai kebutuhan','Panduan cara memakai dan memperbarui data'],terms:['Data disediakan pelanggan, baik mentah maupun sudah bersih.','Harga bergantung pada jumlah data, halaman dashboard, dan fitur. Dashboard custom dihitung setelah diskusi.'],revision:'Rp20.000'},
 {id:'machine-learning',title:'Machine Learning & AI',detail:'Pembuatan model prediksi dari datamu, chatbot untuk menjawab pertanyaan pelanggan, bot Telegram atau WhatsApp, serta perbaikan kode machine learning.',from:'Mulai Rp25.000 (perbaikan bug)',rows:[{name:'Bot Telegram/WhatsApp',price:'Rp150.000-350.000',time:'3-5 hari'},{name:'Chatbot FAQ',price:'Rp200.000-400.000',time:'3-5 hari'},{name:'Machine learning: data tabular',price:'Rp200.000-400.000',time:'3-5 hari'},{name:'Machine learning: data gambar',price:'Rp350.000-650.000',time:'5-7 hari'},{name:'Machine learning: data suara',price:'Rp400.000-700.000',time:'7-10 hari'},{name:'Machine learning: data teks',price:'Rp300.000-550.000',time:'5-7 hari'},{name:'Request',price:'Sesuai diskusi',time:'Sesuai kesepakatan'},{name:'Perbaikan bug kode',price:'Rp25.000-40.000',time:'Sesuai tingkat kesulitan'}],deliverables:['Kode notebook/script, model terlatih, dan laporan singkat performa (untuk ML)','Kode dan panduan penggunaan (untuk bot/otomasi)'],terms:['Data disediakan pelanggan. Harga mengikuti jumlah data, kerumitan model, dan tenggat.','Biaya API, server, GPU, atau layanan pihak ketiga seperti WhatsApp Business API ditanggung pelanggan.','Bot dan otomasi dibuat di akun pelanggan atau akun kami sesuai kesepakatan.'],revision:'Rp50.000'}
];
export const adminWhatsAppUrl='https://wa.me/6285769715375';
export const instagramUrl='https://www.instagram.com/semestra_studio/';
export const orderSteps=[
 ['Chat atau pilih layanan','Hubungi admin lewat WhatsApp atau susun rencana pesanan di website. Sebutkan layanan, detail kebutuhan, dan tenggatnya agar kami dapat memastikan jadwal pengerjaan.'],
 ['Diskusi dan ACC','Rincian pesanan, harga, dan tenggat disepakati secara tertulis sebelum pengerjaan. Layanan bertarif tetap (PPT dan laporan per halaman) dapat langsung dihitung di checkout.'],
 ['Isi data dan bayar DP 50%','Isi data diri dan rincian pesanan. Setelah pesanan diterima tim, pilih cara bayar DP 50% di halaman pesanan, lewat QR atau transfer GoPay. Pengerjaan dimulai setelah DP diterima.'],
 ['Pengerjaan dan revisi','Draf muncul di halaman pesananmu. Dari halaman itu kamu bisa menyetujui hasilnya atau meminta revisi. Harga setiap layanan sudah termasuk 2x revisi.'],
 ['Pelunasan dan serah terima','Lunasi sisa 50% setelah hasil disetujui. File final, nota, dan panduan singkat dikirim setelah pelunasan.']
];
export const serviceLimits={
 accepted:[
  'Merapikan format dan tampilan laporan atau makalah sesuai pedoman.',
  'Mengetik dari naskah, draf, atau catatan yang kamu tulis sendiri.',
  'Mendesain poster, X-banner, infografis, dan PPT dari isi laporanmu.',
  'Menganalisis data milikmu, disertai file olahan dan penjelasan hasil.',
  'Membuat website, dashboard, bot, dan machine learning untuk usaha, organisasi, atau keperluan pribadi.'
 ],
 rejected:[
  'Menulis isi makalah, laporan, atau tugas yang dinilai atas namamu.',
  'Mengarang isi, data, kutipan, atau sumber.',
  'Mengerjakan ujian, kuis, atau tugas yang menilai kemampuanmu sendiri.',
  'Mengubah atau memalsukan data agar hasilnya terlihat bagus.',
  'Skripsi, tesis, dan tugas akhir.'
 ]
};
export const guarantees=[
 {by:'Kami batal sebelum pengerjaan dimulai',quote:'DP kembali 100%.'},
 {by:'Terlambat karena kesalahan kami',quote:'Uang yang sudah dibayar kembali 100%.'},
 {by:'Pelanggan batal sebelum pengerjaan dimulai',quote:'DP kembali 100%.'},
 {by:'Pelanggan batal setelah pengerjaan dimulai',quote:'DP tidak kembali; draf yang sudah jadi tetap diserahkan.'},
 {by:'Bahan atau data pelanggan terlambat',quote:'Tenggat mundur sesuai lama keterlambatan, tanpa pengembalian dana.'}
];
export const faqs:[string,string][]=[
 ['Siapa Semestra Studio?','Studio jasa digital yang dijalankan mahasiswa untuk Mahasiswa dan UMKM, dengan enam kategori layanan: desain, laporan, website, analisis data, dashboard, serta machine learning dan AI.'],
 ['Bagaimana cara memesan?','Chat admin lewat WhatsApp atau kirim pesanan di website. Tim memeriksa rincian, harga, dan tenggatnya paling lambat 1x24 jam. Setelah pesanan diterima, tagihan DP 50% muncul di halaman pesanan.'],
 ['Apakah harga sudah final?','Harga katalog mengikuti jenis jasa, volume, tingkat kesulitan, fitur, dan tenggat. Harga final mengikuti penawaran tertulis yang disepakati.'],
 ['Berapa kali revisi gratis?','Semua layanan mendapat 2x revisi gratis. Revisi diminta dari halaman pesananmu setelah draf dikirim. Revisi ke-3 dan seterusnya: desain Rp10.000, laporan Rp5.000, website Rp50.000, analisis data Rp10.000, dashboard Rp20.000, dan ML & AI Rp50.000 per revisi. Perubahan besar di luar kesepakatan awal dihitung sebagai pesanan baru.'],
 ['Bagaimana pembayaran dilakukan?','Semua pesanan wajib DP 50% sebelum pengerjaan dimulai, lalu sisanya dilunasi setelah hasil disetujui dan sebelum file final dikirim. Kamu memilih sendiri cara bayarnya, yaitu memindai QR atau transfer ke nomor GoPay resmi. Keduanya hanya yang tercantum di halaman pesanan atau dikirim admin Semestra Studio. Tagihan, status, invoice, dan nota bisa dilihat di halaman Cek pesanan.'],
 ['Bagaimana memantau pesanan?','Buka halaman Cek pesanan, lalu isi kode pesanan dan 4 angka terakhir nomor WhatsApp. Di sana kamu bisa melihat status, mengirim bahan, membayar tagihan, serta mengunduh nota dan file hasil.'],
 ['Apakah data dan file saya aman?','File dan data hanya dipakai untuk pesananmu dan tidak dibagikan. Hasil kerja tidak dijadikan portofolio tanpa izin. File dan data dihapus paling lambat 30 hari setelah pesanan selesai, kecuali kamu meminta penyimpanan.'],
 ['Apakah ada biaya lain?','Biaya domain, hosting, API, server, dan layanan berbayar lainnya ditanggung pelanggan. Biaya kilat dan revisi tambahan mengikuti masing-masing katalog.'],
 ['Apa yang terjadi jika pesanan batal atau terlambat?','Jika pesanan batal sebelum pengerjaan dimulai, DP kembali 100%, siapa pun yang membatalkan. Jika kami terlambat karena kesalahan kami, uang yang sudah dibayar kembali 100%. Jika pelanggan batal setelah pengerjaan dimulai, DP tidak kembali dan draf diserahkan. Jika bahan terlambat, tenggat mundur tanpa pengembalian dana.'],
 ['Bagaimana cara membatalkan pesanan?','Buka halaman Cek pesanan, lalu pilih pembatalan di bagian bawah dan tulis alasannya. Selama belum ada pembayaran, pesanan langsung dibatalkan tanpa biaya. Setelah DP dibayar, pembatalan diajukan kepada tim dan dijawab paling lambat 2 hari kerja. DP kembali 100% bila pengerjaan belum dimulai. Dana yang disetujui untuk dikembalikan dikirim ke rekening asal paling lambat 7 hari.'],
 ['Kapan bisa menghubungi studio?','Admin WhatsApp Semestra Studio melayani setiap hari pukul 09.00-21.00 WIB. Tautan chat tersedia di halaman Kontak dan permintaan penawaran.']
];
const needs=[
 ['form-field','Poster penelitian','desain','Tujuan, metode, dan hasil penelitian diringkas dalam satu poster yang mudah dibaca.','Siapkan laporan final, logo kampus, ukuran poster, dan contoh gaya desain.'],
 ['terra','Dokumen sesuai pedoman','laporan','Margin, daftar isi, tabel, dan tata letak dokumen disesuaikan dengan pedoman penulisan.','Siapkan naskah dan pedoman penulisan. Isi tetap berasal dari pelanggan.'],
 ['spectra','Website profil usaha','website','Profil usaha, informasi produk, dan kontak tersedia dalam satu website.','Siapkan logo, teks, foto, daftar produk, serta fitur yang dibutuhkan.'],
 ['risograph','Analisis hasil survei','analisis-data','Data survei diolah menjadi tabel dan grafik yang disertai interpretasi.','Siapkan data dalam Excel/CSV/Google Sheets serta pertanyaan analisis.'],
 ['wayfinding','Dashboard operasional','dashboard','Penjualan, stok, dan pengeluaran dapat dipantau dalam satu tampilan.','Siapkan data dan indikator yang ingin dipantau.'],
 ['objects','Model klasifikasi data','machine-learning','Model dilatih dari data yang tersedia untuk mengelompokkan data baru.','Siapkan dataset, tujuan model, dan kriteria evaluasi.']
];
export const projects=needs.map(([id,title,serviceId,info,detail])=>({id,title,serviceId,info,detail,category:services.find(s=>s.id===serviceId)!.title}));
export const posts=[
 {id:'visual-systems',title:'Apa yang disiapkan sebelum memesan desain?',category:'Desain',serviceId:'desain',summary:'Materi yang perlu disiapkan agar desain sesuai dengan kebutuhan.',body:['Kirim laporan atau bahan final, logo kampus atau usaha, ukuran file, dan contoh desain bila ada.','Pilih waktu pengerjaan dan format hasil. PPT dihitung per slide, sedangkan poster, X-banner dan infografis memiliki harga reguler dan kilat.','Revisi gratis dua kali. File mentah Canva atau Figma disediakan jika disepakati.']},
 {id:'useful-beauty',title:'Memulai proyek website',category:'Website',serviceId:'website',summary:'Tentukan halaman, fitur, dan materi sebelum pengerjaan dimulai.',body:['Siapkan teks, foto, logo, serta daftar produk sebelum pengerjaan dimulai.','Pilih front-end, back-end, website lengkap, website custom, atau edit dan debugging. Harga akhir mengikuti jumlah halaman dan fitur.','Website dapat dideploy pada subdomain gratis; domain pribadi dan hosting berbayar menjadi tanggungan pelanggan.']},
 {id:'paper-ink',title:'Menyiapkan naskah laporan',category:'Dokumen',serviceId:'laporan',summary:'Pedoman dan naskah yang lengkap membantu menjaga konsistensi format.',body:['Kirim file Word, PDF, atau format lain dan pedoman kampus atau instansi jika ada.','Untuk pengetikan, berikan naskah, draf, atau catatan. Isi berasal dari pelanggan.','Harga dihitung per halaman hasil akhir. File diserahkan dalam format yang disepakati.']},
 {id:'directing-light',title:'Data yang siap dianalisis',category:'Data',serviceId:'analisis-data',summary:'Kenali format file, tujuan analisis, dan hasil yang dibutuhkan.',body:['Siapkan data Excel, CSV, atau Google Sheets serta pertanyaan analisis.','Diskusikan ukuran data, metode, kerumitan, dan tenggat. Harga uji beda belum mencakup post hoc.','Hasil mencakup tabel, grafik, interpretasi, dan file olahan. Tanya jawab hasil tersedia gratis selama 3x24 jam.']},
 {id:'studio-method',title:'Memilih dashboard yang sesuai',category:'Dashboard',serviceId:'dashboard',summary:'Tentukan indikator utama yang ingin dipantau.',body:['Data mentah atau bersih disediakan pelanggan.','Jumlah data, halaman, dan fitur menentukan harga. Dashboard custom dihitung setelah diskusi.','Hasil dashboard disertakan dengan panduan penggunaan dan pembaruan data.']},
 {id:'spatial-language',title:'Menyiapkan kebutuhan ML dan AI',category:'Teknologi',serviceId:'machine-learning',summary:'Jenis data dan tujuan model menentukan harga serta lama pengerjaan.',body:['Data tabel, gambar, suara, atau teks disediakan pelanggan. Harga mengikuti jumlah data, kompleksitas model, dan tenggat.','Untuk model ML, hasil mencakup kode, model terlatih, dan laporan singkat performa.','Biaya API, server, GPU, dan layanan pihak ketiga ditanggung pelanggan. Kode dan panduan bot diserahkan setelah lunas.']}
];
export const team=[
 {id:'creative',name:'Desain & dokumen',serviceId:'desain',detail:'Tata letak poster, infografis, presentasi, dan dokumen sesuai materi pelanggan.'},
 {id:'design',name:'Pengembangan web',serviceId:'website',detail:'Pembuatan website sesuai kebutuhan serta perbaikan bug pada website yang sudah ada.'},
 {id:'digital',name:'Data & dashboard',serviceId:'dashboard',detail:'Pengolahan data, analisis statistik, dan dashboard yang mudah dibaca.'},
 {id:'production',name:'Machine Learning & AI',serviceId:'machine-learning',detail:'Pembuatan model machine learning, chatbot, dan otomasi.'}
];
export const allRoutes:Route[]=[
 r('/','Beranda Semestra Studio','home','Beranda'),
 r('/services','Layanan','services','Layanan'),
 ...services.map(s=>r('/layanan/'+s.id,s.title,'service','Layanan',s.id)),
 r('/packages','Daftar harga 2027','packages','Katalog'),
 r('/products','Cari layanan','shop','Katalog'),
 r('/cart','Rencana pesanan','cart','Katalog'),
 r('/checkout','Tinjau pesanan','checkout','Katalog'),
 r('/pesanan','Cek pesanan','track','Katalog'),
 r('/about','Tentang Semestra Studio','about','Studio'),
 r('/team','Bidang layanan','team','Studio'),
 ...team.map(t=>r('/studio/'+t.id,t.name,'team-detail','Studio',t.id)),
 r('/cara-order','Cara order','order','Studio'),
 r('/ketentuan','Ketentuan umum','terms','Studio'),
 r('/testimonials','Jaminan layanan','testimonials','Studio'),
 r('/ulasan','Ulasan pelanggan','reviews','Studio'),
 r('/faq','Pertanyaan umum','faq','Studio'),
 r('/portfolio','Contoh kebutuhan','portfolio','Contoh'),
 ...projects.map(p=>r('/work/'+p.id,p.title,'project','Contoh',p.id)),
 r('/blog-grid','Panduan pelanggan','blog','Panduan'),
 ...posts.map(p=>r('/journal/'+p.id,p.title,'post','Panduan',p.id)),
 r('/contact','Kontak','contact','Kontak'),
 r('/search','Pencarian','search','Utilitas'),
 r('/privacy','Kerahasiaan & privasi','policy','Utilitas'),
 r('/sitemap','Daftar halaman','sitemap','Utilitas')
];
