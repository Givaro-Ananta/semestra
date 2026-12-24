import {createHmac} from 'node:crypto';
import {itemLabel,jakartaDate} from './checkout';
import {pendingCancel,refundDue,refundPaidAt} from './cancel';
import {money} from './content';
import {readFile} from './files';
import {orderByCode,orderView,parseItems,type OrderRow} from './orders';
import {beforeWork,formatTime,kindLabel,payLabel,payState,statusText,type InvoiceKind,type OrderStatus,type OrderView,type SyncState} from './order-view';
import {all,isSandbox,one,run} from './store';

type Link={text:string;url:string};
type Cell=string|number|Link;
type Table={sheet:string;head:string[];rows:Cell[][];replace?:boolean};
type Reply={ok:boolean;error?:string;url?:string;sheet?:string};
type Queue={orderId:string;version:number;tries:number};
const shared=globalThis as typeof globalThis&{semestraSync?:boolean;semestraSyncTimer?:NodeJS.Timeout};

// Alamat dikunci ke Google supaya data pelanggan tidak terkirim ke tempat lain
function connection(){
  const url=process.env.GOOGLE_SYNC_URL?.trim()??'',secret=process.env.GOOGLE_SYNC_SECRET?.trim()??'';
  return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)&&secret.length>=32?{url,secret}:null;
}

async function send(payload:object){
  const target=connection();
  if(!target)throw new Error('Google Sheets belum diatur.');
  const time=Date.now(),body=JSON.stringify(payload).replace(/[\u007f-\uffff]/g,char=>'\\u'+char.charCodeAt(0).toString(16).padStart(4,'0'));
  const signature=createHmac('sha256',target.secret).update(`${time}.${body}`).digest('hex');
  let response:Response;
  try{
    response=await fetch(target.url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({time,body,signature}),signal:AbortSignal.timeout(90_000)});
  }catch{throw new Error('Google belum bisa dihubungi.')}
  const reply=await response.json().catch(()=>null) as Reply|null;
  if(!reply)throw new Error('Jawaban Google tidak dikenali. Periksa akses Anyone dan alamat /exec.');
  if(!reply.ok)throw new Error(String(reply.error??'Ditolak Google.').slice(0,200));
  if(reply.sheet)setting('sheet',reply.sheet);
  return reply;
}
const setting=(name:string,value:string)=>run('INSERT INTO settings(name,value) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET value=excluded.value',name,value);

// Teks dari pelanggan tidak boleh dibaca sebagai rumus
const safe=(value:Cell)=>typeof value==='string'&&/^[=+\-@\t\r\n]/.test(value)?"'"+value:value;
const table=({rows,...rest}:Table):Table=>({...rest,sheet:rest.sheet+(isSandbox()?' (uji coba)':''),rows:rows.map(row=>row.map(safe))});
const localPhone=(phone:string)=>phone.replace(/\D/g,'').replace(/^62/,'0').replace(/^8/,'08');

const draftTodo={menunggu:'Menunggu jawaban draf',revisi:'Kerjakan revisi',disetujui:'Kirim ke cek kualitas'};
function todo(row:OrderRow,order:OrderView){
  if(pendingCancel(row.id))return 'Jawab pembatalan';
  if(refundDue(row))return 'Kirim pengembalian dana';
  const proof=order.invoices.find(invoice=>invoice.status==='open'&&invoice.proof&&!invoice.proof.rejected);
  if(proof)return 'Cek bukti '+({dp:'DP',pelunasan:'pelunasan',tambahan:'biaya tambahan'} as Record<InvoiceKind,string>)[proof.kind];
  return ({diskusi:'Isi harga',terdaftar:'Terima pesanan','dp-diterima':'Mulai pengerjaan','cek-kualitas':row.checkedBy?'Kirim tagihan pelunasan':'Cek kualitas',lunas:order.balance?'Menunggu biaya tambahan':'Serahkan file final',...(order.draft?{dikerjakan:draftTodo[order.draft.status],revisi:draftTodo[order.draft.status]}:{})} as Partial<Record<OrderStatus,string>>)[order.status]??'';
}

function cancelNote(row:OrderRow,{cancel:{last},refund}:OrderView){
  if(last?.status==='menunggu')return 'Diajukan pelanggan';
  if(row.status!=='batal')return last?.status==='ditolak'?'Pengajuan ditolak':'';
  const by=last?({pelanggan:'Oleh pelanggan',terlambat:'Karena terlambat',studio:'Oleh Semestra Studio'})[last.kind]:'Dibatalkan';
  return refund?`${by}, refund ${money(refund)} ${refundDue(row)?'belum dikirim':'sudah dikirim'}`:by;
}

