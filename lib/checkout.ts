import {services} from './content';

export type CheckoutItem={id:string;offer:string;qty:number};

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

export function quoteFixedOrder(items:CheckoutItem[],deadline:string,now=new Date()){
  const days=daysUntil(deadline,now);
  if(days===null||!items.length)return null;
  const rate=days<7?'express':'regular';
  let total=0;
  for(const item of items){
    const fixed=offerRow(item)?.fixedRate;
    if(!fixed||!Number.isInteger(item.qty)||item.qty<1||item.qty>9999)return null;
    total+=fixed[rate]*item.qty;
  }
  return {rate,total,amount:Math.ceil(total/2)};
}
