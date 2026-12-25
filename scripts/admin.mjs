// Kelola akun admin dari komputer sendiri, lihat docs/CLOUDFLARE.md
import {createHmac} from 'node:crypto';
import {existsSync} from 'node:fs';

// Ditulis tanpa tanda hubung, karena PowerShell dan npm kadang membuang --lokal sehingga perintah mengarah ke website asli
const words=process.argv.slice(2),local=/^(--)?lokal$/.test(words.at(-1)??'')||process.env.npm_config_lokal!==undefined;
if(/^(--)?lokal$/.test(words.at(-1)??''))words.pop();
const file=local?'.dev.vars':'.env.produksi';
if(existsSync(file))process.loadEnvFile(file);
const [command,username='',...rest]=words,role=rest.at(-1),name=rest.slice(0,-1).join(' ');
const site=(process.env.SITE_URL||(local?'http://localhost:3000':'')).replace(/\/+$/,''),secret=process.env.ADMIN_SECRET?.trim()??'';

try{
  if(secret.length<32)throw new Error('ADMIN_SECRET belum ada. Jalankan npm run siapkan dulu.');
  if(!/^https:\/\//.test(site)&&!/^http:\/\/localhost(:\d+)?$/.test(site))throw new Error('Isi SITE_URL di .env.produksi dengan alamat website yang diawali https://. Untuk website di komputer ini, tambahkan kata lokal di akhir perintah.');
  const body=JSON.stringify({command,username,name,role}),time=String(Date.now());
  let response;
  try{
    response=await fetch(site+'/api/setup/',{method:'POST',redirect:'error',headers:{'x-setup-time':time,'x-setup-sign':createHmac('sha256',secret).update(`${time}.${body}`).digest('hex')},body});
  }catch{throw new Error(`Website di ${site} belum bisa dihubungi.`)}
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error==='Halaman tidak ditemukan.'?'Ditolak. ADMIN_SECRET di komputer ini berbeda dengan di Cloudflare, atau jam komputer tidak tepat.':result.error??`Gagal (${response.status}).`);
  if(result.token)console.log(`Buka alamat ini di browser untuk membuat kata sandi, berlaku 24 jam dan sekali pakai:\n${site}/admin/#${result.token}`);
  else if(result.users)console.table(result.users);
  else console.log(`Akun ${username} dinonaktifkan.`);
}catch(error){
  console.error(error.message);
  process.exitCode=1;
}
