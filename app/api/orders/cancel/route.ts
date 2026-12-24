import {rateLimit,readJson,reply,route} from '../../../../lib/guard';
import {requestCancel,withdrawCancel} from '../../../../lib/cancel';
import {closePayments,refreshOrder} from '../../../../lib/midtrans';
import {orderByCode,orderByKey,orderView} from '../../../../lib/orders';

export const runtime='nodejs';

export const POST=route(async request=>{
  rateLimit(request,'cancel',{perIp:10,total:100,windowMs:600_000});
  const {id}=orderByKey(request);
  await refreshOrder(id);
  requestCancel(id,await readJson(request,3000));
  await closePayments(id);
  return reply(orderView(orderByCode(id)!));
});

export const DELETE=route(request=>{
  rateLimit(request,'cancel',{perIp:10,total:100,windowMs:600_000});
  const {id}=orderByKey(request);
  withdrawCancel(id);
  return reply(orderView(orderByCode(id)!));
});
