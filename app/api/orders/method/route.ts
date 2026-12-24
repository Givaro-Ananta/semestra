import {rateLimit,readJson,reply,route} from '../../../../lib/guard';
import {choosePayment,orderByCode,orderByKey,orderView} from '../../../../lib/orders';

export const runtime='nodejs';

export const POST=route(async request=>{
  rateLimit(request,'method',{perIp:40,total:400,windowMs:600_000});
  const {id}=orderByKey(request),body=await readJson(request,1000);
  choosePayment(orderByCode(id)!,body);
  return reply(orderView(orderByCode(id)!));
});
