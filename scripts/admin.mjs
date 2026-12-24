// Kelola akun admin langsung di server, lihat bagian Halaman admin di README
import {createHash,randomBytes} from 'node:crypto';
import {existsSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {schema} from '../lib/schema.mjs';

for(const file of ['.env.local','.env'])if(existsSync(file))process.loadEnvFile(file);
const [command,username='',...rest]=process.argv.slice(2),role=rest.at(-1),name=rest.slice(0,-1).join(' ');
const directory=process.env.SEMESTRA_DATA_DIR||join(process.cwd(),'.data');
const mode=process.env.MIDTRANS_MODE==='production'?'production':'sandbox';
mkdirSync(directory,{recursive:true,mode:0o700});
const db=new DatabaseSync(join(directory,`semestra-${mode}.sqlite`));
db.exec(schema);

function link(){
  const token=randomBytes(32).toString('hex');
  db.prepare('UPDATE users SET setupHash=?,setupUntil=?,password=NULL,totp=NULL,totpPending=NULL WHERE username=?').run(createHash('sha256').update(token).digest('hex'),Date.now()+86_400_000,username);
  db.prepare('DELETE FROM sessions WHERE userId=(SELECT id FROM users WHERE username=?)').run(username);
  console.log(`Buka alamat ini di website untuk membuat kata sandi, berlaku 24 jam dan sekali pakai:\n/admin/#${token}`);
}
const known=()=>{
  if(!db.prepare('SELECT 1 FROM users WHERE username=?').get(username))throw new Error(`Akun ${username||'(kosong)'} tidak ada.`);
};

try{
  if(command==='tambah'){
    if(!/^[a-z0-9]{3,30}$/.test(username)||!name||!['keuangan','anggota'].includes(role))throw new Error('Contoh: npm run admin -- tambah namapengguna "Nama Tampil" anggota');
    db.prepare('INSERT INTO users(username,name,role) VALUES(?,?,?)').run(username,name,role);
    link();
  }else if(command==='reset'){known();db.prepare('UPDATE users SET active=1 WHERE username=?').run(username);link()}
  else if(command==='nonaktif'){
    known();
    db.prepare('UPDATE users SET active=0,setupHash=NULL WHERE username=?').run(username);
    db.prepare('DELETE FROM sessions WHERE userId=(SELECT id FROM users WHERE username=?)').run(username);
    console.log(`Akun ${username} dinonaktifkan.`);
  }else if(command==='daftar')console.table(db.prepare('SELECT username AS akun,name AS nama,role AS peran,active AS aktif,password IS NOT NULL AS siap,totp IS NOT NULL AS duaLangkah FROM users').all());
  else throw new Error('Perintah: tambah, reset, nonaktif, daftar');
}catch(error){
  console.error(String(error.message).includes('UNIQUE')?`Akun ${username} sudah ada.`:error.message);
  process.exitCode=1;
}
