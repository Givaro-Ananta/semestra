'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {adminWhatsAppUrl,money} from '../lib/content';
import {itemLabel,rateLabel,type Rate} from '../lib/checkout';
import {beforeWork,api,customerStep,customerSteps,formatDate,formatSize,formatTime,kindLabel,methodLabel,orderInfo,payState,payText,sentence,statusLabel,statusText,type InvoiceView,type OrderView,type PayMethod} from '../lib/order-view';
import {FilePicker} from './file-picker';
import {CancelForm,CancelNotice} from './order-cancel';
import {DraftPanel} from './order-draft';
import {forgetOrder,PageHead,rememberOrder,savedOrders} from './shared';

const readKey=()=>/^#([a-f0-9]{32})$/.exec(window.location.hash)?.[1]??'';
export const documentLink=(key:string,number:string)=>`/dokumen/#${key}:${number}`;

export function OrderStatusPage(){
 const turn=useRef(0);
 const [key,setKey]=useState<string|null>(null),[order,setOrder]=useState<OrderView|null>(null),[error,setError]=useState('');
 useEffect(()=>{
  const read=()=>{turn.current++;setOrder(null);setError('');setKey(readKey())};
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
  api<OrderView>('orders/',{key,signal:controller.signal}).then(view=>{setOrder(view);rememberOrder({code:view.code,key})}).catch(cause=>{if(controller.signal.aborted)return;if(cause.status===404)forgetOrder(key);setError(cause.message)});
  return ()=>controller.abort();
 },[key]);
 // Status dari admin muncul sendiri selama pesanan belum ditutup
 const active=Boolean(order&&!order.closedAt),waiting=order?.invoices.some(invoice=>invoice.status==='open'&&invoice.payment?.status==='pending');
 useEffect(()=>{
  if(!key||!active)return;
  const timer=window.setInterval(()=>{if(!document.hidden){const at=turn.current;api<OrderView>('orders/',{key}).then(view=>{if(at===turn.current)setOrder(view)}).catch(()=>{})}},waiting?10_000:20_000);
  return ()=>window.clearInterval(timer);
 },[key,active,waiting]);

 // Jawaban lama yang datang setelah pelanggan mengirim sesuatu diabaikan
 const update=(view:OrderView)=>{turn.current++;setOrder(view)};
 if(key&&order)return <OrderDetail order={order} orderKey={key} update={update}/>;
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
 const closed=['selesai','dibagi','batal'].includes(order.status),collecting=!asking&&!order.materialsSent&&beforeWork.includes(order.status);
 return <main className="page-wrap">
  <PageHead title={order.code} parent={['Cari pesanan lain','/pesanan']} description={orderInfo(order)}/>
  {step>=0&&<ol className="progress" aria-label="Tahap pesanan">{customerSteps.map((name,index)=><li key={name} data-state={index<step?'done':index===step?'now':'next'} aria-current={index===step?'step':undefined}>{name}</li>)}</ol>}
  <CancelNotice order={order} orderKey={orderKey} update={update}/>
  {!asking&&<DraftPanel order={order} orderKey={orderKey} update={update}/>}
  {(order.status==='lunas'||order.status==='selesai'||order.status==='dibagi')&&<Finished order={order} orderKey={orderKey}/>}
  {open.map(invoice=><Payment key={invoice.number} invoice={invoice} order={order} orderKey={orderKey} update={update}/>)}
  {collecting&&<SendMaterials order={order} orderKey={orderKey} update={update}/>}
  {(order.status==='selesai'||order.status==='dibagi')&&<ReviewForm order={order} orderKey={orderKey} update={update}/>}
  <div className="price-layout">
   <div className="stack">
    <section className="block"><h2>Rincian pesanan</h2><dl className="details">
     <div><dt>Status</dt><dd>{order.status==='dibagi'?statusLabel.selesai:statusText(order.status,payState(order))}</dd></div>
     <div><dt>Pembayaran</dt><dd>{payText(order.status,payState(order))}</dd></div>
     <div><dt>Jasa</dt><dd>{order.items.map(item=><span key={item.id+item.offer}>{itemLabel(item)}</span>)}</dd></div>
     <div><dt>Tenggat</dt><dd>{formatDate(order.deadline)}{order.rate&&<span>Paket {rateLabel[order.rate as Rate]}</span>}</dd></div>
     <div><dt>Revisi</dt><dd>{order.revisions<=2?`${order.revisions} dari 2 revisi gratis terpakai`:`${order.revisions} kali, ${order.revisions-2} berbayar`}</dd></div>
     <div><dt>Kebutuhan</dt><dd className="preserve-lines">{order.brief}</dd></div>
    </dl></section>
    {!collecting&&<MaterialList order={order} closed={closed}/>}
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
 const done=order.closedAt!==null,owing=Boolean(order.balance),receipts=order.invoices.filter(invoice=>invoice.receipt);
 return <section className="done-panel" aria-label="Status akhir pesanan">
  <h2>{done?'Lunas dan tuntas':owing?'Pelunasan sudah diterima':'Pembayaran lunas'}</h2>
  <ul>
   <li data-done="true"><strong>{owing?'Pelunasan diterima':'Pembayaran lunas'}</strong><span>{order.paidAt?`${money(order.paid)} diterima, terakhir ${formatTime(order.paidAt)}`:`${money(order.paid)} diterima`}</span></li>
   <li data-done={done}><strong>{done?'Pesanan dinyatakan tuntas':'Penyerahan file hasil'}</strong><span>{done?`Oleh tim Semestra Studio, ${formatTime(order.closedAt!)}`:owing?'Dibuka setelah biaya tambahan di bawah ini dibayar.':'Tim sedang menyiapkan file. Tombol unduhnya muncul di sini.'}</span></li>
  </ul>
  {order.result&&<><p>File hasilmu sudah bisa dibuka.{order.deleteAt?` Unduh dan simpan sebelum ${formatDate(order.deleteAt)}.`:' Unduh dan simpan salinannya.'}</p><a className="solid-link" href={order.result} target="_blank" rel="noreferrer">Buka file hasil</a></>}
  {done&&!order.result&&<p>File hasilnya dikirim lewat WhatsApp. <a className="text-link" href={adminWhatsAppUrl+'?text='+encodeURIComponent(`Halo Admin Semestra Studio, saya mau menanyakan file hasil pesanan ${order.code}.`)} target="_blank" rel="noreferrer">Belum menerimanya? Tanya admin</a>.</p>}
  {receipts.length>0&&<div className="actions">{receipts.map(invoice=><a className="outline-link" key={invoice.number} href={documentLink(orderKey,invoice.receipt!.number)}>Nota {kindLabel[invoice.kind]}</a>)}</div>}
 </section>
}

