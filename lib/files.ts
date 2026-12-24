import {randomBytes} from 'node:crypto';
import {mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {RequestError} from './guard';
import {notify} from './notices';
import {isMethod,kindLabel,methodLabel,type InvoiceKind} from './order-view';
import {dataDir,isSandbox,one,run,transaction} from './store';

export const maxFileBytes=10_000_000;
const storageLimit=2_000_000_000;
const folder=()=>join(dataDir(),'files-'+(isSandbox()?'sandbox':'production'));

const starts=(bytes:Buffer,...signature:number[])=>signature.every((value,index)=>bytes[index]===value);
const office=(directory:string)=>(bytes:Buffer)=>starts(bytes,0x50,0x4b,3,4)&&bytes.includes('[Content_Types].xml')&&bytes.includes(directory)&&!bytes.includes('vbaProject.bin');
const plain=(bytes:Buffer)=>!bytes.includes(0);

// Ekstensi dan isi file harus cocok. Format yang bisa menjalankan makro atau skrip tidak diterima.
const accepted:Record<string,(bytes:Buffer)=>boolean>={
  pdf:bytes=>bytes.subarray(0,1024).includes('%PDF-'),
  png:bytes=>starts(bytes,0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a),
  jpg:bytes=>starts(bytes,0xff,0xd8,0xff),
  jpeg:bytes=>starts(bytes,0xff,0xd8,0xff),
  webp:bytes=>bytes.subarray(0,4).toString('latin1')==='RIFF'&&bytes.subarray(8,12).toString('latin1')==='WEBP',
  docx:office('word/'),xlsx:office('xl/'),pptx:office('ppt/'),csv:plain,txt:plain,
  zip:bytes=>starts(bytes,0x50,0x4b,3,4),
};

export function saveFile(order:{id:string;status:string},kind:string|null,encodedName:string|null,bytes:Buffer,actor:string,invoiceNumber:string|null=null,method:string|null=null){
  if(kind!=='bahan'&&kind!=='bukti')throw new RequestError('Jenis file tidak valid.',400);
  let name='';
  try{name=decodeURIComponent(encodedName??'')}catch{/* ditolak di bawah */}
  name=name.replace(/[\p{C}\\/:*?"<>|]/gu,'').trim();
  const extension=name.split('.').pop()!.toLowerCase();
  if(!name.includes('.')||name.length>140||!bytes.length||!Object.hasOwn(accepted,extension)||!accepted[extension](bytes))throw new RequestError('File ditolak. Gunakan PDF, PNG, JPG, WEBP, DOCX, XLSX, PPTX, CSV, TXT, atau ZIP yang tidak rusak dan tanpa makro.',415);
  if(kind==='bukti'&&!['pdf','png','jpg','jpeg','webp'].includes(extension))throw new RequestError('Bukti bayar harus berupa gambar atau PDF.',415);
  const invoice=kind==='bukti'?one<{id:number;kind:InvoiceKind}>("SELECT id,kind FROM invoices WHERE orderId=? AND number=? AND status='open'",order.id,invoiceNumber??''):undefined;
  if(kind==='bukti'&&!invoice)throw new RequestError('Tagihan ini sudah dibayar atau dibatalkan. Muat ulang halaman.',409);
  const early=['diskusi','terdaftar','menunggu-dp'].includes(order.status);
  const id=randomBytes(16).toString('hex');
  transaction(()=>{
    const used=one<{count:number;size:number}>('SELECT COUNT(*) AS count,COALESCE(SUM(size),0) AS size FROM files WHERE orderId=?',order.id)!;
    if(used.count>=(early?6:25)||used.size+bytes.length>(early?25_000_000:120_000_000))throw new RequestError('Batas unggahan pesanan ini sudah penuh. Kirim file lain lewat tautan ke admin.',409);
    if(one<{size:number}>('SELECT COALESCE(SUM(size),0) AS size FROM files')!.size+bytes.length>storageLimit)throw new RequestError('Penyimpanan sedang penuh. Kirim file lewat tautan ke admin.',503);
    run('INSERT INTO files(id,orderId,kind,name,size,createdAt) VALUES(?,?,?,?,?,?)',id,order.id,kind,name,bytes.length,Date.now());
    if(invoice){
      run('INSERT INTO file_meta(fileId,invoiceId) VALUES(?,?)',id,invoice.id);
      notify(order.id,`Bukti ${kindLabel[invoice.kind]} masuk. Cocokkan dengan mutasi.`);
    }
    run('INSERT INTO events(orderId,at,actor,text) VALUES(?,?,?,?)',order.id,Date.now(),actor,`${kind==='bukti'?'Bukti bayar'+(isMethod(method)?` (${methodLabel[method]})`:''):'Bahan'} diunggah: ${name}`);
    mkdirSync(folder(),{recursive:true,mode:0o700});
    writeFileSync(join(folder(),id),bytes,{mode:0o600,flag:'wx'});
  });
}

export const readFile=(id:string)=>readFileSync(join(folder(),id));

export function openFile(id:string){
  const file=/^[a-f0-9]{32}$/.test(id)?one<{id:string;name:string}>('SELECT id,name FROM files WHERE id=?',id):undefined;
  if(!file)throw new RequestError('File tidak ditemukan.',404);
  return new Response(new Uint8Array(readFile(file.id)),{headers:{
    'Content-Type':'application/octet-stream','Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g,char=>'%'+char.charCodeAt(0).toString(16))}`,
    'Cache-Control':'no-store',
  }});
}

export function removeFiles(ids:string[]){
  for(const id of ids)rmSync(join(folder(),id),{force:true});
}
