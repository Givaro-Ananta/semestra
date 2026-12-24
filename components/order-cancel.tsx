'use client';
import {useState,type FormEvent} from 'react';
import {money} from '../lib/content';
import {api,formatDate,formatTime,sentence,workStages,type OrderView} from '../lib/order-view';

type Shared={order:OrderView;orderKey:string;update:(order:OrderView)=>void};

function useRequest(update:(order:OrderView)=>void){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function send(work:()=>Promise<OrderView>){
  setBusy(true);setError('');
  try{update(await work())}catch(cause){setError((cause as Error).message)}
  setBusy(false);
 }
 return {busy,error,send};
}

// Pengajuan yang menunggu, jawaban penolakan, atau hasil akhir pembatalan
export function CancelNotice({order,orderKey,update}:Shared){
 const {last}=order.cancel,{busy,error,send}=useRequest(update);
 if(order.status==='batal')return <section className="notice-panel" aria-label="Pembatalan"><h2>{last?.kind==='studio'?'Pesanan tidak dilanjutkan oleh tim':'Pesanan dibatalkan'}</h2>
  {order.cancelReason&&<p>Alasan: {order.cancelReason}</p>}
  {last?.answer&&<p>Jawaban tim: {last.answer}</p>}
  {order.refund>0?<p role="status">{!last||last.refundedAt?<><strong>{money(order.refund)} sudah dikembalikan</strong>{last?.refundedAt&&` pada ${formatTime(last.refundedAt)}`} ke rekening atau dompet digital asal.</>:<><strong>Pengembalian dana {money(order.refund)} sedang diproses.</strong> Dikirim ke rekening atau dompet digital asal paling lambat {formatDate(last.refundBy!)}.</>}</p>:order.paid>0?<p>DP tidak dikembalikan. Draf yang sudah jadi tetap diserahkan lewat WhatsApp.</p>:<p>Tidak ada pembayaran yang perlu dikembalikan.</p>}
 </section>;
 if(last?.status==='ditolak')return order.closedAt?null:<section className="notice-panel" aria-label="Pembatalan"><h2>Pesanan dilanjutkan</h2><p>Pengajuan pembatalan belum bisa disetujui: {sentence(last.answer??'')}</p></section>;
 if(last?.status!=='menunggu')return null;
 return <section className="notice-panel" aria-label="Pembatalan"><h2>Pembatalan sedang diperiksa tim</h2>
  <p>Diajukan {formatTime(last.createdAt)} dengan alasan: {last.reason}</p>
  <p>Tim menjawab paling lambat {formatDate(last.answerBy)}. Pengerjaan dan pembayaran berhenti dulu sampai ada jawaban.</p>
  {error&&<p role="alert">{error}</p>}
  <button className="outline-link" type="button" disabled={busy} onClick={()=>void send(()=>api('orders/cancel/',{key:orderKey,method:'DELETE'}))}>{busy?'Memproses…':'Tarik pengajuan, lanjutkan pesanan'}</button>
 </section>;
}

export function CancelForm({order,orderKey,update}:Shared){
 const {mode,late}=order.cancel,onlyLate=order.status==='lunas',[blamed,setBlamed]=useState(false),lateReason=late&&(onlyLate||blamed),{busy,error,send}=useRequest(update);
 if(!mode)return null;
 function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const fields=new FormData(event.currentTarget);
  void send(()=>api('orders/cancel/',{key:orderKey,body:{mode,kind:lateReason?'terlambat':'pelanggan',reason:fields.get('reason'),consent:fields.has('consent')}}));
 }
 return <section className="block cancel-block"><details><summary>{mode==='langsung'?'Batalkan pesanan':'Ajukan pembatalan'}</summary><form className="stack" onSubmit={submit}>
  {late&&!onlyLate&&<label className="field">Penyebab<select value={lateReason?'terlambat':'pelanggan'} onChange={event=>setBlamed(event.target.value==='terlambat')}><option value="pelanggan">Saya tidak jadi memesan</option><option value="terlambat">Pengerjaan melewati tenggat</option></select></label>}
  <p>{mode==='langsung'?'Belum ada pembayaran, jadi pesanan bisa langsung dibatalkan tanpa biaya. Pesanan yang sudah dibatalkan tidak bisa dibuka kembali.':
   lateReason?'Tim memeriksa penyebabnya paling lambat 2 hari kerja. Bila keterlambatan berasal dari kami, uang yang sudah dibayar kembali 100%. Bila bahan darimu yang terlambat, tenggat mundur tanpa pengembalian dana.':
   workStages.includes(order.status)?'Pengerjaan sudah dimulai. Bila pembatalan disetujui, DP tidak kembali dan draf yang sudah jadi tetap diserahkan. Tim menjawab paling lambat 2 hari kerja.':
   'Pengerjaan belum dimulai. Tim menjawab paling lambat 2 hari kerja, sekaligus menyampaikan jumlah DP yang dikembalikan.'}</p>
  <label className="field">Alasan<textarea name="reason" rows={3} minLength={5} maxLength={300} required/></label>
  <label className="check"><input type="checkbox" name="consent" required/>Saya sudah membaca dan menyetujui ketentuan di atas.</label>
  {error&&<p role="alert">{error}</p>}
  <button className="outline-link" disabled={busy}>{busy?'Mengirim…':mode==='langsung'?'Batalkan pesanan ini':'Kirim pengajuan'}</button>
 </form></details></section>;
}