// Bahan dikirim satu kali. Selama belum dikirim, file masih bisa diganti atau dihapus
function SendMaterials({order,orderKey,update}:Shared){
 const [files,setFiles]=useState<File[]>([]),[none,setNone]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false),[busy,setBusy]=useState(false),waiting=order.files.filter(file=>file.kind==='bahan');
 async function send(work:()=>Promise<void>){
  setBusy(true);setFailed(false);setMessage('');
  try{await work()}catch(cause){setFailed(true);setMessage((cause as Error).message)}
  setBusy(false);
 }
 function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const link=String(new FormData(event.currentTarget).get('link')??'').trim();
  void send(async()=>{
   if(!none){
    if(!files.length&&!waiting.length&&!link)throw new Error('Pilih filenya dulu. Bila terlalu besar, tempel tautan Google Drive.');
    if(files.length+waiting.length>6||files.reduce((sum,file)=>sum+file.size,0)+waiting.reduce((sum,file)=>sum+file.size,0)>25_000_000)throw new Error('Maksimal 6 file dengan total 25 MB. Simpan semuanya di Google Drive, lalu tempel tautannya.');
    for(const file of files){
     setMessage(`Mengunggah ${file.name}…`);
     update(await api<OrderView>('orders/files/',{key:orderKey,file:{kind:'bahan',blob:file}}));
     setFiles(current=>current.filter(entry=>entry!==file));
    }
   }
   update(await api<OrderView>('orders/materials/',{key:orderKey,body:none?{none:true}:{link}}));
  });
 }
 return <section className="pay-panel stack" aria-label="Bahan pesanan">
  <h2>Kirim bahan pesananmu</h2>
  <p>Kumpulkan dulu semuanya, karena bahan hanya bisa dikirim satu kali. File baru terkirim setelah tombol Kirim bahan ditekan.</p>
  <form className="stack" onSubmit={submit}>
   {!none&&<div className="form-grid">
    <div className="stack">
     {waiting.length>0&&<ul className="files">{waiting.map(file=><li key={file.id}><strong>{file.name}</strong><button className="text-button" type="button" disabled={busy} aria-label={'Hapus '+file.name} onClick={()=>void send(async()=>update(await api<OrderView>('orders/files/?id='+file.id,{key:orderKey,method:'DELETE'})))}>Hapus</button></li>)}</ul>}
     <FilePicker name="files" label="File bahan" hint="PDF, gambar, Word, Excel, PowerPoint, CSV, TXT, atau ZIP. Maksimal 6 file, masing-masing 10 MB, total 25 MB." accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.pptx,.csv,.txt,.zip" files={files} change={next=>{setFiles(next);setMessage('')}} max={6-waiting.length} disabled={busy}/>
    </div>
    <label className="field">Tautan Google Drive (opsional)<input name="link" type="url" maxLength={500} disabled={busy} onKeyDown={event=>{if(event.key==='Enter')event.preventDefault()}} placeholder="https://drive.google.com/..."/><span className="small-text">Isi hanya bila filenya terlalu besar untuk diunggah. Pastikan tautannya bisa dibuka siapa saja.</span></label>
   </div>}
   {!waiting.length&&!files.length&&<label className="check"><input type="checkbox" checked={none} disabled={busy} onChange={event=>{setNone(event.target.checked);setMessage('')}}/>Pesanan ini tidak memerlukan bahan.</label>}
   {message&&<p role={failed?'alert':'status'}>{message}</p>}
   <div className="actions"><button className="solid-link" disabled={busy}>{busy?'Mengirim…':none?'Kirim tanpa bahan':'Kirim bahan'}</button></div>
  </form>
 </section>
}

