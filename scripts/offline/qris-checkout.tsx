import Link from 'next/link';
import {useState,type FormEvent,type ReactNode} from 'react';
import {jakartaDate,quoteFixedOrder,type CheckoutItem} from '../../lib/checkout';
import {adminWhatsAppUrl,money,services} from '../../lib/content';

export function QrisCheckout({items,orderLines}:{items:CheckoutItem[];orderLines:ReactNode}){
  const [deadline,setDeadline]=useState('');
  const quote=quoteFixedOrder(items,deadline);
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!quote)return;
    const fields=new FormData(event.currentTarget);
    const message=[
      'Halo Admin Semestra, saya ingin mengonfirmasi pesanan.',
      ...items.map(item=>'- '+services.find(service=>service.id===item.id)!.title+' / '+item.offer+' ('+item.qty+')'),
      ...Array.from(fields.entries()).map(([label,value])=>label+': '+String(value)),
      'Tarif: '+(quote.rate==='express'?'Kilat':'Reguler'),
      'Total: '+money(quote.total),
      'Pembayaran awal: '+money(quote.amount),
    ].join('\n');
    window.location.assign(adminWhatsAppUrl+'?text='+encodeURIComponent(message));
  }
  return <form className="checkout-layout" onSubmit={submit}>
    <div className="checkout-fields">
      <h2>Detail pesanan</h2>
      <div className="form-grid">
        <label className="field">Nama<input name="Nama" autoComplete="name" required/></label>
        <label className="field">Nomor WhatsApp<input name="WhatsApp" type="tel" autoComplete="tel" required/></label>
      </div>
      <label className="field">Tenggat<input type="date" name="Tenggat" min={jakartaDate()} required value={deadline} onChange={event=>setDeadline(event.target.value)}/></label>
      <label className="field">Rincian kebutuhan<textarea name="Rincian kebutuhan" rows={5} required/></label>
      <p className="small-text">Tarif kilat berlaku untuk tenggat kurang dari 7 hari.</p>
    </div>
    <aside className="summary">
      <h2>Rincian jasa</h2>{orderLines}
      {quote?<dl className="summary-list" aria-live="polite">
        <div><dt>Tarif</dt><dd>{quote.rate==='express'?'Kilat':'Reguler'}</dd></div>
        <div><dt>Total</dt><dd>{money(quote.total)}</dd></div>
        <div><dt>{quote.total>quote.amount?'DP 50%':'Bayar lunas'}</dt><dd>{money(quote.amount)}</dd></div>
        {quote.total>quote.amount&&<div><dt>Sisa pembayaran</dt><dd>{money(quote.total-quote.amount)}</dd></div>}
      </dl>:<p role="status">Pilih tenggat untuk menghitung total pesanan.</p>}
      <p>Versi offline tidak dapat menerbitkan QRIS. Konfirmasikan tagihan melalui WhatsApp ketika terhubung ke internet.</p>
      <button className="solid-link" type="submit" disabled={!quote}>Lanjut ke WhatsApp</button>
      <Link href="/cart" className="text-link">Kembali ke rencana</Link>
    </aside>
  </form>
}
