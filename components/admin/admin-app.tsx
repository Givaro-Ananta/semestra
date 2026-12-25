'use client';
import {checkPassword,passwordKey} from '../../lib/password';
import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {services} from '../../lib/content';
import {itemLabel,jakartaDate,offerRow} from '../../lib/checkout';
import {api,ApiError,formatDate,formatTime,payLabel,payText,statusText,type AdminUser,type OrderSummary,type PayState,type ReviewView,type SyncState} from '../../lib/order-view';
import {Brand} from '../logo';
import {useSite} from '../shared';
import {Stars} from '../order-status';
import {Notices,useNotices} from './notices';
import {OrderEditor} from './order-editor';

type View='pesanan'|'kabar'|'baru'|'ulasan'|'ekspor'|'akun';
const views:[View,string][]=[['pesanan','Pesanan'],['kabar','Kabar'],['ulasan','Ulasan'],['ekspor','Laporan'],['akun','Akun']];

export function AdminApp(){
 const [user,setUser]=useState<AdminUser|null>(null),[token,setToken]=useState(''),[checked,setChecked]=useState(false),[error,setError]=useState('');
 const [view,setView]=useState<View>('pesanan'),[code,setCode]=useState('');
 const {dark,toggleTheme}=useSite();
 useEffect(()=>{
  // Token aktivasi langsung dihapus dari alamat supaya tidak tersimpan di riwayat
  const activation=()=>{
   const setup=/^#([a-f0-9]{64})$/.exec(window.location.hash)?.[1];
   if(setup){setToken(setup);setUser(null);setError('');history.replaceState(null,'','/admin/');setChecked(true)}
   return Boolean(setup);
  };
  const setup=activation();
  const read=()=>{if(activation())return;const next=/^#(SM-[A-Z0-9-]+)$/.exec(window.location.hash)?.[1]??'';setCode(next);if(next)setView('pesanan')};
  read();
  window.addEventListener('hashchange',read);
  if(!setup)api<{user:AdminUser}>('admin/session/').then(result=>setUser(result.user)).catch(cause=>{if(!(cause instanceof ApiError&&cause.status===401))setError(cause.message)}).finally(()=>setChecked(true));
  return ()=>window.removeEventListener('hashchange',read);
 },[]);
 const expired=useCallback((cause:unknown)=>{
  if(cause instanceof ApiError&&cause.status===401){setUser(null);setError(cause.message)}
  return (cause as Error).message;
 },[]);
 const news=useNotices(Boolean(user),expired);
 function open(next:View){
  history.replaceState(null,'','/admin/');
  setCode('');setView(next);
 }
 async function leave(){
  try{await api('admin/session/',{method:'DELETE'});setUser(null);open('pesanan')}catch(cause){setError(expired(cause))}
 }

 if(!checked)return <main className="admin-gate"><p role="status">Memuat…</p></main>;
 if(!user)return <main className="admin-gate"><span className="brand"><Brand/></span>{error&&<p role="alert">{error}</p>}{token?<Activate token={token} done={next=>{setToken('');setUser(next)}}/>:<Login done={next=>{setError('');setUser(next)}}/>}</main>;
 return <div className="site">
  <header className="topbar admin-bar">
   <span className="brand"><Brand/></span>
   <nav className="admin-nav" aria-label="Menu admin">{views.map(([id,label])=><button key={id} type="button" aria-current={view===id||id==='pesanan'&&view==='baru'?'page':undefined} onClick={()=>open(id)}>{label}{id==='kabar'&&news.unread>0&&<span className="count" aria-label={news.unread+' belum dibaca'}>{news.unread}</span>}</button>)}</nav>
   <div className="admin-user"><button className="text-button" type="button" onClick={toggleTheme}>{dark?'Tema terang':'Tema gelap'}</button><button className="text-button" type="button" onClick={leave}>Keluar</button></div>
  </header>
  <main className="page-wrap" id="content">
   {error&&<p role="alert">{error}</p>}
   {!user.twoFactor&&view!=='akun'&&<p className="page-alert">Verifikasi dua langkah belum aktif di akunmu. <button className="text-button" type="button" onClick={()=>open('akun')}>Aktifkan sekarang</button></p>}
   {code?<OrderEditor key={code} code={code} user={user} expired={expired}/>:
    view==='pesanan'?<Orders latest={news.newest} expired={expired} create={()=>open('baru')}/>:
    view==='baru'?<NewOrder expired={expired} cancel={()=>open('pesanan')}/>:
    view==='kabar'?<Notices state={news.state} seen={news.seen} markSeen={news.markSeen}/>:
    view==='ulasan'?<ReviewList expired={expired}/>:
    view==='ekspor'?<Export expired={expired}/>:<Account user={user} expired={expired} update={setUser}/>}
  </main>
 </div>
}

function useSubmit(work:(fields:FormData,form:HTMLFormElement)=>Promise<string|void>,fail:(cause:unknown)=>string=cause=>(cause as Error).message){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState('');
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(busy)return;
  const form=event.currentTarget;
  setBusy(true);setError('');setDone('');
  try{setDone((await work(new FormData(form),form) as string|undefined)??'')}catch(cause){setError(fail(cause))}
  setBusy(false);
 }
 return {busy,submit,message:<>{error&&<p role="alert">{error}</p>}{done&&<p role="status">{done}</p>}</>};
}

