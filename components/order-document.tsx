'use client';
import {useEffect,useState} from 'react';
import {money} from '../lib/content';
import {api,formatDate,kindLabel,type InvoiceView,type OrderView} from '../lib/order-view';
import {Brand} from './logo';

export function OrderDocument(){
 const [data,setData]=useState<{order:OrderView;invoice:InvoiceView;receipt:boolean;key:string}|null>(null),[error,setError]=useState('');
 useEffect(()=>{
  const [,key,number]=/^#([a-f0-9]{32}):(SS\/(?:INV|NT)\/\d{4}\/\d+)$/.exec(window.location.hash)??[];
  if(!key){setError('Tautan dokumen tidak lengkap.');return}
  api<OrderView>('orders/',{key}).then(order=>{
   const receipt=number.startsWith('SS/NT/'),invoice=order.invoices.find(entry=>(receipt?entry.receipt?.number:entry.number)===number);
   if(!invoice)throw new Error('Dokumen tidak ditemukan.');
   document.title=`${number.replaceAll('/','-')} Semestra Studio`;
   setData({order,invoice,receipt,key});
  }).catch(cause=>setError(cause.message));
 },[]);
 if(!data)return <main className="document-page">{error?<div className="empty-state"><h1>Dokumen tidak bisa dibuka.</h1><p role="alert">{error}</p><a className="solid-link" href="/pesanan/">Cek pesanan</a></div>:<p role="status">Memuat dokumen…</p>}</main>;
 const {order,invoice,receipt:isReceipt,key}=data,{data:content,receipt}=invoice;
 return <main className="document-page">
  <div className="actions no-print"><a className="outline-link" href={'/pesanan/#'+key}>Kembali ke pesanan</a><button className="solid-link" onClick={()=>window.print()}>Cetak atau simpan PDF</button></div>
  <article className="document">
   <header><div className="brand"><Brand/></div><div><h1>{isReceipt?'Nota':'Invoice'}</h1><p>{isReceipt?receipt!.number:invoice.number}</p></div></header>
   {order.gateway.sandbox&&<p className="document-note">Contoh dari mode uji coba, bukan bukti pembayaran.</p>}
   {invoice.status==='void'&&<p className="document-note">Dibatalkan: {invoice.voidNote}</p>}
   <dl className="details">
    <div><dt>Pelanggan</dt><dd>{order.name}<span>{order.phone}</span></dd></div>
    <div><dt>Kode pesanan</dt><dd>{order.code}</dd></div>
    <div><dt>Status</dt><dd><strong>{invoice.status==='void'?'Dibatalkan':isReceipt?(receipt!.remaining===0?'Lunas':invoice.kind==='dp'?'DP diterima':'Pembayaran diterima'):invoice.status==='paid'?'Sudah dibayar':'Belum dibayar'}</strong></dd></div>
    {isReceipt?<>
     <div><dt>Tanggal diterima</dt><dd>{formatDate(receipt!.receivedAt)}</dd></div>
     <div><dt>Untuk invoice</dt><dd>{invoice.number}</dd></div>
     <div><dt>Metode</dt><dd>{receipt!.method}</dd></div>
     <div><dt>Diverifikasi oleh</dt><dd>{receipt!.verifiedBy}</dd></div>
    </>:<>
     <div><dt>Tanggal terbit</dt><dd>{formatDate(invoice.issuedAt)}</dd></div>
     <div><dt>Batas bayar</dt><dd>{formatDate(invoice.dueAt)}</dd></div>
     <div><dt>Tenggat pengerjaan</dt><dd>{formatDate(content.deadline)}</dd></div>
     {content.rate&&<div><dt>Tarif</dt><dd>{content.rate==='express'?'Kilat':'Reguler'}</dd></div>}
    </>}
   </dl>
   <table className="price-table"><thead><tr><th scope="col">Keterangan</th><th scope="col">Nominal</th></tr></thead><tbody>
    {isReceipt?<tr><th scope="row">{kindLabel[invoice.kind]}<small>{content.items.join(', ')}</small></th><td>{money(receipt!.amount)}</td></tr>:<>
     <tr><th scope="row">{content.items.map(item=><span key={item}>{item}</span>)}</th><td>{money(content.total)}</td></tr>
     {content.extras.map((extra,index)=><tr key={index}><th scope="row">{extra.label}</th><td>{money(extra.amount)}</td></tr>)}
     {content.paid>0&&<tr><th scope="row">DP yang sudah dibayar</th><td>-{money(content.paid)}</td></tr>}
    </>}
   </tbody><tfoot>
    <tr><th scope="row">{isReceipt?'Jumlah diterima':'Tagihan '+kindLabel[invoice.kind]}</th><td>{money(isReceipt?receipt!.amount:invoice.amount)}</td></tr>
    {isReceipt?<tr className="minor"><th scope="row">Sisa tagihan pesanan</th><td>{money(receipt!.remaining)}</td></tr>:invoice.kind==='dp'&&<tr className="minor"><th scope="row">Sisa setelah DP</th><td>{money(content.total-invoice.amount)}</td></tr>}
   </tfoot></table>
   {!isReceipt&&invoice.status==='open'&&<h2>Cara membayar</h2>}
   {!isReceipt&&invoice.status==='open'&&<dl className="details document-pay">
    <div><dt>QR</dt><dd>Pindai QR di halaman pesanan{order.gateway.qrName&&<span>a.n. {order.gateway.qrName}</span>}</dd></div>
    {order.gateway.gopay&&<div><dt>Transfer GoPay</dt><dd>{order.gateway.gopay.number}{order.gateway.gopay.name&&<span>a.n. {order.gateway.gopay.name}</span>}</dd></div>}
   </dl>}
   {!isReceipt&&<p>{invoice.status==='paid'?'Invoice ini sudah dibayar.':'Pembayaran hanya lewat QR atau nomor GoPay resmi yang tercantum di halaman pesanan. Jangan membayar ke nomor atau rekening lain.'} Harga sudah termasuk 2 kali revisi gratis.</p>}
  </article>
 </main>
}
