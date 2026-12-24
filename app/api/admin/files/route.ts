import {currentUser} from '../../../../lib/auth';
import {openFile} from '../../../../lib/files';
import {route} from '../../../../lib/guard';

export const runtime='nodejs';

export const GET=route(request=>{
  currentUser(request);
  return openFile(new URL(request.url).searchParams.get('id')??'');
});
