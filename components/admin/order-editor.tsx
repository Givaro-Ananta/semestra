'use client';
import {useEffect,useState,type FormEvent,type ReactNode} from 'react';
import {money,services} from '../../lib/content';
import {itemLabel,jakartaDate,quoteFixedOrder} from '../../lib/checkout';
import {splitHonor,type HonorSplit} from '../../lib/honor';
import {api,formatDate,formatTime,kindLabel,methodLabel,payLabel,payState,statusLabel,whatsAppNumber,workStages,type AdminOrder,type AdminUser,type InvoiceView,type Member} from '../../lib/order-view';
import {documentLink,FileList,History} from '../order-status';

type Detail={order:AdminOrder;members:Member[]};
type Run=(body:object)=>Promise<boolean>;
const working=['dikerjakan','revisi','cek-kualitas'],closed=['selesai','dibagi','batal'];
const number=(fields:FormData,name:string)=>Number(fields.get(name));

export function OrderEditor({code,user,expired}:{code:string;user:AdminUser;expired:(cause:unknown)=>string}){
 const [detail,setDetail]=useState<Detail|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[round,setRound]=useState(0),[copied,setCopied]=useState('');
 useEffect(()=>{api<Detail>('admin/orders/?code='+code).then(setDetail).catch(cause=>setError(expired(cause)))},[code,expired]);
 const run:Run=async body=>{
  if(busy)return false;
  setBusy(true);setError('');
  try{setDetail(await api<Detail>('admin/orders/',{body:{...body,code}}));setRound(value=>value+1);return true}
  catch(cause){setError(expired(cause));return false}
  finally{setBusy(false)}
 };
 if(!detail)return <><a className="back-link" href="#">Semua pesanan</a>{error?<p role="alert">{error}</p>:<p role="status">Memuat pesanan…</p>}</>;
 const {order,members}=detail,finance=user.role==='keuangan',open=order.invoices.filter(invoice=>invoice.status==='open'),isClosed=closed.includes(order.status);
 const link=order.key?`${window.location.origin}/pesanan/#${order.key}`:'';
 const share=`Halo ${order.name}, ini halaman pesanan ${order.code} di Semestra Studio. Status sekarang: ${statusLabel[order.status]}. Rincian, tagihan, dan nota bisa dilihat di sini: ${link}`;
 async function copy(){
  try{await navigator.clipboard.writeText(link);setCopied('Tautan disalin.')}catch{setCopied('Tautan belum bisa disalin. Pakai tombol WhatsApp.')}
 }
 return <>
  <div className="page-head"><a className="back-link" href="#">Semua pesanan</a><h1>{order.name}</h1><p>{order.code}, {order.source==='web'?'dari website':'dicatat admin'}<br/>Status: {statusLabel[order.status]}. Pembayaran: {payLabel[payState(order)]}.</p></div>
  {link&&<div className="actions share-row"><a className="outline-link" href={`https://wa.me/${whatsAppNumber(order.phone)}?text=${encodeURIComponent(share)}`} target="_blank" rel="noreferrer">Kirim tautan ke pelanggan</a><button className="text-button" type="button" onClick={copy}>Salin tautan</button><span role="status">{copied}</span></div>}
  {error&&<p role="alert">{error}</p>}
  <div className="price-layout">
   {/* Kunci berubah setelah tiap tindakan supaya formulir kembali kosong */}
   <fieldset className="stack plain" disabled={busy} key={round}>
    {order.cancel.last?.status==='menunggu'?<CancelAnswer order={order} finance={finance} run={run}/>:<NextStep order={order} members={members} finance={finance} run={run}/>}
    {open.map(invoice=><OpenInvoice key={invoice.number} invoice={invoice} finance={finance} run={run}/>)}
    {isClosed&&order.paid>order.refund&&(order.split?<Honor order={order} split={order.split} members={members}/>:<Waiting>Rincian bagi hasil muncul setelah HONOR_SPLIT diisi di server.</Waiting>)}
    {!order.purged&&<section className="block"><h2>Rincian</h2><dl className="details">
     <div><dt>Kontak</dt><dd>{order.phone}{order.email&&<span>{order.email}</span>}{order.org&&<span>{order.org}</span>}</dd></div>
     <div><dt>Jasa</dt><dd>{order.items.map(item=><span key={item.id+item.offer}>{itemLabel(item)}</span>)}</dd></div>
     <div><dt>Tenggat</dt><dd>{formatDate(order.deadline)}</dd></div>
     <div><dt>Revisi</dt><dd>{order.revisions} kali</dd></div>
     {order.assignees.length>0&&<div><dt>PJ Proyek</dt><dd>{order.assignees.map(entry=><span key={entry.id}>{entry.name} {entry.share}%</span>)}</dd></div>}
     {order.checkedBy&&<div><dt>Dicek oleh</dt><dd>{order.checkedBy}</dd></div>}
     {order.cancelReason&&<div><dt>Alasan batal</dt><dd>{order.cancelReason}</dd></div>}
     <div><dt>Kebutuhan</dt><dd className="preserve-lines">{order.brief}</dd></div>
     {order.materials&&<div><dt>Tautan bahan</dt><dd>{order.materials}</dd></div>}
    </dl></section>}
    <section className="block"><h2>File</h2><FileList files={order.files} href={id=>'/api/admin/files/?id='+id}/>{order.files.length>0&&<p className="small-text">File berasal dari pelanggan. Pindai dengan antivirus sebelum dibuka.</p>}</section>
    <Others order={order} finance={finance} run={run}/>
    <section className="block"><h2>Riwayat</h2><History events={order.events}/></section>
   </fieldset>
   <aside className="summary">
    <h2>Pembayaran</h2>
    {order.total===null?<p>Harga belum diisi.</p>:<dl className="summary-list">
     <div><dt>Harga {order.rate==='express'?'kilat':'reguler'}</dt><dd>{money(order.total)}</dd></div>
     {order.extras.map((extra,index)=><div key={index}><dt>{extra.label}</dt><dd>{money(extra.amount)}</dd></div>)}
     <div><dt>Sudah dibayar</dt><dd>{money(order.paid)}</dd></div>
     {order.refund>0&&<div><dt>Dikembalikan</dt><dd>{money(order.refund)}</dd></div>}
     {!isClosed&&<div><dt>Sisa</dt><dd>{money(order.balance!)}</dd></div>}
    </dl>}
    {order.invoices.length>0&&<ul className="documents">{order.invoices.map(invoice=><li key={invoice.number}><span>{kindLabel[invoice.kind]}, {money(invoice.amount)}, {{open:'belum dibayar',paid:'dibayar',void:'dibatalkan'}[invoice.status]}</span>{order.key?<a href={documentLink(order.key,invoice.number)}>Invoice {invoice.number}</a>:<span>Invoice {invoice.number}</span>}{invoice.receipt&&(order.key?<a href={documentLink(order.key,invoice.receipt.number)}>Nota {invoice.receipt.number}</a>:<span>Nota {invoice.receipt.number}</span>)}</li>)}</ul>}
    {order.purged?<p>Data pelanggan sudah dihapus.</p>:order.deleteAt?<p>Data pelanggan dihapus otomatis pada {formatDate(order.deleteAt)}.</p>:order.keepData&&<p>Data disimpan atas permintaan pelanggan.</p>}
   </aside>
  </div>
 </>
}

