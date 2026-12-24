import {handleMidtransNotification} from '../../../../lib/midtrans';

export const runtime='nodejs';

export async function POST(request:Request){
  const body=await request.json().catch(()=>null);
  if(!body)return Response.json({error:'Notifikasi tidak valid.'},{status:400});
  try{
    await handleMidtransNotification(body);
    return Response.json({received:true});
  }catch{
    return Response.json({error:'Konfirmasi pembayaran belum tersedia.'},{status:503});
  }
}
