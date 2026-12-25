'use client';
import Link from 'next/link';
import {useEffect,useState,FormEvent} from 'react';
import {Route,projects,services,team,guarantees,posts,faqs,allRoutes,orderSteps,serviceLimits,Service,adminWhatsAppUrl,instagramUrl} from '../lib/content';
import {jakartaDate} from '../lib/checkout';
import {PageHead,GuidebookLink,Accordion,download,PriceTable,OrderPicker,useSite} from './shared';
import {LogoMark} from './logo';
import {ServiceGrid,ServiceTabs} from './service-grid';
import {ServiceScene} from './service-scene';
type Project=typeof projects[number];type Post=typeof posts[number];type Team=typeof team[number];
export function ProjectCard({p}:{p:Project}){return <article className="work-card"><Link className="image-link" href={'/work/'+p.id} aria-hidden="true" tabIndex={-1}><ServiceScene id={p.serviceId}/></Link><div className="work-meta"><div><p className="small-text">{p.category}</p><h3><Link href={'/work/'+p.id}>{p.title}</Link></h3></div><Link className="text-link" aria-label={'Lihat '+p.title} href={'/work/'+p.id}>Lihat</Link></div><p>{p.info}</p></article>}
export function PostCard({p}:{p:Post}){return <article className="post-card"><Link className="image-link" href={'/journal/'+p.id} aria-hidden="true" tabIndex={-1}><ServiceScene id={p.serviceId}/></Link><div className="post-info"><p className="small-text">{p.category}</p><h3><Link href={'/journal/'+p.id}>{p.title}</Link></h3><p>{p.summary}</p><Link className="text-link" href={'/journal/'+p.id}>Baca panduan</Link></div></article>}
export function TeamCard({t}:{t:Team}){return <article className="role-card"><Link className="image-link" href={'/studio/'+t.id} aria-hidden="true" tabIndex={-1}><ServiceScene id={t.serviceId}/></Link><h3><Link href={'/studio/'+t.id}>{t.name}</Link></h3><p>{t.detail}</p><Link className="text-link" href={'/studio/'+t.id}>Selengkapnya</Link></article>}
const orderList=<ol className="order-steps">{orderSteps.map(([title,desc],i)=><li key={title}><span className="step-num" aria-hidden="true">{i+1}</span><h2>{title}</h2><p>{desc}</p></li>)}</ol>;
export function Portfolio(){
 const [cat,setCat]=useState('Semua');const categories=['Semua',...new Set(projects.map(p=>p.category))];const data=projects.filter(p=>cat==='Semua'||p.category===cat);
 return <main className="page-wrap"><PageHead title="Contoh kebutuhan" description="Enam contoh kebutuhan yang dapat menjadi acuan sebelum memesan. Seluruhnya berupa ilustrasi, bukan karya pelanggan."/><div className="tabs" role="group" aria-label="Filter contoh">{categories.map(c=><button key={c} aria-pressed={cat===c} onClick={()=>setCat(c)}>{c}</button>)}</div><p className="small-text results-count" role="status">{data.length} contoh</p>{<div className="work-grid">{data.map(p=><ProjectCard p={p} key={p.id}/>)}</div>}</main>
}
export function ProjectDetail({route}:{route:Route}){
 const p=projects.find(x=>x.id===route.id)??projects[0];const s=services.find(x=>x.id===p.serviceId)!;
 return <main className="page-wrap project-page"><PageHead title={p.title} parent={['Contoh kebutuhan','/portfolio']} description={p.info}/><ServiceScene id={p.serviceId} className="banner"/><div className="article-body"><p className="small-text">Contoh ilustratif, bukan karya pelanggan.</p><h2>Bahan yang diperlukan</h2><p>{p.detail}</p><Link href={'/layanan/'+s.id} className="solid-link">Lihat harga {s.title}</Link></div></main>
}
export function Services(){return <main className="page-wrap"><PageHead title="Layanan" description="Pilih layanan untuk melihat harga, durasi pengerjaan, dan bahan yang perlu disiapkan. Setiap layanan sudah termasuk 2x revisi gratis."/><ServiceGrid/><p className="page-note">Belum yakin layanan mana yang sesuai? <a href={adminWhatsAppUrl}>Konsultasikan dengan admin lewat WhatsApp</a>.</p></main>}
export function ServiceDetail({route}:{route:Route}){
 const s=services.find(x=>x.id===route.id)??services[0];
 return <main className="page-wrap">
  <ServiceTabs current={s.id}/>
  <PageHead title={s.title} description={s.detail}/>
  <ServiceScene id={s.id} className="banner"/>
  <div className="price-layout">
   <section><h2>Harga dan durasi</h2><PriceTable service={s}/></section>
   <OrderPicker service={s}/>
  </div>
  <div className="article-body">
   <h2>Hasil yang kamu terima</h2><ul>{s.deliverables.map(d=><li key={d}>{d}</li>)}</ul>
   <h2>Syarat dan ketentuan</h2><ul>{s.terms.map(d=><li key={d}>{d}</li>)}<li>Harga rentang atau kustom dikonfirmasi terlebih dahulu dengan admin.</li><li>Pemesanan wajib DP 50%, sisanya dilunasi sebelum file final dikirim.</li><li>Revisi gratis 2x. Revisi berikutnya {s.revision} per revisi.</li></ul>
   <Link href="/ketentuan" className="text-link">Baca ketentuan umum</Link>
  </div>
 </main>
}
export function About(){return <main className="page-wrap"><PageHead title="Tentang Semestra Studio" description="Studio jasa digital untuk Mahasiswa dan UMKM."/><div className="logo-panel"><LogoMark/></div><div className="article-body"><h2>Asal nama</h2><p>Nama Semestra Studio berasal dari kata semester. Sebagai mahasiswa, kami memahami padatnya tugas dan tenggat dalam satu semester. Pemahaman itu menjadi dasar layanan kami bagi Mahasiswa dan pelaku UMKM.</p><h2>Cara kami bekerja</h2><p>Hasil, harga, tenggat, dan jumlah revisi disepakati secara tertulis sebelum pengerjaan dimulai. Setiap hasil diserahkan bersama panduan singkat mengenai cara menggunakan dan mengeditnya.</p><h2>Batas layanan</h2><p>Kami tidak menulis isi tugas yang dinilai, tidak mengerjakan ujian, dan tidak memanipulasi data. Jika kamu ragu apakah kebutuhanmu dapat kami kerjakan, silakan tanyakan kepada admin sebelum memesan.</p><div className="actions"><Link className="solid-link" href="/services">Lihat layanan</Link><Link className="outline-link" href="/cara-order">Lihat cara order</Link></div></div></main>}
export function Team(){return <main className="page-wrap"><PageHead title="Bidang layanan" description="Empat bidang yang dapat kamu konsultasikan kepada Semestra Studio."/><div className="team-grid">{team.map(t=><TeamCard t={t} key={t.id}/>)}</div></main>}
export function TeamDetail({route}:{route:Route}){const t=team.find(x=>x.id===route.id)??team[0];return <main className="page-wrap"><PageHead title={t.name} parent={['Bidang layanan','/team']} description={t.detail}/><ServiceScene id={t.serviceId} className="banner"/><Link className="solid-link" href="/services">Jelajahi katalog jasa</Link></main>}
export function Testimonials(){const card=(g:typeof guarantees[number])=><article className="quote-study"><h3>{g.by}</h3><p>{g.quote}</p></article>;return <main className="page-wrap"><PageHead title="Jaminan layanan" description="Ketentuan pengembalian dana jika pesanan dibatalkan atau terlambat, berlaku untuk semua layanan."/><div className="quote-grid">{guarantees.map(t=><div key={t.by}>{card(t)}</div>)}</div></main>}
export function Packages(){
 const [category,setCategory]=useState(services[0].id);const shown=services.filter(s=>category==='semua'||s.id===category);
 const tabs=[...services.map(s=>[s.id,s.title]),['semua','Semua']];
 return <main className="page-wrap"><PageHead title="Harga" description="Harga awal dan durasi pengerjaan tahun 2027 sebagai acuan untuk menyesuaikan anggaranmu."/><p className="page-action"><GuidebookLink className="outline-link">Unduh guidebook (PDF)</GuidebookLink></p>
  <div className="tabs" role="group" aria-label="Pilih kategori">{tabs.map(([id,title])=><button key={id} type="button" aria-pressed={category===id} onClick={()=>setCategory(id)}>{title}</button>)}</div>
  <div className="price-list" key={category}>{shown.map(s=><section key={s.id}><div className="section-heading"><h2>{s.title}</h2><Link href={'/layanan/'+s.id} className="outline-link">Rincian dan pesan</Link></div><PriceTable service={s}/><p className="small-text">Revisi gratis 2x, berikutnya {s.revision} per revisi.</p></section>)}</div>
  <p className="page-note">Semua pesanan wajib DP 50% sebelum pengerjaan dimulai, sisanya dilunasi sebelum file final dikirim. Harga final layanan kustom mengikuti penawaran tertulis. <Link href="/ketentuan">Baca ketentuan umum</Link>.</p>
 </main>
}
export function FAQ(){return <main className="page-wrap"><PageHead title="Pertanyaan umum" description="Informasi mengenai harga, pemesanan, revisi, pembayaran, dan kerahasiaan."/><Accordion items={faqs}/><Link href="/contact" className="solid-link margin-top">Siapkan draft</Link></main>}
export function Order(){return <main className="page-wrap"><PageHead title="Cara order" description="Harga dan tenggat disepakati sebelum pembayaran. Berikut tahapannya, dari konsultasi hingga serah terima hasil."/>{orderList}<div className="actions"><Link href="/services" className="solid-link">Pilih layanan</Link><a href={adminWhatsAppUrl} className="outline-link">Chat admin WhatsApp</a></div></main>}
export function Terms(){return <main className="page-wrap"><PageHead title="Ketentuan umum" description="Ketentuan layanan Semestra Studio tahun 2027."/><div className="article-body"><h2>Pembayaran</h2><ul><li>Semua pesanan wajib DP 50% sebelum pengerjaan dimulai, apa pun layanannya.</li><li>Jika DP belum dibayar sampai batas waktunya, kami mengingatkanmu lewat WhatsApp. Pesanan dibatalkan bila DP belum masuk 3 hari setelah batas itu.</li><li>Sisa 50% dilunasi setelah hasil disetujui. Nota dan file final dikirim setelah pelunasan.</li><li>Pembayaran hanya melalui QR atau nomor GoPay resmi yang tercantum di halaman pesanan. Jangan membayar ke nomor atau rekening lain.</li><li>Untuk layanan yang memerlukan penawaran, admin menerbitkan tagihan setelah harga disepakati.</li><li>Biaya domain, hosting, API, server, dan layanan berbayar lainnya ditanggung pelanggan.</li></ul><h2>Revisi dan biaya tambahan</h2><p>Semua layanan mendapat 2x revisi gratis. Biaya revisi ke-3 dan seterusnya:</p><ul>{services.map(s=><li key={s.id}>{s.title}: {s.revision}/revisi.</li>)}</ul><p>Revisi berarti perbaikan dari hasil yang disepakati. Perubahan besar di luar kesepakatan awal dihitung sebagai pesanan baru.</p><h2>Batas layanan</h2><p>Kami membantu tampilan, format, desain, dan teknis. Isi akademik yang dinilai tetap milik dan karya pelanggan.</p><h3>Yang kami kerjakan</h3><ul>{serviceLimits.accepted.map(item=><li key={item}>{item}</li>)}</ul><h3>Yang kami tolak</h3><ul>{serviceLimits.rejected.map(item=><li key={item}>{item}</li>)}</ul><h2>Jaminan</h2><dl className="guarantee-list">{guarantees.map(g=><div key={g.by}><dt>{g.by}</dt><dd>{g.quote}</dd></div>)}</dl><h2>Pembatalan</h2><p>Pembatalan dilakukan di halaman Cek pesanan dengan menuliskan alasannya.</p><ul><li>Sebelum ada pembayaran, pesanan langsung dibatalkan tanpa biaya.</li><li>Setelah DP dibayar, pembatalan harus diajukan dan disetujui tim. Pengajuan dijawab paling lambat 2 hari kerja, dan selama itu pengerjaan berhenti.</li><li>Jika pengerjaan belum dimulai, DP kembali 100%.</li><li>Jika pengerjaan sudah dimulai, DP tidak kembali dan draf yang sudah jadi tetap diserahkan.</li><li>Jika draf belum kamu jawab atau tagihan pelunasan belum dibayar, kami mengingatkanmu lewat WhatsApp setelah 3 hari. Bila tidak ada kabar selama 14 hari sejak draf atau tagihan itu dikirim, pesanan ditutup, DP tidak kembali, dan draf yang sudah jadi tetap diserahkan.</li><li>Pesanan yang sudah lunas tidak bisa dibatalkan, kecuali pengerjaannya melewati tenggat karena kesalahan kami.</li><li>Tenggat kami mundur selama pesanan menunggu pembayaran, bahan, atau jawabanmu atas draf, dan selama pengajuan pembatalanmu diperiksa. Waktu tunggu itu tidak dihitung sebagai keterlambatan kami.</li><li>Dana yang dikembalikan dikirim ke rekening atau dompet digital asal paling lambat 7 hari setelah disetujui.</li></ul><h2>Kerahasiaan</h2><p>File dan data hanya dipakai untuk pesananmu dan tidak disebarkan. Hasil kerjamu tidak ditampilkan sebagai portofolio tanpa izin. File dan data dihapus paling lambat 30 hari setelah pesanan selesai, kecuali kamu meminta penyimpanan.</p><p>Harga dalam panduan dapat berubah. Harga final untuk layanan kustom mengikuti penawaran tertulis yang kamu terima.</p><Link href="/privacy" className="text-link">Kebijakan privasi website</Link></div></main>}
export function Contact() {
  const {ready} = useSite();
  const [status, setStatus] = useState('');
  const [service, setService] = useState('');
  const [deadline, setDeadline] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('layanan');
    setService(id === 'lainnya' ? 'Lainnya / custom' : (services.find(s => s.id === id)?.title ?? ''));
    setDeadline(params.get('tenggat') ?? '');
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if ((event.nativeEvent as SubmitEvent).submitter?.id !== 'download-draft') {
      const lines = Array.from(fields.entries()).filter(([, value]) => String(value).trim()).map(([label, value]) => `${label}: ${value}`);
      window.location.assign(`${adminWhatsAppUrl}?text=${encodeURIComponent(['Halo Admin Semestra Studio, saya ingin konsultasi pesanan.', '', ...lines].join('\n'))}`);
      return;
    }
    const brief = [
      'SEMESTRA STUDIO | DRAFT PESANAN',
      'Draft lokal untuk konsultasi.',
      '',
      ...Array.from(fields.entries()).map(([label, value]) => `${label}: ${value}`),
    ].join('\n');

    try {
      download('semestra-draft-pesanan.txt', brief);
      setStatus('Draft siap diunduh. Simpan file ini untuk konsultasi.');
    } catch {
      setStatus('Draft gagal diunduh. Coba tekan tombol unduh lagi.');
    }
  }

  return (
    <main className="page-wrap">
      <PageHead title="Kontak" description="Hubungi admin untuk berkonsultasi, atau isi draft di bawah agar kebutuhanmu tersampaikan dengan lengkap."/>
      <div className="contact-strip">
        <div><h2>WhatsApp admin</h2><p>Setiap hari, 09.00-21.00 WIB.</p></div>
        <div className="contact-links"><a href={adminWhatsAppUrl} className="solid-link">Chat admin WhatsApp</a><a href={instagramUrl} className="outline-link" target="_blank" rel="noopener noreferrer">Instagram @semestra_studio</a></div>
      </div>
      <section aria-labelledby="draft-title">
        <h2 id="draft-title">Draft pesanan</h2>
        <form className="contact-form" onSubmit={submit}>
          <div className="form-grid">
            <label className="field">Layanan<select name="Layanan" required value={service} onChange={e => setService(e.target.value)}>
              <option value="" disabled>Pilih layanan</option>
              {services.map(s => <option key={s.id}>{s.title}</option>)}
              <option>Lainnya / custom</option>
            </select></label>
            <label className="field">Tenggat<input type="date" name="Tenggat" min={ready ? jakartaDate() : undefined} required value={deadline} onChange={e => setDeadline(e.target.value)}/></label>
          </div>
          <label className="field">Rincian kebutuhan<textarea name="Rincian kebutuhan" rows={5} required placeholder="Jelaskan kebutuhan, pedoman pengerjaan, dan format hasil yang diminta."/></label>
          <label className="field">Bahan yang tersedia (opsional)<input name="Bahan yang tersedia" placeholder="Contoh: draf laporan, logo, atau dataset"/></label>
          <div className="form-grid">
            <label className="field">Nama<input name="Nama" autoComplete="name" required/></label>
            <label className="field">Nomor kontak<input name="Kontak" type="tel" autoComplete="tel" required/></label>
          </div>
          <label className="field">Email (opsional)<input name="Email" type="email" autoComplete="email"/></label>
          <div className="actions"><button type="submit" className="solid-link">Kirim ke WhatsApp</button><button type="submit" id="download-draft" className="outline-link">Unduh draft</button></div>
          <p role="status">{status || 'WhatsApp terbuka dengan draft yang sudah terisi. Kamu masih bisa mengubahnya sebelum mengirim.'}</p>
        </form>
      </section>
    </main>
  );
}
export function Blog(){
 const [cat,setCat]=useState('Semua'),[q,setQ]=useState('');const cats=['Semua',...new Set(posts.map(p=>p.category))];const data=posts.filter(p=>(cat==='Semua'||p.category===cat)&&[p.title,p.summary,p.category].join(' ').toLowerCase().includes(q.toLowerCase()));
 const filters=<div className="filters"><label className="field">Cari panduan<input value={q} onChange={e=>setQ(e.target.value)} placeholder="Cari judul"/></label><label className="field">Kategori<select value={cat} onChange={e=>setCat(e.target.value)}>{cats.map(c=><option key={c}>{c}</option>)}</select></label><button className="outline-link" onClick={()=>{setQ('');setCat('Semua')}}>Reset</button></div>;
 return <main className="page-wrap"><PageHead title="Panduan pelanggan" description="Panduan menyiapkan bahan untuk setiap layanan agar pengerjaan berjalan lancar."/><p className="page-action"><GuidebookLink className="outline-link">Unduh guidebook (PDF)</GuidebookLink></p><div className="catalog-layout"><div className="catalog-main">{filters}<p className="small-text results-count" role="status">{data.length} panduan</p>{!data.length?<div className="empty-state"><h3>Tak ada panduan yang cocok.</h3><button className="outline-link" onClick={()=>{setQ('');setCat('Semua')}}>Reset</button></div>:<div className="post-grid">{data.map(p=><PostCard p={p} key={p.id}/>)}</div>}</div></div></main>
}
export function PostDetail({route}:{route:Route}){const p=posts.find(x=>x.id===route.id)??posts[0];return <main className="page-wrap"><PageHead title={p.title} parent={['Panduan pelanggan','/blog-grid']} description={p.summary}/><ServiceScene id={p.serviceId} className="banner"/><div className="article-body">{p.body.map((para,i)=><p key={i}>{para}</p>)}<Link href="/packages" className="solid-link">Lihat daftar harga</Link></div></main>}
export function Directory({search=false}:{search?:boolean}){const [q,setQ]=useState('');const [group,setGroup]=useState('Semua');const groups=['Semua',...new Set(allRoutes.map(r=>r.group))];const data=allRoutes.filter(r=>(group==='Semua'||r.group===group)&&(r.title+' '+r.path).toLowerCase().includes(q.toLowerCase()));return <main className="page-wrap"><PageHead title={search?'Cari halaman':'Daftar halaman'} description="Cari berdasarkan nama halaman atau telusuri daftar berikut."/><div className="directory-controls"><label className="field">Cari halaman<input value={q} onChange={e=>setQ(e.target.value)} placeholder="Cari nama atau alamat halaman"/></label><label className="field">Kategori<select value={group} onChange={e=>setGroup(e.target.value)}>{groups.map(g=><option key={g}>{g}</option>)}</select></label></div><p role="status">{data.length} halaman</p><div className="directory-list">{data.map(r=><Link href={r.path} key={r.path}><strong>{r.title}</strong><small>{r.path}</small><span>{r.group}</span></Link>)}</div></main>}
export function Policy(){return <main className="page-wrap"><PageHead title="Kerahasiaan & privasi" description="Penjelasan mengenai data yang kami simpan, pihak yang dapat mengaksesnya, dan waktu penghapusannya."/><div className="article-body"><h2>Kerahasiaan pesanan</h2><p>File dan data pelanggan hanya digunakan untuk pesanan, tidak disebarkan, dan tidak ditampilkan sebagai portofolio tanpa izin. File dan data dihapus paling lambat 30 hari setelah pesanan selesai kecuali diminta disimpan.</p><h2>Penyimpanan website</h2><p>Rencana pesanan, tautan pesananmu, dan preferensi tema disimpan di peramban. Saat pesanan dikirim, server Semestra Studio menyimpan data diri, rincian, dan file yang kamu unggah. Catatan pesanan (nama, nomor HP, layanan, dan status pembayaran) serta salinan file juga disimpan di Google Sheets dan Google Drive milik Semestra Studio yang tidak dibagikan ke publik. Hanya anggota tim yang bisa membukanya. Pemberitahuan pesanan ke grup Telegram tim hanya memuat nomor pesanan, jasa, tenggat, dan nominal. Asisten chat menjawab langsung di perambanmu, sehingga percakapannya tidak dikirim atau disimpan. Bila tersedia QRIS otomatis, Midtrans menerima nomor pembayaran dan nominalnya. Ulasan tampil di website hanya bila kamu menyetujuinya.</p><p>Data diri dan file, termasuk salinannya di Google, dihapus otomatis 30 hari setelah pesanan selesai atau dibatalkan, atau setelah pengembalian danamu dikirim bila masih tertunda. Salinan cadangan yang terkunci dapat tersimpan paling lama 30 hari setelah data dihapus, lalu ikut dihapus. Yang tersisa hanya nomor invoice, nominal, dan status untuk pembukuan, serta ulasan yang kamu izinkan tampil. Simpan notamu sebelum itu, dan hubungi admin bila datamu ingin disimpan lebih lama atau dihapus lebih cepat.</p><h2>Hapus data lokal</h2><ClearLocal/></div></main>}
function ClearLocal(){const {clearLocal}=useSite();const [status,setStatus]=useState('');return <><button className="outline-link" onClick={()=>setStatus(clearLocal()?'Data lokal telah dihapus.':'Data lokal tidak dapat dihapus.')}>Hapus data lokal</button><p role="status">{status}</p></>}
