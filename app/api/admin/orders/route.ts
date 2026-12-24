import {adminView,listOrders,members,runAction} from '../../../../lib/admin-orders';
import {currentUser} from '../../../../lib/auth';
import {readJson,reply,RequestError,route} from '../../../../lib/guard';
import {refreshOrder} from '../../../../lib/midtrans';
import {orderByCode} from '../../../../lib/orders';

export const runtime='nodejs';

function detail(code:string){
  const order=orderByCode(code);
  if(!order)throw new RequestError('Pesanan tidak ditemukan.',404);
  return reply({order:adminView(order),members:members()});
}

export const GET=route(async request=>{
  currentUser(request);
  const code=new URL(request.url).searchParams.get('code');
  if(!code)return reply({orders:listOrders()});
  await refreshOrder(code);
  return detail(code);
});

export const POST=route(async request=>{
  const user=currentUser(request);
  return detail(await runAction(user,await readJson(request)));
});
