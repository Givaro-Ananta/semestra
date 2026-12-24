import {currentUser,updateAccount} from '../../../../lib/auth';
import {readJson,reply,route} from '../../../../lib/guard';

export const runtime='nodejs';

export const POST=route(async request=>{
  const {cookie,...result}=await updateAccount(currentUser(request),await readJson(request,2000)) as {cookie?:string};
  return reply({ok:true,...result},200,cookie?{'Set-Cookie':cookie}:{});
});
