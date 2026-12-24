import {rateLimit,readJson,reply,route} from '../../../../lib/guard';
import {replyDraft} from '../../../../lib/drafts';
import {orderByCode,orderByKey,orderView} from '../../../../lib/orders';

export const runtime='nodejs';

export const POST=route(async request=>{
  rateLimit(request,'draft',{perIp:30,total:300,windowMs:600_000});
  const {id}=orderByKey(request);
  replyDraft(id,await readJson(request,8000));
  return reply(orderView(orderByCode(id)!));
});
