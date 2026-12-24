import {rateLimit,reply,route} from '../../../lib/guard';
import {all} from '../../../lib/store';
import type {ReviewView} from '../../../lib/order-view';

export const runtime='nodejs';

export const GET=route(request=>{
  rateLimit(request,'reviews',{perIp:60,total:1200,windowMs:60_000});
  return reply({reviews:all<ReviewView>("SELECT rating,text,name,service,createdAt FROM reviews WHERE status='tampil' ORDER BY createdAt DESC LIMIT 60")});
});
