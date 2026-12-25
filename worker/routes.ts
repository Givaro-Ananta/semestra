import * as adminAccount from '../app/api/admin/account/route';
import * as adminActivate from '../app/api/admin/activate/route';
import * as adminExport from '../app/api/admin/export/route';
import * as adminFiles from '../app/api/admin/files/route';
import * as adminGoogle from '../app/api/admin/google/route';
import * as adminNotices from '../app/api/admin/notices/route';
import * as adminOrders from '../app/api/admin/orders/route';
import * as adminReviews from '../app/api/admin/reviews/route';
import * as adminSession from '../app/api/admin/session/route';
import * as orders from '../app/api/orders/route';
import * as ordersCancel from '../app/api/orders/cancel/route';
import * as ordersDraft from '../app/api/orders/draft/route';
import * as ordersFiles from '../app/api/orders/files/route';
import * as ordersLookup from '../app/api/orders/lookup/route';
import * as ordersMaterials from '../app/api/orders/materials/route';
import * as ordersMethod from '../app/api/orders/method/route';
import * as ordersReview from '../app/api/orders/review/route';
import * as payments from '../app/api/payments/route';
import * as paymentsMidtrans from '../app/api/payments/midtrans/route';
import * as reviews from '../app/api/reviews/route';
import * as setup from '../app/api/setup/route';
import * as setupBackup from '../app/api/setup/cadangan/route';

type Handler=(request:Request)=>Promise<Response>;

export const routes=new Map<string,Partial<Record<string,Handler>>>(Object.entries({
  'admin/account':adminAccount,'admin/activate':adminActivate,'admin/export':adminExport,'admin/files':adminFiles,
  'admin/google':adminGoogle,'admin/notices':adminNotices,'admin/orders':adminOrders,'admin/reviews':adminReviews,'admin/session':adminSession,
  orders,'orders/cancel':ordersCancel,'orders/draft':ordersDraft,'orders/files':ordersFiles,'orders/lookup':ordersLookup,
  'orders/materials':ordersMaterials,'orders/method':ordersMethod,'orders/review':ordersReview,
  payments,'payments/midtrans':paymentsMidtrans,reviews,setup,'setup/cadangan':setupBackup,
}));

export function findRoute(request:Request){
  const path=/^\/api\/([a-z/]+?)\/?$/.exec(new URL(request.url).pathname)?.[1]??'',found=routes.get(path);
  return {found:found!==undefined,handler:/^(GET|POST|DELETE)$/.test(request.method)?found?.[request.method]:undefined};
}
