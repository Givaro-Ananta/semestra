import {createPayment,getPayment,PaymentError} from '../../../lib/midtrans';

export const runtime='nodejs';

function errorResponse(error:unknown){
  if(error instanceof PaymentError)return Response.json({error:error.message},{status:error.status});
  return Response.json({error:'Pembayaran belum bisa diproses. Coba lagi.'},{status:500});
}

export async function GET(request:Request){
  try{
    const id=new URL(request.url).searchParams.get('id');
    if(id)return Response.json(await getPayment(id));
    return Response.json({enabled:Boolean(process.env.MIDTRANS_SERVER_KEY?.trim()),sandbox:process.env.MIDTRANS_MODE!=='production'});
  }catch(error){return errorResponse(error)}
}

export async function POST(request:Request){
  if(!request.headers.get('Content-Type')?.startsWith('application/json')){
    return Response.json({error:'Format permintaan harus JSON.'},{status:415});
  }
  const body=await request.json().catch(()=>null);
  try{return Response.json(await createPayment(body))}
  catch(error){return errorResponse(error)}
}
