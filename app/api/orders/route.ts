import {rateLimit,readJson,reply,route} from '../../../lib/guard';
import {createOrder,orderByCode,orderByKey,orderView} from '../../../lib/orders';
import {refreshOrder} from '../../../lib/midtrans';

export const runtime='nodejs';

export const GET=route(async request=>{
  rateLimit(request,'order',{perIp:120,total:1200,windowMs:60_000});
  const order=orderByKey(request);
  await refreshOrder(order.id);
  return reply(orderView(orderByCode(order.id)!));
});

export const POST=route(async request=>{
  rateLimit(request,'create',{perIp:10,total:150,windowMs:600_000});
  const order=createOrder(await readJson(request),'web','Pelanggan');
  return reply({code:order.id,key:order.key});
});
