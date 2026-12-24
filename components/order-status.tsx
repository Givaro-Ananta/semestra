'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {adminWhatsAppUrl,money} from '../lib/content';
import {itemLabel} from '../lib/checkout';
import {api,customerStep,customerSteps,formatDate,formatSize,formatTime,kindLabel,methodLabel,payLabel,payState,statusInfo,statusLabel,type InvoiceView,type OrderView,type PayMethod} from '../lib/order-view';
import {CancelForm,CancelNotice} from './order-cancel';
import {PageHead,rememberOrder,savedOrders} from './shared';

const readKey=()=>/^#([a-f0-9]{32})$/.exec(window.location.hash)?.[1]??'';
export const documentLink=(key:string,number:string)=>`/dokumen/#${key}:${number}`;

export function OrderStatusPage(){
 const [key,setKey]=useState<string|null>(null),[order,setOrder]=useState<OrderView|null>(null),[error,setError]=useState('');
 useEffect(()=>{
  const read=()=>{setOrder(null);setError('');setKey(readKey())};
  read();
  // Tautan ke halaman ini sendiri tidak memicu hashchange, jadi pencarian dibuka manual
  const back=(event:MouseEvent)=>{
   const link=(event.target as Element).closest?.('a[href^="/pesanan"]');
   if(!link||event.ctrlKey||event.metaKey||event.shiftKey||!readKey())return;
   event.preventDefault();
   window.location.hash='';
   window.scrollTo(0,0);
  };
  window.addEventListener('hashchange',read);
  document.addEventListener('click',back,true);
  return ()=>{window.removeEventListener('hashchange',read);document.removeEventListener('click',back,true)};
 },[]);
 useEffect(()=>{
  if(!key)return;
  const controller=new AbortController();
  api<OrderView>('orders/',{key,signal:controller.signal}).then(view=>{setOrder(view);rememberOrder({code:view.code,key})}).catch(cause=>{if(!controller.signal.aborted)setError(cause.message)});
  return ()=>controller.abort();
 },[key]);
 // Status dari admin muncul sendiri selama pesanan belum ditutup
 const active=Boolean(order&&!order.closedAt),waiting=order?.invoices.some(invoice=>invoice.status==='open'&&invoice.payment?.status==='pending');
 useEffect(()=>{
  if(!key||!active)return;
  const timer=window.setInterval(()=>{if(!document.hidden)api<OrderView>('orders/',{key}).then(setOrder).catch(()=>{})},waiting?10_000:20_000);
  return ()=>window.clearInterval(timer);
 },[key,active,waiting]);

 if(key&&order)return <OrderDetail order={order} orderKey={key} update={setOrder}/>;
 return <main className="page-wrap"><PageHead title="Cek pesanan" description="Masukkan kode pesanan untuk melihat status, membayar tagihan, mengunggah bahan, serta mengunduh invoice dan nota."/>
  {error&&<p role="alert">{error}</p>}
  {key&&!error?<p role="status">Memuat pesanan…</p>:<Lookup/>}
 </main>
}

function Lookup(){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[saved,setSaved]=useState<ReturnType<typeof savedOrders>>([]);
 useEffect(()=>setSaved(savedOrders()),[]);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const fields=new FormData(event.currentTarget);
  setBusy(true);setError('');
  try{window.location.hash=(await api<{key:string}>('orders/lookup/',{body:{code:fields.get('code'),digits:fields.get('digits')}})).key}
  catch(cause){setError((cause as Error).message)}
  setBusy(false);
 }
 return <>
  <form className="lookup" onSubmit={submit}>
   <label className="field">Kode pesanan<input name="code" placeholder="SM-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" maxLength={20} required/></label>
   <label className="field">4 angka terakhir nomor WhatsApp<input name="digits" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" required/></label>
   <button className="solid-link" disabled={busy}>{busy?'Mencari…':'Lihat pesanan'}</button>
  </form>
  {error&&<p role="alert">{error}</p>}
  {saved.length>0&&<section className="block"><h2>Pesanan dari perangkat ini</h2><div className="actions">{saved.map(entry=><a className="outline-link" key={entry.code} href={'#'+entry.key}>{entry.code}</a>)}</div></section>}
  <p className="page-note">Kode tidak ketemu? <a href={adminWhatsAppUrl}>Tanya admin lewat WhatsApp</a>.</p>
 </>
}

