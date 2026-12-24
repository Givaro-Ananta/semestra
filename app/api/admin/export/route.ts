import {exportCsv} from '../../../../lib/admin-orders';
import {currentUser} from '../../../../lib/auth';
import {route} from '../../../../lib/guard';

export const runtime='nodejs';

export const GET=route(request=>{
  currentUser(request);
  const params=new URL(request.url).searchParams,kind=params.get('jenis'),month=params.get('bulan');
  return new Response(exportCsv(kind,month),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="semestra-${kind}-${month}.csv"`,'Cache-Control':'no-store'}});
});
