'use client';
import Link from 'next/link';
import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {jakartaDate,quoteFixedOrder,type CheckoutItem,type CheckoutPayment} from '../lib/checkout';
import {money} from '../lib/content';
import {safeRead,safeWrite} from './shared';

const paymentEndpoint='/api/payments/';
const newPaymentId=()=>`SEM-${Array.from(window.crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('')}`;

async function getPayment(id:string,signal?:AbortSignal):Promise<CheckoutPayment>{
  const response=await fetch(`${paymentEndpoint}?id=${encodeURIComponent(id)}`,{cache:'no-store',signal});
  const result=await response.json();
  if(!response.ok)throw new Error(result.error);
  return result;
}

export function QrisCheckout({items,orderLines}:{items:CheckoutItem[];orderLines:ReactNode}){
  const [deadline,setDeadline]=useState('');
  const [availability,setAvailability]=useState<{enabled:boolean;sandbox:boolean}|null>(null);
  const [payment,setPayment]=useState<CheckoutPayment|null>(null);
  const [loading,setLoading]=useState(false);
  const [checking,setChecking]=useState(false);
  const [error,setError]=useState('');
  const attempt=useRef<{id:string;details:string}|null>(null);
  const cartKey=JSON.stringify(items);
  const quote=quoteFixedOrder(items,deadline);
  const pending=payment?.status==='pending';
  const closingStatus=payment&&['settlement','expire','cancel','deny'].includes(payment.status);

  useEffect(()=>{
    const controller=new AbortController();
    const saved=safeRead<{id:string;cartKey:string;sandbox:boolean}|null>('payment',null);
    async function initialize(){
      try{
        const response=await fetch(paymentEndpoint,{cache:'no-store',signal:controller.signal});
        if(!response.ok)throw new Error();
        const settings=await response.json();
        if(settings.enabled&&saved?.cartKey===cartKey&&saved.sandbox===settings.sandbox){
          const status=await getPayment(saved.id,controller.signal);
          setPayment(status);
        }
        setAvailability(settings);
      }catch{
        if(!controller.signal.aborted)setError('Status QRIS belum bisa diperiksa. Muat ulang halaman untuk mencoba lagi.');
      }
    }
    void initialize();
    return ()=>controller.abort();
  },[cartKey]);

  const activeId=payment?.id;
  useEffect(()=>{
    if(!pending||!activeId)return;
    const controller=new AbortController();
    const timer=window.setInterval(async()=>{
      try{
        const status=await getPayment(activeId,controller.signal);
        setPayment(current=>current?.id===activeId&&current.status==='pending'?status:current);
      }catch{/* The manual status check can retry. */}
    },10_000);
    return ()=>{window.clearInterval(timer);controller.abort();};
  },[activeId,pending]);

  async function checkPayment(){
    if(!activeId)return;
    setChecking(true);
    setError('');
    try{
      const status=await getPayment(activeId);
      setPayment(current=>current?.id===activeId&&current.status===payment?.status?status:current);
    }catch{
      setError('Status pembayaran belum bisa dikonfirmasi. Coba lagi.');
    }finally{setChecking(false)}
  }

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!quote||!availability?.enabled||loading)return;
    const fields=new FormData(event.currentTarget);
    const input={items,deadline,amount:quote.amount,name:fields.get('name'),phone:fields.get('phone'),brief:fields.get('brief')};
    const details=JSON.stringify(input);
    if(attempt.current?.details!==details)attempt.current={id:newPaymentId(),details};
    setLoading(true);
    setError('');
    try{
      const response=await fetch(paymentEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...input,id:attempt.current.id})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error);
      if(result.status==='creating')throw new Error('QRIS sedang dibuat. Coba lagi untuk pesanan yang sama.');
      safeWrite('payment',{id:result.id,cartKey,sandbox:result.sandbox});
      setPayment(result);
    }catch(cause){
      setError(cause instanceof Error&&cause.message?cause.message:'QRIS belum bisa dibuat. Coba lagi.');
    }finally{setLoading(false)}
  }

  function startOver(){
    safeWrite('payment',undefined);
    attempt.current=null;
    setPayment(null);
    setError('');
  }

  const total=payment?.total??quote?.total;
  const amount=payment?.amount??quote?.amount;
  const isDeposit=total!==undefined&&amount!==undefined&&amount<total;

  return <div className="checkout-layout">
    <div className="checkout-fields">
      <h2>{payment?'Pembayaran QRIS':'Detail pesanan'}</h2>
      {payment?<>
        <p>Nomor pesanan <strong>{payment.id}</strong></p>
        {payment.sandbox&&<p className="small-text">Mode uji coba Midtrans.</p>}
        {pending&&payment.qrUrl&&<div className="payment-qr">
          <img src={payment.qrUrl} alt={`QRIS pembayaran ${money(payment.amount)}`} width={264} height={264} referrerPolicy="no-referrer"/>
          <p>Pindai QRIS untuk membayar <strong>{money(payment.amount)}</strong>.</p>
          <a className="text-link" href={payment.qrUrl} target="_blank" rel="noreferrer">Buka gambar QRIS</a>
        </div>}
        <p role="status">{pending?'Menunggu pembayaran.':payment.status==='settlement'?(isDeposit?'DP telah diterima.':'Pembayaran lunas telah diterima.'):payment.status==='review'?'Status pembayaran perlu ditinjau.':payment.status==='expire'?'QRIS sudah kedaluwarsa.':'Tagihan QRIS sudah ditutup.'}</p>
        {(pending||payment.status==='review')&&<button className="outline-link" type="button" disabled={checking} onClick={checkPayment}>{checking?'Memeriksa status…':'Cek status pembayaran'}</button>}
        {closingStatus&&<button className="outline-link" type="button" onClick={startOver}>Buat pesanan baru</button>}
      </>:<form className="checkout-fields" id="qris-order-form" onSubmit={submit}>
        <div className="form-grid">
          <label className="field">Nama<input name="name" autoComplete="name" maxLength={100} required/></label>
          <label className="field">Nomor WhatsApp<input name="phone" type="tel" autoComplete="tel" maxLength={25} required/></label>
        </div>
        <label className="field">Tenggat<input type="date" name="deadline" min={jakartaDate()} required value={deadline} onChange={event=>setDeadline(event.target.value)}/></label>
        <label className="field">Rincian kebutuhan<textarea name="brief" rows={5} maxLength={3000} required/></label>
        <p className="small-text">Tarif kilat berlaku untuk tenggat kurang dari 7 hari.</p>
      </form>}
      {error&&<p role="alert">{error}</p>}
    </div>
    <aside className="summary">
      <h2>Rincian jasa</h2>{orderLines}
      {total!==undefined&&amount!==undefined?<dl className="summary-list" aria-live="polite">
        {!payment&&quote&&<div><dt>Tarif</dt><dd>{quote.rate==='express'?'Kilat':'Reguler'}</dd></div>}
        <div><dt>Total</dt><dd>{money(total)}</dd></div>
        <div><dt>{isDeposit?'DP 50%':'Bayar lunas'}</dt><dd>{money(amount)}</dd></div>
        {isDeposit&&<div><dt>Sisa pembayaran</dt><dd>{money(total-amount)}</dd></div>}
      </dl>:<p role="status">Pilih tenggat untuk menghitung total pesanan.</p>}
      {!payment&&(availability?.enabled?<>
        {availability.sandbox&&<p className="small-text">Tagihan akan dibuat di sandbox Midtrans.</p>}
        <button className="solid-link" type="submit" form="qris-order-form" disabled={!quote||loading}>{loading?'Membuat QRIS…':'Buat QRIS pembayaran'}</button>
      </>:<p>{availability?'QRIS menunggu konfigurasi Midtrans.':error?'Akses QRIS belum tersedia.':'Memeriksa akses QRIS…'}</p>)}
      <Link href="/cart" className="text-link">Kembali ke rencana</Link>
    </aside>
  </div>;
}
