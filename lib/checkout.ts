import {services} from './content';

export type CheckoutItem={id:string;offer:string;qty:number};
export type PaymentStatus='creating'|'pending'|'settlement'|'expire'|'cancel'|'deny'|'review';
export type CheckoutPayment={id:string;status:PaymentStatus;total:number;amount:number;qrUrl:string|null;sandbox:boolean};

export function jakartaDate(now=new Date()){
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}

export function quoteFixedOrder(items:CheckoutItem[],deadline:string,now=new Date()){
  const deadlineDate=new Date(deadline);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(deadline)||!Number.isFinite(deadlineDate.getTime())||deadlineDate.toISOString().slice(0,10)!==deadline)return null;
  const days=(deadlineDate.getTime()-Date.parse(jakartaDate(now)))/86_400_000;
  if(days<0||!items.length)return null;

  const rate=days<7?'express':'regular';
  const seen=new Set<string>();
  let total=0;
  for(const item of items){
    const key=`${item.id}:${item.offer}`;
    const offer=services.find(service=>service.id===item.id)?.rows.find(row=>row.name===item.offer);
    if(!offer?.fixedRate||!Number.isInteger(item.qty)||item.qty<1||item.qty>9999||seen.has(key))return null;
    seen.add(key);
    total+=offer.fixedRate[rate]*item.qty;
  }
  return {rate,total,amount:total<=100_000?total:total/2};
}
