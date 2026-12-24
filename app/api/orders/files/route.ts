import {rateLimit,readBytes,reply,RequestError,route} from '../../../../lib/guard';
import {maxFileBytes,saveFile} from '../../../../lib/files';
import {orderByCode,orderByKey,orderView} from '../../../../lib/orders';

export const runtime='nodejs';

export const POST=route(async request=>{
  rateLimit(request,'upload',{perIp:40,total:300,windowMs:600_000});
  const order=orderByKey(request);
  if(['selesai','dibagi','batal'].includes(order.status))throw new RequestError('Pesanan ini sudah ditutup.',409);
  saveFile(order,request.headers.get('x-file-kind'),request.headers.get('x-file-name'),await readBytes(request,maxFileBytes),'Pelanggan',request.headers.get('x-file-invoice'),request.headers.get('x-file-method'));
  return reply(orderView(orderByCode(order.id)!));
});