function Login({done}:{done:(user:AdminUser)=>void}){
 const [needCode,setNeedCode]=useState(false);
 const {busy,submit,message}=useSubmit(async fields=>{
  const username=String(fields.get('username')),password=await passwordKey(username,String(fields.get('password')));
  const result=await api<{user?:AdminUser}>('admin/session/',{body:{username,password,code:fields.get('code')??''}});
  if(result.user)done(result.user);else setNeedCode(true);
 });
 return <form className="admin-card" onSubmit={submit}>
  <h1>Masuk admin</h1>
  <label className="field">Nama pengguna<input name="username" autoComplete="username" autoCapitalize="none" maxLength={40} required/></label>
  <label className="field">Kata sandi<input name="password" type="password" autoComplete="current-password" maxLength={200} required/></label>
  {needCode&&<label className="field">Kode 6 angka dari aplikasi autentikator<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} autoFocus required/></label>}
  {message}
  <button className="solid-link" disabled={busy}>{busy?'Memeriksa…':'Masuk'}</button>
 </form>
}

const newPassword=(fields:FormData,username:string)=>{
 const next=String(fields.get('next'));
 if(next!==fields.get('repeat'))throw new Error('Kedua kata sandi belum sama.');
 checkPassword(username,next);
 return passwordKey(username,next);
};
const PasswordFields=()=><>
 <label className="field">Kata sandi baru<input name="next" type="password" autoComplete="new-password" minLength={12} maxLength={200} required/></label>
 <label className="field">Ulangi kata sandi baru<input name="repeat" type="password" autoComplete="new-password" minLength={12} maxLength={200} required/></label>
</>;

function Activate({token,done}:{token:string;done:(user:AdminUser)=>void}){
 const {busy,submit,message}=useSubmit(async fields=>{
  const {username}=await api<{username:string}>('admin/activate/',{body:{token}});
  done((await api<{user:AdminUser}>('admin/activate/',{body:{token,password:await newPassword(fields,username)}})).user);
 });
 return <form className="admin-card" onSubmit={submit}>
  <h1>Buat kata sandi</h1>
  <p>Minimal 12 karakter. Kata sandi ini hanya untukmu, jangan dibagikan ke anggota lain.</p>
  <PasswordFields/>
  {message}
  <button className="solid-link" disabled={busy}>{busy?'Menyimpan…':'Simpan dan masuk'}</button>
 </form>
}