type Shared={order:OrderView;orderKey:string;update:(order:OrderView)=>void};
function OrderDetail({order,orderKey,update}:Shared){
 const step=customerStep[order.status],asking=order.cancel.last?.status==='menunggu',open=asking?[]:order.invoices.filter(invoice=>invoice.status==='open');
 const documents=order.invoices.filter(invoice=>invoice.status!=='void');
 const closed=['selesai','dibagi','batal'].includes(order.status);
 return <main className="page-wrap">
  <PageHead title={order.code} parent={['Cari pesanan lain','/pesanan']} description={statusInfo[order.status]}/>
  {step>=0&&<ol className="progress" aria-label="Tahap pesanan">{customerSteps.map((name,index)=><li key={name} data-state={index<step?'done':index===step?'now':'next'} aria-current={index===step?'step':undefined}>{name}</li>)}</ol>}
  <CancelNotice order={order} orderKey={orderKey} update={update}/>
  {(order.status==='lunas'||order.status==='selesai'||order.status==='dibagi')&&<Finished order={order} orderKey={orderKey}/>}
  {open.map(invoice=><Payment key={invoice.number} invoice={invoice} order={order} orderKey={orderKey} update={update}/>)}
  {(order.status==='selesai'||order.status==='dibagi')&&<ReviewForm order={order} orderKey={orderKey} update={update}/>}
  <div className="price-layout">
   <div className="stack">
    <section className="block"><h2>Rincian pesanan</h2><dl className="details">
     <div><dt>Status</dt><dd>{order.status==='dibagi'?statusLabel.selesai:statusLabel[order.status]}</dd></div>
     <div><dt>Pembayaran</dt><dd>{payLabel[payState(order)]}</dd></div>
     <div><dt>Jasa</dt><dd>{order.items.map(item=><span key={item.id+item.offer}>{itemLabel(item)}</span>)}</dd></div>
     <div><dt>Tenggat</dt><dd>{formatDate(order.deadline)}</dd></div>
     <div><dt>Revisi</dt><dd>{order.revisions<=2?`${order.revisions} dari 2 revisi gratis terpakai`:`${order.revisions} kali, ${order.revisions-2} berbayar`}</dd></div>
     <div><dt>Kebutuhan</dt><dd className="preserve-lines">{order.brief}</dd></div>
    </dl></section>
    <section className="block"><h2>Bahan</h2>
     <FileList files={order.files}/>
     {!closed&&<Upload kind="bahan" label="Unggah bahan" orderKey={orderKey} update={update}/>}
    </section>
    <section className="block"><h2>Riwayat</h2><History events={order.events}/></section>
    <CancelForm order={order} orderKey={orderKey} update={update}/>
   </div>
   <aside className="summary">
    <h2>Pembayaran</h2>
    {order.total===null?<p>Harga menunggu pengecekan admin.</p>:<dl className="summary-list">
     <div><dt>{order.status==='terdaftar'?'Harga katalog':'Harga disepakati'}</dt><dd>{money(order.total)}</dd></div>
     {order.extras.map((extra,index)=><div key={index}><dt>{extra.label}</dt><dd>{money(extra.amount)}</dd></div>)}
     {order.invoices.filter(invoice=>invoice.kind==='tambahan'&&invoice.status!=='void').map(invoice=><div key={invoice.number}><dt>{invoice.data.items[0]}</dt><dd>{money(invoice.amount)}</dd></div>)}
     <div><dt>Sudah dibayar</dt><dd>{money(order.paid)}</dd></div>
     {!closed&&<div><dt>Sisa</dt><dd>{money(order.balance!)}</dd></div>}
    </dl>}
    {documents.length>0&&<ul className="documents">{documents.map(invoice=><li key={invoice.number}><span>{kindLabel[invoice.kind]}</span><a href={documentLink(orderKey,invoice.number)}>Invoice {invoice.number}</a>{invoice.receipt&&<a href={documentLink(orderKey,invoice.receipt.number)}>Nota {invoice.receipt.number}</a>}</li>)}</ul>}
    <a className="outline-link" href={adminWhatsAppUrl+'?text='+encodeURIComponent('Halo Admin Semestra Studio, saya mau bertanya soal pesanan '+order.code+'.')}>Tanya admin</a>
    {order.deleteAt&&<p>Data dan nota di halaman ini dihapus pada {formatDate(order.deleteAt)}. Unduh nota sebelum tanggal itu.</p>}
   </aside>
  </div>
 </main>
}