function MaterialList({order,closed}:{order:OrderView;closed:boolean}){
 const files=order.files.filter(file=>file.kind==='bahan'&&!file.revision),any=files.length>0||Boolean(order.materials);
 return <section className="block stack"><h2>Bahan</h2>
  {any?<ul className="files">{order.materials&&<li><strong>{order.materials}</strong><span>Tautan bahan</span></li>}{files.map(file=><li key={file.id}><strong>{file.name}</strong><span>{formatSize(file.size)}, {formatTime(file.createdAt)}</span></li>)}</ul>:<p>{order.materialsSent?'Pesanan ini tidak memerlukan bahan.':'Belum ada bahan yang dikirim lewat website.'}</p>}
  {!closed&&<p>Ada yang ketinggalan? <a className="text-link" href={adminWhatsAppUrl+'?text='+encodeURIComponent(`Halo Admin Semestra Studio, saya mau mengirim bahan susulan untuk pesanan ${order.code}.`)} target="_blank" rel="noreferrer">Kirim lewat WhatsApp</a>.</p>}
 </section>
}

function Payment({invoice,order,orderKey,update}:Shared&{invoice:InvoiceView}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[method,setMethod]=useState<PayMethod|null>(invoice.method);
 // Pilihan disimpan supaya admin tahu cara bayar yang dipakai
 function choose(next:PayMethod){
  setMethod(next);
  void request(api('orders/method/',{key:orderKey,body:{invoice:invoice.number,method:next}}));
 }
 const {payment}=invoice,qr=payment?.status==='pending'?payment.qrUrl:null;
 async function request(work:Promise<OrderView>){
  setBusy(true);setError('');
  try{update(await work)}catch(cause){setError((cause as Error).message)}
  setBusy(false);
 }
 return <section className="pay-panel" aria-label={'Tagihan '+kindLabel[invoice.kind]}>
  <div className="stack">
   <h2>{kindLabel[invoice.kind]} {money(invoice.amount)}</h2>
   <p>Invoice {invoice.number}<br/>{invoice.dueAt<Date.now()?`Batas bayarnya ${formatDate(invoice.dueAt)} sudah lewat. Hubungi admin dulu sebelum membayar.`:`Bayar sebelum ${formatDate(invoice.dueAt)}`}</p>
   {order.gateway.sandbox&&<p className="trial-note">Mode uji coba. Jangan membayar dengan uang asli.</p>}
   {payment?.status==='review'?<p>Pembayaran sedang ditinjau admin. Jangan membayar lagi.</p>:!order.gateway.enabled?<Transfer invoice={invoice} order={order} method={method} choose={choose}/>:
    qr?<><p role="status">Pindai QR untuk membayar. Halaman ini diperbarui sendiri setelah pembayaran masuk.</p><div className="actions"><a className="outline-link" href={qr} target="_blank" rel="noreferrer">Buka gambar QRIS</a><button className="outline-link" type="button" disabled={busy} onClick={()=>request(api('orders/',{key:orderKey}))}>{busy?'Memeriksa…':'Cek pembayaran'}</button></div></>:
    <>{payment&&['expire','cancel','deny'].includes(payment.status)&&<p>QRIS sebelumnya sudah tidak berlaku.</p>}<button className="solid-link" type="button" disabled={busy} onClick={()=>request(api('payments/',{key:orderKey,body:{invoice:invoice.number}}))}>{busy?'Membuat QRIS…':'Buat QRIS pembayaran'}</button></>}
   {!order.gateway.enabled&&method&&<SendProof invoice={invoice} method={method} orderKey={orderKey} update={update}/>}
   {error&&<p role="alert">{error}</p>}
  </div>
  {qr&&<img src={qr} alt={'QRIS pembayaran '+money(invoice.amount)} width={264} height={264} referrerPolicy="no-referrer"/>}
 </section>
}

