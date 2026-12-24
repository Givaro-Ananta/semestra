import {daysUntil,itemLabel,jakartaDate,orderRate,quoteFixedOrder} from './checkout';
import {money} from './content';
import {RequestError} from './guard';
import {answerCancel,closeOrder,markRefunded,openRequests,pendingCancel,refundDue,refundFor,refundPaidAt} from './cancel';
import {addRevision,approveDraft,closeDraft,draftAction} from './drafts';
import {teamLate} from './lateness';
import {closePayments,refreshOrder} from './midtrans';
import {notify} from './notices';
import {acceptInvoice,chosenMethod,createOrder,eraseCustomer,invoicesOf,issueInvoice,log,orderByCode,orderValue,orderView,paidTotal,parseExtras,parseItems,readLink,setStatus,text,type OrderRow} from './orders';
import {all,isSandbox,one,run,transaction} from './store';
import {requireFinance} from './auth';
import {formatDate,isMethod,methodLabel,payState,statusLabel,type AdminOrder,type CancelKind,type EventView,type Member,type OrderStatus,type OrderSummary} from './order-view';

type Actor={id:number;name:string;role:string};
type Share={id:number;share:number};
const working:OrderStatus[]=['dikerjakan','revisi','cek-kualitas'],closed:OrderStatus[]=['selesai','dibagi','batal'];
const names=()=>new Map(all<{id:number;name:string}>('SELECT id,name FROM users').map(user=>[user.id,user.name]));
const parseShares=(order:OrderRow)=>JSON.parse(order.assignees) as Share[];

// Persentase bagi hasil hanya ada di environment server, tidak di kode
function honorSplit(){
  const parts=(process.env.HONOR_SPLIT??'').split(',').map(Number),[cash,role,production]=parts;
  return parts.length===3&&parts.every(part=>Number.isInteger(part)&&part>=0)&&cash+role+production===100?{cash,role,production}:null;
}

function amount(value:unknown,min:number,max=100_000_000){
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min||value>max)throw new RequestError(`Nominal harus antara ${money(min)} dan ${money(max)}.`,400);
  return value;
}
function dueDays(value:unknown){
  if(typeof value!=='number'||!Number.isInteger(value)||value<1||value>30)throw new RequestError('Batas bayar harus 1-30 hari.',400);
  return value;
}
function required(value:unknown,max:number,label:string){
  const result=text(value,max);
  if(!result)throw new RequestError(`${label} wajib diisi, maksimal ${max} karakter.`,400);
  return result;
}
function expect(order:OrderRow,allowed:OrderStatus[]){
  if(!allowed.includes(order.status))throw new RequestError(`Tindakan ini tidak bisa dilakukan saat status ${statusLabel[order.status]}.`,409);
}

export function members():Member[]{
  const active=all<{assignees:string}>("SELECT assignees FROM orders WHERE status IN ('dikerjakan','revisi','cek-kualitas')").flatMap(order=>(JSON.parse(order.assignees) as Share[]).map(share=>share.id));
  return all<{id:number;name:string;ready:number}>('SELECT id,name,password IS NOT NULL AS ready FROM users WHERE active=1 ORDER BY name').map(({id,name,ready})=>({id,name,ready:Boolean(ready),activeProjects:active.filter(user=>user===id).length}));
}

// Pengecek: anggota di luar pengerja. Bila tidak ada, cek silang oleh anggota selain yang mengirim hasil.
// Akun tanpa kata sandi belum bisa mengecek
function checkers(order:OrderRow){
  if(order.status!=='cek-kualitas')return [];
  const assigned=parseShares(order).map(share=>share.id),ready=members().filter(member=>member.ready);
  const sender=one<{actor:string}>('SELECT actor FROM events WHERE orderId=? AND text=? ORDER BY id DESC LIMIT 1',order.id,`Status menjadi ${statusLabel['cek-kualitas']}.`)?.actor;
  const outside=ready.filter(member=>!assigned.includes(member.id)),cross=ready.filter(member=>member.name!==sender);
  return (outside.length?outside:cross.length?cross:ready).map(({id,name})=>({id,name}));
}

