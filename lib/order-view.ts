import type {CheckoutItem} from './checkout';
import type {Service} from './content';
import type {HonorSplit} from './honor';

// Bentuk data yang dipakai bersama oleh server dan halaman
export type OrderStatus='diskusi'|'terdaftar'|'menunggu-dp'|'dp-diterima'|'dikerjakan'|'revisi'|'cek-kualitas'|'menunggu-pelunasan'|'lunas'|'selesai'|'dibagi'|'batal';
export type PaymentStatus='creating'|'pending'|'settlement'|'expire'|'cancel'|'deny'|'review';
export type InvoiceKind='dp'|'pelunasan'|'tambahan';
export type Extra={label:string;amount:number};
export type InvoiceData={items:string[];total:number;extras:Extra[];paid:number;rate:string|null;deadline:string};
export type ReceiptView={number:string;amount:number;remaining:number;method:string;verifiedBy:string;receivedAt:number};
export type InvoiceView={number:string;kind:InvoiceKind;data:InvoiceData;amount:number;status:'open'|'paid'|'void';issuedAt:number;dueAt:number;voidNote:string|null;method:PayMethod|null;receipt:ReceiptView|null;proof:{at:number;files:string[];rejected:string|null}|null;payment:{status:PaymentStatus;qrUrl:string|null}|null};
export type FileView={id:string;kind:'bahan'|'bukti';name:string;size:number;createdAt:number;revision:number};
// menunggu: giliran pelanggan. disetujui: siap dicek tim. revisi: giliran tim
export type DraftView={id:number;url:string;status:'menunggu'|'disetujui'|'revisi';request:string|null;answer:string|null;createdAt:number;answeredAt:number|null;files:string[]};
export type EventView={at:number;actor:string;text:string;shared:number};
export type ReviewView={rating:number;text:string;name:string;service:string;createdAt:number};
export type CancelKind='pelanggan'|'terlambat'|'studio';
export type CancelView={kind:CancelKind;stage:OrderStatus;reason:string;status:'menunggu'|'disetujui'|'ditolak'|'ditarik';answer:string|null;createdAt:number;answerBy:number;refundedAt:number|null;refundBy:number|null};
// langsung: belum ada uang masuk. ajukan: menunggu jawaban tim. null: tidak bisa dibatalkan
export type CancelState={mode:'langsung'|'ajukan'|null;late:boolean;last:CancelView|null};
export type NoticeView={id:number;code:string;at:number;text:string};
export type NoticeState={notices:NoticeView[];telegram:boolean;error:string|null};
export type OrderView={
  code:string;status:OrderStatus;name:string;phone:string;email:string;org:string;items:CheckoutItem[];
  deadline:string;brief:string;materials:string;materialsSent:boolean;rate:string|null;total:number|null;extras:Extra[];paid:number;balance:number|null;
  revisions:number;createdAt:number;deleteAt:number|null;cancelReason:string|null;refund:number;cancel:CancelState;
  invoices:InvoiceView[];files:FileView[];events:EventView[];review:ReviewView|null;paidAt:number|null;closedAt:number|null;result:string|null;draft:DraftView|null;
  gateway:{enabled:boolean;sandbox:boolean;qr:string|null;qrName:string;gopay:{number:string;name:string}|null};
};
export type AdminUser={id:number;username:string;name:string;role:'keuangan'|'anggota';twoFactor:boolean};
export type Member={id:number;name:string;activeProjects:number;ready:boolean};
export type AdminOrder=OrderView&{key:string|null;source:'web'|'admin';assignees:{id:number;name:string;share:number}[];checkedBy:string|null;checkers:{id:number;name:string}[];keepData:boolean;purged:boolean;split:HonorSplit|null};
export type OrderSummary={code:string;name:string;status:OrderStatus;items:CheckoutItem[];deadline:string;total:number|null;pay:PayState;createdAt:number;assignees:string[];alert:string};
export type SyncState={connected:boolean;waiting:number;failing:number;error:string|null;lastAt:number|null;sheet:string|null};

export type PayMethod='qr'|'gopay';
export const methodLabel:Record<PayMethod,string>={qr:'QR',gopay:'Transfer GoPay'};
export const isMethod=(value:unknown):value is PayMethod=>value==='qr'||value==='gopay';
export type PayState='belum'|'dp'|'lunas'|'batal';
export const payLabel:Record<PayState,string>={belum:'Belum lunas',dp:'DP',lunas:'Lunas',batal:'Dibatalkan'};
export const payState=({status,paid,balance}:{status:OrderStatus;paid:number;balance:number|null}):PayState=>status==='batal'?'batal':!paid?'belum':balance===0?'lunas':'dp';

