export class RequestError extends Error{
  constructor(message:string,readonly status:number){super(message)}
}

type Bucket={count:number;resetAt:number};
const shared=globalThis as typeof globalThis&{semestraBuckets?:Map<string,Bucket>};
const buckets=shared.semestraBuckets??=new Map<string,Bucket>();

// IP dibaca dari sisi proxy tepercaya, bukan dari nilai pertama yang bisa dipalsukan pengirim
function clientIp(request:Request){
  const chain=(request.headers.get('x-forwarded-for')??'').split(',').map(part=>part.trim()).filter(Boolean);
  const hops=Math.max(1,Number(process.env.TRUSTED_PROXY_HOPS)||1);
  return (chain[Math.max(0,chain.length-hops)]??'unknown').slice(0,64);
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

// Batas untuk satu sasaran, misalnya satu akun atau satu nomor pesanan
export const limitTarget=(name:string,target:string,max:number,windowMs:number)=>count([[`${name}=${target.slice(0,64)}`,max]],windowMs);

export async function readBytes(request:Request,maxBytes:number){
  const tooLarge=()=>new RequestError('Data yang dikirim terlalu besar.',413);
  if(Number(request.headers.get('content-length'))>maxBytes)throw tooLarge();
  const reader=request.body?.getReader(),chunks:Uint8Array[]=[];
  let size=0;
  while(reader){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>maxBytes){await reader.cancel();throw tooLarge()}
    chunks.push(value);
  }
  return Buffer.concat(chunks);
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
    try{foreign=new URL(origin).host!==request.headers.get('host')}catch{foreign=true}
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
