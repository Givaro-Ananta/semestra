'use client';
import {useState,type FormEvent} from 'react';
import {money,services} from '../lib/content';
import {api,drafting,formatTime,freeRevisions,revisionFee,type DraftView,type OrderView} from '../lib/order-view';
import {FilePicker} from './file-picker';

type Shared={order:OrderView;orderKey:string;update:(order:OrderView)=>void};
const maxFiles=3;

// Giliran pelanggan memeriksa draf, atau keterangan setelah dijawab
export function DraftPanel({order,orderKey,update}:Shared){
 const {draft}=order;
 if(!draft||!drafting(order))return null;
 if(draft.status==='menunggu')return <DraftReply draft={draft} order={order} orderKey={orderKey} update={update}/>;
 if(draft.status==='disetujui')return <section className="notice-panel" aria-label="Draf"><h2>Draf sudah disetujui</h2><p>Disetujui {formatTime(draft.answeredAt!)}. Tim mengecek hasilnya sekali lagi, lalu tagihan pelunasan muncul di halaman ini. File hasilnya terbuka setelah pelunasan diterima.</p></section>;
 return <section className="notice-panel" aria-label="Revisi"><h2>Revisi ke-{order.revisions} sedang dikerjakan</h2>
  {draft.request&&<p className="preserve-lines"><strong>Permintaanmu:</strong> {draft.request}</p>}
  {draft.files.length>0&&<p>Lampiran: {order.files.filter(file=>draft.files.includes(file.id)).map(file=>file.name).join(', ')}.</p>}
  <p>Draf barunya muncul di halaman ini setelah selesai.</p>
 </section>;
}

function DraftReply({draft,order,orderKey,update}:Shared&{draft:DraftView}){
 const [choice,setChoice]=useState<'setuju'|'revisi'|null>(null),[request,setRequest]=useState(''),[files,setFiles]=useState<File[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false);
 const options=services.filter(service=>order.items.some(item=>item.id===service.id)),[serviceId,setServiceId]=useState(options.length===1?options[0].id:'');
 const left=Math.max(0,freeRevisions-order.revisions),chosen=options.find(service=>service.id===serviceId),fee=left?0:chosen?revisionFee(chosen):null,lowest=Math.min(...options.map(revisionFee));
 const waiting=order.files.filter(file=>draft.files.includes(file.id));
 async function send(work:()=>Promise<void>){
  setBusy(true);setFailed(false);setMessage('');
  try{await work()}catch(cause){setFailed(true);setMessage((cause as Error).message)}
  setBusy(false);
 }
 const reply=(body:object)=>api<OrderView>('orders/draft/',{key:orderKey,body:{draft:draft.id,...body}});
 function approve(event:FormEvent){
  event.preventDefault();
  void send(async()=>update(await reply({approve:true,consent:true})));
 }
 function revise(event:FormEvent){
  event.preventDefault();
  void send(async()=>{
   for(const file of files){
    setMessage(`Mengunggah ${file.name}…`);
    update(await api<OrderView>('orders/files/',{key:orderKey,file:{kind:'revisi',blob:file}}));
    setFiles(current=>current.filter(entry=>entry!==file));
   }
   const view=await reply({request,service:serviceId,fee:fee??0,consent:true});
   setRequest('');setChoice(null);update(view);
  });
 }
 const pick=(next:'setuju'|'revisi')=>{setChoice(next);setMessage('')};
 const status=message&&<p role={failed?'alert':'status'}>{message}</p>;
 return <section className="pay-panel" aria-label="Draf pesanan"><div className="stack">
  <h2>Periksa draf pesananmu</h2>
  {draft.answer&&<p role="alert">Permintaan revisimu belum bisa dikerjakan: {draft.answer} Jatah revisimu sudah dikembalikan.</p>}
  <p>Dikirim {formatTime(draft.createdAt)}. Ini versi pratinjau untuk diperiksa. File hasil yang lengkap terbuka setelah pelunasan.</p>
  <div className="actions"><a className="outline-link" href={draft.url} target="_blank" rel="noreferrer">Buka draf</a></div>
  <h3>Bagaimana hasilnya?</h3>
  <div className="pay-methods" role="group" aria-label="Jawaban draf">
   <button type="button" aria-pressed={choice==='setuju'} disabled={busy} onClick={()=>pick('setuju')}><strong>Setujui hasil</strong><span>Sudah sesuai, lanjut ke pelunasan.</span></button>
   <button type="button" aria-pressed={choice==='revisi'} disabled={busy} onClick={()=>pick('revisi')}><strong>Minta revisi</strong><span>{left?`Sisa ${left} dari ${freeRevisions} revisi gratis.`:`Revisi gratis sudah habis. Berikutnya ${options.length>1?'mulai ':''}${money(lowest)}.`}</span></button>
  </div>
  {choice==='setuju'&&<form className="stack" key={draft.id} onSubmit={approve}>
   <label className="check"><input type="checkbox" disabled={busy} required/>Saya sudah memeriksa drafnya dan hasilnya sesuai. Setelah disetujui, revisi tidak bisa lagi diminta dari halaman ini.</label>
   {status}
   <div className="actions"><button className="solid-link" disabled={busy}>{busy?'Mengirim…':'Setujui hasil ini'}</button></div>
  </form>}
  {choice==='revisi'&&<form className="stack" onSubmit={revise}>
   <label className="field">Bagian yang perlu diperbaiki<textarea rows={5} minLength={10} maxLength={1500} value={request} disabled={busy} onChange={event=>setRequest(event.target.value)} placeholder="Contoh: judul di halaman 1 diperbesar, dan warna grafik di halaman 3 disamakan." required/><span className="small-text">Tulis semuanya sekaligus, karena satu kali kirim dihitung satu revisi. Permintaan di luar rincian awal dihitung sebagai pesanan baru.</span></label>
   {waiting.length>0&&<ul className="files">{waiting.map(file=><li key={file.id}><strong>{file.name}</strong><button className="text-button" type="button" disabled={busy} aria-label={'Hapus '+file.name} onClick={()=>void send(async()=>update(await api<OrderView>('orders/files/?id='+file.id,{key:orderKey,method:'DELETE'})))}>Hapus</button></li>)}</ul>}
   <FilePicker name="lampiran" label="Lampiran (opsional)" hint="Misalnya tangkapan layar yang sudah ditandai. Gambar, PDF, atau Word, maksimal 3 file, masing-masing 10 MB." accept=".png,.jpg,.jpeg,.webp,.pdf,.docx" files={files} change={next=>{setFiles(next);setMessage('')}} max={maxFiles-waiting.length} disabled={busy}/>
   {!left&&options.length>1&&<label className="field">Layanan yang direvisi<select value={serviceId} disabled={busy} onChange={event=>setServiceId(event.target.value)} required><option value="" disabled>Pilih layanan</option>{options.map(service=><option key={service.id} value={service.id}>{service.title}, {money(revisionFee(service))}</option>)}</select></label>}
   {!left&&fee!==null&&<label className="check" key={draft.id+serviceId}><input type="checkbox" disabled={busy} required/>Saya setuju biaya revisi ke-{order.revisions+1} sebesar {money(fee)} ditambahkan ke tagihan pelunasan.</label>}
   {status}
   <div className="actions"><button className="solid-link" disabled={busy}>{busy?'Mengirim…':'Kirim permintaan revisi'}</button></div>
  </form>}
 </div></section>;
}