export function listOrders():OrderSummary[]{
  const people=names(),asking=openRequests();
  const drafts=new Map(all<{orderId:string;status:string}>('SELECT orderId,status FROM drafts WHERE id IN (SELECT MAX(id) FROM drafts GROUP BY orderId)').map(row=>[row.orderId,row.status]));
  const flagged=new Set(all<{orderId:string}>("SELECT i.orderId FROM payments p JOIN invoices i ON i.id=p.invoiceId WHERE p.status='review'").map(row=>row.orderId));
  const proofs=new Set(all<{orderId:string}>("SELECT i.orderId FROM invoices i WHERE i.status='open' AND EXISTS (SELECT 1 FROM file_meta m WHERE m.invoiceId=i.id AND m.rejected IS NULL)").map(row=>row.orderId));
  const late=new Set(all<{orderId:string}>("SELECT orderId FROM invoices WHERE status='open' AND dueAt<?",Date.now()).map(row=>row.orderId));
  return all<OrderRow>('SELECT * FROM orders ORDER BY createdAt DESC LIMIT 1000').map(order=>{
   const paid=paidTotal(order.id);
   return {
    code:order.id,name:order.name,status:order.status,items:parseItems(order),deadline:order.deadline,total:order.total,createdAt:order.createdAt,
    pay:payState({status:order.status,paid,balance:order.total===null?null:Math.max(0,orderValue(order)-paid)}),
    assignees:parseShares(order).map(share=>people.get(share.id)??'?'),
    alert:asking.has(order.id)?'Minta batal':refundDue(order)?'Refund belum dikirim':flagged.has(order.id)?'Pembayaran perlu ditinjau':proofs.has(order.id)?'Bukti bayar masuk':late.has(order.id)?'Lewat batas bayar':order.status==='terdaftar'?'Perlu diterima':
      [...working,'dp-diterima'].includes(order.status)&&order.deadline<jakartaDate()&&teamLate(order)?'Lewat tenggat':({'dp-diterima':'Tentukan pengerja','cek-kualitas':order.checkedBy?'Kirim tagihan pelunasan':'Perlu dicek',lunas:paid<orderValue(order)?'Menunggu biaya tambahan':'Serahkan file',...(drafts.get(order.id)==='disetujui'?{dikerjakan:'Draf disetujui',revisi:'Draf disetujui'}:drafts.get(order.id)==='revisi'?{revisi:'Revisi diminta'}:{})} as Partial<Record<OrderStatus,string>>)[order.status]??'',
   };
  });
}

export function adminView(order:OrderRow):AdminOrder{
  const people=names();
  return {
    ...orderView(order),key:order.key,source:order.source,checkedBy:order.checkedBy,checkers:checkers(order),keepData:Boolean(order.keepData),purged:order.purgedAt!==null,split:honorSplit(),
    assignees:parseShares(order).map(share=>({...share,name:people.get(share.id)??'?'})),
    events:all<EventView>('SELECT at,actor,text,shared FROM events WHERE orderId=? ORDER BY id DESC',order.id).map(event=>({...event})),
  };
}

const saveResult=(id:string,url:string)=>run('INSERT INTO results(orderId,url) VALUES(?,?) ON CONFLICT(orderId) DO UPDATE SET url=excluded.url',id,url);

