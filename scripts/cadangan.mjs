// Mengunduh cadangan terkunci dan memulihkannya, lihat docs/CLOUDFLARE.md
import {createCipheriv,createDecipheriv,createHash,createHmac,randomBytes,scryptSync} from 'node:crypto';
import {closeSync,existsSync,mkdirSync,openSync,readdirSync,readSync,renameSync,rmSync,statSync,writeSync} from 'node:fs';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import {gunzipSync,gzipSync} from 'node:zlib';

// Ditulis tanpa tanda hubung, karena PowerShell dan npm kadang membuang --lokal sehingga perintah mengarah ke website asli
const words=process.argv.slice(2),local=/^(--)?lokal$/.test(words.at(-1)??'')||process.env.npm_config_lokal!==undefined;
if(/^(--)?lokal$/.test(words.at(-1)??''))words.pop();
const [command,given]=words;
const settings=local?'.dev.vars':'.env.produksi',folder='cadangan',magic=Buffer.from('SEMESTRA-CADANGAN-1\n');
if(existsSync(settings))process.loadEnvFile(settings);
const site=(process.env.SITE_URL||(local?'http://localhost:3000':'')).replace(/\/+$/,''),secret=process.env.ADMIN_SECRET?.trim()??'';
const wait=ms=>new Promise(done=>setTimeout(done,ms));
const megabytes=bytes=>(bytes/1e6).toLocaleString('id-ID',{maximumFractionDigits:1})+' MB';

class Refused extends Error{constructor(message,status){super(message);this.status=status}}
async function call(action,id,body=Buffer.alloc(0)){
  const text=JSON.stringify({command:action,id}),hash=createHash('sha256').update(body).digest('hex');
  for(let attempt=1;;attempt++){
    let problem=`Website di ${site} belum bisa dihubungi.`,pause=attempt*1500;
    try{
      const time=String(Date.now()),sign=createHmac('sha256',secret).update(`${time}.cadangan.${text}.${hash}`).digest('hex');
      const response=await fetch(site+'/api/setup/cadangan/',{method:'POST',redirect:'error',signal:AbortSignal.timeout(180_000),headers:{'x-setup-time':time,'x-setup-sign':sign,'x-setup-command':text,'x-setup-hash':hash},body});
      if(response.ok)return Buffer.from(await response.arrayBuffer());
      const {error}=await response.json().catch(()=>({}));
      problem=error==='Halaman tidak ditemukan.'?'Ditolak. ADMIN_SECRET di komputer ini berbeda dengan di Cloudflare, atau jam komputer tidak tepat.':error??`Gagal (${response.status}).`;
      if(response.status===429)pause=20_000;
      else if(response.status<500&&response.status!==408)throw new Refused(problem,response.status);
    }catch(error){if(error instanceof Refused)throw error}
    if(attempt===6)throw new Error(problem);
    await wait(pause);
  }
}
const ask=async(action,id,body)=>JSON.parse((await call(action,id,body)).toString('utf8'));

// Jawaban diketik di terminal. Kata sandi tidak ditampilkan
let piped;
async function question(text,hidden=false){
  if(!process.stdin.isTTY){
    process.stdout.write(text);
    piped??=createInterface({input:process.stdin})[Symbol.asyncIterator]();
    const {value=''}=await piped.next();
    process.stdout.write('\n');
    return value;
  }
  const reader=createInterface({input:process.stdin,output:process.stdout,terminal:true});
  // Hanya pertanyaannya yang ditulis, ketikannya tidak
  if(hidden)reader._writeToOutput=value=>{if(value.startsWith(text))process.stdout.write(text)};
  const answer=await new Promise((done,stop)=>{reader.question(text,done);reader.once('SIGINT',()=>stop(new Error('\nDibatalkan.')))}).finally(()=>reader.close());
  if(hidden)process.stdout.write('\n');
  return answer;
}

