import {clearedCookie,currentUser,login,logout,publicUser} from '../../../../lib/auth';
import {rateLimit,readJson,reply,route} from '../../../../lib/guard';

export const GET=route(request=>reply({user:publicUser(currentUser(request))}));

export const POST=route(async request=>{
  rateLimit(request,'login',{perIp:15,total:300,windowMs:900_000});
  const result=login(request,await readJson(request,2000));
  return 'needCode' in result?reply(result):reply({user:result.user},200,{'Set-Cookie':result.cookie});
});

export const DELETE=route(request=>{
  logout(request);
  return reply({ok:true},200,{'Set-Cookie':clearedCookie});
});
