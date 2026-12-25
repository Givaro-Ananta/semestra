import {activate} from '../../../../lib/auth';
import {rateLimit,readJson,reply,route} from '../../../../lib/guard';

export const POST=route(async request=>{
  rateLimit(request,'activate',{perIp:10,total:40,windowMs:900_000});
  const result=activate(await readJson(request,2000));
  return 'cookie' in result?reply({user:result.user},200,{'Set-Cookie':result.cookie}):reply(result);
});