// Berkas berisi potongan terkunci (AES-256-GCM): isi tiap file, lalu catatan pesanan sebagai penutup
const lockKey=(password,salt)=>scryptSync(password.normalize('NFKC'),salt,32,{N:2**17,r:8,p:1,maxmem:256*2**20});
const nonce=index=>{const bytes=Buffer.alloc(12);bytes.writeUInt32BE(index,8);return bytes};
function writer(path,password){
  const salt=randomBytes(16),key=lockKey(password,salt),target=openSync(path,'wx',0o600);
  let index=0;
  writeSync(target,Buffer.concat([magic,salt]));
  return {
    add(data,last=false){
      const cipher=createCipheriv('aes-256-gcm',key,nonce(index++)).setAAD(Buffer.from([last?1:0]));
      const body=Buffer.concat([cipher.update(data),cipher.final(),cipher.getAuthTag()]),head=Buffer.alloc(5);
      head.writeUInt32BE(body.length);
      head[4]=last?1:0;
      writeSync(target,Buffer.concat([head,body]));
    },
    close:()=>closeSync(target),
  };
}
function* parts(path,password){
  const source=openSync(path,'r');
  try{
    const read=size=>{
      const bytes=Buffer.alloc(size);
      let got=0;
      while(got<size){const more=readSync(source,bytes,got,size-got,null);if(!more)throw new Error('Berkas cadangan terpotong.');got+=more}
      return bytes;
    };
    if(statSync(path).size<magic.length+16||!read(magic.length).equals(magic))throw new Error('Ini bukan berkas cadangan Semestra Studio.');
    const key=lockKey(password,read(16));
    for(let index=0,last=false;!last;index++){
      const head=read(5),size=head.readUInt32BE();
      if(size<16||size>100_000_000)throw new Error('Berkas cadangan rusak.');
      const body=read(size);
      last=head[4]===1;
      let data;
      try{
        const cipher=createDecipheriv('aes-256-gcm',key,nonce(index)).setAAD(Buffer.from([head[4]])).setAuthTag(body.subarray(-16));
        data=Buffer.concat([cipher.update(body.subarray(0,-16)),cipher.final()]);
      }catch{throw new Error(index?'Berkas cadangan rusak.':'Kata sandi salah, atau berkas cadangan rusak.')}
      yield {data,last};
    }
  }finally{closeSync(source)}
}
// Membaca berkas sampai habis, jadi kerusakan ketahuan sebelum website disentuh
function inspect(path,password){
  let note,count=0;
  for(const {data,last} of parts(path,password))if(last)note=JSON.parse(gunzipSync(data).toString('utf8'));else count++;
  if(note.files.length!==count)throw new Error('Berkas cadangan rusak.');
  return note;
}

async function save(password,label=''){
  const stamp=new Date().toLocaleString('sv-SE',{timeZone:'Asia/Jakarta'}).replace(/[: ]/g,'-');
  mkdirSync(folder,{recursive:true});
  const path=join(folder,`semestra-${stamp}${label}.cadangan`),draft=path+'.sebagian';
  const snapshot=JSON.parse(gunzipSync(await call('salin')).toString('utf8')),{tables}=snapshot,files=[],missing=new Set();
  let target;
  try{
    target=writer(draft,password);
    for(const file of tables.files){
      let data;
      try{
        data=await call('file',file.id);
        if(data.length!==file.size)data=await call('file',file.id);
      }catch(error){if(error.status!==404)throw error}
      // File yang dihapus pelanggan selama pengunduhan tidak ikut disimpan
      if(data?.length!==file.size){missing.add(file.id);continue}
      target.add(data);
      files.push(file.id);
      process.stdout.write(`\rMengunduh file ${files.length} dari ${tables.files.length}`);
    }
    if(tables.files.length)process.stdout.write('\n');
    for(const name of ['files','file_meta','revision_files'])tables[name]=tables[name].filter(row=>!missing.has(row.fileId??row.id));
    target.add(gzipSync(JSON.stringify({dibuat:Date.now(),files,snapshot})),true);
    target.close();
    target=null;
    inspect(draft,password);
    renameSync(draft,path);
  }catch(error){
    target?.close();
    rmSync(draft,{force:true});
    throw error;
  }
  console.log(`Cadangan tersimpan dan sudah diperiksa: ${path} (${megabytes(statSync(path).size)}, ${tables.orders.length} pesanan, ${files.length} file).`);
  if(missing.size)console.log(`${missing.size} file tidak ikut karena sudah dihapus atau isinya tidak lengkap.`);
  return path;
}

