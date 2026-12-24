import {rateLimit,readBytes,reply,RequestError,route} from '../../../../lib/guard';
import {maxFileBytes,removeMaterial,saveFile} from '../../../../lib/files';
import {latestDraft,requireDraftOpen} from '../../../../lib/drafts';
import {orderByCode,orderByKey,orderView,requireMaterialsOpen} from '../../../../lib/orders';

export const runtime='nodejs';

// Menghapus bahan atau lampiran revisi yang terunggah sebelum pelanggan menekan Kirim
export const DELETE=route(async request=>{
  rateLimit(request,'upload',{perIp:40,total:300,windowMs:600_000});
  const {id}=orderByKey(request),order=orderByCode(id)!,draft=latestDraft(id)?requireDraftOpen(order).id:null;
  if(!draft)requireMaterialsOpen(order);
  removeMaterial(id,new URL(request.url).searchParams.get('id')??'',draft);
  return reply(orderView(orderByCode(id)!));
});

export const POST=route(async request=>{
  rateLimit(request,'upload',{perIp:40,total:300,windowMs:600_000});
  const {id}=orderByKey(request),bytes=await readBytes(request,maxFileBytes),order=orderByCode(id)!,kind=request.headers.get('x-file-kind'),revision=kind==='revisi';
  if(['selesai','dibagi','batal'].includes(order.status))throw new RequestError('Pesanan ini sudah ditutup.',409);
  if(kind==='bahan')requireMaterialsOpen(order);
  const draft=revision?requireDraftOpen(order).id:null;
  saveFile(order,revision?'bahan':kind,request.headers.get('x-file-name'),bytes,'Pelanggan',request.headers.get('x-file-invoice'),request.headers.get('x-file-method'),draft);
  return reply(orderView(orderByCode(order.id)!));
});
