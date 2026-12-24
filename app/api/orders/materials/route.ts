import {rateLimit,readJson,reply,route} from '../../../../lib/guard';
import {saveMaterials,orderByCode,orderByKey,orderView} from '../../../../lib/orders';

export const runtime='nodejs';

export const POST=route(async request=>{
  rateLimit(request,'materials',{perIp:40,total:400,windowMs:600_000});
  const {id}=orderByKey(request),body=await readJson(request,2000);
  saveMaterials(orderByCode(id)!,body);
  return reply(orderView(orderByCode(id)!));
});
