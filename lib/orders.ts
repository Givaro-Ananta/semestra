import {createHash,randomBytes,randomInt} from 'node:crypto';
import {daysUntil,itemLabel,jakartaDate,offerRow,orderRate,quoteFixedOrder,type CheckoutItem} from './checkout';
import {money,services} from './content';
import {RequestError} from './guard';
import {cancelState,refundDue} from './cancel';
import {draftView} from './drafts';
import {removeFiles} from './files';
import {clearNotices,notify} from './notices';
import {all,isSandbox,one,run,store,transaction} from './store';
import {beforeWork,isMethod,type EventView,type Extra,type FileView,type InvoiceData,type InvoiceKind,type InvoiceView,type OrderStatus,type OrderView,type PayMethod,type PaymentStatus,type ReceiptView,type ReviewView} from './order-view';

export type OrderRow={
  id:string;key:string|null;source:'web'|'admin';fingerprint:string|null;name:string;phone:string;email:string;org:string;items:string;
  deadline:string;brief:string;materials:string;rate:string|null;total:number|null;extras:string;status:OrderStatus;revisions:number;
  assignees:string;checkedBy:string|null;cancelReason:string|null;refund:number;keepData:number;createdAt:number;closedAt:number|null;purgedAt:number|null;
};
export type InvoiceRow={id:number;number:string;orderId:string;kind:InvoiceKind;data:string;amount:number;status:'open'|'paid'|'void';issuedAt:number;dueAt:number;voidNote:string|null};

const day=86_400_000,retentionDays=30;
const alphabet='23456789ABCDEFGHJKMNPQRSTVWXYZ';
const part=()=>Array.from({length:4},()=>alphabet[randomInt(alphabet.length)]).join('');

export const text=(value:unknown,max:number)=>typeof value==='string'&&value.trim().length<=max?value.trim():'';
export const orderByCode=(code:string)=>one<OrderRow>('SELECT * FROM orders WHERE id=?',code);
export const parseItems=(order:OrderRow)=>JSON.parse(order.items) as CheckoutItem[];
export const parseExtras=(order:OrderRow)=>JSON.parse(order.extras) as Extra[];
export const invoicesOf=(orderId:string)=>all<InvoiceRow>('SELECT * FROM invoices WHERE orderId=? ORDER BY id',orderId);
export const paidTotal=(orderId:string)=>one<{sum:number}>('SELECT COALESCE(SUM(r.amount),0) AS sum FROM receipts r JOIN invoices i ON i.id=r.invoiceId WHERE i.orderId=?',orderId)!.sum;
export const setStatus=(orderId:string,status:OrderStatus)=>run('UPDATE orders SET status=? WHERE id=?',status,orderId);
export const log=(orderId:string,actor:string,message:string,shared=false)=>run('INSERT INTO events(orderId,at,actor,text,shared) VALUES(?,?,?,?,?)',orderId,Date.now(),actor,message,shared?1:0);

export function orderByKey(request:Request){
  const key=request.headers.get('x-order-key')??'';
  const order=/^[a-f0-9]{32}$/.test(key)?one<OrderRow>('SELECT * FROM orders WHERE key=?',key):undefined;
  if(!order)throw new RequestError('Pesanan tidak ditemukan. Datanya mungkin sudah dihapus, atau tautannya tidak lengkap.',404);
  return order;
}

// Nilai pesanan setelah semua biaya tambahan
export function orderValue(order:OrderRow){
  const added=one<{sum:number}>("SELECT COALESCE(SUM(amount),0) AS sum FROM invoices WHERE orderId=? AND kind='tambahan' AND status<>'void'",order.id)!.sum;
  return (order.total??0)+parseExtras(order).reduce((sum,extra)=>sum+extra.amount,0)+added;
}