function Action({title,button,children,submit,note}:{title:string;button:string;children?:ReactNode;submit:(fields:FormData)=>unknown;note?:string}){
 return <form className="block stack" onSubmit={(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();void submit(new FormData(event.currentTarget))}}>
  <h2>{title}</h2>{note&&<p>{note}</p>}{children}<button className="solid-link">{button}</button>
 </form>
}
const DueField=()=><label className="field">Batas bayar (hari)<input name="dueDays" type="number" min={1} max={30} defaultValue={3} required/></label>;
const Waiting=({children}:{children:ReactNode})=><p className="page-alert">{children}</p>;

function CancelAnswer({order,finance,run}:{order:AdminOrder;finance:boolean;run:Run}){
 const last=order.cancel.last!,started=workStages.includes(last.stage);
 return <section className="block stack"><h2>Pelanggan mengajukan pembatalan</h2>
  <p>Penyebab: {last.kind==='terlambat'?'pengerjaan melewati tenggat':'pelanggan tidak jadi memesan'}. Diajukan {formatTime(last.createdAt)} saat status {statusLabel[last.stage]}. Jawab paling lambat {formatDate(last.answerBy)}.</p>
  <p className="preserve-lines"><strong>Alasan:</strong> {last.reason}</p>
  {!finance?<Waiting>Bahas di grup tim. Jawabannya dikirim oleh pemegang keuangan.</Waiting>:<>
   <form className="stack" onSubmit={event=>{event.preventDefault();const fields=new FormData(event.currentTarget);void run({action:'cancel-answer',approve:true,refund:number(fields,'refund'),note:fields.get('note')})}}>
    <p>{!order.paid?'Belum ada uang yang diterima. Bila ada bukti bayar, cocokkan dulu di bawah.':last.kind==='terlambat'?`Bila disetujui, seluruh pembayaran ${money(order.paid)} dikembalikan. Pastikan keterlambatannya bukan karena bahan dari pelanggan.`:started?'Pengerjaan sudah dimulai, jadi menurut ketentuan DP tidak kembali dan draf diserahkan.':'Pengerjaan belum dimulai. Sepakati di tim berapa DP yang dikembalikan.'}</p>
    {order.paid>0&&last.kind==='pelanggan'&&<label className="field">Dana yang dikembalikan (Rp), maksimal {money(order.paid)}<input name="refund" type="number" min={0} max={order.paid} defaultValue={started?0:undefined} required/></label>}
    <label className="field">Pesan untuk pelanggan (opsional)<input name="note" maxLength={300}/></label>
    <button className="solid-link">Setujui pembatalan</button>
   </form>
   <details><summary>Tolak pengajuan</summary><form className="stack" onSubmit={event=>{event.preventDefault();void run({action:'cancel-answer',approve:false,note:new FormData(event.currentTarget).get('note')})}}><label className="field">Alasan, terlihat pelanggan<input name="note" maxLength={300} required/></label><button className="outline-link">Tolak dan lanjutkan pesanan</button></form></details>
  </>}
 </section>
}

