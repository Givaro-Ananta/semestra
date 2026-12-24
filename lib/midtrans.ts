import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {quoteFixedOrder,type CheckoutItem,type CheckoutPayment,type PaymentStatus} from './checkout';

type OrderDetails={items:CheckoutItem[];name:string;phone:string;deadline:string;brief:string};
type Order={id:string;details:string;total:number;amount:number;status:PaymentStatus;transactionId:string|null;qrUrl:string|null;startedAt:number;checkedAt:number};
type GatewayResponse={status_code?:string;order_id?:string;transaction_id?:string;transaction_status?:string;gross_amount?:string;payment_type?:string;currency?:string;acquirer?:string;fraud_status?:string;actions?:{name:string;method:string;url:string}[]};

export class PaymentError extends Error{
  constructor(message:string,readonly status:number){super(message)}
}

export const paymentIdPattern=/^SEM-[a-f0-9]{32}$/;
const isSandbox=()=>process.env.MIDTRANS_MODE!=='production';
let database:DatabaseSync|undefined;

function store(){
  if(database)return database;
  const directory=process.env.SEMESTRA_DATA_DIR||join(process.cwd(),'.data');
  mkdirSync(directory,{recursive:true,mode:0o700});
  const db=new DatabaseSync(join(directory,`orders-${isSandbox()?'sandbox':'production'}.sqlite`));
  db.exec(`
    PRAGMA busy_timeout = 4000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, details TEXT NOT NULL, total INTEGER NOT NULL, amount INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'creating', transactionId TEXT, qrUrl TEXT,
      createdAt INTEGER NOT NULL, startedAt INTEGER NOT NULL DEFAULT 0, checkedAt INTEGER NOT NULL DEFAULT 0
    );
  `);
  database=db;
  return db;
}

function findOrder(id:string){
  return store().prepare('SELECT * FROM orders WHERE id = ?').get(id) as Order|undefined;
}

function paymentView(order:Order):CheckoutPayment{
  const {id,status,total,amount,qrUrl}=order;
  return {id,status,total,amount,qrUrl:status==='pending'?qrUrl:null,sandbox:isSandbox()};
}

function asObject(value:unknown){
  return value&&typeof value==='object'?value as Record<string,unknown>:{};
}

function requiredText(value:unknown,max:number){
  return typeof value==='string'&&value.trim().length<=max?value.trim():'';
}

function parseOrder(value:unknown){
  const body=asObject(value);
  const {id,amount,items}=body;
  if(typeof id!=='string'||!paymentIdPattern.test(id)||typeof amount!=='number'||!Number.isSafeInteger(amount)||amount<1||!Array.isArray(items)||items.length<1||items.length>6){
    throw new PaymentError('Rencana pesanan tidak valid.',400);
  }
  const normalized=items.map(entry=>{
    const item=asObject(entry);
    const id=requiredText(item.id,40),offer=requiredText(item.offer,120),qty=item.qty;
    if(!id||!offer||typeof qty!=='number'||!Number.isInteger(qty)||qty<1||qty>9999)throw new PaymentError('Rincian jasa tidak valid.',400);
    return {id,offer,qty};
  });
  const name=requiredText(body.name,100),phone=requiredText(body.phone,25),deadline=requiredText(body.deadline,10),brief=requiredText(body.brief,3000);
  if(!name||!/^\+?[0-9][0-9 .()-]{6,23}$/.test(phone)||!deadline||!brief)throw new PaymentError('Periksa nama, nomor WhatsApp, tenggat, dan rincian kebutuhan.',400);
  const details:OrderDetails={items:normalized,name,phone,deadline,brief};
  return {id,amount,details};
}

function midtransConfig(){
  const key=process.env.MIDTRANS_SERVER_KEY?.trim();
  if(!key)throw new PaymentError('Pembayaran QRIS menunggu aktivasi Midtrans.',503);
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
    throw new PaymentError('Midtrans belum merespons. Coba lagi untuk pesanan ini.',502);
  }
}