function parseOrder(body:Record<string,unknown>){
  const {items}=body;
  if(!Array.isArray(items)||items.length<1||items.length>12)throw new RequestError('Pilih minimal satu jasa.',400);
  const seen=new Set<string>();
  const normalized=items.map((entry):CheckoutItem=>{
    const item=(entry&&typeof entry==='object'?entry:{}) as Record<string,unknown>;
    const id=text(item.id,40),offer=text(item.offer,120),qty=item.qty,row=offerRow({id,offer});
    if(!row||typeof qty!=='number'||!Number.isInteger(qty)||qty<1||qty>9999||seen.has(id+':'+offer))throw new RequestError('Rincian jasa tidak valid.',400);
    seen.add(id+':'+offer);
    return {id,offer,qty:row.fixedRate?qty:1};
  });
  const details={
    items:normalized,name:text(body.name,100),phone:text(body.phone,25),email:text(body.email,120),org:text(body.org,120),
    deadline:text(body.deadline,10),brief:text(body.brief,3000),materials:text(body.materials,500),
  };
  if(!details.name||!/^\+?[0-9][0-9 .()-]{7,23}$/.test(details.phone)||!details.brief)throw new RequestError('Periksa nama, nomor WhatsApp, dan rincian kebutuhan.',400);
  if(details.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email))throw new RequestError('Alamat email tidak valid.',400);
  if(daysUntil(details.deadline)===null)throw new RequestError('Tenggat harus hari ini atau setelahnya.',400);
  return details;
}