const CancelFields=({paid}:{paid:number})=>{
 const [kind,setKind]=useState('studio');
 return <>
  <label className="field">Penyebab<select name="kind" value={kind} onChange={event=>setKind(event.target.value)}><option value="studio">Dibatalkan Semestra Studio</option><option value="terlambat">Terlambat karena kesalahan kita</option><option value="pelanggan">Diminta pelanggan lewat chat</option></select></label>
  <p>{!paid?'Belum ada pembayaran yang perlu dikembalikan.':kind==='pelanggan'?'Bila pengerjaan sudah dimulai, DP tidak kembali dan draf diserahkan.':`Seluruh pembayaran ${money(paid)} dikembalikan.`}</p>
  <label className="field">Alasan, terlihat pelanggan<input name="reason" maxLength={300} required/></label>
  {paid>0&&kind==='pelanggan'&&<label className="field">Dana yang dikembalikan (Rp), maksimal {money(paid)}<input name="refund" type="number" min={0} max={paid} required/></label>}
 </>
};

function NextStep({order,members,finance,run}:{order:AdminOrder;members:Member[];finance:boolean;run:Run}){
 const quote=quoteFixedOrder(order.items,order.deadline);
 if(order.status==='diskusi'||order.status==='terdaftar')return !finance?<Waiting>Menunggu pemegang keuangan mengisi harga dan mengirim tagihan DP.</Waiting>:
  <Action title={order.status==='terdaftar'?'Terima pesanan':'Isi harga dan terbitkan invoice DP'} button={order.status==='terdaftar'?'Terima dan terbitkan invoice DP':'Terbitkan invoice DP'} note={order.status==='terdaftar'?'Pelanggan masih melihat status Menunggu diterima. Bila tidak bisa dikerjakan, tolak lewat Batalkan pesanan di Tindakan lain.':undefined} submit={fields=>run({action:'quote',total:number(fields,'total'),rate:fields.get('rate'),dueDays:number(fields,'dueDays')})}>
   <div className="form-grid">
    <label className="field">Harga disepakati (Rp)<input name="total" type="number" min={1000} max={100000000} defaultValue={order.total??quote?.total} required/></label>
    <label className="field">Tarif<select name="rate" defaultValue={order.rate??quote?.rate??'regular'}><option value="regular">Reguler</option><option value="express">Kilat</option></select></label>
    <DueField/>
   </div>
   {order.status==='terdaftar'&&<label className="check"><input type="checkbox" required/>Rincian sesuai batas layanan dan tenggatnya sanggup dikerjakan.</label>}
  </Action>;
 if(order.status==='menunggu-dp')return <Waiting>Pengerjaan belum boleh dimulai sebelum DP diterima dan diverifikasi.</Waiting>;
 if(order.status==='dp-diterima')return <Assign title="Tentukan PJ Proyek dan mulai kerjakan" button="Mulai pengerjaan" order={order} members={members} run={run}/>;
 if(order.status==='dikerjakan'||order.status==='revisi')return <Action title="Pengerjaan selesai?" button="Kirim ke cek kualitas" note="Hasil dicek anggota yang tidak mengerjakan pesanan ini, paling lambat 1x24 jam." submit={()=>run({action:'progress',status:'cek-kualitas'})}/>;
 if(order.status==='cek-kualitas'){
  if(!order.checkedBy)return <Action title="Cek kualitas" button="Nyatakan lolos" submit={()=>run({action:'check'})}>
   {['Hasil sesuai rincian pesanan dan revisi sudah selesai.','Format dan nama file rapi, tidak ada data pelanggan lain.','Isi berasal dari pelanggan dan sesuai batas etika.','Panduan singkat, tautan, akses, atau file olahan sudah lengkap dan dicoba.'].map(item=><label className="check" key={item}><input type="checkbox" required/>{item}</label>)}
  </Action>;
  return finance?<Action title="Terbitkan invoice pelunasan" button="Terbitkan invoice pelunasan" note={`Sudah dicek oleh ${order.checkedBy}. Pastikan semua biaya tambahan sudah dicatat.`} submit={fields=>run({action:'final',dueDays:number(fields,'dueDays')})}><DueField/></Action>:<Waiting>Sudah lolos cek kualitas. Menunggu pemegang keuangan menerbitkan invoice pelunasan.</Waiting>;
 }
 if(order.status==='menunggu-pelunasan')return <Waiting>File final belum boleh dikirim sebelum pelunasan diterima.</Waiting>;
 if(order.status==='lunas')return <Action title="Serahkan file final" button="Tandai lunas dan tuntas" note="Halaman pelanggan langsung menampilkan tanda lunas dan tuntas. Data pelanggan dihapus otomatis 30 hari setelah pesanan ditandai tuntas." submit={()=>run({action:'complete'})}><label className="check"><input type="checkbox" required/>File final dan akses sudah dikirim ke pelanggan.</label></Action>;
 if(order.status==='batal'&&order.refund>0&&order.cancel.last&&!order.cancel.last.refundedAt)return finance?<Action title={`Kembalikan dana ${money(order.refund)}`} button="Tandai sudah dikirim" note={`Kirim ke rekening atau dompet digital asal paling lambat ${formatDate(order.cancel.last.refundBy!)}, lalu simpan bukti transfernya di Drive tim. Dana baru dicatat keluar setelah ditandai.`} submit={()=>run({action:'refund-sent',checked:true})}><label className="check"><input type="checkbox" required/>{money(order.refund)} sudah ditransfer ke pelanggan.</label></Action>:<Waiting>Menunggu pemegang keuangan mengirim pengembalian dana {money(order.refund)}.</Waiting>;
 if(order.status==='selesai'&&finance)return <Action title="Bagi hasil" button="Tandai sudah dibagi" note="Tandai setelah semua honor ditransfer. Rinciannya ada di bawah." submit={()=>run({action:'shared'})}/>;
 return null;
}

