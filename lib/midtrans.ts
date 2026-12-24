import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {RequestError} from './guard';
import {acceptInvoice,log,type InvoiceRow,type OrderRow} from './orders';
import {notify} from './notices';
import {all,isSandbox,one,run,transaction} from './store';
import type {PaymentStatus} from './order-view';

type Payment={id:string;invoiceId:number;amount:number;status:PaymentStatus;transactionId:string|null;qrUrl:string|null;startedAt:number;checkedAt:number};
type GatewayResponse={status_code?:string;order_id?:string;transaction_id?:string;transaction_status?:string;gross_amount?:string;payment_type?:string;currency?:string;acquirer?:string;fraud_status?:string;actions?:{name:string;method:string;url:string}[]};

const findPayment=(id:string)=>one<Payment>('SELECT * FROM payments WHERE id=?',id);
const activePayment=(invoiceId:number)=>one<Payment>("SELECT * FROM payments WHERE invoiceId=? AND status IN ('creating','pending')",invoiceId);

function midtransConfig(){
  const key=process.env.MIDTRANS_SERVER_KEY?.trim();
  if(!key)throw new RequestError('QRIS otomatis belum aktif. Minta QR resmi ke admin lewat WhatsApp.',503);
  return {key,origin:isSandbox()?'https://api.sandbox.midtrans.com':'https://api.midtrans.com'};
}

async function midtrans(path:string,body?:object){
  const {key,origin}=midtransConfig();
  try{
    const response=await fetch(origin+path,{
      method:body?'POST':'GET',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4500),
      headers:{Authorization:`Basic ${Buffer.from(`${key}:`).toString('base64')}`,Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},
      body:body?JSON.stringify(body):undefined,
    });
    return {ok:response.ok,code:response.status,data:await response.json() as GatewayResponse};
  }catch{
    throw new RequestError('Midtrans belum merespons. Coba lagi untuk pesanan ini.',502);
  }
}

function verifiedPayment(payment:Payment,data:GatewayResponse){
  if(data.order_id!==payment.id||data.payment_type!=='qris'||data.currency!=='IDR'||Number(data.gross_amount)!==payment.amount||
     (data.acquirer&&data.acquirer!=='gopay')||!data.transaction_id||!/^[a-zA-Z0-9-]{8,80}$/.test(data.transaction_id)||
     (payment.transactionId&&data.transaction_id!==payment.transactionId)){
    throw new RequestError('Rincian transaksi Midtrans tidak cocok dengan tagihan.',502);
  }
  const state=data.transaction_status;
  if(state==='settlement'&&data.status_code==='200'&&(!data.fraud_status||data.fraud_status==='accept'))return 'settlement';
  // Uang yang sudah dikembalikan lewat dashboard Midtrans tidak perlu ditinjau lagi
  if(state==='refund')return 'cancel';
  if(state==='pending'||state==='expire'||state==='cancel'||state==='deny')return state;
  return 'review';
}

function qrImage(data:GatewayResponse){
  const {origin}=midtransConfig();
  for(const name of ['generate-qr-code-v2','generate-qr-code']){
    const url=data.actions?.find(action=>action.name===name&&action.method==='GET')?.url;
    if(url?.startsWith(origin+'/')&&/^\/v[24]\/qris\/[a-zA-Z0-9-]+\/qr-code$/.test(url.slice(origin.length)))return url;
  }
  return `${origin}/v2/qris/${data.transaction_id}/qr-code`;
}

function recordStatus(payment:Payment,data:GatewayResponse){
  const status=verifiedPayment(payment,data);
  const qrUrl=status==='pending'?(payment.qrUrl||qrImage(data)):null;
  transaction(()=>{
    const before=findPayment(payment.id)!.status;
    const changed=run(`UPDATE payments SET status=?,transactionId=?,qrUrl=?,checkedAt=?
      WHERE id=? AND status<>'settlement' AND (?<>'pending' OR status IN ('creating','pending'))`,status,data.transaction_id!,qrUrl,Date.now(),payment.id,status);
    if(!changed||status!=='settlement'||acceptInvoice(payment.invoiceId,'QRIS Midtrans','Sistem Midtrans'))return;
    // Uang masuk untuk invoice yang sudah lunas atau dibatalkan
    run("UPDATE payments SET status='review' WHERE id=?",payment.id);
    if(before!=='review'){
      const {orderId,number}=one<InvoiceRow>('SELECT * FROM invoices WHERE id=?',payment.invoiceId)!;
      log(orderId,'Sistem Midtrans',`Perlu ditinjau: pembayaran masuk untuk ${number} yang sudah ditutup. Transaksi ${payment.id}.`);
      notify(orderId,`Uang masuk untuk tagihan ${number} yang sudah ditutup. Cek dashboard Midtrans, lalu kembalikan uangnya atau hubungi pelanggan.`);
    }
  });
}

async function queryStatus(payment:Payment){
  const {ok,code,data}=await midtrans(`/v2/${payment.id}/status`);
  if((code===404||data.status_code==='404')&&payment.status==='creating'){
    // Tidak pernah sampai ke Midtrans, jadi tidak ada QR yang bisa dibayar
    const minute=Date.now()-60_000;
    run("UPDATE payments SET status='cancel' WHERE id=? AND status='creating' AND createdAt<? AND startedAt<?",payment.id,minute,minute);
    return;
  }
  if(!ok||!data.transaction_status)throw new RequestError('Status pembayaran belum bisa dikonfirmasi. Coba lagi.',502);
  recordStatus(payment,data);
}

