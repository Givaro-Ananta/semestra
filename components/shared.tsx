'use client';
import Link from 'next/link';
import {createContext,useContext,useEffect,useLayoutEffect,useRef,useState,MouseEvent,ReactNode} from 'react';
import {flushSync} from 'react-dom';
import {allRoutes,Route,services,Service,instagramUrl} from '../lib/content';
import {Assistant} from './assistant';
import {Backdrop} from './backdrop';
import {Brand} from './logo';
import {fullMotion,MotionToggle,useReveal,useTilt} from './motion';
type CartEntry={id:string;offer:string;qty:number};
type SiteState={cart:CartEntry[];add:(id:string,offer:string,qty:number)=>void;remove:(id:string,offer:string)=>void;clearLocal:()=>boolean;ready:boolean;dark:boolean;toggleTheme:(event?:MouseEvent<HTMLElement>)=>void};
const SiteContext=createContext<SiteState>({cart:[],add:()=>{},remove:()=>{},clearLocal:()=>false,ready:false,dark:false,toggleTheme:()=>{}});
export function useSite(){return useContext(SiteContext)}
export function safeRead<T>(key:string,defaultValue:T):T{try{const v=localStorage.getItem('semestra-'+key);return v?JSON.parse(v):defaultValue}catch{return defaultValue}}
export function safeWrite(key:string,value:unknown){try{if(value===undefined)localStorage.removeItem('semestra-'+key);else localStorage.setItem('semestra-'+key,JSON.stringify(value));return true}catch{return false}}
type SavedOrder={code:string;key:string};
export const savedOrders=()=>{const list=safeRead<unknown>('orders',[]);return Array.isArray(list)?list.filter((entry):entry is SavedOrder=>/^[a-f0-9]{32}$/.test(entry?.key)&&typeof entry.code==='string'):[]};
export const rememberOrder=(order:SavedOrder)=>safeWrite('orders',[{code:order.code,key:order.key},...savedOrders().filter(entry=>entry.code!==order.code)].slice(0,10));
export const forgetOrder=(key:string)=>safeWrite('orders',savedOrders().filter(entry=>entry.key!==key));
export function download(name:string,content:string,type='text/plain'){const uri=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=uri;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(uri),1000)}
export function Provider({children}:{children:ReactNode}){
 const [cart,setCart]=useState<CartEntry[]>([]),[ready,setReady]=useState(false),[dark,setDark]=useState(false);
 useEffect(()=>{
  const raw=safeRead<unknown>('cart',[]);
  const saved=Array.isArray(raw)?raw.filter((entry):entry is CartEntry=>{
   if(!entry||typeof entry!=='object')return false;
   const {id,offer,qty}=entry;
   return Number.isInteger(qty)&&qty>0&&qty<=9999&&services.some(s=>s.id===id&&s.rows.some(r=>r.name===offer));
  }):[];
  setCart(saved);
  applyTheme(safeRead<unknown>('dark',false)===true);
  setReady(true);
 },[]);
 useEffect(()=>{if(ready)safeWrite('cart',cart.length?cart:undefined)},[cart,ready]);
 function add(id:string,offer:string,qty:number){setCart(list=>{const existing=list.find(e=>e.id===id&&e.offer===offer);return existing?list.map(e=>e===existing?{...e,qty}:e):[...list,{id,offer,qty}]})}
 function applyTheme(next:boolean){document.documentElement.classList.toggle('theme-dark',next);setDark(next)}
 // Tema baru melebar dari tombol yang ditekan
 function toggleTheme(event?:MouseEvent<HTMLElement>){
  const root=document.documentElement,next=!dark,change=()=>flushSync(()=>applyTheme(next));
  safeWrite('dark',next);
  root.classList.add('theme-switching');
  const done=()=>root.classList.remove('theme-switching','theme-wipe');
  if(document.startViewTransition){
   const box=fullMotion()?event?.currentTarget.getBoundingClientRect():undefined;
   if(box)root.classList.add('theme-wipe');
   const view=document.startViewTransition(change);
   if(box)view.ready.then(()=>{
    const x=box.left+box.width/2,y=box.top+box.height/2,reach=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
    root.animate({clipPath:[`circle(0 at ${x}px ${y}px)`,`circle(${reach}px at ${x}px ${y}px)`]},{duration:650,easing:'cubic-bezier(.22,1,.36,1)',pseudoElement:'::view-transition-new(root)'});
   }).catch(()=>{});
   view.finished.finally(done);
  }
  else{change();requestAnimationFrame(()=>requestAnimationFrame(done))}
 }
 function clearLocal(){
  try{
   for(const key of Object.keys(localStorage))if(key.startsWith('semestra-'))localStorage.removeItem(key);
  }catch{return false}
  setCart([]);
  applyTheme(false);
  return true;
 }
 return <SiteContext.Provider value={{cart,add,remove:(id,offer)=>setCart(list=>list.filter(e=>e.id!==id||e.offer!==offer)),clearLocal,ready,dark,toggleTheme}}>{children}</SiteContext.Provider>
}
const primary=[['Layanan','/services'],['Harga','/packages'],['Cara order','/cara-order'],['Cek pesanan','/pesanan'],['Tentang','/about'],['Kontak','/contact']];
// Posisi terakhir penanda menu, agar meluncur dari menu sebelumnya
let gliderSpot:{left:number;width:number}|null=null;
export function Shell({route,children}:{route:Route;children:ReactNode}){
 const [mobile,setMobile]=useState(false),[query,setQuery]=useState(''),[searchOpen,setSearchOpen]=useState(false);
 const searchRef=useRef<HTMLDialogElement>(null),searchTrigger=useRef<HTMLButtonElement>(null),menuTrigger=useRef<HTMLButtonElement>(null);
 const nav=useRef<HTMLElement>(null),glider=useRef<HTMLSpanElement>(null);
 const {cart,dark,toggleTheme}=useSite();const count=cart.length;
 useReveal(route.path);
 useTilt();
 function moveGlider(target?:Element|null){
  const mark=glider.current,link=target instanceof HTMLElement?target:nav.current?.querySelector<HTMLElement>('a[aria-current]');
  if(!mark)return;
  mark.style.opacity=link?.offsetWidth?'1':'0';
  if(!link?.offsetWidth)return;
  gliderSpot={left:link.offsetLeft,width:link.offsetWidth};
  mark.style.width=gliderSpot.width+'px';
  mark.style.translate=gliderSpot.left+'px';
 }
 useLayoutEffect(()=>{
  const mark=glider.current,settle=()=>moveGlider();
  if(mark&&gliderSpot){
   mark.style.transition='none';
   mark.style.width=gliderSpot.width+'px';
   mark.style.translate=gliderSpot.left+'px';
   void mark.offsetWidth;
   mark.style.transition='';
  }
  settle();
  document.fonts?.ready.then(settle);
  addEventListener('resize',settle);
  return ()=>removeEventListener('resize',settle);
 },[route.path]);
 useEffect(()=>{setMobile(false);setQuery('');setSearchOpen(false);searchRef.current?.close()},[route.path]);
 useEffect(()=>{if(searchOpen){searchRef.current?.showModal()}else searchRef.current?.close()},[searchOpen]);
 const results=allRoutes.filter(x=>x.title.toLowerCase().includes(query.toLowerCase())||x.path.includes(query.toLowerCase())).slice(0,query?15:7);
 function openSearch(button:HTMLButtonElement){searchTrigger.current=button;setSearchOpen(true)}
 return <div className="site">
 <Backdrop/>
 <a className="skip" href="#content">Lewati ke isi</a>
 <header id="top" className="topbar" onKeyDown={e=>{if(e.key==='Escape'&&mobile){setMobile(false);menuTrigger.current?.focus()}}}>
  <Link href="/" className="brand" aria-label="Beranda Semestra Studio"><Brand/></Link>
  <button ref={menuTrigger} className="mobile-toggle" onClick={()=>setMobile(!mobile)} aria-expanded={mobile} aria-controls="site-nav" aria-label={mobile?'Tutup menu':'Buka menu'}><span className="burger"/></button>
  <nav className={'topnav '+(mobile?'mobile-open':'')} id="site-nav" aria-label="Navigasi utama" ref={nav} onPointerOver={e=>moveGlider((e.target as Element).closest('a'))} onPointerLeave={()=>moveGlider()} onFocus={e=>moveGlider(e.target.closest('a'))} onBlur={()=>moveGlider()}>
    <span className="glider" ref={glider} aria-hidden="true"/>
    {primary.map(([name,href])=><Link key={href} href={href} aria-current={route.path===href?'page':href==='/services'&&route.kind==='service'?true:undefined} onClick={()=>setMobile(false)}>{name}</Link>)}
    <div className="mobile-utilities">
      <button className="utility" onClick={e=>openSearch(e.currentTarget)}>Cari halaman</button>
      <button className="utility" onClick={toggleTheme}>{dark?'Tema terang':'Tema gelap'}</button>
    </div>
  </nav>
  <div className="nav-actions"><button onClick={e=>openSearch(e.currentTarget)} className="icon-button" aria-label="Cari halaman" title="Cari halaman"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg></button><button className="icon-button" onClick={toggleTheme} aria-label={dark?'Gunakan tema terang':'Gunakan tema gelap'} title={dark?'Tema terang':'Tema gelap'}><svg viewBox="0 0 24 24" aria-hidden="true">{dark?<><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/></>:<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>}</svg></button><Link className="bag" href="/cart" aria-label={'Rencana pesanan, '+count+' jasa'}>Pesanan <span key={count} className={count>0?'has-items':undefined} aria-hidden="true">{count}</span></Link></div>
 </header>
 <div id="content" tabIndex={-1}>{children}</div>
 <footer className="site-footer"><Link className="brand" href="/" aria-label="Beranda Semestra Studio"><Brand/></Link><nav className="footer-links" aria-label="Navigasi bawah"><Link href="/about">Tentang studio</Link><Link href="/services">Layanan</Link><Link href="/packages">Daftar harga</Link><Link href="/cara-order">Cara order</Link><Link href="/pesanan">Cek pesanan</Link><Link href="/ulasan">Ulasan</Link><Link href="/blog-grid">Panduan pelanggan</Link><GuidebookLink className="">Guidebook PDF</GuidebookLink><Link href="/faq">FAQ</Link><Link href="/ketentuan">Ketentuan</Link><Link href="/privacy">Privasi</Link></nav><div className="footer-bottom"><p>Jam layanan setiap hari, 09.00-21.00 WIB.</p><div className="footer-actions"><a href={instagramUrl} target="_blank" rel="noopener noreferrer">Instagram</a><MotionToggle/><a href="#top">Kembali ke atas</a></div></div></footer>
 <dialog ref={searchRef} className="search-dialog" onClose={()=>{setSearchOpen(false);searchTrigger.current?.focus()}} aria-labelledby="search-title">
  <div className="dialog-header"><h2 id="search-title">Cari halaman</h2><button aria-label="Tutup pencarian" onClick={()=>setSearchOpen(false)}>×</button></div>
  <label className="field">Pencarian<input autoFocus value={query} onChange={e=>setQuery(e.target.value)} placeholder="Misalnya website atau analisis data"/></label>
  <div className="search-results" aria-live="polite">{results.length?results.map(r=><Link key={r.path} href={r.path} onClick={()=>setSearchOpen(false)}><span>{r.title}</span><small>{r.group}</small></Link>):<p>Tidak ada halaman yang cocok.</p>}</div>
 </dialog>
 <Assistant/>
 </div>
}
export function GuidebookLink({className,children}:{className:string;children:ReactNode}){return <a className={className} href="/guidebook-semestra-studio.pdf" download="Guidebook Semestra Studio.pdf">{children}</a>}
export function PageHead({title,description,parent}:{title:string;description?:string;parent?:[string,string]}){return <div className="page-head">{parent&&<Link className="back-link" href={parent[1]}>{parent[0]}</Link>}<h1>{title}</h1>{description&&<p>{description}</p>}</div>}
export function Accordion({items}:{items:[string,string][]}){
 const [active,setActive]=useState(0);
 return <div className="accordion">{items.map(([q,a],i)=>{const open=active===i;return <section key={q} data-open={open}>
  <h2><button onClick={()=>setActive(open?-1:i)} aria-expanded={open} aria-controls={'answer-'+i}>{q}<span className="toggle-mark" aria-hidden="true"/></button></h2>
  <div className="answer" id={'answer-'+i}><p>{a}</p></div>
 </section>})}</div>
}
export function PriceTable({service}:{service:Service}){return <div className="price-table-wrap"><table className="price-table"><thead><tr><th scope="col">Sub-jasa</th><th scope="col">Harga</th><th scope="col">Durasi</th></tr></thead><tbody>{service.rows.map(row=><tr key={row.name}><th scope="row">{row.name}</th><td>{row.price}</td><td>{row.time}{row.note&&<small>{row.note}</small>}</td></tr>)}</tbody></table></div>}
export function OrderPicker({service}:{service:Service}){
 const {add,cart,ready}=useSite();const [offer,setOffer]=useState(service.rows[0].name),[qty,setQty]=useState(1),[status,setStatus]=useState('');
 const row=service.rows.find(r=>r.name===offer)!;const multiple=row.price.includes('/slide')||row.price.includes('/halaman');
 const selected=cart.some(e=>e.id===service.id&&e.offer===offer);
 return <div className="order-picker"><h2>Rencanakan pesanan</h2><label className="field">Pilih sub-jasa<select value={offer} onChange={e=>{setOffer(e.target.value);setQty(1);setStatus('')}}>{service.rows.map(r=><option key={r.name}>{r.name}</option>)}</select></label>{multiple&&<label className="field">Jumlah {row.price.includes('/slide')?'slide':'halaman'}<input type="number" min="1" max="9999" value={qty} onChange={e=>setQty(Math.max(1,Math.min(9999,Math.floor(Number(e.target.value))||1)))}/></label>}<div className="picker-price"><strong>{row.price}</strong><p>{row.time}{row.note?' ('+row.note+')':''}</p></div><button className="solid-link" type="button" disabled={!ready} onClick={()=>{add(service.id,offer,multiple?qty:1);setStatus('Masuk ke rencana pesanan. Belum dikirim ke admin.')}}>{selected?'Perbarui rencana':'Tambah ke rencana'}</button>{selected&&<Link className="outline-link" href="/cart">Lihat rencana pesanan</Link>}<p role="status">{status}</p></div>
}