export async function runAction(actor:Actor,body:Record<string,unknown>){
  if(body.action==='create')return createOrder(body,'admin',actor.name).id;
  const code=text(body.code,20);
  const find=()=>{
    const order=orderByCode(code);
    if(!order)throw new RequestError('Pesanan tidak ditemukan.',404);
    return order;
  };
  if(body.action==='erase'){
    requireFinance(actor);
    const order=find();
    expect(order,closed);
    if(refundDue(order))throw new RequestError('Kirim dan tandai dulu pengembalian dananya.',409);
    if(!order.purgedAt)eraseCustomer(order);
    return code;
  }
  // QRIS bisa saja baru dibayar saat admin menekan tombol
  const settles=['receive','void','cancel','cancel-answer'].includes(String(body.action));
  if(settles)await refreshOrder(code);
  transaction(()=>{
    const order=find();
    if(order.purgedAt&&body.action!=='shared'&&body.action!=='refund-sent')throw new RequestError('Data pesanan ini sudah dihapus.',409);
    applyAction(actor,order,body);
  });
  if(settles)await closePayments(code);
  return code;
}

function applyAction(actor:Actor,order:OrderRow,body:Record<string,unknown>){
  const {id}=order,note=(message:string,shared=false)=>log(id,actor.name,message,shared);
  const openInvoice=()=>{
    const invoice=invoicesOf(id).find(entry=>entry.number===body.invoice);
    if(invoice?.status!=='open')throw new RequestError('Invoice ini sudah dibayar atau dibatalkan.',409);
    return invoice;
  };
  const finalIssued=()=>invoicesOf(id).some(entry=>entry.kind==='pelunasan'&&entry.status!=='void');

  // Pekerjaan berhenti dulu selama pengajuan pembatalan belum dijawab
  if(['quote','assign','progress','revision','draft','revision-reject','extra','extra-remove','check','final','complete','cancel'].includes(String(body.action))&&pendingCancel(id))throw new RequestError('Jawab dulu pengajuan pembatalan pelanggan.',409);

  switch(body.action){
    case 'quote':{
      requireFinance(actor);
      expect(order,['diskusi','terdaftar']);
      if(daysUntil(order.deadline)===null)throw new RequestError('Tenggatnya sudah lewat. Sepakati tenggat baru, lalu ubah di Tindakan lain.',409);
      const total=amount(body.total,1000),rate=body.rate==='express'?'express':'regular';
      run('UPDATE orders SET total=?,rate=? WHERE id=?',total,rate,id);
      if(order.status==='terdaftar'&&!invoicesOf(id).length)note('Pesanan diterima tim.',true);
      issueInvoice({...order,total,rate},'dp',dueDays(body.dueDays),actor.name);
      return;
    }
    case 'receive':{
      requireFinance(actor);
      const invoice=openInvoice();
      if(body.checked!==true)throw new RequestError('Cocokkan dulu dengan mutasi merchant.',400);
      // Pilihan pelanggan didahulukan. Admin hanya mengisinya bila pembayaran tidak lewat website
      const method=chosenMethod(invoice.id)??(isMethod(body.method)?body.method:null);
      if(!method)throw new RequestError('Pilih uangnya masuk lewat QR atau transfer GoPay.',400);
      acceptInvoice(invoice.id,`${methodLabel[method]}, ${isSandbox()?'uji coba, bukan pembayaran asli':'dicek di mutasi'}`,actor.name);
      return;
    }
    case 'reject-proof':{
      requireFinance(actor);
      const invoice=openInvoice(),reason=required(body.note,200,'Alasan');
      if(!run('UPDATE file_meta SET rejected=? WHERE invoiceId=? AND rejected IS NULL',reason,invoice.id))throw new RequestError('Tidak ada bukti yang menunggu dicek.',409);
      note(`Bukti bayar invoice ${invoice.number} belum cocok: ${reason}`,true);
      return;
    }
    case 'void':{
      requireFinance(actor);
      const invoice=openInvoice(),reason=required(body.note,200,'Alasan');
      if(one('SELECT 1 FROM file_meta WHERE invoiceId=? AND rejected IS NULL',invoice.id))throw new RequestError('Pelanggan sudah mengirim bukti bayar untuk tagihan ini. Terima atau tolak dulu buktinya.',409);
      run("UPDATE invoices SET status='void',voidNote=? WHERE id=?",reason,invoice.id);
      if(invoice.kind==='dp')setStatus(id,'terdaftar');
      if(invoice.kind==='pelunasan')setStatus(id,'cek-kualitas');
      note(`Invoice ${invoice.number} dibatalkan: ${reason}`,true);
      return;
    }
    case 'assign':{
      expect(order,['dp-diterima',...working]);
      const people=names(),input=Array.isArray(body.assignees)?body.assignees:[];
      const shares=input.map((entry):Share=>({id:Number(entry?.id),share:Number(entry?.share)}));
      if(!shares.length||shares.length>3||new Set(shares.map(share=>share.id)).size!==shares.length||
        shares.some(share=>!people.has(share.id)||!Number.isInteger(share.share)||share.share<1)||shares.reduce((sum,share)=>sum+share.share,0)!==100){
        throw new RequestError('Pilih PJ Proyek dan pastikan jumlah porsinya 100%.',400);
      }
      // Pemeriksa yang baru ikut mengerjakan tidak lagi dihitung sebagai pemeriksa
      const before=parseShares(order),recheck=order.checkedBy!==null&&shares.some(share=>people.get(share.id)===order.checkedBy&&!before.some(old=>old.id===share.id));
      run('UPDATE orders SET assignees=?,checkedBy=? WHERE id=?',JSON.stringify(shares),recheck?null:order.checkedBy,id);
      if(recheck)note('Hasil perlu dicek ulang karena pemeriksanya ikut mengerjakan.');
      note('PJ Proyek: '+shares.map(share=>`${people.get(share.id)} ${share.share}%`).join(', ')+'.');
      if(order.status==='dp-diterima'){setStatus(id,'dikerjakan');note('Pengerjaan dimulai.',true)}
      return;
    }
    case 'progress':{
      expect(order,working);
      if(body.status!=='dikerjakan'&&body.status!=='cek-kualitas')throw new RequestError('Status tidak dikenal.',400);
      if(body.status==='cek-kualitas')approveDraft(order,actor.name,body.chat===true);
      run('UPDATE orders SET status=?,checkedBy=NULL WHERE id=?',body.status,id);
      note(`Status menjadi ${statusLabel[body.status]}.`,true);
      if(body.status==='cek-kualitas')notify(id,'Siap dicek anggota yang tidak mengerjakannya, paling lambat 1x24 jam.');
      return;
    }
    // Revisi yang diminta di luar website
    case 'revision':{
      expect(order,working);
      const request=text(body.text,1500);
      addRevision(order,body.service,undefined,actor.name);
      closeDraft(id,request);
      if(request)note(`Permintaan revisi lewat WhatsApp: ${request}`);
      return;
    }
    case 'draft':
    case 'revision-reject':
      draftAction(actor.name,order,body);
      return;
    case 'extra':{
      requireFinance(actor);
      const extra={label:required(body.label,120,'Keterangan'),amount:amount(body.amount,500)};
      if(body.separate===true){
        expect(order,['dp-diterima',...working,'menunggu-pelunasan','lunas']);
        issueInvoice(order,'tambahan',dueDays(body.dueDays),actor.name,extra);
        return;
      }
      if(finalIssued())throw new RequestError('Invoice pelunasan sudah terbit. Buat invoice tambahan.',409);
      expect(order,['menunggu-dp','dp-diterima',...working]);
      if(parseExtras(order).length>=20)throw new RequestError('Biaya tambahan sudah terlalu banyak.',409);
      run('UPDATE orders SET extras=? WHERE id=?',JSON.stringify([...parseExtras(order),extra]),id);
      note(`Biaya tambahan disepakati: ${extra.label}, ${money(extra.amount)}.`,true);
      return;
    }
    case 'extra-remove':{
      requireFinance(actor);
      if(finalIssued())throw new RequestError('Invoice pelunasan sudah terbit.',409);
      const extras=parseExtras(order),[removed]=extras.splice(typeof body.index==='number'&&body.index>=0?body.index:extras.length,1);
      if(!removed||removed.label!==body.label)throw new RequestError('Biaya tambahan tidak ditemukan. Muat ulang pesanan.',409);
      run('UPDATE orders SET extras=? WHERE id=?',JSON.stringify(extras),id);
      note(`Biaya tambahan dihapus: ${removed.label}, ${money(removed.amount)}.`,true);
      return;
    }
    case 'check':{
      expect(order,['cek-kualitas']);
      const allowed=checkers(order);
      if(!allowed.some(member=>member.id===actor.id))throw new RequestError(`Hasil ini dicek ${allowed.map(member=>member.name).join(' atau ')}.`,403);
      run('UPDATE orders SET checkedBy=? WHERE id=?',actor.name,id);
      note('Hasil lolos cek kualitas.');
      return;
    }
    case 'final':{
      requireFinance(actor);
      expect(order,['cek-kualitas']);
      if(!order.checkedBy)throw new RequestError('Hasil belum lolos cek kualitas.',409);
      issueInvoice(order,'pelunasan',dueDays(body.dueDays),actor.name);
      return;
    }
    case 'complete':{
      expect(order,['lunas']);
      if(invoicesOf(id).some(entry=>entry.status==='open'))throw new RequestError('Masih ada invoice tambahan yang belum dibayar.',409);
      const link=body.chat===true?null:readLink(body.link);
      if(link)saveResult(id,link);
      run("UPDATE orders SET status='selesai',closedAt=? WHERE id=?",Date.now(),id);
      note(link?'File hasil diserahkan di halaman pesanan. Pesanan selesai.':'File hasil diserahkan lewat WhatsApp. Pesanan selesai.',true);
      return;
    }
    case 'result':{
      expect(order,['selesai','dibagi']);
      if(order.purgedAt)throw new RequestError('Data pesanan ini sudah dihapus.',409);
      saveResult(id,readLink(body.link));
      note('Tautan file hasil diperbarui.',true);
      return;
    }
    case 'shared':{
      requireFinance(actor);
      expect(order,['selesai']);
      setStatus(id,'dibagi');
      note('Bagi hasil sudah ditransfer.');
      return;
    }
    case 'cancel':{
      requireFinance(actor);
      if(closed.includes(order.status))throw new RequestError('Pesanan ini sudah ditutup.',409);
      if(!['pelanggan','terlambat','studio'].includes(String(body.kind)))throw new RequestError('Pilih pihak yang membatalkan.',400);
      const kind=body.kind as CancelKind;
      closeOrder(order,{kind,reason:required(body.reason,300,'Alasan'),refund:refundFor(order,kind,body.refund),actor:actor.name});
      return;
    }
    case 'cancel-answer':
      requireFinance(actor);
      answerCancel(order,actor.name,body);
      return;
    case 'refund-sent':
      requireFinance(actor);
      if(body.checked!==true)throw new RequestError('Pastikan dulu dananya sudah ditransfer.',400);
      markRefunded(order,actor.name);
      return;
    case 'deadline':{
      if(closed.includes(order.status))throw new RequestError('Pesanan ini sudah ditutup.',409);
      const deadline=text(body.deadline,10),reason=required(body.note,200,'Alasan');
      if(daysUntil(deadline)===null)throw new RequestError('Tenggat harus hari ini atau setelahnya.',400);
      run('UPDATE orders SET deadline=? WHERE id=?',deadline,id);
      // Selama belum ditagih, paket dan harga katalog ikut tenggat baru
      if(['diskusi','terdaftar'].includes(order.status)){
        const items=parseItems(order),quote=order.source==='web'?quoteFixedOrder(items,deadline):null;
        run('UPDATE orders SET rate=?,total=? WHERE id=?',orderRate(items,deadline),quote?.total??order.total,id);
      }
      note(`Tenggat menjadi ${formatDate(deadline)}: ${reason}`,true);
      return;
    }
    case 'keep':
      run('UPDATE orders SET keepData=? WHERE id=?',body.value===true?1:0,id);
      note(body.value===true?'Pelanggan meminta datanya disimpan.':'Data dihapus otomatis setelah 30 hari.');
      return;
    case 'note':
      note(required(body.text,500,'Catatan'));
      return;
    default:throw new RequestError('Tindakan tidak dikenal.',400);
  }
}

