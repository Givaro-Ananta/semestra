import {jakartaDate} from './checkout';
import {money} from './content';
import {RequestError} from './guard';
import {notify} from './notices';
import {log,orderByCode,paidTotal,text,type OrderRow} from './orders';
import {all,one,run,transaction} from './store';
import {sentence} from './order-view';
import type {CancelKind,CancelState,CancelView,OrderStatus} from './order-view';

type Row={id:number;orderId:string;kind:CancelKind;stage:OrderStatus;reason:string;status:CancelView['status'];answer:string|null;createdAt:number;answeredAt:number|null;refundedAt:number|null};
const day=86_400_000,maxRequests=3,refundDays=7;
const closed:OrderStatus[]=['selesai','dibagi','batal'];

const lastOf=(orderId:string)=>one<Row>('SELECT * FROM cancellations WHERE orderId=? ORDER BY id DESC LIMIT 1',orderId);
export const pendingCancel=(orderId:string)=>one<Row>("SELECT * FROM cancellations WHERE orderId=? AND status='menunggu'",orderId);

// Sabtu dan Minggu dilewati, libur nasional tidak dihitung otomatis
function workdaysAfter(start:number,count:number){
  let time=start;
  while(count){time+=day;const weekday=new Date(time+7*3_600_000).getUTCDay();if(weekday&&weekday<6)count--}
  return time;
}

// Bukti atau pembayaran yang belum dicocokkan berarti uangnya mungkin sudah dikirim
const unverified=(orderId:string)=>Boolean(one("SELECT 1 FROM invoices i WHERE i.orderId=? AND i.status='open' AND (EXISTS (SELECT 1 FROM file_meta m WHERE m.invoiceId=i.id AND m.rejected IS NULL) OR EXISTS (SELECT 1 FROM payments p WHERE p.invoiceId=i.id AND p.status='review'))",orderId));

// Draf atau tagihan pelunasan yang dikirim sebelum tenggat berarti giliran pelanggan, bukan keterlambatan tim
function onCustomer(order:OrderRow){
  const sent=order.status==='menunggu-pelunasan'?one<{at:number}>("SELECT issuedAt AS at FROM invoices WHERE orderId=? AND kind='pelunasan' AND status='open'",order.id)
    :order.status==='dikerjakan'?one<{at:number}>("SELECT createdAt AS at FROM drafts WHERE orderId=? AND status='menunggu' ORDER BY id DESC LIMIT 1",order.id):null;
  return Boolean(sent&&jakartaDate(new Date(sent.at))<=order.deadline);
}

export function cancelState(order:OrderRow):CancelState{
  const paid=paidTotal(order.id),last=lastOf(order.id),late=paid>0&&!closed.includes(order.status)&&order.deadline<jakartaDate()&&!onCustomer(order);
  const used=one<{count:number}>('SELECT COUNT(*) AS count FROM cancellations WHERE orderId=?',order.id)!.count;
  const free=!closed.includes(order.status)&&last?.status!=='menunggu'&&used<maxRequests&&!order.purgedAt;
  return {
    mode:!free||(order.status==='lunas'&&!late)?null:!paid&&!unverified(order.id)?'langsung':'ajukan',late,
    last:last?{kind:last.kind,stage:last.stage,reason:last.reason,status:last.status,answer:last.answer,createdAt:last.createdAt,answerBy:workdaysAfter(last.createdAt,2),
      refundedAt:last.refundedAt,refundBy:order.refund&&last.answeredAt?last.answeredAt+refundDays*day:null}:null,
  };
}

// Tanggal uang keluar. Pembatalan lama tanpa catatan dianggap dikembalikan saat ditutup
export function refundPaidAt(order:OrderRow){
  if(order.status!=='batal'||!order.refund)return null;
  const last=lastOf(order.id);
  return last?last.refundedAt:order.closedAt;
}
export const refundDue=(order:OrderRow)=>order.status==='batal'&&order.refund>0&&refundPaidAt(order)===null;