function orderTable(row:OrderRow,order:OrderView,folder:string):Table{
  const people=new Map(all<{id:number;name:string}>('SELECT id,name FROM users').map(user=>[user.id,user.name]));
  const proof=(kind:InvoiceKind):Cell=>{
    const found=one<{url:string}>('SELECT m.driveUrl AS url FROM file_meta m JOIN invoices i ON i.id=m.invoiceId JOIN files f ON f.id=m.fileId WHERE i.orderId=? AND i.kind=? AND m.driveUrl IS NOT NULL ORDER BY f.createdAt DESC LIMIT 1',row.id,kind);
    return found?{text:'Lihat bukti',url:found.url}:'';
  };
  return table({sheet:'Pesanan',
    head:['Nomor pesanan','Tanggal masuk','Nama','Nomor HP','Layanan','Tenggat','Total','Sudah dibayar','Sisa','Status pembayaran','Bukti DP','Bukti pelunasan','Status pengerjaan','Perlu tindakan','PJ Proyek','Tuntas pada','Pembatalan','Folder file','Diperbarui'],
    rows:[[order.code,formatTime(order.createdAt),order.name,localPhone(order.phone),order.items.map(itemLabel).join('; '),order.deadline,order.total??'',order.paid,order.status==='batal'?0:order.balance??'',
      payLabel[payState(order)],proof('dp'),proof('pelunasan'),statusText(order.status,payState(order)),todo(row,order),(JSON.parse(row.assignees) as {id:number}[]).map(entry=>people.get(entry.id)??'?').join(', '),
      order.closedAt&&order.status!=='batal'?formatTime(order.closedAt):'',cancelNote(row,order),folder?{text:'Buka folder',url:folder}:'',formatTime(Date.now())]]});
}

function incomeTable(row:OrderRow,order:OrderView):Table{
  const service=order.items.map(itemLabel).join('; ');
  const rows:Cell[][]=order.invoices.filter(invoice=>invoice.receipt).map(({receipt,...invoice})=>[receipt!.number,jakartaDate(new Date(receipt!.receivedAt)),order.code,kindLabel[invoice.kind],service,receipt!.amount,0,invoice.number,receipt!.method,receipt!.verifiedBy]);
  const refunded=refundPaidAt(row);
  if(refunded)rows.push(['Refund '+order.code,jakartaDate(new Date(refunded)),order.code,'Pengembalian dana',service,0,order.refund,'','','']);
  return table({sheet:'Pemasukan',head:['Nomor nota','Tanggal','Nomor pesanan','Keterangan','Layanan','Uang masuk','Uang keluar','Nomor invoice','Metode','Diverifikasi oleh'],rows});
}

function summaryTable():Table{
  const rows=all<OrderRow>('SELECT * FROM orders'),orders=rows.map(row=>orderView(row)),months=new Map<string,[number,number,number]>();
  const month=(time:number)=>{const key=jakartaDate(new Date(time)).slice(0,7);if(!months.has(key))months.set(key,[0,0,0]);return months.get(key)!};
  for(const order of orders){
    month(order.createdAt)[0]++;
    for(const {receipt} of order.invoices)if(receipt)month(receipt.receivedAt)[1]+=receipt.amount;
  }
  for(const row of rows){const at=refundPaidAt(row);if(at)month(at)[2]+=row.refund}
  const count=(state:string)=>orders.filter(order=>payState(order)===state).length;
  return table({sheet:'Ringkasan',replace:true,head:['Ringkasan','Jumlah','Uang masuk','Uang keluar','Bersih'],rows:[
    ['Belum lunas',count('belum'),'','',''],['DP',count('dp'),'','',''],['Lunas',count('lunas'),'','',''],
    ['Tuntas',orders.filter(order=>['selesai','dibagi'].includes(order.status)).length,'','',''],['Dibatalkan',count('batal'),'','',''],
    ...[...months].sort(([a],[b])=>b.localeCompare(a)).map(([name,[total,income,refund]]):Cell[]=>['Pesanan '+name,total,income,refund,income-refund]),
  ]});
}