const closed=['selesai','dibagi','batal'];
function Orders({latest,expired,create}:{latest:number;expired:(cause:unknown)=>string;create:()=>void}){
 const [orders,setOrders]=useState<OrderSummary[]|null>(null),[error,setError]=useState(''),[filter,setFilter]=useState('aktif'),[query,setQuery]=useState(''),[pay,setPay]=useState<PayState|''>('');
 useEffect(()=>{api<{orders:OrderSummary[]}>('admin/orders/').then(result=>setOrders(result.orders)).catch(cause=>setError(expired(cause)))},[expired,latest]);
 const words=query.trim().toLowerCase();
 const shown=(orders??[]).filter(order=>(filter==='semua'||(closed.includes(order.status)&&order.alert!=='Refund belum dikirim')===(filter==='ditutup'))&&(!pay||order.pay===pay)&&(order.code+' '+order.name).toLowerCase().includes(words)).sort((a,b)=>Number(Boolean(b.alert))-Number(Boolean(a.alert)));
 return <>
  <div className="admin-head"><h1>Pesanan</h1><button className="solid-link" type="button" onClick={create}>Catat pesanan dari chat</button></div>
  <div className="admin-filters">
   <label className="field">Cari kode atau nama<input type="search" value={query} onChange={event=>setQuery(event.target.value)}/></label>
   <label className="field">Pembayaran<select value={pay} onChange={event=>setPay(event.target.value as PayState|'')}><option value="">Semua</option>{Object.entries(payLabel).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <div className="tabs" role="group" aria-label="Saring pesanan">{[['aktif','Aktif'],['ditutup','Ditutup'],['semua','Semua']].map(([id,label])=><button key={id} type="button" aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</div>
  </div>
  {error?<p role="alert">{error}</p>:!orders?<p role="status">Memuat pesanan…</p>:!shown.length?<div className="empty-state"><h2>{orders.length?'Tidak ada pesanan yang cocok.':'Belum ada pesanan.'}</h2><p>Pesanan dari checkout masuk ke sini. Pesanan dari chat dicatat lewat tombol di atas.</p></div>:
   <ul className="admin-orders">{shown.map(order=><li key={order.code}><a href={'#'+order.code}>
    <span><strong>{order.name}</strong><small>{order.code}</small></span>
    <span>{order.items.map(itemLabel).join(', ')}<small>Tenggat {formatDate(order.deadline)}{order.assignees.length>0&&', PJ '+order.assignees.join(', ')}</small></span>
    <span className="order-state"><span className="badge">{statusText(order.status,order.pay)}</span>{order.status!=='batal'&&<span className="badge pay" data-pay={order.pay}>{payText(order.status,order.pay)}</span>}{order.alert&&<span className="badge alert">{order.alert}</span>}</span>
   </a></li>)}</ul>}
 </>
}

function NewOrder({expired,cancel}:{expired:(cause:unknown)=>string;cancel:()=>void}){
 const [items,setItems]=useState<{id:string;offer:string;qty:number}[]>([]),[id,setId]=useState(services[0].id),[offer,setOffer]=useState(services[0].rows[0].name),[qty,setQty]=useState(1);
 const [requestId]=useState(()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join(''));
 const service=services.find(entry=>entry.id===id)!,unit=offerRow({id,offer})?.fixedRate?.unit;
 const {busy,submit,message}=useSubmit(async fields=>{
  if(!items.length)throw new Error('Tambahkan minimal satu jasa.');
  const {order}=await api<{order:{code:string}}>('admin/orders/',{body:{...Object.fromEntries(fields.entries()),action:'create',items,requestId}});
  window.location.hash=order.code;
 },expired);
 return <form className="admin-form" onSubmit={submit}>
  <h1>Catat pesanan dari chat</h1>
  <fieldset className="block"><legend>Jasa</legend>
   {items.length>0&&<ul className="files">{items.map(item=><li key={item.id+item.offer}><strong>{itemLabel(item)}</strong><button className="text-button" type="button" onClick={()=>setItems(items.filter(entry=>entry!==item))}>Hapus</button></li>)}</ul>}
   <div className="form-grid">
    <label className="field">Layanan<select value={id} onChange={event=>{const next=services.find(entry=>entry.id===event.target.value)!;setId(next.id);setOffer(next.rows[0].name);setQty(1)}}>{services.map(entry=><option key={entry.id} value={entry.id}>{entry.title}</option>)}</select></label>
    <label className="field">Sub-jasa<select value={offer} onChange={event=>{setOffer(event.target.value);setQty(1)}}>{service.rows.map(row=><option key={row.name}>{row.name}</option>)}</select></label>
    {unit&&<label className="field">Jumlah {unit}<input type="number" min={1} max={9999} value={qty} onChange={event=>setQty(Math.max(1,Math.min(9999,Math.floor(Number(event.target.value))||1)))}/></label>}
   </div>
   <button className="outline-link" type="button" onClick={()=>setItems([...items.filter(entry=>entry.id!==id||entry.offer!==offer),{id,offer,qty}])}>Tambahkan jasa</button>
  </fieldset>
  <div className="form-grid">
   <label className="field">Nama pelanggan<input name="name" maxLength={100} required/></label>
   <label className="field">Nomor WhatsApp<input name="phone" type="tel" minLength={8} maxLength={24} required/></label>
   <label className="field">Email (opsional)<input name="email" type="email" maxLength={120}/></label>
   <label className="field">Kampus atau usaha (opsional)<input name="org" maxLength={120}/></label>
   <label className="field">Tenggat<input name="deadline" type="date" min={jakartaDate()} required/></label>
   <label className="field">Tautan bahan (opsional)<input name="materials" maxLength={500}/></label>
  </div>
  <label className="field">Rincian kebutuhan<textarea name="brief" rows={4} maxLength={3000} required/></label>
  {message}
  <div className="actions"><button className="solid-link" disabled={busy}>{busy?'Menyimpan…':'Simpan pesanan'}</button><button className="outline-link" type="button" onClick={cancel}>Batal</button></div>
 </form>
}

type AdminReview=ReviewView&{id:number;orderId:string;portfolio:number;status:'baru'|'tampil'|'sembunyi'};
function ReviewList({expired}:{expired:(cause:unknown)=>string}){
 const [reviews,setReviews]=useState<AdminReview[]|null>(null),[error,setError]=useState('');
 useEffect(()=>{api<{reviews:AdminReview[]}>('admin/reviews/').then(result=>setReviews(result.reviews)).catch(cause=>setError(expired(cause)))},[expired]);
 async function change(id:number,status:string){
  setError('');
  try{setReviews((await api<{reviews:AdminReview[]}>('admin/reviews/',{body:{id,status}})).reviews)}catch(cause){setError(expired(cause))}
 }
 return <>
  <div className="admin-head"><h1>Ulasan</h1></div>
  {error&&<p role="alert">{error}</p>}
  {!reviews?!error&&<p role="status">Memuat ulasan…</p>:!reviews.length?<div className="empty-state"><h2>Belum ada ulasan.</h2><p>Pelanggan bisa mengisinya di halaman pesanan setelah statusnya Selesai.</p></div>:
   <div className="quote-grid">{reviews.map(review=><article className="quote-study" key={review.id}><Stars value={review.rating}/><p>{review.text}</p><h2>{review.name}</h2><p className="small-text">{review.orderId}, {review.service}, {formatDate(review.createdAt)}. Izin portofolio: {review.portfolio?'ya':'tidak'}.</p>
    <div className="actions"><span className="badge">{{baru:'Menunggu',tampil:'Tampil',sembunyi:'Disembunyikan'}[review.status]}</span>{review.status!=='tampil'&&<button className="outline-link" type="button" onClick={()=>change(review.id,'tampil')}>Tampilkan</button>}{review.status!=='sembunyi'&&<button className="outline-link" type="button" onClick={()=>change(review.id,'sembunyi')}>Sembunyikan</button>}</div>
   </article>)}</div>}
 </>
}

function GoogleSync({expired}:{expired:(cause:unknown)=>string}){
 const [state,setState]=useState<SyncState|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  const load=()=>api<SyncState>('admin/google/').then(setState).catch(cause=>setError(expired(cause)));
  void load();
  const timer=window.setInterval(()=>{if(!document.hidden)void load()},10_000);
  return ()=>window.clearInterval(timer);
 },[expired]);
 async function resend(){
  setBusy(true);setError('');
  try{setState(await api<SyncState>('admin/google/',{body:{}}))}catch(cause){setError(expired(cause))}
  setBusy(false);
 }
 return <section className="block stack"><h2>Google Sheets dan Drive</h2>
  {error&&<p role="alert">{error}</p>}
  {!state?!error&&<p role="status">Memuat…</p>:!state.connected?<p>Belum tersambung. Pesanan tetap tersimpan di website dan terkirim semua setelah sambungan dipasang. Caranya ada di docs/GOOGLE-SHEETS.md.</p>:<>
   <p role="status">{state.waiting?`${state.waiting} pesanan menunggu dikirim.`:'Semua pesanan sudah tercatat.'}{state.lastAt&&` Terakhir terkirim ${formatTime(state.lastAt)}.`}</p>
   {state.error&&<p role="alert">Pengiriman terakhir gagal: {state.error} Website mencobanya lagi sendiri.</p>}
   <p className="small-text">Catatan ini hanya berjalan dari website ke spreadsheet. Perubahan status dilakukan di halaman admin.</p>
   <div className="actions">{state.sheet&&<a className="solid-link" href={state.sheet} target="_blank" rel="noreferrer">Buka spreadsheet</a>}<button className="outline-link" type="button" disabled={busy} onClick={resend}>Kirim ulang semua</button></div>
  </>}
 </section>
}

function Export({expired}:{expired:(cause:unknown)=>string}){
 const [month,setMonth]=useState(jakartaDate().slice(0,7));
 const href=(kind:string)=>`/api/admin/export/?jenis=${kind}&bulan=${month}`;
 return <div className="admin-form">
  <h1>Laporan</h1>
  <GoogleSync expired={expired}/>
  <h2>Ekspor bulanan</h2>
  <p>File CSV bisa dibuka di Excel atau diimpor ke Google Sheets. Kas berisi uang masuk dan pengembalian dana. Biaya lain dan saldo tetap diisi di sheet Kas.</p>
  <label className="field">Bulan<input type="month" value={month} onChange={event=>setMonth(event.target.value)} required/></label>
  {/^\d{4}-\d{2}$/.test(month)?<div className="actions"><a className="solid-link" href={href('kas')} download>Unduh Kas</a><a className="outline-link" href={href('pesanan')} download>Unduh daftar pesanan</a></div>:<p role="status">Pilih bulan dulu.</p>}
 </div>
}

function Account({user,expired,update}:{user:AdminUser;expired:(cause:unknown)=>string;update:(user:AdminUser)=>void}){
 const [setup,setSetup]=useState<{secret:string;uri:string}|null>(null);
 // 403 di sini berarti kata sandi lama salah, sesi masih berlaku
 const start=useSubmit(async fields=>setSetup(await api('admin/account/',{body:{action:'start-code',password:await passwordKey(user.username,String(fields.get('password')))}})),expired);
 const confirm=useSubmit(async fields=>{await api('admin/account/',{body:{action:'confirm-code',code:fields.get('code')}});setSetup(null);update({...user,twoFactor:true})},expired);
 const change=useSubmit(async (fields,form)=>{await api('admin/account/',{body:{action:'password',password:await passwordKey(user.username,String(fields.get('password'))),next:await newPassword(fields,user.username)}});form.reset();return 'Kata sandi diganti. Perangkat lain sudah dikeluarkan.'},expired);
 return <div className="admin-form">
  <h1>Akun {user.name}</h1>
  <p>{user.role==='keuangan'?'Akun ini bisa memverifikasi pembayaran, menerbitkan invoice, dan membatalkan pesanan.':'Akun ini bisa mengelola pengerjaan. Pembayaran diverifikasi pemegang keuangan.'}</p>
  <section className="block"><h2>Verifikasi dua langkah</h2>
   {setup?<form className="stack" onSubmit={confirm.submit}>
    <p>Buka aplikasi autentikator di HP, pilih tambah akun, lalu masukkan kunci ini. Di HP, kamu juga bisa menekan tautan di bawahnya.</p>
    <code className="secret">{setup.secret.match(/.{1,4}/g)!.join(' ')}</code>
    <a className="text-link" href={setup.uri}>Buka di aplikasi autentikator</a>
    <label className="field">Kode 6 angka<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label>
    {confirm.message}<button className="solid-link" disabled={confirm.busy}>Aktifkan</button>
   </form>:<form className="stack" onSubmit={start.submit}>
    <p>{user.twoFactor?'Sudah aktif. Buat kunci baru bila kamu ganti HP.':'Belum aktif. Setelah aktif, masuk ke admin perlu kata sandi dan kode dari HP.'}</p>
    <label className="field">Kata sandi saat ini<input name="password" type="password" autoComplete="current-password" maxLength={200} required/></label>
    {start.message}<button className="outline-link" disabled={start.busy}>{user.twoFactor?'Buat kunci baru':'Mulai pengaturan'}</button>
   </form>}
  </section>
  <section className="block"><h2>Ganti kata sandi</h2><form className="stack" onSubmit={change.submit}>
   <label className="field">Kata sandi saat ini<input name="password" type="password" autoComplete="current-password" maxLength={200} required/></label>
   <PasswordFields/>
   {change.message}<button className="outline-link" disabled={change.busy}>Ganti kata sandi</button>
  </form></section>
 </div>
}
