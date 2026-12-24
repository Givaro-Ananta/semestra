import {rateLimit,readJson,reply,route} from '../../../lib/guard';
import {payInvoice} from '../../../lib/midtrans';
import {orderByCode,orderByKey,orderView} from '../../../lib/orders';

export const runtime='nodejs';

export const POST=route(async request=>{
  rateLimit(request,'pay',{perIp:20,total:150,windowMs:600_000});
  const order=orderByKey(request),{invoice}=await readJson(request,1000);
  await payInvoice(order,typeof invoice==='string'?invoice:'');
  return reply(orderView(orderByCode(order.id)!));
});