// Dipanggil di dalam transaksi
export function closeOrder(order:OrderRow,{kind,reason,refund,actor,answer=null}:{kind:CancelKind;reason:string;refund:number;actor:string;answer?:string|null}){
  const now=Date.now(),{id}=order,request=pendingCancel(id),paid=paidTotal(id);
  if(unverified(id))throw new RequestError('Masih ada pembayaran yang belum dicocokkan. Terima atau tolak dulu buktinya.',409);
  run("UPDATE invoices SET status='void',voidNote='Pesanan dibatalkan' WHERE orderId=? AND status='open'",id);
  run("UPDATE orders SET status='batal',cancelReason=?,refund=?,closedAt=? WHERE id=?",reason,refund,now,id);
  if(request)run("UPDATE cancellations SET status='disetujui',answer=?,answeredAt=? WHERE id=?",answer,now,request.id);
  else run("INSERT INTO cancellations(orderId,kind,stage,reason,status,answer,createdAt,answeredAt) VALUES(?,?,?,?,'disetujui',?,?,?)",id,kind,order.status,reason,answer,now,now);
  const declined=kind==='studio'&&['diskusi','terdaftar'].includes(order.status);
  log(id,actor,`${request?'Pembatalan disetujui':declined?'Pesanan tidak dapat diterima':'Pesanan dibatalkan'}: ${paid?sentence(reason):reason}${paid?` Pengembalian dana ${money(refund)}.`:''}`,true);
  notify(id,refund?`Dibatalkan. Kirim pengembalian dana ${money(refund)} ke rekening asal, paling lambat ${refundDays} hari.`:`Pesanan dibatalkan ${kind==='studio'?'tim':'pelanggan'}.`);
}

export function requestCancel(code:string,body:Record<string,unknown>){
  const reason=text(body.reason,300),kind=body.kind==='terlambat'?'terlambat':'pelanggan';
  if(reason.length<5)throw new RequestError('Tulis alasan pembatalan, 5 sampai 300 karakter.',400);
  if(body.consent!==true)throw new RequestError('Centang persetujuan ketentuan pembatalan dulu.',400);
  transaction(()=>{
    const order=orderByCode(code)!,{mode,late}=cancelState(order);
    if(!mode)throw new RequestError('Pesanan ini tidak bisa dibatalkan dari halaman ini. Hubungi admin.',409);
    if(kind==='terlambat'?!late:order.status==='lunas')throw new RequestError('Alasan pembatalan ini tidak berlaku untuk tahap pesanan sekarang.',409);
    // Cara yang dilihat pelanggan harus sama dengan keadaan sekarang, misalnya DP baru saja diterima
    if(body.mode!==mode)throw new RequestError('Tahap pesanan baru saja berubah. Baca lagi ketentuannya, lalu kirim ulang.',409);
    if(mode==='langsung')return closeOrder(order,{kind,reason,refund:0,actor:'Pelanggan'});
    run("INSERT INTO cancellations(orderId,kind,stage,reason,createdAt) VALUES(?,?,?,?,?)",order.id,kind,order.status,reason,Date.now());
    log(order.id,'Pelanggan',`Pembatalan diajukan: ${reason}`,true);
    notify(order.id,'Pelanggan mengajukan pembatalan. Jawab paling lambat 2 hari kerja.');
  });
}

export function withdrawCancel(code:string){
  transaction(()=>{
    if(!run("UPDATE cancellations SET status='ditarik',answeredAt=? WHERE orderId=? AND status='menunggu'",Date.now(),code))throw new RequestError('Pengajuan ini sudah dijawab. Muat ulang halaman.',409);
    log(code,'Pelanggan','Pengajuan pembatalan ditarik. Pesanan dilanjutkan.',true);
    notify(code,'Pengajuan pembatalan ditarik pelanggan. Pesanan dilanjutkan.');
  });
}

// Pihak yang batal atau terlambat menentukan pengembaliannya, sesuai ketentuan layanan
export function refundFor(order:OrderRow,kind:CancelKind,value:unknown){
  const paid=paidTotal(order.id);
  if(kind!=='pelanggan')return paid;
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0||value>paid)throw new RequestError(`Pengembalian dana harus antara Rp0 dan ${money(paid)}.`,400);
  return value;
}

export function answerCancel(order:OrderRow,actor:string,body:Record<string,unknown>){
  const request=pendingCancel(order.id),answer=text(body.note,300);
  if(!request)throw new RequestError('Tidak ada pengajuan pembatalan yang menunggu.',409);
  if(body.approve===true)return closeOrder(order,{kind:request.kind,reason:request.reason,refund:refundFor(order,request.kind,body.refund),actor,answer:answer||null});
  if(!answer)throw new RequestError('Tulis alasan penolakan untuk pelanggan, maksimal 300 karakter.',400);
  run("UPDATE cancellations SET status='ditolak',answer=?,answeredAt=? WHERE id=?",answer,Date.now(),request.id);
  log(order.id,actor,`Pengajuan pembatalan ditolak: ${answer}`,true);
}

export function markRefunded(order:OrderRow,actor:string){
  if(!refundDue(order))throw new RequestError('Tidak ada pengembalian dana yang menunggu dikirim.',409);
  run("UPDATE cancellations SET refundedAt=? WHERE id=?",Date.now(),lastOf(order.id)!.id);
  log(order.id,actor,`Pengembalian dana ${money(order.refund)} sudah dikirim ke rekening asal.`,true);
}

export const openRequests=()=>new Set(all<{orderId:string}>("SELECT orderId FROM cancellations WHERE status='menunggu'").map(row=>row.orderId));
