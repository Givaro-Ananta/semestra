import {randomBytes} from 'node:crypto';
import {RequestError} from './guard';
import {notify} from './notices';
import {isMethod,kindLabel,methodLabel,type InvoiceKind} from './order-view';
import {one,run,transaction} from './store';

export const maxFileBytes=10_000_000;
const maxRevisionFiles=3;
// Penyimpanan gratis dihitung 1 GB, sisanya untuk catatan pesanan
const storageLimit=800_000_000;
// Jatah bersama untuk bahan pesanan yang belum bayar DP, supaya orang iseng tidak memenuhi penyimpanan
const earlyLimit=300_000_000;
const partSize=1_500_000;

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

export function saveFile(order:{id:string;status:string},kind:string|null,encodedName:string|null,bytes:Buffer,actor:string,invoiceNumber:string|null=null,method:string|null=null,draftId:number|null=null){
  if(kind!=='bahan'&&kind!=='bukti')throw new RequestError('Jenis file tidak valid.',400);
  let name='';
  try{name=decodeURIComponent(encodedName??'')}catch{/* ditolak di bawah */}
  name=name.replace(/[\p{C}\\/:*?"<>|]/gu,'').trim();
  const extension=name.split('.').pop()!.toLowerCase();
  if(!name.includes('.')||name.length>140||!bytes.length||!Object.hasOwn(accepted,extension)||!accepted[extension](bytes))throw new RequestError('File ditolak. Gunakan PDF, PNG, JPG, WEBP, DOCX, XLSX, PPTX, CSV, TXT, atau ZIP yang tidak rusak dan tanpa makro.',415);
  if(kind==='bukti'&&!['pdf','png','jpg','jpeg','webp'].includes(extension))throw new RequestError('Bukti bayar harus berupa gambar atau PDF.',415);
  if(draftId&&!['pdf','png','jpg','jpeg','webp','docx'].includes(extension))throw new RequestError('Lampiran revisi harus berupa gambar, PDF, atau Word.',415);
  const invoice=kind==='bukti'?one<{id:number;kind:InvoiceKind}>("SELECT id,kind FROM invoices WHERE orderId=? AND number=? AND status='open'",order.id,invoiceNumber??''):undefined;
  if(kind==='bukti'&&!invoice)throw new RequestError('Tagihan ini sudah dibayar atau dibatalkan. Muat ulang halaman.',409);
  const early=['diskusi','terdaftar','menunggu-dp'].includes(order.status);
  const id=randomBytes(16).toString('hex');
  transaction(()=>{
    if(draftId&&one<{count:number}>('SELECT COUNT(*) AS count FROM revision_files WHERE draftId=?',draftId)!.count>=maxRevisionFiles)throw new RequestError(`Maksimal ${maxRevisionFiles} lampiran untuk satu revisi.`,409);
    // Bukti bayar punya jatah sendiri supaya tidak terhalang bahan yang sudah penuh
    const used=one<{count:number;size:number}>('SELECT COUNT(*) AS count,COALESCE(SUM(size),0) AS size FROM files WHERE orderId=? AND kind=?',order.id,kind)!,[most,room]=kind==='bukti'?[8,40_000_000]:early?[6,25_000_000]:[25,120_000_000];
    if(used.count>=most||used.size+bytes.length>room)throw new RequestError('Batas unggahan pesanan ini sudah penuh. Kirim file lain lewat WhatsApp admin.',409);
    const total=(where='')=>one<{size:number}>('SELECT COALESCE(SUM(f.size),0) AS size FROM files f JOIN orders o ON o.id=f.orderId'+where)!.size+bytes.length;
    if(total()>storageLimit||(kind==='bahan'&&early&&total(" WHERE f.kind='bahan' AND o.status IN ('diskusi','terdaftar','menunggu-dp')")>earlyLimit))throw new RequestError('Penyimpanan sedang penuh. Kirim file lewat tautan atau WhatsApp admin.',503);
    run('INSERT INTO files(id,orderId,kind,name,size,createdAt) VALUES(?,?,?,?,?,?)',id,order.id,kind,name,bytes.length,Date.now());
    if(draftId)run('INSERT INTO revision_files(fileId,draftId) VALUES(?,?)',id,draftId);
    if(invoice){
      run('INSERT INTO file_meta(fileId,invoiceId) VALUES(?,?)',id,invoice.id);
      if(isMethod(method))run('INSERT INTO pay_choices(invoiceId,method) VALUES(?,?) ON CONFLICT(invoiceId) DO UPDATE SET method=excluded.method',invoice.id,method);
      notify(order.id,`Bukti ${kindLabel[invoice.kind]}${isMethod(method)?` lewat ${methodLabel[method]}`:''} masuk. Cocokkan dengan mutasi.`);
    }
    run('INSERT INTO events(orderId,at,actor,text) VALUES(?,?,?,?)',order.id,Date.now(),actor,`${kind==='bukti'?'Bukti bayar'+(isMethod(method)?` (${methodLabel[method]})`:''):draftId?'Lampiran revisi':'Bahan'} diunggah: ${name}`);
    writeParts(id,bytes);
  });
}

export function writeParts(id:string,bytes:Buffer){
  for(let part=0;part*partSize<bytes.length;part++)run('INSERT INTO file_parts(fileId,part,data) VALUES(?,?,?)',id,part,new Uint8Array(bytes.subarray(part*partSize,(part+1)*partSize)).buffer);
}

const readPart=(id:string,part:number)=>one<{data:ArrayBuffer}>('SELECT data FROM file_parts WHERE fileId=? AND part=?',id,part)?.data;
// Ukuran potongan kelipatan 3, jadi hasil base64-nya bisa langsung disambung
export function fileBase64(id:string){
  let result='';
  for(let part=0,data=readPart(id,0);data;data=readPart(id,++part))result+=Buffer.from(data).toString('base64');
  return result;
}

export function openFile(id:string){
  const file=/^[a-f0-9]{32}$/.test(id)?one<{name:string;size:number}>('SELECT name,size FROM files WHERE id=?',id):undefined;
  if(!file)throw new RequestError('File tidak ditemukan.',404);
  // Dikirim per potong supaya file besar tidak memenuhi memori
  let part=0;
  const body=new ReadableStream({pull(controller){
    const data=readPart(id,part++);
    if(data)controller.enqueue(new Uint8Array(data));else controller.close();
  }});
  return new Response(body,{headers:{
    'Content-Type':'application/octet-stream','Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g,char=>'%'+char.charCodeAt(0).toString(16))}`,
    'Cache-Control':'no-store',
  }});
}

export function removeMaterial(orderId:string,id:string,draftId:number|null){
  if(!run("DELETE FROM files WHERE id=? AND orderId=? AND kind='bahan' AND (SELECT draftId FROM revision_files WHERE fileId=files.id) IS ?",id,orderId,draftId))throw new RequestError('File tidak ditemukan.',404);
  run('INSERT INTO events(orderId,at,actor,text) VALUES(?,?,?,?)',orderId,Date.now(),'Pelanggan',`Satu ${draftId?'lampiran revisi':'bahan'} dihapus sebelum dikirim.`);
}
