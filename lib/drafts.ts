import {money,services} from './content';
import {pendingCancel} from './cancel';
import {RequestError} from './guard';
import {notify} from './notices';
import {log,orderByCode,parseExtras,parseItems,readLink,text,type OrderRow} from './orders';
import {all,one,run,transaction} from './store';
import {freeRevisions,revisionFee,sentence,type DraftView} from './order-view';

type Draft={id:number;orderId:string;url:string;status:DraftView['status']|'ditolak'|'diganti';request:string|null;answer:string|null;createdAt:number;answeredAt:number|null};
const drafting=['dikerjakan','revisi'];

// Hanya draf terakhir yang berlaku
export const latestDraft=(orderId:string)=>one<Draft>('SELECT * FROM drafts WHERE orderId=? ORDER BY id DESC LIMIT 1',orderId);
const addDraft=(orderId:string,url:string,answer:string|null=null)=>one<{id:number}>('INSERT INTO drafts(orderId,url,answer,createdAt) VALUES(?,?,?,?) RETURNING id',orderId,url,answer,Date.now())!.id;
const answerDraft=(id:number,status:Draft['status'],request:string|null=null)=>run('UPDATE drafts SET status=?,request=COALESCE(?,request),answeredAt=COALESCE(answeredAt,?) WHERE id=?',status,request,Date.now(),id);

export function draftView(orderId:string):DraftView|null{
  const draft=latestDraft(orderId);
  if(!draft)return null;
  const {id,url,status,request,answer,createdAt,answeredAt}=draft;
  return {id,url,status:status as DraftView['status'],request,answer,createdAt,answeredAt,files:all<{fileId:string}>('SELECT fileId FROM revision_files WHERE draftId=?',id).map(file=>file.fileId)};
}

export function requireDraftOpen(order:OrderRow){
  const draft=latestDraft(order.id);
  if(!drafting.includes(order.status)||draft?.status!=='menunggu')throw new RequestError('Tidak ada draf yang menunggu jawabanmu. Muat ulang halaman.',409);
  if(pendingCancel(order.id))throw new RequestError('Pengajuan pembatalanmu sedang diperiksa. Tarik dulu bila ingin melanjutkan pesanan.',409);
  return draft;
}

// Jawaban pelanggan atas draf: setuju atau minta revisi
export function replyDraft(id:string,body:Record<string,unknown>){
  transaction(()=>{
    const order=orderByCode(id)!,draft=requireDraftOpen(order);
    if(body.draft!==draft.id)throw new RequestError('Tim baru saja mengirim draf yang lebih baru. Periksa dulu draf itu.',409);
    if(body.approve===true){
      if(body.consent!==true)throw new RequestError('Centang dulu bahwa hasilnya sudah kamu periksa.',400);
      if(one('SELECT 1 FROM revision_files WHERE draftId=?',draft.id))throw new RequestError('Masih ada lampiran revisi. Hapus dulu lampirannya, atau kirim sebagai permintaan revisi.',409);
      answerDraft(draft.id,'disetujui');
      log(id,'Pelanggan','Draf disetujui.',true);
      notify(id,'Pelanggan menyetujui draf. Kirim ke cek kualitas.');
      return;
    }
    const request=text(body.request,1500);
    if(request.length<10)throw new RequestError('Tulis bagian yang perlu diperbaiki, minimal 10 huruf dan maksimal 1.500 huruf.',400);
    const fee=addRevision(order,body.service,paid=>{
      if(body.fee!==paid||body.consent!==true)throw new RequestError(`Revisi ini berbayar ${money(paid)}. Muat ulang halaman, lalu setujui biayanya.`,409);
    });
    answerDraft(draft.id,'revisi',request);
    notify(id,`Pelanggan meminta revisi ke-${order.revisions+1}${fee?`, berbayar ${money(fee)}`:''}.`);
  });
}