export const statusLabel:Record<OrderStatus,string>={
  diskusi:'Diskusi',terdaftar:'Menunggu diterima','menunggu-dp':'Menunggu DP','dp-diterima':'DP diterima',dikerjakan:'Dikerjakan',revisi:'Revisi',
  'cek-kualitas':'Cek kualitas','menunggu-pelunasan':'Menunggu pelunasan',lunas:'Lunas',selesai:'Selesai',dibagi:'Selesai, dibagi',batal:'Batal',
};
// Sudah lunas, tetapi masih ada biaya tambahan yang belum dibayar
export const statusText=(status:OrderStatus,pay:PayState)=>status==='lunas'&&pay==='dp'?'Pelunasan diterima':statusLabel[status];
export const payText=(status:OrderStatus,pay:PayState)=>status==='lunas'&&pay==='dp'?'Biaya tambahan belum dibayar':payLabel[pay];
export const statusInfo:Record<OrderStatus,string>={
  diskusi:'Rincian, harga, dan tenggat sedang dibahas dengan admin.',
  terdaftar:'Pesananmu sudah masuk dan menunggu diterima tim. Rincian, harga, dan tenggatnya dicek paling lambat 1x24 jam. Belum perlu membayar.',
  'menunggu-dp':'Pesananmu sudah diterima. Bayar DP 50% agar pengerjaan bisa dimulai.',
  'dp-diterima':'DP sudah diterima. Pesananmu segera dikerjakan.',
  dikerjakan:'Pesananmu sedang dikerjakan. Drafnya muncul di halaman ini untuk kamu periksa.',
  revisi:'Revisi sedang dikerjakan. Draf barunya muncul di halaman ini.',
  'cek-kualitas':'Hasilnya sedang dicek sebelum tagihan pelunasan dikirim.',
  'menunggu-pelunasan':'Lunasi sisa pembayaran agar file hasilnya bisa dibuka di halaman ini.',
  lunas:'Pembayaran sudah lengkap. File hasil segera muncul di halaman ini.',
  selesai:'Pesanan selesai dan hasilnya sudah diserahkan.',
  dibagi:'Pesanan selesai dan hasilnya sudah diserahkan.',
  batal:'Pesanan ini dibatalkan.',
};
export const freeRevisions=2;
export const revisionFee=(service:Service)=>Number(service.revision.replace(/\D/g,''));
export const drafting=(order:OrderView)=>order.status==='dikerjakan'||order.status==='revisi';
// Alasan yang ditulis admin tidak selalu diakhiri titik
export const sentence=(value:string)=>/[.!?]$/.test(value)?value:value+'.';
export const orderInfo=(order:OrderView)=>order.status==='lunas'&&order.balance?'Pelunasan sudah diterima. Bayar biaya tambahannya agar file hasil bisa dibuka di halaman ini.':!drafting(order)||!order.draft||order.draft.status==='revisi'?statusInfo[order.status]:
  order.draft.status==='menunggu'?'Draf pesananmu sudah siap. Periksa dulu, lalu setujui atau minta revisi.':'Draf sudah disetujui. Tim mengecek hasilnya sekali lagi sebelum mengirim tagihan pelunasan.';
export const kindLabel:Record<InvoiceKind,string>={dp:'DP 50%',pelunasan:'Pelunasan',tambahan:'Biaya tambahan'};
// Bahan dikirim sebelum pengerjaan dimulai
export const beforeWork:OrderStatus[]=['diskusi','terdaftar','menunggu-dp','dp-diterima'];
export const customerSteps=['Menunggu diterima','Bayar DP','Diproses','Pelunasan','Selesai'];
export const adminSteps=['Terima pesanan','Cek DP','Kerjakan','Cek pelunasan','Serahkan file'];
export const workStages:OrderStatus[]=['dikerjakan','revisi','cek-kualitas','menunggu-pelunasan','lunas'];
export const customerStep:Record<OrderStatus,number>={diskusi:0,terdaftar:0,'menunggu-dp':1,'dp-diterima':2,dikerjakan:2,revisi:2,'cek-kualitas':2,'menunggu-pelunasan':3,lunas:4,selesai:5,dibagi:5,batal:-1};

const dateFormat=new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',day:'numeric',month:'long',year:'numeric'});
const timeFormat=new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
export const formatDate=(value:number|string)=>dateFormat.format(new Date(value));
export const formatTime=(value:number)=>timeFormat.format(new Date(value))+' WIB';
export const formatSize=(bytes:number)=>bytes<1_000_000?Math.max(1,Math.round(bytes/1000))+' KB':(bytes/1_000_000).toFixed(1).replace('.',',')+' MB';
export const whatsAppNumber=(phone:string)=>phone.replace(/\D/g,'').replace(/^0/,'62').replace(/^8/,'628');

export class ApiError extends Error{
  constructor(message:string,readonly status:number){super(message)}
}

export async function api<T>(path:string,{body,key,file,signal,method}:{body?:object;key?:string;file?:{kind:string;blob:File;invoice?:string;method?:PayMethod};signal?:AbortSignal;method?:string}={}):Promise<T>{
  let response:Response;
  try{
    response=await fetch('/api/'+path,{
      method:method??(body||file?'POST':'GET'),cache:'no-store',signal,
      headers:{
        ...(key?{'X-Order-Key':key}:{}),
        ...(body?{'Content-Type':'application/json'}:{}),
        ...(file?{'Content-Type':'application/octet-stream','X-File-Kind':file.kind,'X-File-Name':encodeURIComponent(file.blob.name),...(file.invoice?{'X-File-Invoice':file.invoice}:{}),...(file.method?{'X-File-Method':file.method}:{})}:{}),
      },
      body:file?file.blob:body?JSON.stringify(body):undefined,
    });
  }catch(error){
    if(signal?.aborted)throw error;
    throw new ApiError('Server belum bisa dihubungi. Periksa koneksi internet, lalu coba lagi.',0);
  }
  const result=await response.json().catch(()=>null) as (T&{error?:string})|null;
  if(!response.ok||!result)throw new ApiError(result?.error??'Permintaan belum bisa diproses. Coba lagi.',response.status);
  return result;
}
