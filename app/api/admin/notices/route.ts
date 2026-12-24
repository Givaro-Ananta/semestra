import {currentUser} from '../../../../lib/auth';
import {reply,route} from '../../../../lib/guard';
import {noticeState} from '../../../../lib/notices';

export const runtime='nodejs';

export const GET=route(request=>{
  currentUser(request);
  return reply(noticeState());
});
