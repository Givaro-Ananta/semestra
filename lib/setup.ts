import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {limitTarget,RequestError} from './guard';
import {all,one,run,transaction} from './store';

// Dipakai scripts/admin.mjs. Tidak aktif bila ADMIN_SECRET belum diisi
export function verifySetup(request:Request,body:string){
  const secret=process.env.ADMIN_SECRET?.trim()??'',time=request.headers.get('x-setup-time')??'',given=request.headers.get('x-setup-sign')??'';
  if(secret.length<32)throw new RequestError('Halaman tidak ditemukan.',404);
  const expected=createHmac('sha256',secret).update(`${time}.${body}`).digest();
  if(!/^\d{13}$/.test(time)||Math.abs(Date.now()-Number(time))>300_000||!/^[a-f0-9]{64}$/.test(given)||!timingSafeEqual(expected,Buffer.from(given,'hex')))throw new RequestError('Halaman tidak ditemukan.',404);
  // Satu perintah hanya berlaku sekali
  limitTarget('setup',given,1,900_000);
}

const endSessions=(username:string)=>run('DELETE FROM sessions WHERE userId=(SELECT id FROM users WHERE username=?)',username);
function invite(username:string){
  const token=randomBytes(32).toString('hex');
  run('UPDATE users SET setupHash=?,setupUntil=?,password=NULL,totp=NULL,totpPending=NULL WHERE username=?',createHash('sha256').update(token).digest('hex'),Date.now()+86_400_000,username);
  endSessions(username);
  return {token};
}

export const runSetup=({command,username,name,role}:Record<string,unknown>)=>transaction(()=>{
  if(command==='daftar')return {users:all<object>('SELECT username AS akun,name AS nama,role AS peran,active AS aktif,password IS NOT NULL AS siap,totp IS NOT NULL AS duaLangkah FROM users')};
  if(typeof username!=='string'||!/^[a-z0-9]{3,30}$/.test(username))throw new RequestError('Contoh: npm run admin -- tambah namapengguna "Nama Tampil" anggota',400);
  const known=one('SELECT 1 FROM users WHERE username=?',username);
  if(command==='tambah'){
    if(typeof name!=='string'||!name||name.length>60||(role!=='keuangan'&&role!=='anggota'))throw new RequestError('Contoh: npm run admin -- tambah namapengguna "Nama Tampil" anggota',400);
    if(known)throw new RequestError(`Akun ${username} sudah ada.`,409);
    run('INSERT INTO users(username,name,role) VALUES(?,?,?)',username,name,role);
    return invite(username);
  }
  if(!known)throw new RequestError(`Akun ${username} tidak ada.`,404);
  if(command==='reset'){
    run('UPDATE users SET active=1 WHERE username=?',username);
    return invite(username);
  }
  if(command!=='nonaktif')throw new RequestError('Perintah: tambah, reset, nonaktif, daftar',400);
  run('UPDATE users SET active=0,setupHash=NULL WHERE username=?',username);
  endSessions(username);
  return {};
});
