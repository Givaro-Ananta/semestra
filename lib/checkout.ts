import {money,services} from './content';

export type CheckoutItem={id:string;offer:string;qty:number};
export type Rate='regular'|'express';
export const rateLabel:Record<Rate,string>={regular:'Reguler',express:'Kilat'};

export function jakartaDate(now=new Date()){
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}

// Sisa hari menuju tenggat, null bila tanggalnya tidak sah atau sudah lewat
export function daysUntil(deadline:string,now=new Date()){
  const date=new Date(deadline);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(deadline)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==deadline)return null;
  const days=(date.getTime()-Date.parse(jakartaDate(now)))/86_400_000;
  return days>=0&&days<=730?days:null;
}

export const offerRow=(item:{id:string;offer:string})=>services.find(service=>service.id===item.id)?.rows.find(row=>row.name===item.offer);

export function itemLabel(item:CheckoutItem){
  const service=services.find(entry=>entry.id===item.id),unit=offerRow(item)?.fixedRate?.unit;
  return `${service?.title??item.id} / ${item.offer}${unit?` (${item.qty} ${unit})`:''}`;
}

// Paket mengikuti tenggat sesuai katalog: kurang dari 7 hari termasuk kilat
const rateFor=(days:number):Rate=>days<7?'express':'regular';

// null bila tenggat belum sah atau semua jasanya tidak punya pilihan paket
export function orderRate(items:CheckoutItem[],deadline:string,now=new Date()):Rate|null{
  const days=daysUntil(deadline,now);
  return days!==null&&items.some(item=>{const row=offerRow(item);return row?.fixedRate||row?.pack})?rateFor(days):null;
}

// Harga katalog satu jasa untuk tenggat yang dipilih
export function itemPrice(item:CheckoutItem,deadline:string,now=new Date()){
  const row=offerRow(item),days=daysUntil(deadline,now);
  if(!row||days===null)return '';
  const rate=rateFor(days);
  if(row.fixedRate)return money(row.fixedRate[rate]*item.qty);
  if(row.pack)return row.pack[rate]+(days<3&&row.pack.rush?`, ditambah ${row.pack.rush} karena kurang dari 3 hari`:'');
  return row.price;
}

export function quoteFixedOrder(items:CheckoutItem[],deadline:string,now=new Date()){
  const days=daysUntil(deadline,now);
  if(days===null||!items.length)return null;
  const rate=rateFor(days);
  let total=0;
  for(const item of items){
    const fixed=offerRow(item)?.fixedRate;
    if(!fixed||!Number.isInteger(item.qty)||item.qty<1||item.qty>9999)return null;
    total+=fixed[rate]*item.qty;
  }
  return {rate,total,amount:Math.ceil(total/2)};
}