// Tanda bahwa pesanan sudah lunas, lalu tuntas dari pihak studio
function Finished({order,orderKey}:{order:OrderView;orderKey:string}){
 const done=order.closedAt!==null,receipts=order.invoices.filter(invoice=>invoice.receipt);
 return <section className="done-panel" aria-label="Status akhir pesanan">
  <h2>{done?'Lunas dan tuntas':'Pembayaran lunas'}</h2>
  <ul>
   <li data-done="true"><strong>Pembayaran lunas</strong><span>{order.paidAt?`${money(order.paid)} diterima, terakhir ${formatTime(order.paidAt)}`:`${money(order.paid)} diterima`}</span></li>
   <li data-done={done}><strong>{done?'Pesanan dinyatakan tuntas':'Penyerahan file final'}</strong><span>{done?`Oleh tim Semestra Studio, ${formatTime(order.closedAt!)}`:'Admin sedang menyiapkan file final untuk dikirim lewat WhatsApp.'}</span></li>
  </ul>
  {receipts.length>0&&<div className="actions">{receipts.map(invoice=><a className="outline-link" key={invoice.number} href={documentLink(orderKey,invoice.receipt!.number)}>Nota {kindLabel[invoice.kind]}</a>)}</div>}
 </section>
}

function Payment({invoice,order,orderKey,update}:Shared&{invoice:InvoiceView}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[method,setMethod]=useState<PayMethod>('qr');
 const {payment}=invoice,qr=payment?.status==='pending'?payment.qrUrl:null;
 async function request(work:Promise<OrderView>){
  setBusy(true);setError('');
  try{update(await work)}catch(cause){setError((cause as Error).message)}
  setBusy(false);
 }
 return <section className="pay-panel" aria-label={'Tagihan '+kindLabel[invoice.kind]}>
  <div className="stack">
   <h2>{kindLabel[invoice.kind]} {money(invoice.amount)}</h2>
   <p>Invoice {invoice.number}<br/>Bayar sebelum {formatDate(invoice.dueAt)}</p>
   {order.gateway.sandbox&&<p className="trial-note">Mode uji coba. Jangan membayar dengan uang asli.</p>}
   {payment?.status==='review'?<p>Pembayaran sedang ditinjau admin. Jangan membayar lagi.</p>:!order.gateway.enabled?<Transfer invoice={invoice} order={order} method={method} choose={setMethod}/>:
    qr?<><p role="status">Pindai QR untuk membayar. Halaman ini diperbarui sendiri setelah pembayaran masuk.</p><div className="actions"><a className="outline-link" href={qr} target="_blank" rel="noreferrer">Buka gambar QRIS</a><button className="outline-link" type="button" disabled={busy} onClick={()=>request(api('orders/',{key:orderKey}))}>{busy?'Memeriksa…':'Cek pembayaran'}</button></div></>:
    <>{payment&&['expire','cancel','deny'].includes(payment.status)&&<p>QRIS sebelumnya sudah tidak berlaku.</p>}<button className="solid-link" type="button" disabled={busy} onClick={()=>request(api('payments/',{key:orderKey,body:{invoice:invoice.number}}))}>{busy?'Membuat QRIS…':'Buat QRIS pembayaran'}</button></>}
   {!order.gateway.enabled&&<Upload kind="bukti" label={invoice.proof?'Unggah bukti lain':'Unggah bukti bayar'} invoice={invoice.number} method={method} orderKey={orderKey} update={update}/>}
   {error&&<p role="alert">{error}</p>}
  </div>
  {qr&&<img src={qr} alt={'QRIS pembayaran '+money(invoice.amount)} width={264} height={264} referrerPolicy="no-referrer"/>}
 </section>
}