// Menambah hitungan revisi. Setelah jatah gratis habis, biayanya masuk ke tagihan pelunasan
export function addRevision(order:OrderRow,serviceId:unknown,agree?:(fee:number)=>void,actor='Pelanggan'){
  const count=order.revisions+1;
  let fee=0;
  if(count>freeRevisions){
    const service=services.find(entry=>entry.id===serviceId&&parseItems(order).some(item=>item.id===entry.id));
    if(!service)throw new RequestError('Pilih layanan yang direvisi untuk menentukan biayanya.',400);
    fee=revisionFee(service);
    agree?.(fee);
    run('UPDATE orders SET extras=? WHERE id=?',JSON.stringify([...parseExtras(order),{label:`Revisi ke-${count} ${service.title}`,amount:fee}]),order.id);
  }
  run("UPDATE orders SET status='revisi',revisions=?,checkedBy=NULL WHERE id=?",count,order.id);
  log(order.id,actor,fee?`Revisi ke-${count}, biaya ${money(fee)} masuk ke invoice pelunasan.`:`Revisi ${count} dari ${freeRevisions} revisi gratis.`,true);
  return fee;
}

// Dipanggil di dalam transaksi runAction
export function draftAction(actor:string,order:OrderRow,body:Record<string,unknown>){
  const draft=latestDraft(order.id);
  if(!drafting.includes(order.status))throw new RequestError('Draf hanya bisa diatur selama pesanan dikerjakan.',409);
  if(body.action==='draft'){
    const id=addDraft(order.id,readLink(body.link));
    if(draft?.status==='menunggu'){
      run('UPDATE revision_files SET draftId=? WHERE draftId=?',id,draft.id);
      answerDraft(draft.id,'diganti');
    }
    log(order.id,actor,draft?.status==='menunggu'?'Tautan draf diganti.':'Draf dikirim, menunggu diperiksa pelanggan.',true);
    return;
  }
  // Permintaan yang ternyata pekerjaan baru: jatah dan biayanya dikembalikan
  if(order.status!=='revisi'||draft?.status!=='revisi')throw new RequestError('Tidak ada permintaan revisi yang bisa ditolak.',409);
  const reason=text(body.note,300);
  if(!reason)throw new RequestError('Alasan wajib diisi, maksimal 300 karakter.',400);
  const extras=parseExtras(order),paid=extras.findIndex(extra=>extra.label.startsWith(`Revisi ke-${order.revisions} `));
  if(paid>=0)extras.splice(paid,1);
  run('UPDATE orders SET revisions=revisions-1,extras=?,status=? WHERE id=?',JSON.stringify(extras),order.revisions>1?'revisi':'dikerjakan',order.id);
  run("UPDATE drafts SET status='ditolak' WHERE id=?",draft.id);
  addDraft(order.id,draft.url,reason);
  log(order.id,actor,`Permintaan revisi ke-${order.revisions} tidak dikerjakan: ${sentence(reason)} Jatahnya dikembalikan.`,true);
}

// Persetujuan lewat WhatsApp dicatat admin
export function approveDraft(order:OrderRow,actor:string,chat:boolean){
  if(!drafting.includes(order.status))return;
  const draft=latestDraft(order.id);
  if(draft?.status==='disetujui')return;
  if(!chat)throw new RequestError(draft?'Pelanggan belum menyetujui drafnya.':'Kirim drafnya dulu, atau centang bila pelanggan sudah menyetujui lewat WhatsApp.',409);
  if(draft)answerDraft(draft.id,'disetujui');
  log(order.id,actor,'Draf disetujui pelanggan lewat WhatsApp.',true);
}

// Revisi yang diminta lewat WhatsApp menutup draf terakhir
export function closeDraft(orderId:string,request:string){
  const draft=latestDraft(orderId);
  if(draft&&['menunggu','disetujui','revisi'].includes(draft.status))answerDraft(draft.id,'revisi',request||(draft.status==='revisi'?null:'Diminta lewat WhatsApp.'));
}
