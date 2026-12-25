import {rateLimit,readBytes,reply,RequestError,route} from '../../../lib/guard';
import {runSetup,verifySetup} from '../../../lib/setup';

export const POST=route(async request=>{
  rateLimit(request,'setup',{perIp:20,total:60,windowMs:900_000});
  const body=(await readBytes(request,2000)).toString('utf8');
  verifySetup(request,body);
  const value:unknown=JSON.parse(body);
  if(!value||typeof value!=='object')throw new RequestError('Isi permintaan tidak valid.',400);
  return reply(runSetup(value as Record<string,unknown>));
});