function verifiedPayment(order:Order,data:GatewayResponse){
  if(data.order_id!==order.id||data.payment_type!=='qris'||data.currency!=='IDR'||Number(data.gross_amount)!==order.amount||
     (data.acquirer&&data.acquirer!=='gopay')||!data.transaction_id||!/^[a-zA-Z0-9-]{8,80}$/.test(data.transaction_id)||
     (order.transactionId&&data.transaction_id!==order.transactionId)){
    throw new PaymentError('Rincian transaksi Midtrans tidak cocok dengan tagihan.',502);
  }
  const state=data.transaction_status;
  if(state==='settlement'&&data.status_code==='200'&&(!data.fraud_status||data.fraud_status==='accept'))return 'settlement';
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

function recordStatus(order:Order,data:GatewayResponse){
  const status=verifiedPayment(order,data);
  const qrUrl=status==='pending'?(order.qrUrl||qrImage(data)):null;
  store().prepare(`UPDATE orders SET status=?, transactionId=?, qrUrl=?, checkedAt=?
    WHERE id=? AND (? <> 'pending' OR status IN ('creating','pending'))`)
    .run(status,data.transaction_id!,qrUrl,Date.now(),order.id,status);
  return findOrder(order.id)!;
}

export async function createPayment(input:unknown){
  midtransConfig();
  const {id,amount,details}=parseOrder(input);
  const serialized=JSON.stringify(details);
  let order=findOrder(id);
  if(!order){
    const quote=quoteFixedOrder(details.items,details.deadline);
    if(!quote)throw new PaymentError('Periksa tenggat dan pilihan jasa sebelum membuat QRIS.',400);
    if(amount!==quote.amount)throw new PaymentError('Nominal berubah. Muat ulang checkout dan periksa tagihannya.',409);
    store().prepare('INSERT INTO orders(id,details,total,amount,createdAt) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING')
      .run(id,serialized,quote.total,quote.amount,Date.now());
    order=findOrder(id)!;
  }
  if(order.details!==serialized||order.amount!==amount)throw new PaymentError('Rincian pesanan sudah berubah. Tinjau kembali rencana pesanan.',409);
  if(order.status!=='creating')return paymentView(order);

  const now=Date.now();
  const claim=store().prepare('UPDATE orders SET startedAt=? WHERE id=? AND status=\'creating\' AND startedAt<?').run(now,id,now-20_000);
  if(!claim.changes)return paymentView(findOrder(id)!);
  try{
    const {ok,code,data}=await midtrans('/v2/charge',{
      payment_type:'qris',
      qris:{acquirer:'gopay'},
      transaction_details:{order_id:id,gross_amount:amount},
    });
    if(code===406||data.status_code==='406')return paymentView(await queryStatus(order));
    if(!ok||data.status_code!=='201'||data.transaction_status!=='pending')throw new PaymentError('Midtrans belum dapat membuat QRIS untuk pesanan ini.',502);
    return paymentView(recordStatus(order,data));
  }finally{
    store().prepare('UPDATE orders SET startedAt=0 WHERE id=? AND startedAt=?').run(id,now);
  }
}

async function queryStatus(order:Order){
  const {ok,code,data}=await midtrans(`/v2/${order.id}/status`);
  if((code===404||data.status_code==='404')&&order.status==='creating')return findOrder(order.id)!;
  if(!ok||!data.transaction_status)throw new PaymentError('Status pembayaran belum bisa dikonfirmasi. Coba lagi.',502);
  return recordStatus(order,data);
}

export async function getPayment(id:string){
  const order=paymentIdPattern.test(id)?findOrder(id):undefined;
  if(!order)throw new PaymentError('Pesanan tidak ditemukan.',404);
  if(Date.now()-order.checkedAt<4000)return paymentView(order);
  return paymentView(await queryStatus(order));
}

export async function handleMidtransNotification(input:unknown){
  const {order_id:id}=asObject(input);
  if(typeof id!=='string'||!paymentIdPattern.test(id))return;
  const order=findOrder(id);
  if(order)await queryStatus(order);
}
