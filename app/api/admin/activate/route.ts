import {activate} from '../../../../lib/auth';
import {rateLimit,readJson,reply,route} from '../../../../lib/guard';

export const runtime='nodejs';

export const POST=route(async request=>{
  rateLimit(request,'activate',{perIp:10,total:40,windowMs:900_000});
  const {user,cookie}=await activate(await readJson(request,2000));
  return reply({user},200,{'Set-Cookie':cookie});
});
