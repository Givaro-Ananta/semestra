'use client';
import Link from 'next/link';
import {useState,FormEvent} from 'react';
import {adminWhatsAppUrl,services,products,Service,Route} from '../lib/content';
import {Image,Carousel,PageHead,PriceTable,OrderPicker,useSite} from './shared';
import {QrisCheckout} from './qris-checkout';
export function ProductCard({p}:{p:Service}){
 return <article className="product-card"><Link className="image-link" href={'/layanan/'+p.id}><Image name={p.image} alt={'Ilustrasi konsep '+p.title}/></Link><div className="product-meta"><div><p className="small-text">{p.from}</p><h3><Link href={'/layanan/'+p.id}>{p.title}</Link></h3><p>{p.short}</p></div></div><Link className="outline-link" href={'/layanan/'+p.id}>Lihat harga & pesan</Link></article>
}
export function Shop({route,embedded=false}:{route:Route;embedded?:boolean}){
 const [query,setQuery]=useState(''),[sort,setSort]=useState('featured');
 const rows=services.filter(p=>[p.title,p.detail,...p.rows.map(r=>r.name)].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==='name'?a.title.localeCompare(b.title,'id'):0);
 const filter=<div className="filters"><label className="field">Cari layanan<input value={query} placeholder="Contoh: poster, regresi, chatbot" onChange={e=>setQuery(e.target.value)}/></label><label className="field">Urutkan<select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Urutan katalog</option><option value="name">Nama A–Z</option></select></label><button className="outline-link" onClick={()=>{setQuery('');setSort('featured')}}>Reset</button></div>;
 const sidebar=route.variant==='left'||route.variant==='right';
 return <section className={embedded?'section-pad':'page-wrap'}>{!embedded&&<PageHead title="Katalog jasa" tag="Katalog 2027" description="Pilih kebutuhanmu. Lihat rincian sub-jasa, harga, durasi, dan ketentuan sebelum menyusun pesanan."/>}{embedded&&<h2 className="subhead">Katalog jasa 2027.</h2>}
 <div className={'catalog-layout '+(sidebar?'has-sidebar '+route.variant:'')}>{sidebar&&<aside>{filter}</aside>}<div className="catalog-main">{!sidebar&&filter}<p className="results-count small-text" role="status">{rows.length} kategori jasa</p>{!rows.length?<div className="empty-state"><h3>Tidak ada jasa yang cocok.</h3><button className="outline-link" onClick={()=>setQuery('')}>Reset pencarian</button></div>:route.variant==='carousel'?<Carousel items={rows} label="katalog" render={p=><ProductCard p={p}/>}/>:<div className="product-grid">{rows.map(p=><ProductCard p={p} key={p.id}/>)}</div>}</div></div></section>
}
export function ProductDetail({route}:{route:Route}){const p=products.find(p=>p.id===route.id)??products[0];const service=services.find(s=>s.id===p.serviceId)!;return <section className="page-wrap"><PageHead title={service.title} tag="Katalog" description={service.short}/><div className="detail-layout"><div><Image name={service.image} alt={'Ilustrasi '+service.title} priority/><OrderPicker service={service}/></div><div className="detail-main"><h2>Rincian harga</h2><PriceTable service={service}/><p>Harga final mengikuti penawaran tertulis yang disepakati.</p><Link href={'/layanan/'+service.id} className="text-link">Baca ketentuan lengkap</Link></div></div></section>}
function OrderFallback({path}:{path:'/cart/'|'/checkout/'}){
 return <div className="empty-state">
  <p>Rencana pesanan diambil dari penyimpanan browser ini.</p>
  <noscript><p>Aktifkan JavaScript agar daftar jasa bisa ditampilkan.</p></noscript>
  <a className="outline-link" href={path}>Muat ulang halaman</a>
 </div>
}
export function Cart(){
 const {cart,remove,ready}=useSite();
 return <section className="page-wrap"><PageHead title="Rencana pesanan" tag="Katalog" description="Tinjau pilihan jasa yang tersimpan di browser ini."/>
 {!ready?<OrderFallback path="/cart/"/>:cart.length===0?<div className="empty-state"><h2>Belum ada jasa yang dipilih.</h2><Link className="solid-link" href="/products">Jelajahi katalog</Link></div>:<div className="cart-layout"><div className="cart-lines">{cart.map(e=>{const s=services.find(p=>p.id===e.id)!;const row=s.rows.find(r=>r.name===e.offer)!;return <article className="cart-line" key={e.id+e.offer}><Link href={'/layanan/'+s.id}><Image name={s.image} alt={'Ilustrasi '+s.title}/></Link><div><p className="small-text">{s.title}</p><h3>{e.offer}</h3><p className="preserve-lines">{row.price}</p>{(row.price.includes('/slide')||row.price.includes('/halaman'))&&<p>Jumlah: {e.qty} {row.price.includes('/slide')?'slide':'halaman'}</p>}<p className="preserve-lines">{row.time}</p></div><div><Link className="text-link" href={'/layanan/'+s.id}>Ubah</Link><button className="text-button" onClick={()=>remove(e.id,e.offer)} aria-label={'Hapus '+e.offer}>Hapus</button></div></article>})}</div><aside className="summary"><h2>{cart.length} sub-jasa</h2><p>Cek biaya jasa yang sudah bertarif tetap atau minta penawaran untuk layanan yang memerlukan konfirmasi harga.</p><Link href="/checkout" className="solid-link">Tinjau pesanan</Link><Link href="/products" className="text-link">Tambah jasa lain</Link></aside></div>}</section>
}
export function Checkout(){
 const {cart,ready}=useSite();
 const items=cart.map(entry=>{
  const service=services.find(item=>item.id===entry.id)!;
  const row=service.rows.find(offer=>offer.name===entry.offer)!;
  const unit=row.price.includes('/slide')?'slide':row.price.includes('/halaman')?'halaman':'';
  return {...entry,title:service.title,quantity:unit?`${entry.qty} ${unit}`:'',fixedRate:row.fixedRate};
 });
 const needsQuote=items.some(item=>!item.fixedRate);
 const orderLines=items.map(({id,title,offer,quantity})=><div className="order-line" key={`${id}:${offer}`}>
  <span>{title}</span><strong>{offer}{quantity&&<small>{quantity}</small>}</strong>
 </div>);

 function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const fields=new FormData(event.currentTarget);
  const message=[
   'Halo Admin Semestra, saya ingin meminta penawaran.',
   '',
   'Daftar jasa:',
   ...items.map(({title,offer,quantity})=>`- ${title} / ${offer}${quantity?` (${quantity})`:''}`),
   '',
   ...Array.from(fields.entries()).filter(([,value])=>String(value).trim()).map(([label,value])=>`${label}: ${String(value).trim()}`),
  ].join('\n');
  window.location.assign(`${adminWhatsAppUrl}?text=${encodeURIComponent(message)}`);
 }

 return <section className="page-wrap">
  <PageHead title="Tinjau pesanan" tag="Pesanan" description={needsQuote?'Konfirmasikan harga layanan ini dengan admin melalui WhatsApp.':'Tinjau tarif, tenggat, dan nominal pembayaran.'}/>
  {!ready?<OrderFallback path="/checkout/"/>:!items.length?<div className="empty-state">
   <h2>Rencana pesanan masih kosong.</h2><Link className="solid-link" href="/products">Jelajahi katalog</Link>
  </div>:!needsQuote?<QrisCheckout key={JSON.stringify(cart)} items={cart} orderLines={orderLines}/>:<form className="checkout-layout" onSubmit={submit}>
   <div className="checkout-fields">
    <h2>Detail pesanan</h2>
    <div className="form-grid">
     <label className="field">Nama<input name="Nama" autoComplete="name" required/></label>
     <label className="field">Tenggat<input name="Tenggat" type="date" required/></label>
    </div>
    <label className="field">Rincian kebutuhan<textarea name="Rincian kebutuhan" rows={6} required/></label>
    <label className="field">Bahan yang tersedia (opsional)<input name="Bahan yang tersedia"/></label>
   </div>
   <aside className="summary">
    <h2>Rincian jasa</h2>
    {orderLines}
    <p>Pesanan ini memuat layanan kustom atau layanan dengan harga yang perlu dikonfirmasi. Admin akan menyampaikan harga final dan cara pembayaran.</p>
    <button className="solid-link" type="submit">Lanjut ke WhatsApp</button>
    <div className="checkout-whatsapp">
     <a href={adminWhatsAppUrl} aria-label="Buka chat WhatsApp admin Semestra">
      <img src="/images/whatsapp-admin-qr.png" alt="QR untuk chat WhatsApp admin Semestra" width={264} height={264}/>
     </a>
     <p>Pindai QR untuk membuka chat admin dari perangkat lain.</p>
    </div>
    <Link href="/cart" className="text-link">Kembali ke rencana</Link>
   </aside>
  </form>}
 </section>
}
