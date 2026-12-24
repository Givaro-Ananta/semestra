import {beforeWork,type InvoiceKind} from './order-view';
import type {OrderRow} from './orders';
import {all,one} from './store';

// Sabtu dan Minggu dilewati, libur nasional tidak dihitung otomatis
export function workdaysAfter(start:number,count:number){
  let time=start;
  while(count){time+=86_400_000;const weekday=new Date(time+7*3_600_000).getUTCDay();if(weekday&&weekday<6)count--}
  return time;
}

// Hari ke berapa menurut waktu Jakarta
const dayOf=(at:number)=>Math.floor((at+7*3_600_000)/86_400_000);
const eventAt=(orderId:string,pattern:string)=>one<{at:number|null}>('SELECT MAX(at) AS at FROM events WHERE orderId=? AND text LIKE ?',orderId,pattern)!.at;

// Rentang waktu saat pesanan menunggu pelanggan
function waits(order:OrderRow,now:number){
  const list:[number,number][]=[];
  const invoices=all<{number:string;kind:InvoiceKind;status:string;issuedAt:number;paidAt:number|null;proofAt:number|null}>(`SELECT i.number,i.kind,i.status,i.issuedAt,r.receivedAt AS paidAt,
    (SELECT MIN(f.createdAt) FROM file_meta m JOIN files f ON f.id=m.fileId WHERE m.invoiceId=i.id AND m.rejected IS NULL) AS proofAt
    FROM invoices i LEFT JOIN receipts r ON r.invoiceId=i.id WHERE i.orderId=?`,order.id);
  const paidAt=(kind:InvoiceKind)=>invoices.find(invoice=>invoice.kind===kind&&invoice.paidAt)?.paidAt??null,dp=paidAt('dp'),final=paidAt('pelunasan');
  for(const {number,kind,status,issuedAt,paidAt,proofAt} of invoices){
    // Biaya tambahan baru menahan penyerahan file setelah pesanan lunas
    if(kind==='tambahan'&&!final)continue;
    // Setelah bukti masuk, giliran tim yang mengecek
    const end=proofAt??paidAt??(status==='void'?eventAt(order.id,`Invoice ${number} dibatalkan:%`)??issuedAt:now);
    list.push([kind==='tambahan'?Math.max(issuedAt,final!):issuedAt,end]);
  }
  const sent=one<{at:number}>('SELECT at FROM materials_sent WHERE orderId=?',order.id)?.at;
  if(dp&&sent)list.push([dp,sent]);
  else if(dp&&order.source==='web'&&!order.materials)list.push([dp,beforeWork.includes(order.status)?now:eventAt(order.id,'Pengerjaan dimulai.')??dp]);
  for(const {createdAt,answeredAt} of all<{createdAt:number;answeredAt:number|null}>('SELECT createdAt,answeredAt FROM drafts WHERE orderId=?',order.id))list.push([createdAt,answeredAt??now]);
  // Pengerjaan berhenti selama pengajuan pembatalan diperiksa, paling lama sampai batas janji jawabannya
  for(const {createdAt,answeredAt} of all<{createdAt:number;answeredAt:number|null}>('SELECT createdAt,answeredAt FROM cancellations WHERE orderId=?',order.id))list.push([createdAt,Math.min(answeredAt??now,workdaysAfter(createdAt,2))]);
  return list;
}

// Terlambat karena tim. Tenggat mundur sebanyak hari menunggu pelanggan, tetapi keterlambatan yang sudah terjadi tidak terhapus
export function teamLate(order:OrderRow,now=Date.now()){
  // Tenggat yang disepakati ulang sudah memperhitungkan waktu sebelumnya
  const since=eventAt(order.id,'Tenggat menjadi %')??0;
  const list=waits(order,now).map(([start,end]):[number,number]=>[Math.max(start,since),end]).filter(([start,end])=>end>start).sort((a,b)=>a[0]-b[0]);
  let due=Date.parse(order.deadline)/86_400_000,until=0;
  for(const [from,to] of list){
    const start=Math.max(from,until);
    if(to<=start)continue;
    if(dayOf(start)>due)break;
    const days=dayOf(to)-dayOf(start);
    // Jawaban yang melewati tenggat memberi tim paling sedikit satu hari untuk melanjutkan
    if(days)due=Math.max(due+days,dayOf(to)>=due?dayOf(to)+1:0);
    until=to;
  }
  return dayOf(now)>due;
}
