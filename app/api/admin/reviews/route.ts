import {currentUser} from '../../../../lib/auth';
import {readJson,reply,RequestError,route} from '../../../../lib/guard';
import {all,run} from '../../../../lib/store';

export const runtime='nodejs';

const list=()=>reply({reviews:all<object>('SELECT id,orderId,rating,text,name,service,portfolio,status,createdAt FROM reviews ORDER BY createdAt DESC LIMIT 500')});

export const GET=route(request=>{
  currentUser(request);
  return list();
});

export const POST=route(async request=>{
  currentUser(request);
  const {id,status}=await readJson(request,1000);
  if(typeof id!=='number'||(status!=='tampil'&&status!=='sembunyi')||!run('UPDATE reviews SET status=? WHERE id=?',status,id))throw new RequestError('Ulasan tidak ditemukan.',404);
  return list();
});
