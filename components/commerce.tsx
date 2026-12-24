'use client';
import Link from 'next/link';
import {useRef,useState,FormEvent} from 'react';
import {adminWhatsAppUrl,money,services} from '../lib/content';
import {daysUntil,itemLabel,itemPrice,jakartaDate,offerRow,orderRate,quoteFixedOrder,rateLabel} from '../lib/checkout';
import {api,ApiError} from '../lib/order-view';
import {PageHead,rememberOrder,safeWrite,useSite} from './shared';
import {ServiceGrid,ServiceIcon} from './service-grid';
export function Shop(){
 const [query,setQuery]=useState('');
 const rows=services.filter(p=>[p.title,p.detail,...p.rows.map(r=>r.name)].join(' ').toLowerCase().includes(query.toLowerCase()));
 return <section className="page-wrap"><PageHead title="Cari layanan" description="Cari berdasarkan nama jasa, misalnya poster, regresi, atau chatbot."/>
  <label className="field">Cari layanan<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
  <p className="small-text results-count" role="status">{rows.length} layanan</p>
  {rows.length?<ServiceGrid items={rows}/>:<div className="empty-state"><h2>Tidak ada layanan yang cocok.</h2><button className="outline-link" onClick={()=>setQuery('')}>Hapus pencarian</button></div>}
 </section>
}
function OrderFallback({path}:{path:'/cart/'|'/checkout/'}){
 return <div className="empty-state">
  <p>Rencana pesanan diambil dari penyimpanan browser ini.</p>
  <noscript><p>Aktifkan JavaScript agar daftar jasa bisa ditampilkan.</p></noscript>
  <a className="outline-link" href={path}>Muat ulang halaman</a>
 </div>
}
export function Cart(){
 const {cart,remove,ready}=useSite();
 return <section className="page-wrap"><PageHead title="Rencana pesanan" description="Pilihan jasa tersimpan di browser ini dan belum dikirim ke admin."/>
 {!ready?<OrderFallback path="/cart/"/>:cart.length===0?<div className="empty-state"><h2>Belum ada jasa yang dipilih.</h2><div className="actions"><Link className="solid-link" href="/services">Pilih layanan</Link><Link className="outline-link" href="/pesanan">Cek pesanan yang sudah dikirim</Link></div></div>:<div className="cart-layout"><div className="cart-lines">{cart.map(e=>{const s=services.find(p=>p.id===e.id)!;const row=s.rows.find(r=>r.name===e.offer)!;return <article className="cart-line" key={e.id+e.offer}><ServiceIcon id={s.id}/><div><p className="small-text">{s.title}</p><h2>{e.offer}</h2><p className="preserve-lines">{row.price}</p>{(row.price.includes('/slide')||row.price.includes('/halaman'))&&<p>Jumlah: {e.qty} {row.price.includes('/slide')?'slide':'halaman'}</p>}<p className="preserve-lines">{row.time}</p></div><div><Link className="text-link" href={'/layanan/'+s.id}>Ubah</Link><button className="text-button" onClick={()=>remove(e.id,e.offer)} aria-label={'Hapus '+e.offer}>Hapus</button></div></article>})}</div><aside className="summary"><h2>{cart.length} sub-jasa</h2><p>Total jasa bertarif tetap langsung ditampilkan. Untuk jasa lainnya, admin akan mengirimkan penawaran harga.</p><Link href="/checkout" className="solid-link">Tinjau pesanan</Link><Link href="/services" className="text-link">Tambah jasa lain</Link></aside></div>}</section>
}
const orderFields:[string,string][]=[['name','Nama'],['phone','WhatsApp'],['email','Email'],['org','Kampus atau usaha'],['deadline','Tenggat'],['brief','Rincian kebutuhan']];
export function Checkout(){
 const {cart,ready}=useSite();
 const [deadline,setDeadline]=useState(''),[sending,setSending]=useState(false),[error,setError]=useState(''),[offline,setOffline]=useState(false);
 const attempt=useRef({id:'',details:''}),form=useRef<HTMLFormElement>(null);
 const fixed=cart.every(item=>offerRow(item)?.fixedRate),quote=fixed?quoteFixedOrder(cart,deadline):null;
 const days=daysUntil(deadline),rate=orderRate(cart,deadline),packed=cart.some(item=>offerRow(item)?.fixedRate||offerRow(item)?.pack);
 const values=()=>Object.fromEntries(Array.from(new FormData(form.current!).entries()).map(([name,value])=>[name,String(value).trim()]));

 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(sending)return;
  const body={...values(),items:cart,total:quote?.total},details=JSON.stringify(body);
  // Nomor percobaan yang sama mencegah pesanan ganda saat tombol ditekan ulang
  if(attempt.current.details!==details)attempt.current={id:Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join(''),details};
  setSending(true);setError('');setOffline(false);
  try{
   const order=await api<{code:string;key:string}>('orders/',{body:{...body,requestId:attempt.current.id}});
   rememberOrder(order);
   safeWrite('cart',undefined);
   window.location.assign('/pesanan/#'+order.key);
  }catch(cause){
   setError((cause as Error).message);
   setOffline(cause instanceof ApiError&&(cause.status===0||cause.status>=500));
   setSending(false);
  }
 }
 function sendWhatsApp(){
  if(!form.current?.reportValidity())return;
  const data=values();
  window.location.assign(adminWhatsAppUrl+'?text='+encodeURIComponent(['Halo Admin Semestra Studio, saya ingin memesan.','',...cart.map(item=>'- '+itemLabel(item)),'',...orderFields.filter(([name])=>data[name]).map(([name,label])=>`${label}: ${data[name]}`)].join('\n')));
 }

 return <section className="page-wrap">
  <PageHead title="Tinjau pesanan" parent={['Rencana pesanan','/cart']} description="Lengkapi data pesananmu. Setelah dikirim, kamu bisa mengirim bahan, membayar, dan memantau pesanan di satu halaman."/>
  {!ready?<OrderFallback path="/checkout/"/>:!cart.length?<div className="empty-state">
   <h2>Rencana pesanan masih kosong.</h2><Link className="solid-link" href="/services">Pilih layanan</Link>
  </div>:<form className="checkout-layout" ref={form} onSubmit={submit}>
   <div className="checkout-fields">
    <h2>Detail pesanan</h2>
    <div className="form-grid">
     <label className="field">Nama<input name="name" autoComplete="name" maxLength={100} required/></label>
     <label className="field">Nomor WhatsApp<input name="phone" type="tel" autoComplete="tel" minLength={8} maxLength={24} pattern="\+?[0-9][0-9 .\(\)\-]{7,22}" title="Contoh: 0812 3456 7890" required/></label>
     <label className="field">Email (opsional)<input name="email" type="email" autoComplete="email" maxLength={120}/></label>
     <label className="field">Kampus atau usaha (opsional)<input name="org" autoComplete="organization" maxLength={120}/></label>
    </div>
    <label className="field">Tenggat<input type="date" name="deadline" min={jakartaDate()} required value={deadline} onChange={event=>setDeadline(event.target.value)}/></label>
    <p className="rate-note" role="status">{days===null?(packed?'Paket ditentukan otomatis. Tenggat 7 hari atau lebih termasuk Reguler, kurang dari 7 hari termasuk Kilat.':'Pilih tanggal saat hasilnya kamu butuhkan.'):<>{rate?<strong>Paket {rateLabel[rate]}</strong>:<strong>Tanpa pilihan paket</strong>}{days?`, tenggat ${days} hari lagi.`:', tenggat hari ini.'}{!rate&&' Tim memastikan dulu tenggatnya bisa dikerjakan.'}</>}</p>
    <label className="field">Rincian kebutuhan<textarea name="brief" rows={5} maxLength={3000} required/></label>
    <p className="small-text">Siapkan bahanmu. File atau tautannya dikirim satu kali di halaman berikutnya, setelah tombol Kirim pesanan ditekan. Datamu hanya dipakai untuk pesanan ini dan dihapus 30 hari setelah selesai. <Link href="/privacy">Baca kebijakan privasi</Link></p>
   </div>
   <aside className="summary">
    <h2>Rincian jasa</h2>
    {cart.map(item=><div className="order-line" key={item.id+item.offer}><span>{services.find(service=>service.id===item.id)!.title}</span><strong>{item.offer}{offerRow(item)?.fixedRate&&<small>{item.qty} {offerRow(item)!.fixedRate!.unit}</small>}{!fixed&&days!==null&&<small>{itemPrice(item,deadline)}</small>}</strong></div>)}
    {!fixed?<p>{rate&&`Harga di atas mengikuti paket ${rateLabel[rate]}. `}Harga jasa ini perlu dikonfirmasi. Tim mengecek pesananmu paling lambat 1x24 jam, lalu menerbitkan tagihan DP di halaman pesanan.</p>:quote?<dl className="summary-list" aria-live="polite">
     <div><dt>Paket</dt><dd>{rateLabel[quote.rate]}</dd></div>
     <div><dt>Total</dt><dd>{money(quote.total)}</dd></div>
     <div><dt>DP 50%</dt><dd>{money(quote.amount)}</dd></div>
     <div><dt>Sisa pembayaran</dt><dd>{money(quote.total-quote.amount)}</dd></div>
    </dl>:<p>Pilih tenggat untuk menghitung total.</p>}
    {fixed&&quote&&<p>Belum perlu membayar sekarang. Setelah pesanan diterima tim, paling lambat 1x24 jam, kamu memilih bayar lewat QR atau transfer GoPay.</p>}
    {error&&<p role="alert">{error}</p>}
    <button className="solid-link" type="submit" disabled={sending||fixed&&!quote}>{sending?'Mengirim pesanan…':'Kirim pesanan'}</button>
    {offline&&<button className="outline-link" type="button" onClick={sendWhatsApp}>Kirim lewat WhatsApp</button>}
    <div className="checkout-whatsapp">
     <a href={adminWhatsAppUrl} aria-label="Buka chat WhatsApp admin Semestra Studio">
      <img src="/images/whatsapp-admin-qr.png" alt="QR untuk chat WhatsApp admin Semestra Studio" width={264} height={264}/>
     </a>
     <p>Ada pertanyaan? Pindai QR untuk chat admin dari perangkat lain.</p>
    </div>
    <Link href="/cart" className="text-link">Kembali ke rencana</Link>
   </aside>
  </form>}
 </section>
}