// Pembayaran lewat QR tetap: pelanggan mengirim bukti, admin mencocokkannya dengan mutasi
function Transfer({invoice,order,method,choose}:{invoice:InvoiceView;order:OrderView;method:PayMethod|null;choose:(method:PayMethod)=>void}){
 const {proof}=invoice,{qr,qrName,gopay}=order.gateway,ready=method==='qr'?qr:gopay,[copied,setCopied]=useState('');
 const chat=adminWhatsAppUrl+'?text='+encodeURIComponent(`Halo Admin Semestra Studio, saya ingin membayar ${kindLabel[invoice.kind]} ${money(invoice.amount)} untuk pesanan ${order.code} (invoice ${invoice.number}) lewat ${method?methodLabel[method]:'QR atau GoPay'}.`);
 async function copy(value:string,label:string){
  try{await navigator.clipboard.writeText(value);setCopied(label+' disalin.')}catch{setCopied('Belum bisa disalin. Tekan lama angkanya.')}
 }
 if(proof&&!proof.rejected)return <p role="status"><strong>Bukti {method?`${methodLabel[method]} `:''}diterima {formatTime(proof.at)}.</strong> Admin sedang mencocokkannya dengan mutasi, paling lambat 1x24 jam. Nota muncul di halaman ini setelah pembayaran cocok.</p>;
 return <>
  {proof&&<p role="alert">Bukti sebelumnya belum cocok: {sentence(proof.rejected??'')} Unggah bukti yang benar.</p>}
  <h3>{method?'Cara bayar pilihanmu':'Pilih cara bayar'}</h3>
  <div className="pay-methods" role="group" aria-label="Cara bayar">{([['qr','Pindai dari aplikasi bank atau dompet digital apa saja.'],['gopay','Kirim langsung ke nomor GoPay kami.']] as const).map(([id,hint])=><button key={id} type="button" aria-pressed={method===id} onClick={()=>{if(method!==id)choose(id);setCopied('')}}><strong>{methodLabel[id]}</strong><span>{hint}</span></button>)}</div>
  {method&&<>
  {method==='gopay'&&gopay&&<dl className="gopay"><div><dt>Nomor GoPay</dt><dd>{gopay.number}</dd><button className="text-button" type="button" onClick={()=>copy(gopay.number.replace(/-/g,''),'Nomor')}>Salin nomor</button></div>{gopay.name&&<div><dt>Atas nama</dt><dd>{gopay.name}</dd></div>}<div><dt>Nominal</dt><dd>{money(invoice.amount)}</dd><button className="text-button" type="button" onClick={()=>copy(String(invoice.amount),'Nominal')}>Salin nominal</button></div><p className="small-text" role="status">{copied}</p></dl>}
  <div className="pay-way">{method==='qr'&&qr&&<div className="static-qr"><img src={qr} alt={qr.includes('uji-coba')?'QR uji coba, tidak bisa dibayar':'QRIS resmi Semestra Studio'+(qrName?', atas nama '+qrName:'')}/><a className="text-link" href={qr} download>Simpan gambar QR</a></div>}
  <ol className="pay-steps">
   {!ready?<li>Minta {method==='qr'?'QR':'nomor GoPay'} resmi kepada admin lewat WhatsApp, lalu bayar tepat <strong>{money(invoice.amount)}</strong>.</li>:method==='qr'?<>
    <li>Pindai QR dengan aplikasi bank atau dompet digital. Dari HP yang sama, simpan gambarnya lalu pilih dari galeri.</li>
    {qrName&&<li>Pastikan nama yang muncul <strong>{qrName}</strong>.</li>}
    <li>Isi nominal tepat <strong>{money(invoice.amount)}</strong>.</li></>:<>
    <li>Buka GoPay, pilih Transfer, lalu masukkan nomor di atas.</li>
    <li>{gopay?.name?'Pastikan nama penerima sama':'Periksa kembali nomornya'}, lalu kirim tepat <strong>{money(invoice.amount)}</strong>.</li></>}
   <li>Pilih bukti pembayaran di bawah ini, periksa, lalu tekan Kirim bukti bayar.</li>
  </ol></div>
  <a className={ready?'text-link':'solid-link'} href={chat} target="_blank" rel="noreferrer">{ready?'Ada kendala? Bayar lewat WhatsApp admin':'Bayar lewat WhatsApp admin'}</a>
  </>}
 </>
}

