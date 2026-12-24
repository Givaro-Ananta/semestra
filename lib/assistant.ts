import {adminWhatsAppUrl,faqs,guarantees,money,orderSteps,serviceLimits,services,type Service} from './content';

export type Reply={text:string;links?:[string,string][];chips?:string[]};
export const openingChips=['Berapa harga PPT?','Bagaimana cara memesan?','Cek status pesanan','Pembayaran dan DP'];
export const opening:Reply={text:'Halo, saya asisten otomatis Semestra Studio. Silakan tanyakan layanan, harga, cara memesan, atau pembayaran.',chips:openingChips};

const words:Record<string,string>={brp:'berapa',brapa:'berapa',hrg:'harga',biaya:'harga',tarif:'harga',ongkos:'harga',gmn:'bagaimana',gimana:'bagaimana',gmna:'bagaimana',cara:'bagaimana',pesen:'pesan',order:'pesan',memesan:'pesan',pemesanan:'pesan',pesanan:'pesan',web:'website',powerpoint:'ppt',presentasi:'ppt',slides:'slide',bayarnya:'bayar',pembayaran:'bayar',membayar:'bayar',wa:'whatsapp',lunasi:'pelunasan',melunasi:'pelunasan',revisinya:'revisi',hal:'halaman',lembar:'halaman'};
const clean=(value:string)=>value.toLowerCase().normalize('NFKD').replace(/(\d)\.(?=\d{3}\b)/g,'$1').replace(/[^a-z0-9\s-]/g,' ').split(/\s+/).filter(Boolean).map(word=>word.length>6?word.replace(/nya$/,''):word).map(word=>Object.hasOwn(words,word)?words[word]:word).join(' ');
const has=(text:string,...patterns:string[])=>patterns.some(pattern=>new RegExp(`(^|\\s)(${pattern})(\\s|$)`).test(text));

const topics:[string,string[]][]=[
 ['desain',['desain','design','poster','banner','x-banner','infografis','ppt','slide','canva','figma']],
 ['laporan',['laporan','makalah','dokumen','ketik\\w*','pengetikan','format','margin','daftar isi','word']],
 ['website',['website','situs','landing page','front-?end','back-?end','frontend','backend','debugging','toko online']],
 ['analisis-data',['analisis','olah data','mengolah data','statistik\\w*','spss','anova','regresi','survei','kuesioner','validitas','reliabilitas','uji t','korelasi']],
 ['dashboard',['dashboard','excel','looker','power bi','spreadsheet']],
 ['machine-learning',['machine learning','ml','ai','chatbot','bot','model','prediksi','klasifikasi','deep learning','telegram']],
];
const findService=(text:string)=>{const id=topics.find(([,patterns])=>has(text,...patterns))?.[0];return services.find(service=>service.id===id)};
const rowText=(row:Service['rows'][number])=>`${row.name}: ${row.price.replace(/\n/g,', ')}`;
const faq=(start:string)=>faqs.find(([question])=>question.startsWith(start))![1];
const admin=(question:string):[string,string]=>['Tanya admin lewat WhatsApp',adminWhatsAppUrl+'?text='+encodeURIComponent('Halo Admin Semestra Studio, saya ingin bertanya: '+question.slice(0,300))];

// Tarif per slide atau halaman bisa dihitung langsung dari jumlahnya
function estimate(text:string){
 const found=/(\d{1,4})\s*(slide|halaman)/.exec(text)??/(?:ppt|slide|halaman)\s*(\d{1,4})(\s|$)/.exec(text);
 if(!found)return null;
 const count=Number(found[1]),unit=/slide|ppt/.test(text)?'slide':'halaman';
 const row=services.flatMap(service=>service.rows).filter(entry=>entry.fixedRate?.unit===unit).find((entry,index,list)=>list.length===1||(has(text,'ketik\\w*','pengetikan')?/pengetikan/.test(entry.name):!/pengetikan/.test(entry.name)));
 if(!count||!row?.fixedRate)return null;
 const {regular,express}=row.fixedRate;
 return {text:`${row.name}, ${count} ${unit}: ${money(count*regular)} untuk pengerjaan 7 hari atau lebih, dan ${money(count*express)} untuk kilat (kurang dari 7 hari). DP yang dibayar di awal 50%.`,row,unit};
}