async function bringBack(path,password){
  const {dibuat,files,snapshot}=inspect(path,password),now=await ask('isi');
  if(snapshot.mode!==now.mode&&!(local&&now.mode==='uji-coba'))throw new Error(`Cadangan ini dari website ${snapshot.mode}, sedangkan tujuannya website ${now.mode}.`);
  console.log(`\nCadangan: ${new Date(dibuat).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB, ${snapshot.tables.orders.length} pesanan, ${snapshot.tables.users.length} akun, ${files.length} file.`);
  console.log(`Tujuan: ${site} (${now.mode}), sekarang berisi ${now.pesanan} pesanan, ${now.akun} akun, ${now.file} file.`);
  console.log('Seluruh isi tujuan diganti dengan isi cadangan. Pesanan yang masuk setelah cadangan dibuat akan hilang dari website.');
  if((await question('Ketik PULIHKAN untuk melanjutkan: ')).trim()!=='PULIHKAN')throw new Error('Dibatalkan. Website tidak berubah.');
  if(now.pesanan||now.akun){
    console.log('Menyimpan isi website yang sekarang lebih dulu.');
    await save(password,'-sebelum-dipulihkan');
  }
  const {kirim}=await ask('pulihkan',undefined,gzipSync(JSON.stringify(snapshot))),needed=new Set(kirim);
  let index=0,sent=0;
  try{
    for(const {data,last} of parts(path,password)){
      const id=files[index++];
      if(last||!needed.has(id))continue;
      try{await call('pulihkan-file',id,data)}catch(error){if(error.status!==404)throw error}
      process.stdout.write(`\rMengirim file ${++sent} dari ${needed.size}`);
    }
  }catch(error){throw new Error(`\nPesanan sudah pulih, tetapi baru ${sent} dari ${needed.size} file terkirim (${error.message}) Jalankan perintah yang sama sekali lagi untuk melanjutkan.`)}
  if(sent)process.stdout.write('\n');
  console.log('Selesai. Semua admin perlu masuk lagi dengan kata sandi yang berlaku saat cadangan dibuat.');
}

try{
  if(secret.length<32)throw new Error('ADMIN_SECRET belum ada. Jalankan npm run siapkan dulu.');
  if(!/^https:\/\//.test(site)&&!/^http:\/\/localhost(:\d+)?$/.test(site))throw new Error('Isi SITE_URL di .env.produksi dengan alamat website yang diawali https://. Untuk website di komputer ini, tambahkan kata lokal di akhir perintah.');
  if(command==='simpan'){
    const password=await question('Buat kata sandi cadangan, minimal 12 karakter: ',true);
    if(password.length<12)throw new Error('Kata sandi minimal 12 karakter.');
    if(await question('Ketik sekali lagi: ',true)!==password)throw new Error('Kedua kata sandi berbeda.');
    await save(password);
    console.log('Simpan kata sandinya di tempat lain. Tanpa kata sandi itu, cadangan tidak bisa dibuka oleh siapa pun.');
  }else if(command==='pulihkan'){
    const path=given&&[given,join(folder,given)].find(existsSync);
    if(!path)throw new Error('Contoh: npm run pulihkan -- semestra-2026-12-24-20-00-00.cadangan');
    await bringBack(path,await question('Kata sandi cadangan: ',true));
  }else throw new Error('Perintah: npm run cadangkan, atau npm run pulihkan -- nama-berkas');
  const old=existsSync(folder)?readdirSync(folder).filter(name=>name.endsWith('.cadangan')&&Date.now()-statSync(join(folder,name)).mtimeMs>30*86_400_000):[];
  if(old.length)console.log(`Berumur lebih dari 30 hari dan masih memuat data pelanggan lama, sebaiknya dihapus: ${old.join(', ')}`);
}catch(error){
  console.error(error.message);
  process.exitCode=1;
}
process.stdin.unref?.();