// Sel yang diawali tanda rumus diberi petik supaya tidak dijalankan aplikasi spreadsheet
const cell=(value:string|number|null)=>{
  const content=String(value??'');
  return `"${(typeof value==='string'&&/^[=+\-@\t\r]/.test(content)?"'"+content:content).replace(/"/g,'""')}"`;
};
const table=(rows:(string|number|null)[][])=>'\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';

export function exportCsv(kind:string|null,month:string|null){
  if(!month||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw new RequestError('Pilih bulan ekspor.',400);
  const inMonth=(time:number|null)=>time!==null&&jakartaDate(new Date(time)).startsWith(month);
  const label=(order:{items:string})=>(JSON.parse(order.items) as Parameters<typeof itemLabel>[0][]).map(itemLabel).join('; ');
  if(kind==='kas'){
    const income=all<{receivedAt:number;amount:number;receipt:string;invoice:string;kind:string;code:string;items:string;method:string}>(`SELECT r.receivedAt,r.amount,r.number AS receipt,i.number AS invoice,i.kind,o.id AS code,o.items,r.method
      FROM receipts r JOIN invoices i ON i.id=r.invoiceId JOIN orders o ON o.id=i.orderId`).filter(row=>inMonth(row.receivedAt))
      .map(row=>({at:row.receivedAt,row:[jakartaDate(new Date(row.receivedAt)),({dp:'DP',pelunasan:'Pelunasan',tambahan:'Biaya tambahan'} as Record<string,string>)[row.kind],row.invoice,row.receipt,`${row.code} ${label(row)}`,row.amount,null,row.method]}));
    const refunds=all<OrderRow>("SELECT * FROM orders WHERE status='batal' AND refund>0").map(order=>({order,at:refundPaidAt(order)})).filter(entry=>inMonth(entry.at))
      .map(({order,at})=>({at:at!,row:[jakartaDate(new Date(at!)),'Pengembalian dana',null,null,`${order.id} ${label(order)}`,null,order.refund,null]}));
    return table([['Tanggal','Keterangan','Nomor invoice','Nomor nota','Proyek','Uang masuk','Uang keluar','Metode'],...[...income,...refunds].sort((a,b)=>a.at-b.at).map(entry=>entry.row)]);
  }
  if(kind==='pesanan'){
    const people=names();
    return table([['Kode','Tanggal masuk','Status','Jasa','Nilai awal','Biaya tambahan','Sudah dibayar','Dikembalikan','Tenggat','PJ dan porsi','Revisi','Asal'],
      ...all<OrderRow>('SELECT * FROM orders ORDER BY createdAt').filter(order=>inMonth(order.createdAt)).map(order=>[
        order.id,jakartaDate(new Date(order.createdAt)),statusLabel[order.status],label(order),order.total,parseExtras(order).reduce((sum,extra)=>sum+extra.amount,0)+one<{sum:number}>("SELECT COALESCE(SUM(amount),0) AS sum FROM invoices WHERE orderId=? AND kind='tambahan' AND status<>'void'",order.id)!.sum,
        paidTotal(order.id),order.refund,order.deadline,parseShares(order).map(share=>`${people.get(share.id)} ${share.share}%`).join(', '),order.revisions,order.source==='web'?'Website':'Dicatat admin'])]);
  }
  throw new RequestError('Jenis ekspor tidak dikenal.',400);
}
