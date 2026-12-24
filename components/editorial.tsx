'use client';
import Link from 'next/link';
import {useEffect,useState,FormEvent} from 'react';
import {Route,projects,services,team,guarantees,posts,faqs,homes,allRoutes,orderSteps,Service,adminWhatsAppUrl} from '../lib/content';
import {Image,PageHead,SectionHead,Carousel,Accordion,download,PriceTable,OrderPicker,useSite} from './shared';
import {Shop} from './commerce';
type Project=typeof projects[number];type Post=typeof posts[number];type Team=typeof team[number];
export function ProjectCard({p}:{p:Project}){return <article className="work-card"><Link className="image-link" href={'/work/'+p.id}><Image name={p.image} alt={'Ilustrasi konseptual untuk '+p.title}/></Link><div className="work-meta"><div><p className="small-text">{p.category}</p><h3><Link href={'/work/'+p.id}>{p.title}</Link></h3></div><Link className="plus-link" aria-label={'Lihat '+p.title} href={'/work/'+p.id}>+</Link></div><p>{p.info}</p></article>}
export function ServiceCard({s}:{s:Service}){return <article className="service-card"><div><p className="small-text">{s.short}</p><h3><Link href={'/layanan/'+s.id}>{s.title}</Link></h3><p>{s.detail}</p><p className="service-from">{s.from}</p></div><Link className="plus-link" aria-label={'Lihat '+s.title} href={'/layanan/'+s.id}>+</Link></article>}
export function PostCard({p}:{p:Post}){return <article className="post-card"><Link className="image-link" href={'/journal/'+p.id}><Image name={p.image} alt={'Ilustrasi '+p.title}/></Link><div className="post-info"><p className="small-text">{p.category}</p><h3><Link href={'/journal/'+p.id}>{p.title}</Link></h3><p>{p.summary}</p><Link className="text-link" href={'/journal/'+p.id}>Baca panduan</Link></div></article>}
export function TeamCard({t}:{t:Team}){return <article className="role-card"><div className="role-mark" aria-hidden="true">{t.initial}<span>.</span></div><h3><Link href={'/studio/'+t.id}>{t.name}</Link></h3><p>{t.detail}</p><Link className="text-link" href={'/studio/'+t.id}>Selengkapnya</Link></article>}
function StudioBlock(){return <section className="studio-band" id="studio"><Image name="studio" alt="Ilustrasi ruang studio kreatif"/><div><p className="eyebrow">Tentang kami</p><h2>Kami paham ritme kuliah.</h2><p>Semestra Studio adalah studio jasa digital yang dijalankan mahasiswa. Kami membantu mahasiswa dan UMKM mendapatkan hasil yang rapi dengan harga terjangkau. Rincian hasil, harga, tenggat, dan revisi disepakati sebelum pekerjaan dimulai.</p><Link href="/about" className="solid-link">Kenali Semestra</Link></div></section>}
function WorkBlock(){return <section className="section-pad" id="work"><SectionHead title="Apa yang bisa kami bantu?" description="Contoh skenario kebutuhan, bukan portofolio pesanan pelanggan. Gambar merupakan ilustrasi konsep."/><div className="work-grid home-work">{projects.slice(0,4).map(p=><ProjectCard key={p.id} p={p}/>)}</div><Link href="/portfolio" className="outline-link margin-top">Lihat contoh lainnya</Link></section>}
function ServiceBlock(){return <section className="section-pad service-band" id="services"><SectionHead tag="Katalog 2027" title="Enam layanan untuk kebutuhanmu." description="Pilih kategori, lihat harga dan durasi, lalu konsultasikan ruang lingkup pesanan."/><div className="service-list">{services.map(s=><ServiceCard key={s.id} s={s}/>)}</div><Link href="/packages" className="solid-link margin-top">Lihat daftar harga lengkap</Link></section>}
function HowOrder({full=false}:{full?:boolean}){return <section className={full?'':'section-pad order-section'}>{!full&&<SectionHead title="Cara order." description="Lima langkah dari konsultasi hingga file final."/>}<ol className="order-steps">{orderSteps.map(([title,desc],i)=><li key={title}><span className="step-num">{String(i+1).padStart(2,'0')}</span><div><h3>{title}</h3><p>{desc}</p></div></li>)}</ol>{!full&&<Link className="outline-link margin-top" href="/cara-order">Panduan pemesanan</Link>}</section>}
function JournalBlock(){return <section className="section-pad" id="journal"><SectionHead title="Siapkan kebutuhanmu." description="Panduan sebelum konsultasi agar pesanan dapat dimulai dengan bahan yang jelas."/><div className="post-grid">{posts.slice(0,3).map(p=><PostCard p={p} key={p.id}/>)}</div><Link className="outline-link margin-top" href="/blog-grid">Semua panduan</Link></section>}
function ContactBand(){return <section className="contact-band" id="contact"><div><p className="eyebrow">Mulai pesanan</p><h2>Apa yang sedang<br/>kamu kerjakan?</h2></div><Link className="solid-link" href="/contact">Siapkan draft</Link></section>}
export function Home({route}:{route:Route}){
 const v=route.variant??'0';const n=v.startsWith('one:')?Number(v.split(':')[1]):Number(v)||0;const h=homes[n]??homes[0];
 const layout=v==='boxed'?'split':v==='rtl'?'editorial':h.layout;
 if(v==='shop')return <main><section className="shop-hero"><div><p className="eyebrow">Semestra Studio / Katalog 2027</p><h1>Jasa digital untukmu.</h1><p>Desain, dokumen, website, analisis data, dashboard, serta ML & AI.</p><Link className="solid-link" href="/packages">Lihat daftar harga</Link></div><Image name="studio" alt="Ilustrasi studio kreatif" priority/></section><Shop route={{...route,variant:'grid'}} embedded/><HowOrder/><ContactBand/></main>;
 const pieces:{id:string;node:React.ReactNode}[]=[{id:'services',node:<ServiceBlock/>},{id:'studio',node:<StudioBlock/>},{id:'order',node:<HowOrder/>},{id:'work',node:<WorkBlock/>},{id:'journal',node:<JournalBlock/>}];
 const idx=pieces.findIndex(p=>p.id===h.focus);if(idx>0)pieces.unshift(...pieces.splice(idx,1));
 return <main><section className={'creative-hero hero-'+layout+' hero-'+h.theme+' semestra-hero'} aria-label={h.name}>
  {layout==='slider'?<Carousel items={services} label="layanan" render={s=><div className="hero-slide"><Image name={s.image} alt={'Ilustrasi '+s.title} priority/><div><p className="eyebrow">{s.from}</p><h1>{s.title}.</h1><p>{s.short}</p><Link className="solid-link" href={'/layanan/'+s.id}>Rincian layanan</Link></div></div>}/>:<>
   <div className="hero-type"><div className="hero-topline"><p className="eyebrow">Semestra Studio</p><span className="small-text">Jasa digital · Katalog 2027</span></div><h1>{h.headline}</h1><div className="hero-brief"><p>{h.intro}</p><a className="solid-link" href="#services">Jelajahi layanan</a></div></div>
   {layout==='gallery'?<div className="hero-triptych">{projects.slice(n%3,n%3+3).map(p=><Link key={p.id} href={'/work/'+p.id}><Image name={p.image} alt={'Ilustrasi '+p.title} priority/><span>{p.title}</span></Link>)}</div>:<div className="hero-art"><Image name={h.image} alt="Ilustrasi konsep studio digital" priority/></div>}
  </>}
 </section>{pieces.map(p=><div key={p.id}>{p.node}</div>)}<ContactBand/></main>
}
export function Portfolio({route}:{route:Route}){
 const [cat,setCat]=useState('Semua');const categories=['Semua',...new Set(projects.map(p=>p.category))];const data=projects.filter(p=>cat==='Semua'||p.category===cat);
 return <main className="page-wrap"><PageHead title="Contoh kebutuhan" tag="Contoh" description="Skenario ilustratif berdasarkan enam katalog layanan. Bukan karya pelanggan atau klaim proyek yang sudah selesai."/><div className="filter-tabs" aria-label="Filter contoh">{categories.map(c=><button key={c} aria-pressed={cat===c} onClick={()=>setCat(c)}>{c}</button>)}</div><p className="small-text results-count" role="status">{data.length} contoh</p>{route.variant==='carousel'?<Carousel items={data} label="contoh kebutuhan" render={p=><ProjectCard p={p}/>}/>:<div className={'work-grid '+(route.variant==='editorial'?'editorial-grid':'')}>{data.map(p=><ProjectCard p={p} key={p.id}/>)}</div>}</main>
}
export function ProjectDetail({route}:{route:Route}){
 const p=projects.find(x=>x.id===route.id)??projects[0];const s=services.find(x=>x.id===p.serviceId)!;
 return <main className={'page-wrap project-page project-'+route.variant}><PageHead title={p.title} tag="Contoh kebutuhan" description={p.info}/><div className="case-hero"><Image name={p.image} alt={'Ilustrasi konsep '+p.title} priority/></div><div className="case-intro"><dl><div><dt>Layanan</dt><dd>{p.category}</dd></div><div><dt>Status</dt><dd>Contoh ilustratif</dd></div></dl><div><h2>Bahan yang diperlukan.</h2><p>{p.detail}</p><Link href={'/layanan/'+s.id} className="solid-link margin-top">Lihat harga {s.title}</Link></div></div><Link href="/portfolio" className="text-link">Semua contoh kebutuhan</Link></main>
}
export function Services({route}:{route:Route}){return <main className="page-wrap"><PageHead title="Layanan Semestra" tag="Katalog 2027" description="Enam kategori jasa digital untuk mahasiswa dan UMKM. Harga akhir disepakati sesuai kebutuhan, durasi, dan ruang lingkup."/>{route.variant==='carousel'?<Carousel items={services} label="layanan" render={s=><div className="service-feature"><Image name={s.image} alt={'Ilustrasi '+s.title}/><ServiceCard s={s}/></div>}/>:<div className="service-list">{services.map(s=><ServiceCard key={s.id} s={s}/>)}</div>}<Link className="solid-link margin-top" href="/packages">Daftar harga lengkap</Link></main>}
export function ServiceDetail({route}:{route:Route}){const s=services.find(x=>x.id===route.id)??services[0];return <main className="page-wrap"><PageHead title={s.title} tag="Layanan" description={s.short}/><div className="detail-layout"><aside className="side-nav"><h3>Katalog jasa</h3>{services.map(x=><Link href={'/layanan/'+x.id} key={x.id} aria-current={x.id===s.id?'page':undefined}>{x.title}</Link>)}<Link href="/packages">Seluruh daftar harga</Link></aside><div className="detail-main"><p>{s.detail}</p><h2>Harga & durasi</h2><PriceTable service={s}/><p className="small-text">Tinjau tarif di checkout. Konfirmasikan harga rentang atau kustom dengan admin.</p><OrderPicker service={s}/><h2>Hasil yang kamu terima</h2><ul>{s.deliverables.map(d=><li key={d}>{d}</li>)}</ul><h2>Syarat & ketentuan</h2><ul>{s.terms.map(d=><li key={d}>{d}</li>)}<li>Total sampai Rp100.000 dibayar lunas. Total di atas Rp100.000 dibayar dengan DP 50%.</li><li>Revisi gratis 2×. Revisi berikutnya {s.revision} per revisi.</li></ul><Link href="/ketentuan" className="text-link">Baca ketentuan umum</Link></div></div></main>}
export function About(){return <main><div className="page-wrap"><PageHead title="Tentang Semestra" tag="Studio" description="Jasa desain, dokumen, website, dan data oleh mahasiswa, untuk mahasiswa dan UMKM."/><div className="case-hero"><Image name="studio" alt="Ilustrasi ruang studio kreatif" priority/></div><div className="case-intro"><h2>Asal nama Semestra</h2><div><p>Nama Semestra diambil dari kata semester. Kami paham deadline mepet, tugas besar menumpuk, dan jadwal presentasi yang datang bersamaan.</p><p>Setiap pesanan punya rincian hasil, tenggat, harga, dan jumlah revisi yang disepakati tertulis sebelum dikerjakan. Setiap hasil diserahkan bersama panduan singkat cara memakai atau mengeditnya.</p></div></div></div><ServiceBlock/><HowOrder/><ContactBand/></main>}
export function Team({route}:{route:Route}){return <main className="page-wrap"><PageHead title="Bidang layanan" tag="Studio" description="Kebutuhan yang dapat kamu konsultasikan kepada Semestra Studio."/>{route.variant==='carousel'?<Carousel items={team} render={t=><TeamCard t={t}/>} label="bidang layanan"/>:<div className="team-grid">{team.map(t=><TeamCard t={t} key={t.id}/>)}</div>}</main>}
export function TeamDetail({route}:{route:Route}){const t=team.find(x=>x.id===route.id)??team[0];return <main className="page-wrap"><PageHead title={t.name} tag="Bidang layanan" description={t.detail}/><Link className="solid-link" href="/services">Jelajahi katalog jasa</Link></main>}
export function Testimonials({route}:{route:Route}){const card=(g:typeof guarantees[number])=><article className="quote-study"><h3>{g.by}</h3><p>{g.quote}</p></article>;return <main className="page-wrap"><PageHead title="Jaminan layanan" tag="Ketentuan" description="Kondisi pembatalan dan keterlambatan yang berlaku untuk semua katalog."/>{route.variant==='carousel'?<Carousel items={guarantees} label="jaminan" render={card}/>:<div className="quote-grid">{guarantees.map(t=><div key={t.by}>{card(t)}</div>)}</div>}</main>}
export function Packages(){const [category,setCategory]=useState('semua');const shown=services.filter(s=>category==='semua'||s.id===category);return <main className="page-wrap"><PageHead title="Daftar harga 2027" tag="Katalog" description="Rincian harga awal dan lama pengerjaan sesuai panduan layanan Semestra Studio. Harga final layanan kustom mengikuti penawaran tertulis."/><label className="field catalog-select">Tampilkan kategori<select value={category} onChange={e=>setCategory(e.target.value)}><option value="semua">Semua kategori</option>{services.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label><div className="catalog-tables">{shown.map(s=><section key={s.id}><div className="catalog-title"><h2>{s.title}</h2><Link href={'/layanan/'+s.id} className="outline-link">Rincian & pesan</Link></div><PriceTable service={s}/><p className="small-text">2× revisi gratis; revisi berikutnya {s.revision}/revisi.</p></section>)}</div><p>Total sampai Rp100.000 dibayar lunas. Total di atas Rp100.000 dibayar dengan DP 50%.</p><Link href="/ketentuan" className="text-link">Ketentuan umum</Link></main>}
export function FAQ(){return <main className="page-wrap"><PageHead title="Pertanyaan umum" tag="FAQ" description="Harga, cara order, revisi, pembayaran, dan kerahasiaan."/><Accordion items={faqs}/><Link href="/contact" className="solid-link margin-top">Siapkan draft</Link></main>}
export function Order(){return <main className="page-wrap"><PageHead title="Cara order" tag="Panduan pemesanan" description="Rincian pesanan, harga, tenggat, dan revisi disepakati sebelum pengerjaan."/><HowOrder full/><Link href="/services" className="solid-link margin-top">Pilih layanan</Link></main>}
export function Terms(){return <main className="page-wrap"><PageHead title="Ketentuan umum" tag="Semua katalog" description="Ketentuan dari panduan layanan Semestra Studio 2027."/><div className="article-body"><h2>Pembayaran</h2><ul><li>Total sampai Rp100.000 dibayar lunas sebelum pengerjaan. Jika total di atas Rp100.000, DP 50% dibayarkan sebelum pengerjaan dan sisanya setelah hasil disetujui.</li><li>Untuk layanan yang memerlukan penawaran, admin menyampaikan tagihan dan cara pembayaran lewat WhatsApp setelah harga disepakati.</li><li>Nota dan file final dikirim setelah pelunasan.</li><li>Biaya domain, hosting, API, server, dan layanan berbayar lainnya ditanggung pelanggan.</li></ul><h2>Revisi dan biaya tambahan</h2><p>Semua layanan mendapat 2× revisi gratis. Biaya revisi ke-3 dan seterusnya:</p><ul>{services.map(s=><li key={s.id}>{s.title}: {s.revision}/revisi.</li>)}</ul><p>Revisi berarti perbaikan dari hasil yang disepakati. Perubahan besar di luar kesepakatan awal dihitung sebagai pesanan baru.</p><h2>Jaminan</h2><dl className="guarantee-list">{guarantees.map(g=><div key={g.by}><dt>{g.by}</dt><dd>{g.quote}</dd></div>)}</dl><h2>Kerahasiaan</h2><p>File dan data hanya dipakai untuk pesananmu dan tidak disebarkan. Hasil kerjamu tidak ditampilkan sebagai portofolio tanpa izin. File dan data dihapus paling lambat 30 hari setelah pesanan selesai, kecuali kamu meminta penyimpanan.</p><p>Harga dalam panduan dapat berubah. Harga final untuk layanan kustom mengikuti penawaran tertulis yang kamu terima.</p><Link href="/privacy" className="text-link">Kebijakan privasi website</Link></div></main>}
export function Contact() {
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
    <main className="page-wrap brief-page">
      <PageHead title="Draft pesanan" tag="Kontak" description="Isi rincian tugas atau proyekmu, lalu unduh draft untuk konsultasi."/>
      <div className="contact-layout">
        <form className="contact-form" onSubmit={submit}>
          <div className="form-grid">
            <label className="field">Layanan<select name="Layanan" required value={service} onChange={e => setService(e.target.value)}>
              <option value="" disabled>Pilih layanan</option>
              {services.map(s => <option key={s.id}>{s.title}</option>)}
              <option>Lainnya / custom</option>
            </select></label>
            <label className="field">Tenggat<input type="date" name="Tenggat" required value={deadline} onChange={e => setDeadline(e.target.value)}/></label>
          </div>
          <label className="field">Rincian kebutuhan<textarea name="Rincian kebutuhan" rows={5} required placeholder="Jelaskan kebutuhan, pedoman pengerjaan, dan format hasil yang diminta."/></label>
          <label className="field">Bahan yang tersedia (opsional)<input name="Bahan yang tersedia" placeholder="Contoh: draf laporan, logo, atau dataset"/></label>
          <div className="form-grid">
            <label className="field">Nama<input name="Nama" autoComplete="name" required/></label>
            <label className="field">Nomor kontak<input name="Kontak" type="tel" autoComplete="tel" required/></label>
          </div>
          <label className="field">Email (opsional)<input name="Email" type="email" autoComplete="email"/></label>
          <button type="submit" className="solid-link">Unduh draft pesanan</button>
          <p role="status">{status || 'Draft akan tersimpan sebagai file di perangkatmu.'}</p>
        </form>
        <aside className="brief-help">
          <h2>Kontak resmi</h2>
          <p>Hubungi admin melalui WhatsApp untuk membahas draft, penawaran, dan pembayaran.</p>
          <a href={adminWhatsAppUrl} className="text-link">Chat admin WhatsApp</a>
          <h3>Jam layanan</h3>
          <p>Senin–Minggu, 09.00–21.00 WIB.</p>
          <Link href="/cara-order" className="text-link">Lihat cara order</Link>
        </aside>
      </div>
    </main>
  );
}
export function Blog({route}:{route:Route}){
 const [cat,setCat]=useState('Semua'),[q,setQ]=useState('');const cats=['Semua',...new Set(posts.map(p=>p.category))];const data=posts.filter(p=>(cat==='Semua'||p.category===cat)&&[p.title,p.summary,p.category].join(' ').toLowerCase().includes(q.toLowerCase()));const variant=route.variant??'grid';const side=variant.endsWith('-left')?'left':variant.endsWith('-right')?'right':'';
 const filters=<div className="filters"><label className="field">Cari panduan<input value={q} onChange={e=>setQ(e.target.value)} placeholder="Cari judul"/></label><label className="field">Kategori<select value={cat} onChange={e=>setCat(e.target.value)}>{cats.map(c=><option key={c}>{c}</option>)}</select></label><button className="outline-link" onClick={()=>{setQ('');setCat('Semua')}}>Reset</button></div>;
 return <main className="page-wrap"><PageHead title="Panduan pelanggan" tag="Panduan" description="Ketahui bahan yang perlu kamu siapkan untuk masing-masing layanan."/><div className={'catalog-layout '+(side?'has-sidebar '+side:'')}>{side&&<aside>{filters}</aside>}<div className="catalog-main">{!side&&filters}<p className="small-text results-count" role="status">{data.length} panduan</p>{!data.length?<div className="empty-state"><h3>Tak ada panduan yang cocok.</h3><button className="outline-link" onClick={()=>{setQ('');setCat('Semua')}}>Reset</button></div>:variant==='carousel'?<Carousel items={data} label="panduan" render={p=><PostCard p={p}/>}/>:<div className={variant.startsWith('list')?'post-list':'post-grid'}>{data.map(p=><PostCard p={p} key={p.id}/>)}</div>}</div></div></main>
}
export function PostDetail({route}:{route:Route}){const p=posts.find(x=>x.id===route.id)??posts[0];const side=route.variant==='left'||route.variant==='right'?route.variant:'';return <main className="page-wrap"><PageHead title={p.title} tag={p.category} description={p.summary}/><div className={'catalog-layout '+(side?'has-sidebar '+side:'')}>{side&&<aside><h3>Panduan lainnya</h3><div className="side-nav">{posts.filter(x=>x.id!==p.id).map(x=><Link key={x.id} href={'/journal/'+x.id}>{x.title}</Link>)}</div></aside>}<div className="catalog-main article-body"><Image name={p.image} alt={'Ilustrasi '+p.title} priority/>{p.body.map((para,i)=><p key={i}>{para}</p>)}<Link href="/packages" className="solid-link">Lihat daftar harga</Link></div></div></main>}
export function Directory({search=false}:{search?:boolean}){const [q,setQ]=useState('');const [group,setGroup]=useState('Semua');const groups=['Semua',...new Set(allRoutes.map(r=>r.group))];const data=allRoutes.filter(r=>(group==='Semua'||r.group===group)&&(r.title+' '+r.path).toLowerCase().includes(q.toLowerCase()));return <main className="page-wrap"><PageHead title={search?'Cari halaman':'Daftar halaman'} tag="Direktori" description="Telusuri halaman dan variasi tampilan website."/><div className="directory-controls"><label className="field">Cari halaman<input value={q} onChange={e=>setQ(e.target.value)} placeholder="Cari nama atau alamat halaman"/></label><label className="field">Kategori<select value={group} onChange={e=>setGroup(e.target.value)}>{groups.map(g=><option key={g}>{g}</option>)}</select></label></div><p role="status">{data.length} halaman</p><div className="directory-list">{data.map(r=><Link href={r.path} key={r.path}><strong>{r.title}</strong><small>{r.path}</small><span>{r.group}</span></Link>)}</div></main>}
export function Policy(){return <main className="page-wrap"><PageHead title="Kerahasiaan & privasi" tag="Ketentuan"/><div className="article-body"><h2>Kerahasiaan pesanan</h2><p>File dan data pelanggan hanya digunakan untuk pesanan, tidak disebarkan, dan tidak ditampilkan sebagai portofolio tanpa izin. File dan data dihapus paling lambat 30 hari setelah pesanan selesai kecuali diminta disimpan.</p><h2>Penyimpanan website</h2><p>Rencana pesanan dan preferensi tema disimpan di peramban. Saat kamu memilih “Buat QRIS pembayaran”, Semestra menyimpan rincian dan nomor kontak untuk menangani pesanan. Midtrans menerima nomor pesanan dan nominal untuk memproses pembayaran. Saat kamu memilih “Lanjut ke WhatsApp”, rincian masuk ke draf chat untuk ditinjau.</p><h2>Hapus data lokal</h2><ClearLocal/></div></main>}
function ClearLocal(){const {clearLocal}=useSite();const [status,setStatus]=useState('');return <><button className="outline-link" onClick={()=>setStatus(clearLocal()?'Data lokal telah dihapus.':'Data lokal tidak dapat dihapus.')}>Hapus data lokal</button><p role="status">{status}</p></>}
