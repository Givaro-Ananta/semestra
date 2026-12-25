import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {RequestError} from './guard';
import {openFile,writeParts} from './files';
import {all,isSandbox,one,run,transaction} from './store';

type Row=Record<string,string|number|null>;
type Snapshot={mode:string;tables:Record<string,Row[]>};

// Urut dari induk ke anak. Sesi, batas percobaan, dan antrean Google tidak ikut karena dibuat ulang sendiri
const tables=['users','orders','invoices','receipts','payments','files','file_meta','pay_choices','results','materials_sent','drafts','revision_files','events','cancellations','notices','reviews','counters','settings'];
const keepSettings="name IN ('usage','purgedAt')";
const maxSnapshot=60_000_000;
export const maxUpload=25_000_000;

const mode=()=>isSandbox()?'uji-coba':'asli';
const filled=(id:string,size:number)=>one<{size:number}>('SELECT COALESCE(SUM(LENGTH(data)),0) AS size FROM file_parts WHERE fileId=?',id)!.size===size;

export function summary(){
  const count=(table:string)=>one<{count:number}>(`SELECT COUNT(*) AS count FROM ${table}`)!.count;
  return {mode:mode(),pesanan:count('orders'),akun:count('users'),file:count('files')};
}

// Semua tabel dibaca sekaligus tanpa jeda, jadi isinya berasal dari satu waktu yang sama
export function takeSnapshot(){
  const data:Snapshot={mode:mode(),tables:Object.fromEntries(tables.map(table=>[table,all<Row>(`SELECT * FROM ${table}${table==='settings'?` WHERE NOT ${keepSettings}`:''}`)]))};
  const text=Buffer.from(JSON.stringify(data));
  if(text.length>maxSnapshot)throw new RequestError('Catatan pesanan sudah terlalu besar untuk satu cadangan.',413);
  return new Response(new Uint8Array(gzipSync(text)),{headers:{'Content-Type':'application/octet-stream','Cache-Control':'no-store'}});
}

export function readFile(id:unknown){
  const file=typeof id==='string'?one<{size:number}>('SELECT size FROM files WHERE id=?',id):undefined;
  if(!file||!filled(id as string,file.size))throw new RequestError('File tidak ditemukan.',404);
  return openFile(id as string);
}

function parse(bytes:Buffer):Snapshot{
  let value:Snapshot|undefined;
  try{value=JSON.parse(gunzipSync(bytes,{maxOutputLength:maxSnapshot}).toString('utf8'))}catch{/* ditolak di bawah */}
  if(!value?.tables||tables.some(table=>!Array.isArray(value.tables[table]))||Object.keys(value.tables).some(table=>!tables.includes(table)))throw new RequestError('Isi cadangan tidak dikenali.',400);
  return value;
}

// Mengganti seluruh isi database dalam satu langkah. Bila ada yang gagal, isi lama tetap utuh
export function restore(bytes:Buffer){
  const {mode:from,tables:data}=parse(bytes);
  if(from!=='asli'&&mode()==='asli')throw new RequestError('Cadangan uji coba tidak boleh dipulihkan ke website asli.',409);
  transaction(()=>{
    all('PRAGMA defer_foreign_keys=on');
    const numbers=all<{name:string;value:number}>('SELECT name,value FROM counters');
    run('DELETE FROM sessions');
    run('DELETE FROM sync');
    // File yang sama dipertahankan supaya isinya tidak perlu dikirim ulang
    run('DELETE FROM files WHERE id NOT IN (SELECT value FROM json_each(?))',JSON.stringify(data.files.map(file=>file.id)));
    for(const table of tables.toReversed())if(table!=='files')run(`DELETE FROM ${table}${table==='settings'?" WHERE name<>'usage'":''}`);
    for(const table of tables){
      const columns=all<{name:string}>(`PRAGMA table_info(${table})`).map(column=>column.name);
      for(const row of data[table]){
        const names=Object.keys(row);
        if(!names.length||names.some(name=>!columns.includes(name)))throw new RequestError('Cadangan ini dibuat oleh versi website yang lebih baru. Perbarui website dulu.',409);
        run(`INSERT INTO ${table}(${names.join(',')}) VALUES(${names.map(()=>'?').join(',')})${table==='files'?' ON CONFLICT(id) DO NOTHING':''}`,...names.map(name=>row[name]));
      }
    }
    // Nomor invoice dan nota yang sudah terbit setelah cadangan dibuat tidak dipakai ulang
    for(const {name,value} of numbers)run('INSERT INTO counters(name,value) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET value=MAX(value,excluded.value)',name,value);
    if(all('PRAGMA foreign_key_check').length)throw new RequestError('Isi cadangan tidak lengkap.',400);
  });
  return {...summary(),kirim:data.files.map(file=>({id:String(file.id),size:Number(file.size)})).filter(({id,size})=>!filled(id,size)).map(({id})=>id)};
}

export function restoreFile(id:unknown,bytes:Buffer){
  const file=typeof id==='string'?one<{size:number;orderId:string}>('SELECT size,orderId FROM files WHERE id=?',id):undefined;
  if(!file)throw new RequestError('File tidak ditemukan.',404);
  if(file.size!==bytes.length)throw new RequestError('Ukuran file tidak cocok.',400);
  transaction(()=>{
    run('DELETE FROM file_parts WHERE fileId=?',id as string);
    writeParts(id as string,bytes);
    run('INSERT INTO sync(orderId) VALUES(?) ON CONFLICT(orderId) DO UPDATE SET version=version+1,tries=0,nextAt=0',file.orderId);
  });
  return {};
}

export const fingerprint=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