// Bukti bayar: pilih, periksa pratinjaunya, baru kirim
function SendProof({invoice,method,orderKey,update}:{invoice:InvoiceView;method:PayMethod;orderKey:string;update:(order:OrderView)=>void}){
 const [files,setFiles]=useState<File[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),checking=Boolean(invoice.proof&&!invoice.proof.rejected);
 async function submit(event:FormEvent){
  event.preventDefault();
  setBusy(true);setError('');
  try{
   update(await api<OrderView>('orders/files/',{key:orderKey,file:{kind:'bukti',blob:files[0],invoice:invoice.number,method}}));
   setFiles([]);
  }catch(cause){setError((cause as Error).message)}
  setBusy(false);
 }
 const form=<form className="stack proof" onSubmit={submit}>
  <FilePicker name="bukti" label={checking?'Bukti pengganti':'Bukti bayar'} hint="Gambar atau PDF, maksimal 10 MB. Pastikan nominal, waktu, dan nama penerimanya terbaca." accept=".png,.jpg,.jpeg,.webp,.pdf" files={files} change={next=>{setFiles(next);setError('')}} disabled={busy}/>
  {error&&<p role="alert">{error}</p>}
  {files.length>0&&<div className="actions"><button className="solid-link" disabled={busy}>{busy?'Mengirim…':'Kirim bukti bayar'}</button></div>}
 </form>;
 return checking?<details key={invoice.proof!.at}><summary>Salah mengirim bukti?</summary>{form}</details>:form;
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
 return files.length?<ul className="files">{files.map(file=><li key={file.id}>{href?<a href={href(file.id)}>{file.name}</a>:<strong>{file.name}</strong>}<span>{file.kind==='bukti'?'Bukti bayar, ':file.revision?'Lampiran revisi, ':''}{formatSize(file.size)}, {formatTime(file.createdAt)}</span></li>)}</ul>:<p className="small-text">Belum ada file.</p>
}
export const History=({events}:{events:OrderView['events']})=><ul className="history">{events.map((event,index)=><li key={index}><p>{event.text}</p><span>{event.actor}, {formatTime(event.at)}</span></li>)}</ul>;
