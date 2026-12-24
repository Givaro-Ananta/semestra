import {currentUser} from '../../../../lib/auth';
import {resendAll,syncState} from '../../../../lib/google';
import {route,reply} from '../../../../lib/guard';

export const runtime='nodejs';

export const GET=route(request=>{
  currentUser(request);
  return reply(syncState());
});

export const POST=route(request=>{
  currentUser(request);
  resendAll();
  return reply(syncState());
});
