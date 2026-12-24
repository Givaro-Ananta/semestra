'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {api,formatTime,type NoticeState} from '../../lib/order-view';

const seenKey='semestra-admin-notice';
// Waktu kabar terakhir yang dibaca. Bukan nomornya, karena nomor mulai lagi dari 1 di basis data baru
const readSeen=()=>{try{return Number(localStorage.getItem(seenKey))||0}catch{return 0}};

// Dua nada pendek, dibuat langsung oleh peramban
function chime(){
 try{
  const audio=new AudioContext(),gain=audio.createGain();
  gain.connect(audio.destination);
  gain.gain.setValueAtTime(.08,audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.7);
  [660,880].forEach((pitch,index)=>{const tone=audio.createOscillator();tone.frequency.value=pitch;tone.connect(gain);tone.start(audio.currentTime+index*.16);tone.stop(audio.currentTime+index*.16+.4)});
  setTimeout(()=>void audio.close(),1200);
 }catch{/* peramban belum mengizinkan suara */}
}

export function useNotices(active:boolean,expired:(cause:unknown)=>string){
 const [state,setState]=useState<NoticeState|null>(null),[seen,setSeen]=useState(0),known=useRef<number|null>(null);
 useEffect(()=>{
  if(!active)return;
  setSeen(readSeen());
  known.current=null;
  const load=()=>api<NoticeState>('admin/notices/').then(next=>{
   const newest=next.notices[0]?.id??0,fresh=known.current===null?[]:next.notices.filter(notice=>notice.id>known.current!);
   known.current=newest;
   setState(next);
   if(!fresh.length)return;
   chime();
   if('Notification' in window&&Notification.permission==='granted'&&document.hidden)for(const notice of fresh.slice(0,3)){
    const popup=new Notification(notice.code,{body:notice.text,tag:'semestra-'+notice.id});
    popup.onclick=()=>{window.focus();window.location.hash=notice.code};
   }
  }).catch(expired);
  void load();
  const timer=window.setInterval(()=>void load(),15_000);
  return ()=>window.clearInterval(timer);
 },[active,expired]);
 const unread=state?.notices.filter(notice=>notice.at>seen).length??0,newest=state?.notices[0]?.at??0;
 useEffect(()=>{
  if(!active)return;
  document.title=(unread?`(${unread}) `:'')+'Admin | Semestra Studio';
 },[active,unread]);
 const markSeen=useCallback(()=>{
  if(!newest)return;
  setSeen(newest);
  try{localStorage.setItem(seenKey,String(newest))}catch{/* tetap terbaca sampai halaman ditutup */}
 },[newest]);
 return {state,seen,unread,newest,markSeen};
}

export function Notices({state,seen,markSeen}:{state:NoticeState|null;seen:number;markSeen:()=>void}){
 const [before]=useState(seen),[permission,setPermission]=useState('');
 useEffect(()=>setPermission('Notification' in window?Notification.permission:'unsupported'),[]);
 useEffect(markSeen,[markSeen]);
 return <div className="admin-form">
  <h1>Pemberitahuan</h1>
  {permission==='default'&&<div className="page-alert"><p>Nyalakan notifikasi agar peramban memberi tahu pesanan baru selama halaman admin terbuka, walau kamu sedang membuka tab lain.</p><button className="outline-link" type="button" onClick={()=>void Notification.requestPermission().then(setPermission)}>Nyalakan notifikasi</button></div>}
  {permission==='denied'&&<p>Notifikasi peramban diblokir. Izinkan lewat ikon di sebelah kiri alamat website.</p>}
  {state&&<p role="status">{!state.telegram?'Grup Telegram belum tersambung. Tanpa itu, pemberitahuan hanya terlihat saat halaman admin terbuka. Caranya ada di docs/NOTIFIKASI.md.':state.error?`Telegram gagal menerima pesan: ${state.error} Website mencobanya lagi sendiri.`:'Grup Telegram tim tersambung.'}</p>}
  {!state?<p role="status">Memuat pemberitahuan…</p>:!state.notices.length?<div className="empty-state"><h2>Belum ada pemberitahuan.</h2><p>Pesanan baru, bukti bayar, dan pengajuan pembatalan akan muncul di sini.</p></div>:
   <ul className="notice-list">{state.notices.map(notice=><li key={notice.id} data-new={notice.at>before}><a href={'#'+notice.code}><strong>{notice.code}</strong><span>{notice.text}</span><small>{formatTime(notice.at)}</small></a></li>)}</ul>}
 </div>
}