export function createOrder(body:Record<string,unknown>,source:'web'|'admin',actor:string){
  const details=parseOrder(body),requestId=body.requestId;
  if(typeof requestId!=='string'||!/^[a-f0-9]{32}$/.test(requestId))throw new RequestError('Permintaan tidak valid. Muat ulang halaman.',400);
  const fingerprint=createHash('sha256').update(JSON.stringify(details)).digest('hex');
  return transaction(()=>{
    const existing=one<OrderRow>('SELECT * FROM orders WHERE requestId=?',requestId);
    if(existing){
      if(existing.fingerprint!==fingerprint)throw new RequestError('Rincian pesanan berubah. Muat ulang halaman lalu kirim lagi.',409);
      return existing;
    }
    const quote=source==='web'?quoteFixedOrder(details.items,details.deadline):null;
    if(quote&&body.total!==quote.total)throw new RequestError('Harga berubah. Muat ulang halaman dan periksa totalnya.',409);
    let id='';
    do id=`SM-${part()}-${part()}`;while(orderByCode(id));
    run(`INSERT INTO orders(id,key,requestId,fingerprint,source,name,phone,email,org,items,deadline,brief,materials,rate,total,status,createdAt)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,id,randomBytes(16).toString('hex'),requestId,fingerprint,source,details.name,details.phone,details.email,details.org,
      JSON.stringify(details.items),details.deadline,details.brief,details.materials,orderRate(details.items,details.deadline),quote?.total??null,source==='web'?'terdaftar':'diskusi',Date.now());
    log(id,actor,source==='web'?'Pesanan dikirim lewat website.':'Pesanan dicatat admin.',true);
    // Tagihan DP baru terbit setelah tim menerima pesanan
    notify(id,`${source==='web'?'Pesanan baru, menunggu diterima':'Pesanan dari chat dicatat '+actor}: ${details.items.map(itemLabel).join(', ')}. Tenggat ${details.deadline.split('-').reverse().join('-')}${quote?', '+money(quote.total):''}.`);
    return orderByCode(id)!;
  });
}

function nextNumber(prefix:'INV'|'NT'){
  const year=jakartaDate().slice(0,4);
  const {value}=one<{value:number}>('INSERT INTO counters(name,value) VALUES(?,1) ON CONFLICT(name) DO UPDATE SET value=value+1 RETURNING value',`${prefix}/${year}`)!;
  return `SS/${prefix}/${year}/${String(value).padStart(3,'0')}`;
}

// Dipanggil di dalam transaksi
export function issueInvoice(order:OrderRow,kind:InvoiceKind,dueDays:number,actor:string,addition?:Extra){
  if(!order.total)throw new RequestError('Isi harga pesanan dulu.',409);
  const paid=kind==='pelunasan'?paidTotal(order.id)-additionsPaid(order.id):0,extras=kind==='pelunasan'?parseExtras(order):[];
  const amount=kind==='dp'?Math.ceil(order.total/2):kind==='tambahan'?addition!.amount:order.total+extras.reduce((sum,extra)=>sum+extra.amount,0)-paid;
  if(amount<1)throw new RequestError('Tidak ada sisa tagihan.',409);
  const data:InvoiceData={
    items:kind==='tambahan'?[addition!.label]:parseItems(order).map(itemLabel),total:kind==='tambahan'?amount:order.total,
    extras,paid,rate:order.rate,deadline:order.deadline,
  };
  const number=nextNumber('INV'),now=Date.now();
  run('INSERT INTO invoices(number,orderId,kind,data,amount,issuedAt,dueAt) VALUES(?,?,?,?,?,?,?)',number,order.id,kind,JSON.stringify(data),amount,now,now+dueDays*day);
  if(kind!=='tambahan')setStatus(order.id,kind==='dp'?'menunggu-dp':'menunggu-pelunasan');
  log(order.id,actor,`Invoice ${number} terbit sebesar ${money(amount)}.`,true);
}

const additionsPaid=(orderId:string)=>one<{sum:number}>("SELECT COALESCE(SUM(amount),0) AS sum FROM invoices WHERE orderId=? AND kind='tambahan' AND status='paid'",orderId)!.sum;

// Dipanggil di dalam transaksi. false berarti invoice sudah dibayar atau dibatalkan
export function acceptInvoice(invoiceId:number,method:string,verifiedBy:string){
  const invoice=one<InvoiceRow>("SELECT * FROM invoices WHERE id=? AND status='open'",invoiceId);
  if(!invoice)return false;
  const order=orderByCode(invoice.orderId)!,number=nextNumber('NT');
  const remaining=Math.max(0,orderValue(order)-paidTotal(order.id)-invoice.amount);
  run("UPDATE invoices SET status='paid' WHERE id=?",invoice.id);
  run('INSERT INTO receipts(number,invoiceId,amount,remaining,method,verifiedBy,receivedAt) VALUES(?,?,?,?,?,?,?)',number,invoice.id,invoice.amount,remaining,method,verifiedBy,Date.now());
  if(invoice.kind==='dp'&&order.status==='menunggu-dp')setStatus(order.id,'dp-diterima');
  if(invoice.kind==='pelunasan'&&order.status==='menunggu-pelunasan')setStatus(order.id,'lunas');
  log(order.id,verifiedBy,`Pembayaran ${money(invoice.amount)} diterima, nota ${number}.`,true);
  notify(order.id,`${({dp:'DP diterima. Proyek siap diklaim',pelunasan:'Pelunasan diterima. Serahkan file final',tambahan:'Biaya tambahan diterima'} as Record<InvoiceKind,string>)[invoice.kind]}.`);
  return true;
}

export const chosenMethod=(invoiceId:number)=>one<{method:PayMethod}>('SELECT method FROM pay_choices WHERE invoiceId=?',invoiceId)?.method??null;

// Pelanggan yang menentukan cara bayar. Pilihannya terkunci selama buktinya dicek
export function choosePayment(order:OrderRow,body:Record<string,unknown>){
  const invoice=invoicesOf(order.id).find(entry=>entry.number===body.invoice);
  if(!isMethod(body.method))throw new RequestError('Pilih QR atau transfer GoPay.',400);
  if(invoice?.status!=='open')throw new RequestError('Tagihan ini sudah dibayar atau dibatalkan. Muat ulang halaman.',409);
  if(one('SELECT 1 FROM file_meta WHERE invoiceId=? AND rejected IS NULL',invoice.id))throw new RequestError('Bukti bayarmu sedang dicek, jadi cara bayarnya tidak bisa diganti.',409);
  run('INSERT INTO pay_choices(invoiceId,method) VALUES(?,?) ON CONFLICT(invoiceId) DO UPDATE SET method=excluded.method',invoice.id,body.method);
}

export function readLink(value:unknown){
  const link=text(value,500);
  if(!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(link))throw new RequestError('Tempel tautan lengkap yang diawali https://, maksimal 500 karakter.',400);
  return link;
}

const materialsSent=(order:OrderRow)=>Boolean(order.materials||one('SELECT 1 FROM materials_sent WHERE orderId=?',order.id));

export function requireMaterialsOpen(order:OrderRow){
  if(!beforeWork.includes(order.status))throw new RequestError('Bahan sudah tidak bisa dikirim lewat website. Kirim lewat WhatsApp admin.',409);
  if(materialsSent(order))throw new RequestError('Bahan pesanan ini sudah dikirim. Kirim yang ketinggalan lewat WhatsApp admin.',409);
}

// Menutup pengiriman bahan: file yang sudah terunggah, tautan, atau keterangan tidak ada bahan
export function saveMaterials(order:OrderRow,body:Record<string,unknown>){
  requireMaterialsOpen(order);
  const link=body.link?readLink(body.link):'',files=one<{count:number}>("SELECT COUNT(*) AS count FROM files WHERE orderId=? AND kind='bahan'",order.id)!.count;
  if(!link&&!files&&body.none!==true)throw new RequestError('Pilih file atau tempel tautan bahan dulu.',400);
  const detail=[files&&`${files} file`,link&&'1 tautan'].filter(Boolean).join(' dan ');
  transaction(()=>{
    if(link)run('UPDATE orders SET materials=? WHERE id=?',link,order.id);
    run('INSERT INTO materials_sent(orderId,at) VALUES(?,?)',order.id,Date.now());
    log(order.id,'Pelanggan',detail?`Bahan dikirim: ${detail}.`:'Pesanan ini tidak memerlukan bahan.',true);
    notify(order.id,detail?`Bahan dari pelanggan masuk: ${detail}.`:'Pelanggan menyatakan tidak ada bahan.');
  });
}

// QR tetap untuk pembayaran tanpa Midtrans. QR tiruan hanya muncul di mode uji coba
function staticQr(){
  const image=process.env.QRIS_IMAGE?.trim()??'';
  if(/^\/images\/[\w-]+\.(png|jpe?g|webp|svg)$/.test(image)&&!image.includes('uji-coba'))return image;
  return isSandbox()?'/images/qris-uji-coba.svg':null;
}

// Nomor GoPay resmi dari environment. Tanpa nomor, mode uji coba menampilkan nomor contoh
function gopay(){
  const number=(process.env.GOPAY_NUMBER??'').replace(/[^\d+]/g,'').replace(/^\+?62/,'0');
  if(/^08\d{8,11}$/.test(number))return {number:number.replace(/(\d{4})(\d{4})/,'$1-$2-'),name:process.env.GOPAY_NAME?.trim()??''};
  return isSandbox()?{number:'0800-0000-0000',name:'Contoh uji coba'}:null;
}

export function orderView(order:OrderRow):OrderView{
  const receipts=new Map(all<ReceiptView&{invoiceId:number}>('SELECT r.* FROM receipts r JOIN invoices i ON i.id=r.invoiceId WHERE i.orderId=?',order.id).map(({invoiceId,number,amount,remaining,method,verifiedBy,receivedAt})=>[invoiceId,{number,amount,remaining,method,verifiedBy,receivedAt}]));
  const proofs=all<{id:string;createdAt:number;invoiceId:number;rejected:string|null}>("SELECT f.id,f.createdAt,m.invoiceId,m.rejected FROM files f JOIN file_meta m ON m.fileId=f.id WHERE f.orderId=? AND f.kind='bukti' ORDER BY f.createdAt",order.id);
  const invoices=invoicesOf(order.id).map(({id,number,kind,data,amount,status,issuedAt,dueAt,voidNote}):InvoiceView=>{
    const sent=proofs.filter(file=>file.invoiceId===id),last=sent.at(-1),proof=last?{at:last.createdAt,files:sent.map(file=>file.id),rejected:last.rejected}:null;
    const payment=status==='open'?one<{status:PaymentStatus;qrUrl:string|null}>('SELECT status,qrUrl FROM payments WHERE invoiceId=? ORDER BY createdAt DESC LIMIT 1',id):undefined;
    return {number,kind,data:JSON.parse(data),amount,status,issuedAt,dueAt,voidNote,method:chosenMethod(id),receipt:receipts.get(id)??null,proof,payment:payment?{...payment}:null};
  });
  const paid=paidTotal(order.id),balance=order.total===null?null:Math.max(0,orderValue(order)-paid),enabled=Boolean(process.env.MIDTRANS_SERVER_KEY?.trim());
  return {
    code:order.id,status:order.status,name:order.name,phone:order.phone,email:order.email,org:order.org,items:parseItems(order),
    deadline:order.deadline,brief:order.brief,materials:order.materials,materialsSent:materialsSent(order),rate:order.rate,total:order.total,extras:parseExtras(order),
    paid,balance,revisions:order.revisions,createdAt:order.createdAt,
    deleteAt:order.closedAt&&!order.keepData&&!order.purgedAt?order.closedAt+retentionDays*day:null,cancelReason:order.cancelReason,refund:order.refund,cancel:cancelState(order),
    invoices,files:all<FileView>('SELECT id,kind,name,size,createdAt,EXISTS (SELECT 1 FROM revision_files r WHERE r.fileId=files.id) AS revision FROM files WHERE orderId=? ORDER BY createdAt',order.id).map(file=>({...file})),
    events:all<EventView>('SELECT at,actor,text,shared FROM events WHERE orderId=? AND shared=1 ORDER BY id DESC',order.id).map(event=>({...event})),
    review:one<ReviewView>('SELECT rating,text,name,service,createdAt FROM reviews WHERE orderId=?',order.id)??null,
    paidAt:balance===0&&paid?Math.max(...[...receipts.values()].map(receipt=>receipt.receivedAt)):null,closedAt:order.closedAt,
    result:order.status==='selesai'||order.status==='dibagi'?one<{url:string}>('SELECT url FROM results WHERE orderId=?',order.id)?.url??null:null,draft:draftView(order.id),
    gateway:{enabled,sandbox:isSandbox(),qr:enabled?null:staticQr(),qrName:process.env.QRIS_NAME?.trim()??'',gopay:enabled?null:gopay()},
  };
}

export function saveReview(order:OrderRow,body:Record<string,unknown>){
  if(order.status!=='selesai'&&order.status!=='dibagi')throw new RequestError('Ulasan bisa diisi setelah pesanan selesai.',409);
  const rating=body.rating,review=text(body.text,600),name=text(body.name,60);
  if(typeof rating!=='number'||!Number.isInteger(rating)||rating<1||rating>5||review.length<10||!name)throw new RequestError('Isi nilai, nama yang ditampilkan, dan ulasan minimal 10 huruf.',400);
  if(body.consent!==true)throw new RequestError('Centang persetujuan agar ulasan dapat ditampilkan.',400);
  const service=[...new Set(parseItems(order).map(item=>services.find(entry=>entry.id===item.id)?.title??''))].join(', ');
  const saved=run('INSERT INTO reviews(orderId,rating,text,name,service,portfolio,createdAt) VALUES(?,?,?,?,?,?,?) ON CONFLICT(orderId) DO NOTHING',order.id,rating,review,name,service,body.portfolio===true?1:0,Date.now());
  if(!saved)throw new RequestError('Pesanan ini sudah punya ulasan.',409);
  log(order.id,'Pelanggan',`Ulasan dikirim. Izin portofolio: ${body.portfolio===true?'ya':'tidak'}.`);
}

// Nomor, nominal, dan status disimpan untuk pembukuan. Data pribadi dan file dihapus.
export function eraseCustomer(order:OrderRow){
  removeFiles(all<{id:string}>('SELECT id FROM files WHERE orderId=?',order.id).map(file=>file.id));
  transaction(()=>{
    run('DELETE FROM files WHERE orderId=?',order.id);
    run('DELETE FROM drafts WHERE orderId=?',order.id);
    run('DELETE FROM results WHERE orderId=?',order.id);
    run('DELETE FROM materials_sent WHERE orderId=?',order.id);
    run('DELETE FROM events WHERE orderId=?',order.id);
    run("UPDATE cancellations SET reason='',answer=NULL WHERE orderId=?",order.id);
    run("UPDATE orders SET key=NULL,requestId=NULL,fingerprint=NULL,name='Data dihapus',phone='',email='',org='',brief='',materials='',cancelReason=NULL,purgedAt=? WHERE id=?",Date.now(),order.id);
    log(order.id,'Sistem','Data pelanggan dan file dihapus.');
  });
  store().exec('PRAGMA wal_checkpoint(TRUNCATE)');
}

// Kontak pelanggan ditahan selama pengembalian dananya belum dikirim
export function purgeExpired(now=Date.now()){
  const due=all<OrderRow>('SELECT * FROM orders WHERE closedAt IS NOT NULL AND closedAt<=? AND keepData=0 AND purgedAt IS NULL',now-retentionDays*day).filter(order=>!refundDue(order));
  for(const order of due)eraseCustomer(order);
  run('DELETE FROM sessions WHERE expiresAt<?',now);
  clearNotices(now);
  return due.length;
}