// Pembayaran lewat QR tetap: pelanggan mengirim bukti, admin mencocokkannya dengan mutasi
function Transfer({invoice,order,method,choose}:{invoice:InvoiceView;order:OrderView;method:PayMethod;choose:(method:PayMethod)=>void}){
 const {proof}=invoice,{qr,qrName,gopay}=order.gateway,ready=method==='qr'?qr:gopay,[copied,setCopied]=useState('');
 const chat=adminWhatsAppUrl+'?text='+encodeURIComponent(`Halo Admin Semestra Studio, saya ingin membayar ${kindLabel[invoice.kind]} ${money(invoice.amount)} untuk pesanan ${order.code} (invoice ${invoice.number}) lewat ${methodLabel[method]}.`);
 async function copy(value:string,label:string){
  try{await navigator.clipboard.writeText(value);setCopied(label+' disalin.')}catch{setCopied('Belum bisa disalin. Tekan lama angkanya.')}
 }
 if(proof&&!proof.rejected)return <p role="status"><strong>Bukti diterima {formatTime(proof.at)}.</strong> Admin sedang mencocokkannya dengan mutasi, paling lambat 1x24 jam. Nota muncul di halaman ini setelah pembayaran cocok.</p>;
 return <>
  {proof&&<p role="alert">Bukti sebelumnya belum cocok: {proof.rejected} Unggah bukti yang benar.</p>}
  <div className="tabs pay-methods" role="group" aria-label="Metode pembayaran">{(['qr','gopay'] as const).map(id=><button key={id} type="button" aria-pressed={method===id} onClick={()=>{choose(id);setCopied('')}}>{methodLabel[id]}</button>)}</div>
  {method==='gopay'&&gopay&&<dl className="gopay"><div><dt>Nomor GoPay</dt><dd>{gopay.number}</dd><button className="text-button" type="button" onClick={()=>copy(gopay.number.replace(/-/g,''),'Nomor')}>Salin nomor</button></div>{gopay.name&&<div><dt>Atas nama</dt><dd>{gopay.name}</dd></div>}<div><dt>Nominal</dt><dd>{money(invoice.amount)}</dd><button className="text-button" type="button" onClick={()=>copy(String(invoice.amount),'Nominal')}>Salin nominal</button></div><p className="small-text" role="status">{copied}</p></dl>}
  <div className="pay-way">{method==='qr'&&qr&&<div className="static-qr"><img src={qr} alt={qr.includes('uji-coba')?'QR uji coba, tidak bisa dibayar':'QRIS resmi Semestra Studio'+(qrName?', atas nama '+qrName:'')}/><a className="text-link" href={qr} download>Simpan gambar QR</a></div>}
  <ol className="pay-steps">
   {!ready?<li>Minta {method==='qr'?'QR':'nomor GoPay'} resmi kepada admin lewat WhatsApp, lalu bayar tepat <strong>{money(invoice.amount)}</strong>.</li>:method==='qr'?<>
    <li>Pindai QR dengan aplikasi bank atau dompet digital. Dari HP yang sama, simpan gambarnya lalu pilih dari galeri.</li>
    {qrName&&<li>Pastikan nama yang muncul <strong>{qrName}</strong>.</li>}
    <li>Isi nominal tepat <strong>{money(invoice.amount)}</strong>.</li></>:<>
    <li>Buka GoPay, pilih Transfer, lalu masukkan nomor di atas.</li>
    <li>{gopay?.name?'Pastikan nama penerima sama':'Periksa kembali nomornya'}, lalu kirim tepat <strong>{money(invoice.amount)}</strong>.</li></>}
   <li>Unggah bukti pembayaran di bawah ini.</li>
  </ol></div>
  <a className={ready?'text-link':'solid-link'} href={chat} target="_blank" rel="noreferrer">{ready?'Ada kendala? Bayar lewat WhatsApp admin':'Bayar lewat WhatsApp admin'}</a>
 </>
}

