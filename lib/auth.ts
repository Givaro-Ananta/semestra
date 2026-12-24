import {createHash,createHmac,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {limitTarget,RequestError} from './guard';
import {one,run,transaction} from './store';
import type {AdminUser} from './order-view';

type UserRow={id:number;username:string;name:string;role:'keuangan'|'anggota';password:string|null;totp:string|null;totpPending:string|null;totpStep:number;active:number};
const hour=3_600_000,secure=process.env.NODE_ENV==='production';
const cookieName=secure?'__Host-semestra-admin':'semestra-admin';
const cookie=(value:string,seconds:number)=>`${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${secure?'; Secure':''}`;
const sha256=(value:string)=>createHash('sha256').update(value).digest('hex');
export const clearedCookie=cookie('',0);
export const publicUser=({id,username,name,role,totp}:UserRow):AdminUser=>({id,username,name,role,twoFactor:Boolean(totp)});

const derive=(password:string,salt:string)=>new Promise<Buffer>((resolve,reject)=>scrypt(password.normalize('NFKC'),salt,64,{N:2**15,r:8,p:3,maxmem:2**26},(error,key)=>error?reject(error):resolve(key)));
async function hashPassword(password:string){
  const salt=randomBytes(16).toString('hex');
  return `${salt}$${(await derive(password,salt)).toString('hex')}`;
}
const blank=`${'0'.repeat(32)}$${'0'.repeat(128)}`;
async function matches(password:string,stored:string|null){
  const [salt,hash]=(stored??blank).split('$');
  return timingSafeEqual(await derive(password,salt),Buffer.from(hash,'hex'))&&stored!==null;
}
function checkStrength(password:unknown,username:string):asserts password is string{
  if(typeof password!=='string'||password.length<12||password.length>200||password.toLowerCase().includes(username))throw new RequestError('Kata sandi minimal 12 karakter dan tidak memuat nama pengguna.',400);
}

const base32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function encodeBase32(bytes:Buffer){
  let bits='';
  for(const byte of bytes)bits+=byte.toString(2).padStart(8,'0');
  return bits.match(/.{5}/g)!.map(chunk=>base32[parseInt(chunk,2)]).join('');
}
function oneTimeCode(secret:string,step:number){
  const bits=[...secret].map(char=>base32.indexOf(char).toString(2).padStart(5,'0')).join('');
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest=createHmac('sha1',Buffer.from(bits.match(/.{8}/g)!.map(byte=>parseInt(byte,2)))).update(counter).digest(),offset=digest[19]&15;
  return String((digest.readUInt32BE(offset)&0x7fffffff)%1_000_000).padStart(6,'0');
}
// Tiap kode hanya berlaku sekali
function useCode(user:UserRow,secret:string,code:unknown){
  if(typeof code!=='string'||!/^\d{6}$/.test(code))return false;
  const now=Math.floor(Date.now()/30_000);
  const step=[now-1,now,now+1].find(value=>value>user.totpStep&&timingSafeEqual(Buffer.from(oneTimeCode(secret,value)),Buffer.from(code)));
  return step!==undefined&&run('UPDATE users SET totpStep=? WHERE id=? AND totpStep<?',step,user.id,step)>0;
}

function openSession(user:UserRow){
  const token=randomBytes(32).toString('hex'),now=Date.now();
  run('INSERT INTO sessions(hash,userId,seenAt,expiresAt) VALUES(?,?,?,?)',sha256(token),user.id,now,now+12*hour);
  return cookie(token,12*3600);
}

export async function login(body:Record<string,unknown>){
  const username=typeof body.username==='string'?body.username.trim().toLowerCase().slice(0,40):'',password=typeof body.password==='string'?body.password.slice(0,200):'';
  limitTarget('login',username,10,hour/4);
  const user=one<UserRow>('SELECT * FROM users WHERE username=? AND active=1',username);
  if(!await matches(password,user?.password??null)||!user)throw new RequestError('Nama pengguna atau kata sandi salah.',401);
  if(user.totp){
    if(!body.code)return {needCode:true as const};
    if(!useCode(user,user.totp,body.code))throw new RequestError('Kode verifikasi salah atau sudah dipakai.',401);
  }
  return {user:publicUser(user),cookie:openSession(user)};
}

function sessionHash(request:Request){
  const token=request.headers.get('cookie')?.split(';').map(part=>part.trim()).find(part=>part.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  return token&&/^[a-f0-9]{64}$/.test(token)?sha256(token):null;
}

export function currentUser(request:Request){
  const hash=sessionHash(request),now=Date.now();
  const user=hash?one<UserRow&{seenAt:number}>('SELECT u.*,s.seenAt FROM sessions s JOIN users u ON u.id=s.userId WHERE s.hash=? AND s.expiresAt>? AND s.seenAt>? AND u.active=1',hash,now,now-3*hour):undefined;
  if(!user)throw new RequestError('Sesi berakhir. Masuk lagi.',401);
  if(now-user.seenAt>60_000)run('UPDATE sessions SET seenAt=? WHERE hash=?',now,hash);
  return user;
}

export function requireFinance(user:{role:string}){
  if(user.role!=='keuangan')throw new RequestError('Hanya pemegang keuangan yang bisa melakukan ini.',403);
}

export function logout(request:Request){
  const hash=sessionHash(request);
  if(hash)run('DELETE FROM sessions WHERE hash=?',hash);
}

export async function activate(body:Record<string,unknown>){
  const token=typeof body.token==='string'?body.token:'';
  const user=/^[a-f0-9]{64}$/.test(token)?one<UserRow>('SELECT * FROM users WHERE setupHash=? AND setupUntil>? AND active=1',sha256(token),Date.now()):undefined;
  if(!user)throw new RequestError('Tautan aktivasi salah atau sudah kedaluwarsa. Minta tautan baru.',400);
  checkStrength(body.password,user.username);
  const password=await hashPassword(body.password);
  return transaction(()=>{
    if(!run('UPDATE users SET password=?,setupHash=NULL,setupUntil=0,totp=NULL,totpPending=NULL WHERE id=? AND setupHash=?',password,user.id,sha256(token)))throw new RequestError('Tautan aktivasi sudah dipakai.',400);
    run('DELETE FROM sessions WHERE userId=?',user.id);
    return {user:publicUser({...user,totp:null}),cookie:openSession(user)};
  });
}

export async function updateAccount(user:UserRow,body:Record<string,unknown>){
  limitTarget('account',user.username,20,hour/4);
  if(body.action==='confirm-code'){
    if(!user.totpPending||!useCode(user,user.totpPending,body.code))throw new RequestError('Kode belum cocok. Periksa jam di HP, lalu coba kode berikutnya.',400);
    run('UPDATE users SET totp=totpPending,totpPending=NULL WHERE id=?',user.id);
    return {twoFactor:true};
  }
  if(!await matches(typeof body.password==='string'?body.password.slice(0,200):'',user.password))throw new RequestError('Kata sandi saat ini salah.',403);
  if(body.action==='start-code'){
    const secret=encodeBase32(randomBytes(20));
    run('UPDATE users SET totpPending=? WHERE id=?',secret,user.id);
    return {secret,uri:`otpauth://totp/Semestra%20Studio:${user.username}?secret=${secret}&issuer=Semestra%20Studio`};
  }
  if(body.action==='password'){
    checkStrength(body.next,user.username);
    const password=await hashPassword(body.next);
    run('UPDATE users SET password=? WHERE id=?',password,user.id);
    run('DELETE FROM sessions WHERE userId=?',user.id);
    return {cookie:openSession(user)};
  }
  throw new RequestError('Tindakan tidak dikenal.',400);
}