// Paling sering satu pengecekan per 4 detik untuk tiap pembayaran, termasuk saat Midtrans gagal
async function refresh(payment:Payment){
  const now=Date.now();
  if(!run('UPDATE payments SET checkedAt=? WHERE id=? AND checkedAt<?',now,payment.id,now-4000))return;
  try{await queryStatus(payment)}catch(error){if(!(error instanceof RequestError))throw error}
}

export async function refreshOrder(orderId:string){
  if(!process.env.MIDTRANS_SERVER_KEY?.trim())return;
  const open=all<Payment>("SELECT p.* FROM payments p JOIN invoices i ON i.id=p.invoiceId WHERE i.orderId=? AND p.status IN ('creating','pending')",orderId);
  for(const payment of open)await refresh(payment);
}

export async function payInvoice(order:OrderRow,number:string){
  midtransConfig();
  await refreshOrder(order.id);
  const invoice=one<InvoiceRow>('SELECT * FROM invoices WHERE number=? AND orderId=?',number,order.id);
  if(!invoice)throw new RequestError('Invoice tidak ditemukan.',404);
  if(invoice.status!=='open')throw new RequestError('Invoice ini sudah dibayar atau dibatalkan.',409);
  if(!activePayment(invoice.id))run('INSERT INTO payments(id,invoiceId,amount,createdAt) VALUES(?,?,?,?) ON CONFLICT DO NOTHING',`SEM-${randomBytes(16).toString('hex')}`,invoice.id,invoice.amount,Date.now());
  const payment=activePayment(invoice.id)!;
  if(payment.status!=='creating')return;

  const now=Date.now();
  if(!run("UPDATE payments SET startedAt=? WHERE id=? AND status='creating' AND startedAt<?",now,payment.id,now-20_000))return;
  try{
    const {ok,code,data}=await midtrans('/v2/charge',{payment_type:'qris',qris:{acquirer:'gopay'},transaction_details:{order_id:payment.id,gross_amount:payment.amount}});
    if(code===406||data.status_code==='406')return await queryStatus(payment);
    if(!ok||data.status_code!=='201'||data.transaction_status!=='pending')throw new RequestError('Midtrans belum dapat membuat QRIS untuk pesanan ini.',502);
    recordStatus(payment,data);
  }finally{
    run('UPDATE payments SET startedAt=0 WHERE id=? AND startedAt=?',payment.id,now);
  }
}

// Status batal hanya dicatat setelah Midtrans memastikannya
async function closePayment(payment:Payment){
  run('UPDATE payments SET checkedAt=? WHERE id=?',Date.now(),payment.id);
  try{
    await midtrans(`/v2/${payment.id}/cancel`,{});
    await queryStatus(payment);
  }catch(error){if(!(error instanceof RequestError))throw error}
}

// Menutup QRIS yang masih terbuka setelah invoice dibayar manual atau dibatalkan
export async function closePayments(orderId:string){
  const open=all<Payment>("SELECT p.* FROM payments p JOIN invoices i ON i.id=p.invoiceId WHERE i.orderId=? AND i.status<>'open' AND p.status IN ('creating','pending')",orderId);
  for(const payment of open)await closePayment(payment);
}

// Mengecek ulang pembayaran yang belum pasti, untuk notifikasi yang tidak sampai dan pembatalan yang gagal
const shared=globalThis as typeof globalThis&{semestraPaymentTimer?:ReturnType<typeof setInterval>;semestraPayment?:boolean};
export async function checkPayments(){
  if(shared.semestraPayment||!process.env.MIDTRANS_SERVER_KEY?.trim())return;
  shared.semestraPayment=true;
  try{
    // Tiap menit pada hari pertama, lalu tiap jam
    const now=Date.now(),due=all<Payment&{closed:number}>(`SELECT p.*,i.status<>'open' AS closed FROM payments p JOIN invoices i ON i.id=p.invoiceId
      WHERE p.status IN ('creating','pending') AND p.checkedAt<?-CASE WHEN p.createdAt>? THEN 60000 ELSE 3600000 END ORDER BY p.checkedAt LIMIT 10`,now,now-86_400_000);
    for(const payment of due)await (payment.closed?closePayment(payment):refresh(payment));
  }catch(error){console.error('Pengecekan pembayaran gagal:',error)}
  finally{shared.semestraPayment=false}
}

export function startPayments(){
  clearInterval(shared.semestraPaymentTimer);
  shared.semestraPaymentTimer=setInterval(()=>void checkPayments(),15_000);
  shared.semestraPaymentTimer.unref();
}

function signedByMidtrans({order_id,status_code,gross_amount,signature_key}:Record<string,unknown>){
  const key=process.env.MIDTRANS_SIGNATURE_KEY?.trim()||midtransConfig().key;
  if([order_id,status_code,gross_amount].some(part=>typeof part!=='string')||typeof signature_key!=='string'||!/^[a-f0-9]{128}$/i.test(signature_key))return false;
  const expected=createHash('sha512').update(`${order_id}${status_code}${gross_amount}${key}`).digest();
  return timingSafeEqual(expected,Buffer.from(signature_key,'hex'));
}

export async function handleMidtransNotification(body:Record<string,unknown>){
  if(!signedByMidtrans(body))throw new RequestError('Tanda tangan notifikasi tidak valid.',403);
  const payment=typeof body.order_id==='string'?findPayment(body.order_id):undefined;
  if(payment)await queryStatus(payment);
}