async function pushOrder(code:string){
  const row=orderByCode(code)!,trial=isSandbox();
  if(row.purgedAt)await send({action:'remove',code,trial});
  // Bahan dan lampiran revisi disalin ke Drive setelah pelanggan menekan Kirim, karena sebelumnya masih bisa dihapus
  const settled=orderView(row).materialsSent||!beforeWork.includes(row.status);
  const waiting=all<{id:string;name:string;kind:string;invoice:InvoiceKind|null;draft:string|null}>('SELECT f.id,f.name,f.kind,i.kind AS invoice,d.status AS draft FROM files f LEFT JOIN revision_files r ON r.fileId=f.id LEFT JOIN drafts d ON d.id=r.draftId LEFT JOIN file_meta m ON m.fileId=f.id LEFT JOIN invoices i ON i.id=m.invoiceId WHERE f.orderId=? AND m.driveUrl IS NULL ORDER BY f.createdAt',code)
    .filter(file=>file.kind==='bukti'||(file.draft?file.draft!=='menunggu':settled));
  for(const file of waiting){
    const label=file.invoice?'Bukti '+kindLabel[file.invoice]:file.draft?'Lampiran revisi':'Bahan';
    const {url}=await send({action:'file',code,trial,name:`${label} ${file.id.slice(0,8)} - ${file.name}`,data:readFile(file.id).toString('base64')});
    // Berkas bisa terhapus selama pengiriman, sehingga baris filenya dicek lagi
    if(url)run('INSERT INTO file_meta(fileId,driveUrl) SELECT id,? FROM files WHERE id=? ON CONFLICT(fileId) DO UPDATE SET driveUrl=excluded.driveUrl',url,file.id);
  }
  const folder=all('SELECT 1 FROM files WHERE orderId=?',code).length?(await send({action:'folder',code,trial})).url??'':'';
  const fresh=orderByCode(code)!,order=orderView(fresh);
  // Email pengingat memuat nomor dan jasanya saja, tanpa data diri
  const notice=Date.now()-order.createdAt<86_400_000||/^(Cek bukti|Jawab pembatalan|Kirim pengembalian)/.test(todo(fresh,order))?parseItems(fresh).map(itemLabel).join('; '):'';
  await send({action:'tables',tables:[orderTable(fresh,order,folder),incomeTable(fresh,order),summaryTable()],notice});
}

export async function syncOrders(){
  if(shared.semestraSync||!connection())return;
  shared.semestraSync=true;
  try{
    run('INSERT OR IGNORE INTO sync(orderId) SELECT id FROM orders');
    const queue=all<Queue>('SELECT orderId,version,tries FROM sync WHERE sent<version AND nextAt<=? ORDER BY nextAt,rowid LIMIT 20',Date.now());
    for(const {orderId,version,tries} of queue){
      try{
        await pushOrder(orderId);
        run('UPDATE sync SET sent=?,tries=0,error=NULL WHERE orderId=?',version,orderId);
        setting('syncedAt',String(Date.now()));
      }catch(error){
        // Jeda bertambah sampai 30 menit. Pesanan tetap aman di database website
        run('UPDATE sync SET tries=tries+1,nextAt=?,error=? WHERE orderId=?',Date.now()+Math.min(1_800_000,15_000*2**tries),(error as Error).message.slice(0,200),orderId);
        break;
      }
    }
  }catch(error){console.error('Sinkronisasi Google gagal:',error)}
  finally{shared.semestraSync=false}
}

export function startSync(){
  clearInterval(shared.semestraSyncTimer);
  shared.semestraSyncTimer=setInterval(()=>void syncOrders(),5000);
  shared.semestraSyncTimer.unref();
}

export function syncState():SyncState{
  const read=(name:string)=>one<{value:string}>('SELECT value FROM settings WHERE name=?',name)?.value??null;
  const failed=one<{count:number;error:string|null}>('SELECT COUNT(*) AS count,MAX(error) AS error FROM sync WHERE sent<version AND error IS NOT NULL')!;
  return {
    connected:connection()!==null,waiting:one<{count:number}>('SELECT COUNT(*) AS count FROM orders o LEFT JOIN sync s ON s.orderId=o.id WHERE s.orderId IS NULL OR s.sent<s.version')!.count,
    failing:failed.count,error:failed.error,lastAt:Number(read('syncedAt'))||null,sheet:read('sheet'),
  };
}
export const resendAll=()=>{run('INSERT OR IGNORE INTO sync(orderId) SELECT id FROM orders');run('UPDATE sync SET version=version+1,tries=0,nextAt=0,error=NULL')};
