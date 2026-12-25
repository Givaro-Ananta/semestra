'use client';
import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {money,services} from '../../lib/content';
import {daysUntil,itemLabel,itemPrice,jakartaDate,orderRate,quoteFixedOrder,rateLabel,type Rate} from '../../lib/checkout';
import {splitHonor,type HonorSplit} from '../../lib/honor';
import {adminSteps,api,customerStep,formatDate,formatTime,freeRevisions,kindLabel,methodLabel,payState,payText,statusLabel,statusText,whatsAppNumber,workStages,type AdminOrder,type AdminUser,type InvoiceView,type Member} from '../../lib/order-view';
import {documentLink,FileList,History} from '../order-status';

type Detail={order:AdminOrder;members:Member[]};
type Run=(body:object)=>Promise<boolean>;
const teamSize=3,working=['dikerjakan','revisi','cek-kualitas'],closed=['selesai','dibagi','batal'];
const number=(fields:FormData,name:string)=>Number(fields.get(name));

export function OrderEditor({code,user,expired}:{code:string;user:AdminUser;expired:(cause:unknown)=>string}){
 const [detail,setDetail]=useState<Detail|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[round,setRound]=useState(0),[copied,setCopied]=useState('');
 useEffect(()=>{api<Detail>('admin/orders/?code='+code).then(setDetail).catch(cause=>setError(expired(cause)))},[code,expired]);
 // Pilihan bayar, bahan, dan bukti dari pelanggan muncul tanpa memuat ulang halaman
 const acting=useRef(0);
 useEffect(()=>{
  const timer=window.setInterval(()=>{
   const turn=acting.current;
   if(!document.hidden)api<Detail>('admin/orders/?code='+code).then(next=>{if(turn===acting.current)setDetail(next)}).catch(()=>{});
  },15_000);
  return ()=>window.clearInterval(timer);
 },[code]);
 const run:Run=async body=>{
  if(busy)return false;
  acting.current++;
  setBusy(true);setError('');
  try{setDetail(await api<Detail>('admin/orders/',{body:{...body,code}}));setRound(value=>value+1);return true}
  catch(cause){setError(expired(cause));return false}
  finally{acting.current++;setBusy(false)}
 };
 if(!detail)return <><a className="back-link" href="#">Semua pesanan</a>{error?<p role="alert">{error}</p>:<p role="status">Memuat pesanan…</p>}</>;
 const {order,members}=detail,finance=user.role==='keuangan',open=order.invoices.filter(invoice=>invoice.status==='open'),isClosed=closed.includes(order.status),step=customerStep[order.status];
 const link=order.key?`${window.location.origin}/pesanan/#${order.key}`:'';
 const share=`Halo ${order.name}, ini halaman pesanan ${order.code} di Semestra Studio. Status sekarang: ${statusLabel[order.status]}. ${order.result?'File hasil dan nota bisa diunduh':'Rincian, tagihan, dan nota bisa dilihat'} di sini: ${link}`;
 const chat=`https://wa.me/${whatsAppNumber(order.phone)}?text=${encodeURIComponent(share)}`;
 async function copy(){
  try{await navigator.clipboard.writeText(link);setCopied('Tautan disalin.')}catch{setCopied('Tautan belum bisa disalin. Pakai tombol WhatsApp.')}
 }
 return <>
  <div className="page-head"><a className="back-link" href="#">Semua pesanan</a><h1>{order.name}</h1><p>{order.code}, {order.source==='web'?'dari website':'dicatat admin'}<br/>Status: {statusText(order.status,payState(order))}. Pembayaran: {payText(order.status,payState(order))}.</p></div>
  {step>=0&&<ol className="progress" aria-label="Tahap pesanan">{adminSteps.map((name,index)=><li key={name} data-state={index<step?'done':index===step?'now':'next'} aria-current={index===step?'step':undefined}>{name}</li>)}</ol>}
  {link&&<div className="actions share-row"><a className="outline-link" href={chat} target="_blank" rel="noreferrer">Kirim tautan ke pelanggan</a><button className="text-button" type="button" onClick={copy}>Salin tautan</button><span role="status">{copied}</span></div>}
  {error&&<p className="share-row" role="alert">{error}</p>}
  <div className="price-layout">
   {/* Kunci berubah setelah tiap tindakan supaya formulir kembali kosong */}
   <fieldset className="stack plain" disabled={busy} key={round}>
    {!order.purged&&(order.status==='selesai'||order.status==='dibagi')&&<Delivered order={order} run={run} chat={chat}/>}
    {order.cancel.last?.status==='menunggu'?<CancelAnswer order={order} finance={finance} run={run}/>:<NextStep order={order} members={members} userId={user.id} finance={finance} run={run}/>}
    {open.map(invoice=><OpenInvoice key={invoice.number} invoice={invoice} finance={finance} run={run}/>)}
    {isClosed&&order.paid>order.refund&&(order.split?<Honor order={order} split={order.split} members={members}/>:<Waiting>Rincian bagi hasil muncul setelah persentasenya diisi di pengaturan HONOR_SPLIT.</Waiting>)}
    {!order.purged&&<section className="block"><h2>Rincian</h2><dl className="details">
     <div><dt>Kontak</dt><dd>{order.phone}{order.email&&<span>{order.email}</span>}{order.org&&<span>{order.org}</span>}</dd></div>
     <div><dt>Jasa</dt><dd>{order.items.map(item=><span key={item.id+item.offer}>{itemLabel(item)}</span>)}</dd></div>
     <div><dt>Tenggat</dt><dd>{formatDate(order.deadline)}{order.rate&&<span>Paket {rateLabel[order.rate as Rate]}</span>}</dd></div>
     <div><dt>Revisi</dt><dd>{order.revisions} kali</dd></div>
     {order.assignees.length>0&&<div><dt>PJ Proyek</dt><dd>{order.assignees.map(entry=><span key={entry.id}>{entry.name} {entry.share}%</span>)}</dd></div>}
     {order.checkedBy&&<div><dt>Dicek oleh</dt><dd>{order.checkedBy}</dd></div>}
     {order.cancelReason&&<div><dt>Alasan batal</dt><dd>{order.cancelReason}</dd></div>}
     <div><dt>Kebutuhan</dt><dd className="preserve-lines">{order.brief}</dd></div>
    </dl></section>}
    <section className="block"><h2>Bahan dan bukti bayar</h2>{order.materials&&<p>Tautan dari pelanggan: {/^https?:\/\//i.test(order.materials)?<a className="text-link" href={order.materials} target="_blank" rel="noreferrer">{order.materials}</a>:order.materials}</p>}<FileList files={order.files} href={id=>'/api/admin/files/?id='+id}/>{(order.files.length>0||order.materials)&&<p className="small-text">File dan tautan ini dari pelanggan. Pindai file dengan antivirus sebelum dibuka, dan jangan masuk akun dari tautan yang mencurigakan.</p>}</section>
    <Others order={order} members={members} finance={finance} run={run}/>
    <section className="block"><h2>Riwayat</h2><History events={order.events}/></section>
   </fieldset>
   <aside className="summary">
    <h2>Pembayaran</h2>
    {order.total===null?<p>Harga belum diisi.</p>:<dl className="summary-list">
     <div><dt>Harga {order.rate==='express'?'kilat':'reguler'}</dt><dd>{money(order.total)}</dd></div>
     {order.extras.map((extra,index)=><div key={index}><dt>{extra.label}</dt><dd>{money(extra.amount)}</dd></div>)}
     {order.invoices.filter(invoice=>invoice.kind==='tambahan'&&invoice.status!=='void').map(invoice=><div key={invoice.number}><dt>{invoice.data.items[0]}</dt><dd>{money(invoice.amount)}</dd></div>)}
     <div><dt>Sudah dibayar</dt><dd>{money(order.paid)}</dd></div>
     {order.refund>0&&<div><dt>Dikembalikan</dt><dd>{money(order.refund)}</dd></div>}
     {!isClosed&&<div><dt>Sisa</dt><dd>{money(order.balance!)}</dd></div>}
    </dl>}
    {order.invoices.length>0&&<ul className="documents">{order.invoices.map(invoice=><li key={invoice.number}><span>{kindLabel[invoice.kind]}, {money(invoice.amount)}, {{open:'belum dibayar',paid:'dibayar',void:'dibatalkan'}[invoice.status]}</span>{order.key?<a href={documentLink(order.key,invoice.number)}>Invoice {invoice.number}</a>:<span>Invoice {invoice.number}</span>}{invoice.receipt&&(order.key?<a href={documentLink(order.key,invoice.receipt.number)}>Nota {invoice.receipt.number}</a>:<span>Nota {invoice.receipt.number}</span>)}</li>)}</ul>}
    {order.purged?<p>Data pelanggan sudah dihapus.</p>:order.deleteAt?<p>Data pelanggan dihapus otomatis pada {formatDate(order.deleteAt)}.</p>:order.keepData&&<p>Data disimpan atas permintaan pelanggan.</p>}
   </aside>
  </div>
 </>
}

function Action({title,button,children,submit,note}:{title:string;button:string;children?:ReactNode;submit:(fields:FormData)=>unknown;note?:string}){
 return <form className="block stack" onSubmit={(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();void submit(new FormData(event.currentTarget))}}>
  <h2>{title}</h2>{note&&<p>{note}</p>}{children}<button className="solid-link">{button}</button>
 </form>
}
const DueField=({days=3}:{days?:number})=><label className="field">Waktu membayar (hari sejak tagihan dikirim)<input name="dueDays" type="number" min={1} max={30} defaultValue={days} required/></label>;
const Waiting=({children}:{children:ReactNode})=><p className="page-alert">{children}</p>;

function CancelAnswer({order,finance,run}:{order:AdminOrder;finance:boolean;run:Run}){
 const last=order.cancel.last!,started=workStages.includes(last.stage);
 return <section className="block stack"><h2>Pelanggan mengajukan pembatalan</h2>
  <p>Penyebab: {last.kind==='terlambat'?'pengerjaan melewati tenggat':'pelanggan tidak jadi memesan'}. Diajukan {formatTime(last.createdAt)} saat status {statusLabel[last.stage]}. Jawab paling lambat {formatDate(last.answerBy)}.</p>
  <p className="preserve-lines"><strong>Alasan:</strong> {last.reason}</p>
  {!finance?<Waiting>Bahas di grup tim. Jawabannya dikirim oleh pemegang keuangan.</Waiting>:<>
   <form className="stack" onSubmit={event=>{event.preventDefault();const fields=new FormData(event.currentTarget);void run({action:'cancel-answer',approve:true,refund:number(fields,'refund'),note:fields.get('note')})}}>
    <p>{!order.paid?'Belum ada uang yang diterima. Bila ada bukti bayar, cocokkan dulu di bawah.':last.kind==='terlambat'?`Bila disetujui, seluruh pembayaran ${money(order.paid)} dikembalikan. Pastikan keterlambatannya bukan karena menunggu bahan, jawaban draf, atau pembayaran dari pelanggan.`:started?'Pengerjaan sudah dimulai, jadi menurut ketentuan DP tidak kembali dan draf diserahkan.':'Pengerjaan belum dimulai. Seluruh pembayaran '+money(order.paid)+' dikembalikan.'}</p>
    {order.paid>0&&started&&last.kind==='pelanggan'&&<label className="field">Dana yang dikembalikan (Rp), maksimal {money(order.paid)}<input name="refund" type="number" min={0} max={order.paid} defaultValue={0} required/></label>}
    <label className="field">Pesan untuk pelanggan (opsional)<input name="note" maxLength={300}/></label>
    <button className="solid-link">Setujui pembatalan</button>
   </form>
   <details><summary>Tolak pengajuan</summary><form className="stack" onSubmit={event=>{event.preventDefault();void run({action:'cancel-answer',approve:false,note:new FormData(event.currentTarget).get('note')})}}><label className="field">Alasan, terlihat pelanggan<input name="note" maxLength={300} required/></label><button className="outline-link">Tolak dan lanjutkan pesanan</button></form></details>
  </>}
 </section>
}

const CancelFields=({paid,started}:{paid:number;started:boolean})=>{
 const [kind,setKind]=useState('studio');
 return <>
  <label className="field">Penyebab<select name="kind" value={kind} onChange={event=>setKind(event.target.value)}><option value="studio">Dibatalkan Semestra Studio</option><option value="terlambat">Terlambat karena kesalahan kita</option><option value="pelanggan">Diminta pelanggan lewat chat</option></select></label>
  <p>{!paid?'Belum ada pembayaran yang perlu dikembalikan.':kind==='pelanggan'&&started?'Pengerjaan sudah dimulai, jadi DP tidak kembali dan draf yang sudah jadi diserahkan.':`Seluruh pembayaran ${money(paid)} dikembalikan.`}</p>
  <label className="field">Alasan, terlihat pelanggan<input name="reason" maxLength={300} required/></label>
  {paid>0&&started&&kind==='pelanggan'&&<label className="field">Dana yang dikembalikan (Rp), maksimal {money(paid)}<input name="refund" type="number" min={0} max={paid} defaultValue={0} required/></label>}
 </>
};

// Menerima pesanan. Harga, paket, dan waktu membayar sudah terisi, admin cukup memeriksa
function Accept({order,run}:{order:AdminOrder;run:Run}){
 const fresh=order.status==='terdaftar',left=daysUntil(order.deadline),due=Math.min(3,Math.max(1,left??3));
 const [total,setTotal]=useState(order.total??quoteFixedOrder(order.items,order.deadline)?.total??0),[rate,setRate]=useState<Rate>((order.rate as Rate|null)??orderRate(order.items,order.deadline)??'regular');
 const [known]=useState(total>0),sent=order.files.some(file=>file.kind==='bahan')||Boolean(order.materials);
 const price=<label className="field">Harga (Rp)<input name="total" type="number" min={1000} max={100000000} value={total||''} onChange={event=>setTotal(Number(event.target.value))} required/></label>;
 return <div className="block">
  <Action title={fresh?'Terima pesanan ini?':'Isi harga pesanan'} button={fresh?'Terima pesanan':'Kirim tagihan DP'} submit={fields=>run({action:'quote',total,rate,dueDays:number(fields,'dueDays')})}>
   <dl className="details">
    <div><dt>Paket</dt><dd>{rateLabel[rate]}<span className="small-text">{left===null?'Tenggatnya sudah lewat. Ubah dulu di Tindakan lain sebelum menerimanya.':`Mengikuti tenggat ${formatDate(order.deadline)}, ${left?left+' hari lagi':'hari ini'}.`}</span></dd></div>
    <div><dt>Harga</dt><dd>{known?money(total):'Belum pasti'}{!known&&order.items.map(item=><span className="small-text" key={item.id+item.offer}>{item.offer}, katalog: {itemPrice(item,order.deadline).replace(/\n/g,', ')}</span>)}</dd></div>
    {total>0&&<div><dt>DP 50%</dt><dd>{money(Math.ceil(total/2))}</dd></div>}
    <div><dt>Bahan</dt><dd>{sent?'Sudah dikirim, lihat di bawah':order.materialsSent?'Tidak diperlukan, kata pelanggan':'Belum dikirim pelanggan'}</dd></div>
   </dl>
   {!known&&price}
   <p>Setelah {fresh?'diterima':'dikirim'}, tagihan DP langsung muncul di halaman pelanggan. Pelanggan sendiri yang memilih bayar lewat QR atau transfer GoPay.</p>
   <details><summary>Ubah {known?'harga, paket, atau waktu membayar':'paket atau waktu membayar'}</summary><div className="form-grid">
    {known&&price}
    <label className="field">Paket<select value={rate} onChange={event=>setRate(event.target.value as Rate)}>{Object.entries(rateLabel).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    <DueField days={due}/>
   </div></details>
   {fresh&&<label className="check"><input type="checkbox" required/>Pesanannya sesuai batas layanan dan tenggatnya sanggup dikerjakan.</label>}
  </Action>
  {fresh&&<details><summary>Tolak pesanan</summary><form className="stack" onSubmit={event=>{event.preventDefault();void run({action:'cancel',kind:'studio',reason:new FormData(event.currentTarget).get('reason'),refund:0})}}><label className="field">Alasan, terlihat pelanggan<input name="reason" maxLength={300} placeholder="Misalnya jadwal tim sudah penuh minggu ini." required/></label><button className="outline-link">Tolak pesanan ini</button></form></details>}
 </div>
}

// Pelanggan sudah lunas. Tautan hasil langsung terbuka di halaman pesanannya
function Deliver({run}:{run:Run}){
 const [chat,setChat]=useState(false);
 return <Action title="Serahkan file hasil" button="Serahkan dan selesaikan" submit={fields=>run(chat?{action:'complete',chat:true}:{action:'complete',link:fields.get('link')})}>
  <p>Pembayaran sudah lunas. Unggah hasilnya ke Google Drive Semestra Studio, atur aksesnya menjadi &quot;Siapa saja yang memiliki link&quot; sebagai Pelihat, lalu tempel tautannya di sini. Tombol unduh langsung muncul di halaman pelanggan, dan setelah itu kamu bisa mengabarinya lewat WhatsApp.</p>
  {!chat&&<label className="field">Tautan file hasil<input name="link" type="url" maxLength={500} placeholder="https://drive.google.com/..." required/></label>}
  <label className="check"><input type="checkbox" checked={chat} onChange={event=>setChat(event.target.checked)}/>Hasilnya sudah saya kirim langsung lewat WhatsApp.</label>
  <p className="small-text">Kata sandi atau akses akun jangan ditaruh di tautan ini, kirim lewat WhatsApp. Data pelanggan di website dihapus otomatis 30 hari setelah pesanan selesai.</p>
 </Action>
}

function Delivered({order,run,chat}:{order:AdminOrder;run:Run;chat:string}){
 return <section className="block stack"><h2>File hasil</h2>
  {order.result?<><p><a className="text-link" href={order.result} target="_blank" rel="noreferrer">{order.result}</a></p><p>Tautan ini sudah terbuka di halaman pelanggan. Kabari pelanggan supaya segera mengunduhnya.</p><div className="actions"><a className="solid-link" href={chat} target="_blank" rel="noreferrer">Kabari lewat WhatsApp</a></div></>:<p>Dikirim lewat WhatsApp, tanpa tautan di website.</p>}
  <details><summary>{order.result?'Ganti tautan':'Tambah tautan'}</summary><form className="stack" onSubmit={event=>{event.preventDefault();void run({action:'result',link:new FormData(event.currentTarget).get('link')})}}><label className="field">Tautan file hasil<input name="link" type="url" maxLength={500} placeholder="https://drive.google.com/..." required/></label><button className="outline-link">Simpan tautan</button></form></details>
 </section>
}

const DraftLink=()=><label className="field">Tautan draf<input name="link" type="url" maxLength={500} placeholder="https://drive.google.com/..." required/></label>;

// Draf diperiksa pelanggan dulu, baru hasilnya masuk cek kualitas
function DraftStep({order,run}:{order:AdminOrder;run:Run}){
 const {draft}=order,again=draft?.status==='revisi',sendDraft=(fields:FormData)=>run({action:'draft',link:fields.get('link')});
 const byChat=<details><summary>Pelanggan sudah menyetujui lewat WhatsApp</summary><form className="stack" onSubmit={event=>{event.preventDefault();void run({action:'progress',status:'cek-kualitas',chat:true})}}><label className="check"><input type="checkbox" required/>Pelanggan sudah melihat hasilnya dan menyetujuinya di chat.</label><button className="outline-link">Kirim ke cek kualitas</button></form></details>;
 const replace=(title:string)=><details><summary>{title}</summary><form className="stack" onSubmit={event=>{event.preventDefault();void sendDraft(new FormData(event.currentTarget))}}><DraftLink/><button className="outline-link">Kirim draf ini</button></form></details>;
 if(draft?.status==='menunggu'){
  const chat=`https://wa.me/${whatsAppNumber(order.phone)}?text=${encodeURIComponent(`Halo ${order.name}, draf pesanan ${order.code} sudah bisa diperiksa. Buka drafnya, lalu setujui atau minta revisi di halaman ini: ${window.location.origin}/pesanan/#${order.key}`)}`;
  return <section className="block stack"><h2>Menunggu pelanggan memeriksa draf</h2>
   <p>Dikirim {formatTime(draft.createdAt)}.<br/><a className="text-link" href={draft.url} target="_blank" rel="noreferrer">{draft.url}</a></p>
   <p>Jawabannya muncul di sini, disetujui atau minta revisi. Website tidak mengirim pesan ke pelanggan, jadi kabari lewat WhatsApp.</p>
   {order.key&&<div className="actions"><a className="solid-link" href={chat} target="_blank" rel="noreferrer">Kabari lewat WhatsApp</a></div>}
   {replace('Ganti tautan draf')}{byChat}
  </section>;
 }
 if(draft?.status==='disetujui')return <div className="block"><Action title="Draf sudah disetujui pelanggan" button="Kirim ke cek kualitas" note={`Disetujui ${formatTime(draft.answeredAt!)}. Sekarang hasil akhirnya dicek anggota yang tidak mengerjakan pesanan ini, paling lambat 1x24 jam.`} submit={()=>run({action:'progress',status:'cek-kualitas'})}/>{replace('Ada perubahan, kirim draf baru')}</div>;
 return <div className="block stack">
  {again&&<section className="stack"><h2>Pelanggan meminta revisi ke-{order.revisions}</h2>
   {draft.request&&<p className="preserve-lines">{draft.request}</p>}
   {draft.files.length>0&&<FileList files={order.files.filter(file=>draft.files.includes(file.id))} href={id=>'/api/admin/files/?id='+id}/>}
   <p className="small-text">{order.revisions<=freeRevisions?`Masih dalam ${freeRevisions} revisi gratis.`:'Revisi berbayar. Biayanya sudah masuk ke tagihan pelunasan.'}</p>
   <details><summary>Ini pekerjaan baru, bukan revisi</summary><form className="stack" onSubmit={event=>{event.preventDefault();void run({action:'revision-reject',note:new FormData(event.currentTarget).get('note')})}}><p>Pakai bila permintaannya di luar rincian awal. Jatah dan biaya revisinya dikembalikan, lalu pelanggan bisa menjawab draf lagi.</p><label className="field">Alasan, terlihat pelanggan<input name="note" maxLength={300} placeholder="Misalnya poster kedua dihitung sebagai pesanan baru." required/></label><button className="outline-link">Tolak permintaan ini</button></form></details>
  </section>}
  <Action title={again?'Revisi selesai? Kirim draf baru':'Kirim draf ke pelanggan'} button="Kirim draf" submit={sendDraft}>
   <p>Pelanggan belum lunas, jadi jangan bagikan file aslinya. Pakai PDF bertanda air, tangkapan layar, atau tautan demo. Untuk Google Drive, pilih &quot;Siapa saja yang memiliki link&quot; sebagai Pelihat dan matikan izin mengunduh.</p>
   <DraftLink/>
  </Action>
  {byChat}
 </div>;
}

function NextStep({order,members,userId,finance,run}:{order:AdminOrder;members:Member[];userId:number;finance:boolean;run:Run}){
 if(order.status==='diskusi'||order.status==='terdaftar')return finance?<Accept key={order.deadline+order.total+order.rate} order={order} run={run}/>:<Waiting>Menunggu pemegang keuangan menerima pesanan dan mengirim tagihan DP.</Waiting>;
 if(order.status==='dp-diterima')return <Assign order={order} members={members} run={run}/>;
 if(order.status==='dikerjakan'||order.status==='revisi')return <DraftStep order={order} run={run}/>;
 if(order.status==='cek-kualitas'){
  const {checkers}=order,own=order.assignees.some(entry=>entry.id===userId),outside=checkers.some(member=>!order.assignees.some(entry=>entry.id===member.id));
  if(!order.checkedBy&&!checkers.some(member=>member.id===userId))return <section className="block stack"><h2>Menunggu dicek {checkers.map(member=>member.name).join(' atau ')}</h2><p>{outside?'Kamu ikut mengerjakan pesanan ini, jadi hasilnya dicek anggota lain.':'Semua yang bisa mengecek ikut mengerjakan pesanan ini. Karena kamu yang mengirim hasilnya, pengeceknya anggota lain.'} Minta {checkers.length>1?'salah satunya':checkers[0]?.name} masuk ke halaman admin dan membuka pesanan ini. Begitu dinyatakan lolos, tagihan pelunasan bisa langsung dikirim. Batasnya paling lambat 1x24 jam.</p></section>;
  if(!order.checkedBy)return <Action title="Cek kualitas" button="Nyatakan lolos" note={!own?'Buka hasilnya, lalu centang setelah tiap poin benar-benar dicek.':members.filter(member=>member.ready).length>1?'Ini cek silang karena pengecek juga ikut mengerjakan. Periksa terutama bagian yang dikerjakan temanmu, bukan bagianmu sendiri.':'Belum ada anggota lain yang bisa masuk ke halaman admin, jadi untuk sementara kamu bisa mengeceknya sendiri.'} submit={()=>run({action:'check'})}>
   {['Hasil sesuai rincian pesanan dan revisi sudah selesai.','Format dan nama file rapi, tidak ada data pelanggan lain.','Isi berasal dari pelanggan dan sesuai batas etika.','Panduan singkat, tautan, akses, atau file olahan sudah lengkap dan dicoba.'].map(item=><label className="check" key={item}><input type="checkbox" required/>{item}</label>)}
  </Action>;
  return finance?<Action title="Kirim tagihan pelunasan" button="Kirim tagihan pelunasan" note={`Pelanggan sudah menyetujui drafnya, dan hasilnya sudah dicek oleh ${order.checkedBy}. Pastikan semua biaya tambahan sudah dicatat. File aslinya baru dikirim setelah pelunasan masuk.`} submit={fields=>run({action:'final',dueDays:number(fields,'dueDays')})}><details><summary>Ubah waktu membayar</summary><DueField/></details></Action>:<Waiting>Sudah lolos cek kualitas. Menunggu pemegang keuangan menerbitkan invoice pelunasan.</Waiting>;
 }
 if(order.status==='lunas')return order.balance?<Waiting>File hasil baru bisa diserahkan setelah biaya tambahan {money(order.balance)} dibayar.</Waiting>:<Deliver run={run}/>;
 if(order.status==='batal'&&order.refund>0&&order.cancel.last&&!order.cancel.last.refundedAt)return finance?<Action title={`Kembalikan dana ${money(order.refund)}`} button="Tandai sudah dikirim" note={`Kirim ke rekening atau dompet digital asal paling lambat ${formatDate(order.cancel.last.refundBy!)}, lalu simpan bukti transfernya di Drive tim. Dana baru dicatat keluar setelah ditandai.`} submit={()=>run({action:'refund-sent',checked:true})}><label className="check"><input type="checkbox" required/>{money(order.refund)} sudah ditransfer ke pelanggan.</label></Action>:<Waiting>Menunggu pemegang keuangan mengirim pengembalian dana {money(order.refund)}.</Waiting>;
 if(order.status==='selesai'&&finance)return <Action title="Bagi hasil" button="Tandai sudah dibagi" note="Tandai setelah semua honor ditransfer. Rinciannya ada di bawah." submit={()=>run({action:'shared'})}/>;
 return null;
}

// Pilih siapa yang mengerjakan. Porsinya dibagi rata dulu, lalu bisa diubah
const evenShares=(ids:number[])=>Object.fromEntries(ids.map((id,index)=>[id,Math.floor(100/ids.length)+(index<100%ids.length?1:0)]));
function Assign({order,members,run,change}:{order:AdminOrder;members:Member[];run:Run;change?:boolean}){
 const [shares,setShares]=useState<Record<number,number>>(()=>order.assignees.length?Object.fromEntries(order.assignees.map(entry=>[entry.id,entry.share])):members.length===1?evenShares([members[0].id]):{});
 const people=members.filter(member=>member.id in shares),total=people.reduce((sum,member)=>sum+shares[member.id],0),full=members.length>=teamSize;
 const list=people.map(member=>({id:member.id,share:shares[member.id]})).filter(entry=>entry.share>0),value=(order.total??0)+order.extras.reduce((sum,extra)=>sum+extra.amount,0);
 const toggle=(id:number)=>setShares(evenShares(members.map(member=>member.id).filter(member=>(member in shares)!==(member===id))));
 const result=full&&order.split&&total===100?splitHonor(value,order.split,members,list):null;
 const body=<>
  <ul className="share-list">{members.map(member=><li key={member.id} data-on={member.id in shares}>
   <label className="check"><input type="checkbox" checked={member.id in shares} onChange={()=>toggle(member.id)}/><span>{member.name}{member.activeProjects>=2&&<small> sudah {member.activeProjects} proyek aktif</small>}</span></label>
   {member.id in shares&&people.length>1&&<label className="share-input"><input type="number" min={1} max={99} value={shares[member.id]||''} aria-label={'Porsi '+member.name+' dalam persen'} onChange={event=>setShares({...shares,[member.id]:Math.max(0,Math.min(100,Math.floor(Number(event.target.value))||0))})}/>%</label>}
   {result&&<span className="share-money">{money(result.honor.find(entry=>entry.id===member.id)!.amount)}</span>}
  </li>)}</ul>
  {!full&&<p className="page-alert">Baru {members.length} dari {teamSize} anggota yang punya akun admin. Anggota lain muncul di sini setelah akunnya dibuat.</p>}
  {people.length>0&&total!==100&&<p role="alert">Jumlahnya {total}%, {total<100?`kurang ${100-total}%`:`lebih ${total-100}%`}.</p>}
  {result&&<p className="small-text">Perkiraan yang diterima dari {money(value)}: kas {order.split!.cash}% ({money(result.cash)}), honor peran {order.split!.role}% dibagi rata ke semua anggota, dan honor produksi {order.split!.production}% untuk yang mengerjakan. Uangnya baru dibagi setelah pesanan lunas.</p>}
 </>;
 const submit=(event:FormEvent)=>{event.preventDefault();void run({action:'assign',assignees:list})},button=<button className={change?'outline-link':'solid-link'} disabled={total!==100}>{change?'Simpan pembagian':'Mulai pengerjaan'}</button>;
 return change?<details><summary>Ubah pembagian kerja</summary><form className="stack" onSubmit={submit}><p>Ubah hanya bila anggota yang bersangkutan sudah setuju.</p>{body}{button}</form></details>:
  <form className="block stack" onSubmit={submit}><h2>Siapa yang mengerjakan?</h2><p>DP sudah diterima. Centang nama yang mengerjakan. Bila lebih dari satu orang, porsinya dibagi rata dan bisa diubah sesuai beban kerja.</p>{body}{button}</form>
}

function OpenInvoice({invoice,finance,run}:{invoice:InvoiceView;finance:boolean;run:Run}){
 const {proof,method,payment}=invoice,waiting=!proof||Boolean(proof.rejected),name=kindLabel[invoice.kind];
 const accept=<form className="stack" onSubmit={event=>{event.preventDefault();void run({action:'receive',invoice:invoice.number,checked:true,method:method??new FormData(event.currentTarget).get('method')})}}>
  {!method&&<label className="field">Pelanggan belum memilih di website. Uangnya masuk lewat<select name="method" defaultValue="" required><option value="" disabled>Pilih</option>{Object.entries(methodLabel).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}
  <label className="check"><input type="checkbox" required/>{money(invoice.amount)} sudah terlihat di mutasi, bukan hanya di gambar bukti bayar.</label>
  <button className={waiting?'outline-link':'solid-link'}>Uang sudah masuk, buat nota</button>
 </form>;
 return <section className="block stack"><h2>{waiting?`Menunggu pembayaran ${name}`:`Cek pembayaran ${name}`}</h2>
  <dl className="details">
   <div><dt>Nominal</dt><dd>{money(invoice.amount)}</dd></div>
   <div><dt>Cara bayar</dt><dd>{method?`${methodLabel[method]}, dipilih pelanggan`:'Belum dipilih pelanggan'}</dd></div>
   <div><dt>Dibayar paling lambat</dt><dd>{formatDate(invoice.dueAt)}</dd></div>
   {proof&&<div><dt>Bukti bayar</dt><dd>{proof.rejected?<span>Ditolak: {proof.rejected}</span>:<span>Masuk {formatTime(proof.at)}</span>}{proof.files.map((id,index)=><span key={id}><a className="text-link" href={'/api/admin/files/?id='+id}>Unduh bukti {index+1}{index>0&&index===proof.files.length-1&&' (terbaru)'}</a></span>)}</dd></div>}
  </dl>
  {payment?.status==='pending'&&<p>QRIS sudah dibuat dan menunggu pembayaran.</p>}
  {payment?.status==='review'&&<p>Pembayaran perlu ditinjau di dashboard Midtrans.</p>}
  <p>{waiting?`Sekarang giliran pelanggan. Bukti bayarnya muncul di sini setelah diunggah. ${invoice.kind==='dp'?'Pengerjaan dimulai setelah DP diterima.':invoice.kind==='pelunasan'?'File final dikirim setelah pelunasan diterima.':''}`:'Unduh buktinya, lalu cocokkan nominal dan waktunya dengan mutasi QRIS atau GoPay.'}</p>
  {!finance?<p>Hanya pemegang keuangan yang bisa memverifikasi pembayaran.</p>:<>
   {waiting?<details><summary>Uang sudah masuk, tetapi buktinya tidak ada di sini</summary>{accept}</details>:accept}
   {!waiting&&<details><summary>Bukti tidak cocok</summary><form className="stack" onSubmit={event=>{event.preventDefault();void run({action:'reject-proof',invoice:invoice.number,note:new FormData(event.currentTarget).get('note')})}}><label className="field">Alasan, terlihat pelanggan<input name="note" maxLength={200} placeholder="Misalnya nominal kurang Rp5.000." required/></label><button className="outline-link">Minta bukti baru</button></form></details>}
   <details><summary>Batalkan tagihan ini</summary><form className="stack" onSubmit={event=>{event.preventDefault();void run({action:'void',invoice:invoice.number,note:new FormData(event.currentTarget).get('note')})}}><p>Pakai bila harga atau rinciannya salah. Setelah dibatalkan, tagihan baru bisa dikirim lagi.</p><label className="field">Alasan, terlihat pelanggan<input name="note" maxLength={200} required/></label><button className="outline-link">Batalkan invoice {invoice.number}</button></form></details>
  </>}
 </section>
}

function Honor({order,split,members}:{order:AdminOrder;split:HonorSplit;members:Member[]}){
 const [cost,setCost]=useState(0),value=Math.max(0,order.paid-order.refund-cost),{honor,cash}=splitHonor(value,split,members,order.assignees);
 return <section className="block stack"><h2>Pembagian hasil</h2>
  <label className="field">Biaya pihak ketiga dan biaya QR (Rp)<input type="number" min={0} value={cost||''} placeholder="0" onChange={event=>setCost(Math.max(0,Math.floor(Number(event.target.value))||0))}/></label>
  <dl className="summary-list">
   <div><dt>Nilai proyek</dt><dd>{money(value)}</dd></div>
   {honor.map(entry=><div key={entry.id}><dt>{members.find(member=>member.id===entry.id)!.name}</dt><dd>{money(entry.amount)}</dd></div>)}
   <div><dt>Kas</dt><dd>{money(cash)}</dd></div>
  </dl>
  {members.length<teamSize&&<p className="page-alert">Baru {members.length} dari {teamSize} anggota yang punya akun admin, jadi honor peran di bawah ini belum benar. Buat akun semua anggota dulu.</p>}
  <p className="small-text">Kas {split.cash}%, honor peran {split.role}% dibagi rata ke {members.length} akun aktif, honor produksi {split.production}% menurut porsi. Sisa pembulatan masuk Kas.</p>
 </section>
}

function Others({order,members,finance,run}:{order:AdminOrder;members:Member[];finance:boolean;run:Run}){
 const active=working.includes(order.status),isClosed=closed.includes(order.status),beforeFinal=!order.invoices.some(invoice=>invoice.kind==='pelunasan'&&invoice.status!=='void');
 const Panel=({title,button,submit,children}:{title:string;button:string;submit:(fields:FormData)=>unknown;children?:ReactNode})=><details><summary>{title}</summary><form className="stack" onSubmit={event=>{event.preventDefault();void submit(new FormData(event.currentTarget))}}>{children}<button className="outline-link">{button}</button></form></details>;
 if(order.purged)return null;
 return <section className="block"><h2>Tindakan lain</h2><div className="panels">
  {Panel({title:'Tambah catatan internal',button:'Simpan catatan',submit:fields=>run({action:'note',text:fields.get('text')}),children:<label className="field">Catatan, tidak terlihat pelanggan<textarea name="text" rows={3} maxLength={500} required/></label>})}
  {active&&<Assign order={order} members={members} run={run} change/>}
  {active&&Panel({title:'Catat revisi dari WhatsApp',button:'Catat revisi ke-'+(order.revisions+1),submit:fields=>run({action:'revision',service:fields.get('service'),text:fields.get('text')}),children:<><p>Pakai bila pelanggan memintanya di chat. Permintaan dari halaman pesanan sudah tercatat sendiri. {order.revisions<freeRevisions?`Masih dalam ${freeRevisions} revisi gratis.`:'Biayanya masuk ke tagihan pelunasan, jadi pastikan pelanggan sudah setuju.'}</p><label className="field">Yang diminta pelanggan (opsional)<textarea name="text" rows={3} maxLength={1500}/></label>{order.revisions>=freeRevisions&&<label className="field">Layanan yang direvisi<select name="service">{services.filter(service=>order.items.some(item=>item.id===service.id)).map(service=><option key={service.id} value={service.id}>{service.title}, {service.revision}</option>)}</select></label>}</>})}
  {order.status==='cek-kualitas'&&Panel({title:'Kembalikan ke pengerjaan',button:'Kembalikan',submit:()=>run({action:'progress',status:'dikerjakan'})})}
  {finance&&beforeFinal&&['menunggu-dp','dp-diterima',...working].includes(order.status)&&Panel({title:'Tambah biaya ke pelunasan',button:'Tambah biaya',submit:fields=>run({action:'extra',label:fields.get('label'),amount:number(fields,'amount')}),children:<><p>Pakai hanya untuk biaya yang sudah disetujui pelanggan.</p><ExtraFields/></>})}
  {finance&&['dp-diterima',...working,'menunggu-pelunasan','lunas'].includes(order.status)&&Panel({title:'Buat invoice tambahan terpisah',button:'Terbitkan invoice',submit:fields=>run({action:'extra',separate:true,label:fields.get('label'),amount:number(fields,'amount'),dueDays:number(fields,'dueDays')}),children:<><ExtraFields/><DueField/></>})}
  {finance&&beforeFinal&&order.extras.map((extra,index)=><div key={index}>{Panel({title:`Hapus biaya ${extra.label}, ${money(extra.amount)}`,button:'Hapus biaya',submit:()=>run({action:'extra-remove',index,label:extra.label})})}</div>)}
  {!isClosed&&Panel({title:'Ubah tenggat',button:'Simpan tenggat',submit:fields=>run({action:'deadline',deadline:fields.get('deadline'),note:fields.get('note')}),children:<><label className="field">Tenggat baru<input name="deadline" type="date" min={jakartaDate()} required/></label><label className="field">Alasan, terlihat pelanggan<input name="note" maxLength={200} placeholder="Misalnya bahan diterima 12 Januari" required/></label></>})}
  {Panel({title:order.keepData?'Hapus data otomatis lagi':'Simpan data lebih lama',button:order.keepData?'Aktifkan penghapusan otomatis':'Simpan data',submit:()=>run({action:'keep',value:!order.keepData}),children:<p>{order.keepData?'Data kembali dihapus 30 hari setelah pesanan ditutup.':'Pakai hanya bila pelanggan memintanya.'}</p>})}
  {finance&&!isClosed&&order.status!=='terdaftar'&&order.cancel.last?.status!=='menunggu'&&Panel({title:'Batalkan pesanan',button:'Batalkan pesanan',submit:fields=>run({action:'cancel',kind:fields.get('kind'),reason:fields.get('reason'),refund:number(fields,'refund')}),children:<CancelFields paid={order.paid} started={workStages.includes(order.status)}/>})}
  {finance&&isClosed&&Panel({title:'Hapus data pelanggan sekarang',button:'Hapus permanen',submit:()=>run({action:'erase'}),children:<><p>Nama, kontak, rincian, riwayat, dan file dihapus permanen. Nomor invoice dan nominal tetap ada untuk pembukuan.</p><label className="check"><input type="checkbox" required/>Saya paham data ini tidak bisa dikembalikan.</label></>})}
 </div></section>
}
const ExtraFields=()=><><label className="field">Keterangan<input name="label" maxLength={120} required/></label><label className="field">Nominal (Rp)<input name="amount" type="number" min={500} max={100000000} required/></label></>;
