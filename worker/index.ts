import {DurableObject} from 'cloudflare:workers';
import {nextSync,syncOrders} from '../lib/google';
import {reply} from '../lib/guard';
import {checkPayments,nextPayment} from '../lib/midtrans';
import {nextNotice,sendNotices} from '../lib/notices';
import {purgeExpired} from '../lib/orders';
import {isSandbox,one,openStore,run,takeWritten} from '../lib/store';
import {findRoute} from './routes';

export type Env={STUDIO:DurableObjectNamespace<Studio>;LIMIT:RateLimit};
const purgeEvery=6*3_600_000;
// Paket gratis menulis paling banyak 100.000 baris per hari. Bagian pengunjung dibatasi supaya admin tetap bisa bekerja
const publicWrites=60_000;

const save=(name:string,value:string)=>run('INSERT INTO settings(name,value) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET value=excluded.value',name,value);

// Semua pesanan, file, dan akun ada di satu objek ini, jadi dua permintaan tidak saling mendahului
export class Studio extends DurableObject<Env>{
  private alarmAt=0;
  private usage={day:'',rows:0,saved:0};
  constructor(state:DurableObjectState,env:Env){
    super(state,env);
    openStore(state.storage);
    void state.blockConcurrencyWhile(async()=>{this.alarmAt=await state.storage.getAlarm()??0});
  }

  async fetch(request:Request){
    const {handler}=findRoute(request),path=new URL(request.url).pathname;
    if(!handler)return reply({error:'Halaman tidak ditemukan.'},404);
    const open=request.method==='GET'||/^\/api\/(admin|setup|payments\/midtrans)\b/.test(path);
    if(!open&&this.countRows(0)>=publicWrites)return reply({error:'Website sedang sangat ramai. Lanjutkan lewat WhatsApp admin, atau coba lagi besok pagi.'},503);
    const response=await handler(request),rows=takeWritten();
    if(rows)this.countRows(rows);
    if(rows||!this.alarmAt)await this.schedule();
    return response;
  }

  // Hitungan harian memakai tanggal UTC, sama dengan jatah Cloudflare. Disimpan tiap 500 baris
  private countRows(rows:number){
    const day=new Date().toISOString().slice(0,10);
    if(this.usage.day!==day){
      const [savedDay,saved]=(one<{value:string}>("SELECT value FROM settings WHERE name='usage'")?.value??'').split(' ');
      this.usage={day,rows:savedDay===day?Number(saved):0,saved:savedDay===day?Number(saved):0};
    }
    this.usage.rows+=rows;
    if(this.usage.rows-this.usage.saved>=500){
      this.usage.saved=this.usage.rows;
      save('usage',`${day} ${this.usage.rows}`);
    }
    return this.usage.rows;
  }

  async alarm(){
    this.alarmAt=0;
    if(this.purgeAt()<=Date.now()){
      purgeExpired();
      save('purgedAt',String(Date.now()));
    }
    await Promise.all([syncOrders(),sendNotices(),checkPayments()]);
    this.countRows(takeWritten());
    await this.schedule();
  }

  private purgeAt(){return Number(one<{value:string}>("SELECT value FROM settings WHERE name='purgedAt'")?.value??0)+purgeEvery}

  // Satu objek hanya punya satu alarm, jadi dipasang untuk pekerjaan yang paling dekat
  private async schedule(){
    const soon=Date.now()+2000,at=Math.max(soon,Math.min(...[this.purgeAt(),nextSync(),nextNotice(),nextPayment()].filter(time=>time!==null)));
    if(this.alarmAt&&this.alarmAt<=at)return;
    this.alarmAt=at;
    await this.ctx.storage.setAlarm(at);
  }
}

const shield={
  'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','Strict-Transport-Security':'max-age=31536000',
};
function guarded(response:Response){
  const result=new Response(response.body,response);
  for(const [name,value] of Object.entries(shield))result.headers.set(name,value);
  return result;
}

// Pesanan uji coba dan pesanan asli tersimpan terpisah
export const objectName=()=>isSandbox()?'uji-coba':'asli';

export default {
  // Hanya /api/* yang sampai ke sini. Permintaan ngawur dan berlebihan berhenti sebelum menyentuh database
  async fetch(request,env){
    const {found,handler}=findRoute(request);
    if(!found)return guarded(reply({error:'Halaman tidak ditemukan.'},404));
    if(!handler)return guarded(reply({error:'Cara akses ini tidak didukung.'},405));
    const ip=request.headers.get('cf-connecting-ip')??'unknown';
    if(!(await env.LIMIT.limit({key:ip})).success)return guarded(reply({error:'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.'},429,{'Retry-After':'60'}));
    const headers=new Headers(request.headers);
    headers.set('x-client-ip',ip);
    try{return guarded(await env.STUDIO.getByName(objectName()).fetch(new Request(request,{headers})))}
    catch(error){
      console.error('Server belum siap:',(error as Error).message);
      return guarded(reply({error:'Server sedang sibuk. Coba lagi sebentar, atau hubungi admin lewat WhatsApp.'},503));
    }
  },
} satisfies ExportedHandler<Env>;
