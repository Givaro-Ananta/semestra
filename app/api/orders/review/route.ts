import {rateLimit,readJson,reply,route} from '../../../../lib/guard';
import {orderByKey,orderView,saveReview} from '../../../../lib/orders';

export const runtime='nodejs';

export const POST=route(async request=>{
  rateLimit(request,'review',{perIp:10,total:100,windowMs:600_000});
  const order=orderByKey(request);
  saveReview(order,await readJson(request,6000));
  return reply(orderView(order));
});