function Assign({title,button,order,members,run}:{title:string;button:string;order:AdminOrder;members:Member[];run:Run}){
 return <Action title={title} button={button} note="Isi porsi honor produksi. Jumlahnya harus 100%, kosongkan anggota yang tidak ikut." submit={fields=>run({action:'assign',assignees:members.map(member=>({id:member.id,share:number(fields,'share-'+member.id)})).filter(entry=>entry.share>0)})}>
  <div className="form-grid">{members.map(member=><label className="field" key={member.id}><span>{member.name} (%){member.activeProjects>=2&&<small> sudah {member.activeProjects} proyek aktif</small>}</span><input name={'share-'+member.id} type="number" min={0} max={100} defaultValue={order.assignees.find(entry=>entry.id===member.id)?.share}/></label>)}</div>
 </Action>
}

function OpenInvoice({invoice,finance,run}:{invoice:InvoiceView;finance:boolean;run:Run}){
 return <section className="block stack"><h2>{kindLabel[invoice.kind]} {money(invoice.amount)}</h2>
  <p>Invoice {invoice.number}, batas bayar {formatDate(invoice.dueAt)}.{invoice.payment?.status==='pending'&&' QRIS sudah dibuat dan menunggu pembayaran.'}{invoice.payment?.status==='review'&&' Pembayaran perlu ditinjau di dashboard Midtrans.'}</p>
  {invoice.proof&&<div className="proofs"><p><strong>{invoice.proof.rejected?'Bukti terakhir ditolak: '+invoice.proof.rejected:'Bukti masuk '+formatTime(invoice.proof.at)}</strong></p>{invoice.proof.files.map((id,index)=><a className="text-link" key={id} href={'/api/admin/files/?id='+id}>Unduh bukti {index+1}</a>)}</div>}
  {finance?<>
   <form className="stack" onSubmit={event=>{event.preventDefault();void run({action:'receive',invoice:invoice.number,checked:true,method:new FormData(event.currentTarget).get('method')})}}>
    <label className="field">Uang masuk lewat<select name="method">{Object.entries(methodLabel).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    <label className="check"><input type="checkbox" required/>{money(invoice.amount)} sudah terlihat di mutasi, bukan hanya di gambar bukti bayar.</label>
    <button className="solid-link">Terima pembayaran dan buat nota</button>
   </form>
   {invoice.proof&&!invoice.proof.rejected&&<details><summary>Bukti tidak cocok</summary><form className="stack" onSubmit={event=>{event.preventDefault();void run({action:'reject-proof',invoice:invoice.number,note:new FormData(event.currentTarget).get('note')})}}><label className="field">Alasan, terlihat pelanggan<input name="note" maxLength={200} placeholder="Misalnya nominal kurang Rp5.000." required/></label><button className="outline-link">Minta bukti baru</button></form></details>}
   <details><summary>Batalkan invoice</summary><form className="stack" onSubmit={event=>{event.preventDefault();void run({action:'void',invoice:invoice.number,note:new FormData(event.currentTarget).get('note')})}}><label className="field">Alasan<input name="note" maxLength={200} required/></label><button className="outline-link">Batalkan invoice</button></form></details>
  </>:<p>Hanya pemegang keuangan yang bisa memverifikasi pembayaran.</p>}
 </section>
}

function Honor({order,split,members}:{order:AdminOrder;split:HonorSplit;members:Member[]}){
 const [cost,setCost]=useState(0),value=Math.max(0,order.paid-order.refund-cost),{honor,cash}=splitHonor(value,split,members,order.assignees);
 return <section className="block stack"><h2>Pembagian hasil</h2>
  <label className="field">Biaya pihak ketiga dan biaya QR (Rp)<input type="number" min={0} value={cost||''} placeholder="0" onChange={event=>setCost(Math.max(0,Math.floor(Number(event.target.value))||0))}/></label>
  <dl className="summary-list">
   <div><dt>Nilai proyek</dt><dd>{money(value)}</dd></div>
   {honor.map(entry=><div key={entry.id}><dt>{members.find(member=>member.id===entry.id)!.name}</dt><dd>{money(entry.amount)}</dd></div>)}
   <div><dt>Kas</dt><dd>{money(cash)}</dd></div>
  </dl>
  <p className="small-text">Kas {split.cash}%, honor peran {split.role}% dibagi rata ke {members.length} akun aktif, honor produksi {split.production}% menurut porsi. Sisa pembulatan masuk Kas.</p>
 </section>
}

function Others({order,finance,run}:{order:AdminOrder;finance:boolean;run:Run}){
 const active=working.includes(order.status),isClosed=closed.includes(order.status),beforeFinal=!order.invoices.some(invoice=>invoice.kind==='pelunasan'&&invoice.status!=='void');
 const Panel=({title,button,submit,children}:{title:string;button:string;submit:(fields:FormData)=>unknown;children?:ReactNode})=><details><summary>{title}</summary><form className="stack" onSubmit={event=>{event.preventDefault();void submit(new FormData(event.currentTarget))}}>{children}<button className="outline-link">{button}</button></form></details>;
 if(order.purged)return null;
 return <section className="block"><h2>Tindakan lain</h2><div className="panels">
  {Panel({title:'Tambah catatan internal',button:'Simpan catatan',submit:fields=>run({action:'note',text:fields.get('text')}),children:<label className="field">Catatan, tidak terlihat pelanggan<textarea name="text" rows={3} maxLength={500} required/></label>})}
  {active&&Panel({title:'Catat revisi',button:'Catat revisi ke-'+(order.revisions+1),submit:fields=>run({action:'revision',service:fields.get('service')}),children:order.revisions<2?<p>Masih dalam 2 revisi gratis.</p>:<label className="field">Layanan yang direvisi<select name="service">{services.filter(service=>order.items.some(item=>item.id===service.id)).map(service=><option key={service.id} value={service.id}>{service.title}, {service.revision}</option>)}</select></label>})}
  {order.status==='cek-kualitas'&&Panel({title:'Kembalikan ke pengerjaan',button:'Kembalikan',submit:()=>run({action:'progress',status:'dikerjakan'})})}
  {finance&&beforeFinal&&['menunggu-dp','dp-diterima',...working].includes(order.status)&&Panel({title:'Tambah biaya ke pelunasan',button:'Tambah biaya',submit:fields=>run({action:'extra',label:fields.get('label'),amount:number(fields,'amount')}),children:<><p>Pakai hanya untuk biaya yang sudah disetujui pelanggan.</p><ExtraFields/></>})}
  {finance&&['dp-diterima',...working,'menunggu-pelunasan','lunas'].includes(order.status)&&Panel({title:'Buat invoice tambahan terpisah',button:'Terbitkan invoice',submit:fields=>run({action:'extra',separate:true,label:fields.get('label'),amount:number(fields,'amount'),dueDays:number(fields,'dueDays')}),children:<><ExtraFields/><DueField/></>})}
  {finance&&beforeFinal&&order.extras.map((extra,index)=><div key={index}>{Panel({title:`Hapus biaya ${extra.label}, ${money(extra.amount)}`,button:'Hapus biaya',submit:()=>run({action:'extra-remove',index,label:extra.label})})}</div>)}
  {!isClosed&&Panel({title:'Ubah tenggat',button:'Simpan tenggat',submit:fields=>run({action:'deadline',deadline:fields.get('deadline'),note:fields.get('note')}),children:<><label className="field">Tenggat baru<input name="deadline" type="date" min={jakartaDate()} required/></label><label className="field">Alasan, terlihat pelanggan<input name="note" maxLength={200} placeholder="Misalnya bahan diterima 12 Januari" required/></label></>})}
  {Panel({title:order.keepData?'Hapus data otomatis lagi':'Simpan data lebih lama',button:order.keepData?'Aktifkan penghapusan otomatis':'Simpan data',submit:()=>run({action:'keep',value:!order.keepData}),children:<p>{order.keepData?'Data kembali dihapus 30 hari setelah pesanan ditutup.':'Pakai hanya bila pelanggan memintanya.'}</p>})}
  {finance&&!isClosed&&order.cancel.last?.status!=='menunggu'&&Panel({title:order.status==='terdaftar'?'Tolak atau batalkan pesanan':'Batalkan pesanan',button:'Batalkan pesanan',submit:fields=>run({action:'cancel',kind:fields.get('kind'),reason:fields.get('reason'),refund:number(fields,'refund')}),children:<CancelFields paid={order.paid}/>})}
  {finance&&isClosed&&Panel({title:'Hapus data pelanggan sekarang',button:'Hapus permanen',submit:()=>run({action:'erase'}),children:<><p>Nama, kontak, rincian, riwayat, dan file dihapus permanen. Nomor invoice dan nominal tetap ada untuk pembukuan.</p><label className="check"><input type="checkbox" required/>Saya paham data ini tidak bisa dikembalikan.</label></>})}
 </div></section>
}
const ExtraFields=()=><><label className="field">Keterangan<input name="label" maxLength={120} required/></label><label className="field">Nominal (Rp)<input name="amount" type="number" min={500} max={100000000} required/></label></>;