export function assist(question:string):Reply{
 const text=clean(question),service=findService(text),link:[string,string]|undefined=service&&[`Buka ${service.title}`,'/layanan/'+service.id];
 if(!text)return opening;
 if(has(text,'joki','skripsi','tesis','disertasi','tugas akhir','ujian','kuis','uts','uas','kerjakan tugas','ngerjain tugas','buatkan tugas','buatin tugas'))return {text:`Kami tidak mengerjakan ujian, kuis, skripsi, tesis, dan tugas akhir, serta tidak menulis isi tugas yang dinilai atas namamu. Yang bisa kami bantu antara lain: ${serviceLimits.accepted.slice(0,4).map(item=>item.replace(/\.$/,'').replace(/^./,char=>char.toLowerCase())).join('; ')}.`,links:[['Baca batas layanan','/ketentuan'],admin(question)]};
 if(has(text,'sm-[a-z0-9-]*','status','lacak','cek pesan','pesan saya','pesan ku','sampai mana','sudah sampai','nota','invoice'))return {text:'Status, tagihan, invoice, dan nota ada di halaman Cek pesanan. Siapkan kode pesanan dan 4 angka terakhir nomor WhatsApp. Demi keamanan, saya tidak bisa membuka data pesanan di percakapan ini.',links:[['Cek pesanan','/pesanan']]};
 const price=estimate(text);
 if(price)return {text:price.text,links:[['Pesan sekarang',price.unit==='slide'?'/layanan/desain':'/layanan/laporan']],chips:['Bagaimana cara memesan?','Berapa kali revisi?']};
 if(has(text,'(mem)?batal\\w*','pembatalan','cancel'))return {text:faq('Bagaimana cara membatalkan'),links:[['Cek pesanan','/pesanan'],['Ketentuan pembatalan','/ketentuan']],chips:['Bagaimana pengembalian dana?']};
 if(has(text,'refund','pembatalan','uang kembali','dikembalikan','pengembalian','garansi','jaminan','telat','terlambat'))return {text:guarantees.map(item=>`${item.by}: ${item.quote}`).join('\n'),links:[['Jaminan layanan','/testimonials']]};
 if(has(text,'revisi','perbaikan','ubah hasil'))return {text:faq('Berapa kali revisi')};
 if(has(text,'domain','hosting','server','api'))return {text:faq('Apakah ada biaya lain')};
 if(has(text,'bayar','dp','pelunasan','qris','qr','gopay','transfer','rekening','cicil\\w*','lunas','bukti'))return {text:faq('Bagaimana pembayaran'),links:[['Cek pesanan','/pesanan']],chips:['Bagaimana jika batal?','Bagaimana cara memesan?']};
 if(has(text,'aman','data saya','privasi','rahasia','kerahasiaan','portofolio','disebar\\w*'))return {text:faq('Apakah data dan file'),links:[['Kebijakan privasi','/privacy']]};
 if(has(text,'lama','berapa hari','kapan selesai','durasi','deadline','tenggat','kilat','cepat','besok'))return service?{text:`${service.title}\n${service.rows.map(row=>`${row.name}: ${row.time.replace(/\n/g,', ')}${row.note?` (${row.note})`:''}`).join('\n')}`,links:[link!]}:{text:'Lama pengerjaan bergantung pada layanannya. Sebutkan layanan yang kamu butuhkan, misalnya "berapa lama pengerjaan website?". Untuk tenggat yang sangat dekat, tanyakan dahulu kepada admin.',links:[['Daftar harga dan durasi','/packages'],admin(question)]};
 if(has(text,'jam','buka','libur','whatsapp','kontak','hubungi','admin','nomor','telepon'))return {text:'Admin melayani setiap hari pukul 09.00-21.00 WIB lewat WhatsApp.',links:[admin(question),['Halaman kontak','/contact']]};
 if(has(text,'harga','berapa','murah'))return service?{text:`${service.title}\n${service.rows.map(rowText).join('\n')}\nHarga akhir layanan kustom mengikuti rincian yang disepakati.`,links:[link!]}:{text:`Harga awal tiap layanan:\n${services.map(entry=>`${entry.title}: ${entry.from.replace(/^Mulai/,'mulai')}`).join('\n')}`,links:[['Daftar harga lengkap','/packages']],chips:['20 slide PPT berapa?','Berapa harga website?']};
 if(service&&!has(text,'bagaimana pesan'))return {text:`${service.detail}\n${service.from}. Hasil yang diterima: ${service.deliverables.join('; ')}.`,links:[link!],chips:[`Berapa harga ${service.title}?`,`Berapa lama ${service.title}?`]};
 if(has(text,'bagaimana','pesan','langkah','alur','beli','mulai'))return {text:orderSteps.map(([title],index)=>`${index+1}. ${title}`).join('\n'),links:[['Cara order','/cara-order'],['Pilih layanan','/services']]};
 if(has(text,'layanan','jasa','bisa apa','menerima','bantu\\w*','apa saja'))return {text:`Layanan kami: ${services.map(entry=>entry.title).join(', ')}.`,links:[['Lihat semua layanan','/services']],chips:['Berapa harganya?','Bagaimana cara memesan?']};
 if(has(text,'siapa','semestra','studio','tentang'))return {text:faq('Siapa Semestra'),links:[['Tentang kami','/about']]};
 if(has(text,'ulasan','testimoni','review'))return {text:'Ulasan pelanggan yang sudah disetujui tampil di halaman Ulasan.',links:[['Lihat ulasan','/ulasan']]};
 if(has(text,'halo','hai','hi','hello','p','selamat \\w+','assalamualaikum','permisi','min','kak'))return opening;
 if(has(text,'makasih','terima kasih','thanks','oke','ok','baik','siap'))return {text:'Sama-sama. Silakan bertanya lagi bila masih ada yang diperlukan.'};
 return {text:'Saya belum punya jawaban untuk pertanyaan itu. Admin bisa membantu langsung lewat WhatsApp, setiap hari pukul 09.00-21.00 WIB.',links:[admin(question),['Pertanyaan umum','/faq']],chips:openingChips};
}
