import {readJson,reply,route} from '../../../../lib/guard';
import {handleMidtransNotification} from '../../../../lib/midtrans';

export const runtime='nodejs';

export const POST=route(async request=>{
  await handleMidtransNotification(await readJson(request,32_000));
  return reply({received:true});
},{external:true});