function Upload({kind,label,invoice,method,orderKey,update}:{kind:'bahan'|'bukti';label:string;invoice?:string;method?:PayMethod;orderKey:string;update:(order:OrderView)=>void}){
 const [message,setMessage]=useState(''),[failed,setFailed]=useState(false),[busy,setBusy]=useState(false),input=useRef<HTMLInputElement>(null);
 async function send(files:File[]){
  setBusy(true);setFailed(false);
  let sent=0;
  try{
   for(const blob of files){
    setMessage(`Mengunggah ${blob.name}…`);
    if(blob.size>10_000_000)throw new Error(`${blob.name} lebih dari 10 MB. Kirim lewat tautan ke admin.`);
    update(await api<OrderView>('orders/files/',{key:orderKey,file:{kind,blob,invoice,method}}));
    sent++;
   }
   setMessage(sent+' file terkirim.');
  }catch(cause){setFailed(true);setMessage((sent?sent+' file terkirim. ':'')+(cause as Error).message)}
  setBusy(false);
  if(input.current)input.current.value='';
 }
 return <div className="upload">
  <label className="field">{label}<input ref={input} type="file" multiple={kind==='bahan'} disabled={busy} accept={kind==='bukti'?'.png,.jpg,.jpeg,.webp,.pdf':'.pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.pptx,.csv,.txt,.zip'} onChange={event=>void send([...event.target.files??[]])}/></label>
  <p className="small-text" role={failed?'alert':'status'}>{message||(kind==='bukti'?'Gambar atau PDF, maksimal 10 MB.':'PDF, gambar, Word, Excel, PowerPoint, CSV, TXT, atau ZIP, maksimal 10 MB per file.')}</p>
 </div>
}

function ReviewForm({order,orderKey,update}:Shared){
 const [rating,setRating]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 if(order.review)return <section className="block review-form"><h2>Ulasanmu</h2><Stars value={order.review.rating}/><p>{order.review.text}</p><p className="small-text">Terima kasih. Ulasan tampil di website setelah dibaca admin.</p></section>;
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const fields=new FormData(event.currentTarget);
  if(!rating){setError('Pilih nilai 1 sampai 5.');return}
  setBusy(true);setError('');
  try{update(await api<OrderView>('orders/review/',{key:orderKey,body:{rating,text:fields.get('text'),name:fields.get('name'),consent:fields.has('consent'),portfolio:fields.has('portfolio')}}))}
  catch(cause){setError((cause as Error).message)}
  setBusy(false);
 }
 return <section className="block review-form"><h2>Bagaimana hasilnya?</h2><form className="contact-form" onSubmit={submit}>
  <fieldset className="rating"><legend>Nilai</legend>{[1,2,3,4,5].map(value=><label key={value} data-on={value<=rating}><input type="radio" name="rating" value={value} checked={rating===value} onChange={()=>setRating(value)}/><span aria-hidden="true">★</span><span className="visually-hidden">{value} dari 5</span></label>)}</fieldset>
  <label className="field">Ulasan<textarea name="text" rows={4} minLength={10} maxLength={600} required/></label>
  <label className="field">Nama yang ditampilkan<input name="name" maxLength={60} placeholder="Boleh nama depan atau inisial" required/></label>
  <label className="check"><input type="checkbox" name="consent" required/>Ulasan dan nama ini boleh ditampilkan di website.</label>
  <label className="check"><input type="checkbox" name="portfolio"/>Hasil pesanan boleh dipakai sebagai portofolio Semestra Studio (opsional).</label>
  {error&&<p role="alert">{error}</p>}
  <button className="solid-link" disabled={busy}>{busy?'Mengirim…':'Kirim ulasan'}</button>
 </form></section>
}

export const Stars=({value}:{value:number})=><p className="stars" role="img" aria-label={value+' dari 5'}><span>{'★'.repeat(value)}</span>{'★'.repeat(5-value)}</p>;
export function FileList({files,href}:{files:OrderView['files'];href?:(id:string)=>string}){
 return files.length?<ul className="files">{files.map(file=><li key={file.id}>{href?<a href={href(file.id)}>{file.name}</a>:<strong>{file.name}</strong>}<span>{file.kind==='bukti'?'Bukti bayar, ':''}{formatSize(file.size)}, {formatTime(file.createdAt)}</span></li>)}</ul>:<p className="small-text">Belum ada file.</p>
}
export const History=({events}:{events:OrderView['events']})=><ul className="history">{events.map((event,index)=><li key={index}><p>{event.text}</p><span>{event.actor}, {formatTime(event.at)}</span></li>)}</ul>;
