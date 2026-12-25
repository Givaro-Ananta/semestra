import {limitTarget,rateLimit,readJson,reply,RequestError,route} from '../../../../lib/guard';
import {orderByCode} from '../../../../lib/orders';

export const POST=route(async request=>{
  rateLimit(request,'lookup',{perIp:10,total:200,windowMs:600_000});
  const body=await readJson(request,2000);
  const code=typeof body.code==='string'?body.code.trim().toUpperCase().slice(0,20):'',digits=typeof body.digits==='string'?body.digits:'';
  const order=orderByCode(code);
  limitTarget('lookup',code,8,3_600_000,Boolean(order));
  if(!order?.key||!/^\d{4}$/.test(digits)||order.phone.replace(/\D/g,'').slice(-4)!==digits)throw new RequestError('Kode pesanan atau 4 angka terakhir nomor WhatsApp tidak cocok.',404);
  return reply({code:order.id,key:order.key});
});
