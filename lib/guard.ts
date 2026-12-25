import {one,run,transaction} from './store';

export class RequestError extends Error{
  constructor(message:string,readonly status:number){super(message)}
}

type Bucket={count:number;resetAt:number};
const buckets=new Map<string,Bucket>();

// Alamat diisi worker/index.ts dari Cloudflare. Satu pelanggan IPv6 memegang satu blok /64
export function clientIp(request:Request){
  const ip=(request.headers.get('x-client-ip')??'unknown').slice(0,64).toLowerCase();
  if(!ip.includes(':'))return ip;
  const [head,tail='']=ip.split('::'),left=head.split(':').filter(Boolean),right=tail.split(':').filter(Boolean);
  const parts=ip.includes('::')?[...left,...Array(Math.max(0,8-left.length-right.length)).fill('0'),...right]:left;
  return parts.slice(0,4).map(part=>part.replace(/^0+(?=.)/,'')).join(':');
}

function current(key:string,now:number){
  const bucket=buckets.get(key);
  return bucket&&bucket.resetAt>now?bucket:undefined;
}

function count(keys:[string,number][],windowMs:number){
  const now=Date.now();
  if(keys.some(([key,max])=>(current(key,now)?.count??0)>=max))throw new RequestError('Terlalu banyak permintaan. Tunggu beberapa menit lalu coba lagi.',429);
  if(buckets.size>2000)for(const [key,bucket] of buckets)if(bucket.resetAt<=now)buckets.delete(key);
  for(const [key] of keys){
    const bucket=current(key,now);
    if(bucket)bucket.count++;else buckets.set(key,{count:1,resetAt:now+windowMs});
  }
}

export function rateLimit(request:Request,name:string,{perIp,total,windowMs}:{perIp:number;total:number;windowMs:number}){
  count([[`${name}:${clientIp(request)}`,perIp],[`${name}:*`,total]],windowMs);
}

// Batas untuk satu sasaran, misalnya satu akun atau satu nomor pesanan. Sasaran yang benar ada disimpan supaya hitungannya
// tidak hilang saat server dimuat ulang. Penyimpanannya setelah jawaban dikirim, jadi lama jawaban tidak membocorkan
// akun mana yang ada
const waiting=new Set<string>();
export function limitTarget(name:string,target:string,max:number,windowMs:number,known=true){
  const key=`${name}=${target.slice(0,120)}`;
  if(!buckets.has(key)){
    const saved=one<Bucket>('SELECT count,resetAt FROM limits WHERE name=?',key);
    if(saved)buckets.set(key,{...saved});
  }
  count([[key,max]],windowMs);
  if(!known)return;
  if(!waiting.size)setTimeout(saveLimits,3000);
  waiting.add(key);
}
function saveLimits(){
  const keys=[...waiting];
  waiting.clear();
  transaction(()=>{
    for(const key of keys){
      const bucket=buckets.get(key);
      if(bucket)run('INSERT INTO limits(name,count,resetAt) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET count=excluded.count,resetAt=excluded.resetAt',key,bucket.count,bucket.resetAt);
    }
  });
}

// Unggahan besar yang sedang ditampung. Memori server terbatas, jadi yang berlebih diminta mencoba lagi
let held=0;
const heldLimit=32_000_000,readLimit=120_000;

export async function readBytes(request:Request,maxBytes:number){
  const tooLarge=()=>new RequestError('Data yang dikirim terlalu besar.',413);
  const declared=Number(request.headers.get('content-length'));
  if(declared>maxBytes+heldLimit)throw tooLarge();
  const reader=request.body?.getReader(),chunks:Uint8Array[]=[];
  let size=0,kept=0,refused=declared>maxBytes?tooLarge():undefined,timer:ReturnType<typeof setTimeout>|undefined;
  const late=new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new RequestError('Pengiriman terlalu lama. Periksa koneksi, lalu coba lagi.',408)),readLimit)});
  try{
    while(reader){
      const {done,value}=await Promise.race([reader.read(),late]);
      if(done)break;
      size+=value.byteLength;
      if(!refused){
        held+=value.byteLength;
        kept+=value.byteLength;
        if(size>maxBytes)refused=tooLarge();
        else if(held>heldLimit)refused=new RequestError('Banyak file sedang dikirim. Tunggu sebentar lalu coba lagi.',503);
        else{chunks.push(value);continue}
        chunks.length=0;
        held-=kept;
        kept=0;
      }
      // Sisa kiriman dibuang dulu supaya browser sempat membaca alasannya
      if(size>maxBytes+heldLimit)break;
    }
    if(refused)throw refused;
    return Buffer.concat(chunks);
  }catch(error){
    await reader?.cancel().catch(()=>{});
    throw error;
  }finally{
    clearTimeout(timer);
    held-=kept;
  }
}

export async function readJson(request:Request,maxBytes=24_000):Promise<Record<string,unknown>>{
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw new RequestError('Format permintaan harus JSON.',415);
  const bytes=await readBytes(request,maxBytes);
  let value:unknown;
  try{value=JSON.parse(bytes.toString('utf8'))}catch{/* ditangani di bawah */}
  if(!value||typeof value!=='object'||Array.isArray(value))throw new RequestError('Isi permintaan tidak valid.',400);
  return value as Record<string,unknown>;
}

export const reply=(body:object,status=200,headers:Record<string,string>={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...headers}});

function sameSite(request:Request){
  const site=request.headers.get('sec-fetch-site'),origin=request.headers.get('origin');
  let foreign=site!==null&&site!=='same-origin';
  if(site===null&&origin){
    try{foreign=new URL(origin).host!==new URL(request.url).host}catch{foreign=true}
  }
  if(foreign)throw new RequestError('Permintaan dari situs lain ditolak.',403);
}

export function route(handler:(request:Request)=>Response|Promise<Response>,{external=false}={}){
  return async(request:Request)=>{
    try{
      if(!external&&request.method!=='GET')sameSite(request);
      return await handler(request);
    }catch(error){
      if(error instanceof RequestError)return reply({error:error.message},error.status);
      console.error('Permintaan gagal:',error);
      return reply({error:'Permintaan belum bisa diproses. Coba lagi.'},500);
    }
  };
}
