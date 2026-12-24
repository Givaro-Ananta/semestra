'use client';
import Link from 'next/link';
import {createContext,useContext,useEffect,useRef,useState,ReactNode} from 'react';
import {allRoutes,Route,services,photo,Service} from '../lib/content';
type CartEntry={id:string;offer:string;qty:number};
type SiteState={cart:CartEntry[];add:(id:string,offer:string,qty:number)=>void;remove:(id:string,offer:string)=>void;clearLocal:()=>boolean;ready:boolean;dark:boolean;toggleTheme:()=>void};
const SiteContext=createContext<SiteState>({cart:[],add:()=>{},remove:()=>{},clearLocal:()=>false,ready:false,dark:false,toggleTheme:()=>{}});
export function useSite(){return useContext(SiteContext)}
export function safeRead<T>(key:string,defaultValue:T):T{try{const v=localStorage.getItem('semestra-'+key);return v?JSON.parse(v):defaultValue}catch{return defaultValue}}
export function safeWrite(key:string,value:unknown){try{if(value===undefined)localStorage.removeItem('semestra-'+key);else localStorage.setItem('semestra-'+key,JSON.stringify(value));return true}catch{return false}}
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
  setDark(safeRead('dark',false));
  setReady(true);
 },[]);
 useEffect(()=>{if(ready)safeWrite('cart',cart.length?cart:undefined)},[cart,ready]);
 function add(id:string,offer:string,qty:number){setCart(list=>{const existing=list.find(e=>e.id===id&&e.offer===offer);return existing?list.map(e=>e===existing?{...e,qty}:e):[...list,{id,offer,qty}]})}
 function toggleTheme(){setDark(!dark);safeWrite('dark',!dark)}
 function clearLocal(){
  try{
   for(const key of Object.keys(localStorage))if(key.startsWith('semestra-'))localStorage.removeItem(key);
  }catch{return false}
  setCart([]);
  setDark(false);
  return true;
 }
 return <SiteContext.Provider value={{cart,add,remove:(id,offer)=>setCart(list=>list.filter(e=>e.id!==id||e.offer!==offer)),clearLocal,ready,dark,toggleTheme}}>{children}</SiteContext.Provider>
}
export function Image({name,alt,className='',priority=false}:{name:string;alt:string;className?:string;priority?:boolean}){return <img className={className} src={photo(name)} alt={alt} width={1536} height={1024} loading={priority?'eager':'lazy'} fetchPriority={priority?'high':'auto'}/>}
const primary=[['Layanan','/services'],['Harga','/packages'],['Cara order','/cara-order'],['Tentang','/about'],['Kontak','/contact']];
const anchorNav=[['Layanan','#services'],['Tentang','#studio'],['Contoh','#work'],['Panduan','#journal'],['Kontak','#contact']];
export function Shell({route,children}:{route:Route;children:ReactNode}){
 const [mobile,setMobile]=useState(false),[query,setQuery]=useState(''),[searchOpen,setSearchOpen]=useState(false);
 const searchRef=useRef<HTMLDialogElement>(null),searchTrigger=useRef<HTMLButtonElement>(null),menuTrigger=useRef<HTMLButtonElement>(null);
 const {cart,dark,toggleTheme}=useSite();const count=cart.length;const one=route.variant?.startsWith('one:')??false;
 useEffect(()=>{setMobile(false);setQuery('');setSearchOpen(false);searchRef.current?.close()},[route.path]);
 useEffect(()=>{if(searchOpen){searchRef.current?.showModal()}else searchRef.current?.close()},[searchOpen]);
 const searchPages=allRoutes.filter(x=>!x.path.startsWith('/index')&&!x.variant?.includes('carousel')&&!x.path.startsWith('/service-d-'));
 const results=searchPages.filter(x=>x.title.toLowerCase().includes(query.toLowerCase())||x.path.includes(query.toLowerCase())).slice(0,query?15:7);
 function openSearch(button:HTMLButtonElement){searchTrigger.current=button;setSearchOpen(true)}
 return <div className={'site '+(dark?'theme-dark ':'')+(route.variant==='boxed'?'boxed ':'')}>
 <a className="skip" href="#content">Lewati ke isi</a>
 <header id="top" className="topbar" onKeyDown={e=>{if(e.key==='Escape'&&mobile){setMobile(false);menuTrigger.current?.focus()}}}>
  <Link href="/" className="brand" aria-label="Beranda Semestra Studio">semestra<span>.</span></Link>
  <button ref={menuTrigger} className="mobile-toggle" onClick={()=>setMobile(!mobile)} aria-expanded={mobile} aria-controls="site-nav">{mobile?'Tutup':'Menu'} <span aria-hidden="true">{mobile?'×':'≡'}</span></button>
  <nav className={'topnav '+(mobile?'mobile-open':'')} id="site-nav" aria-label="Navigasi utama">
    {one?anchorNav.map(([name,href])=><a key={href} href={href} onClick={()=>setMobile(false)}>{name}</a>):primary.map(([name,href])=><Link key={href} href={href} aria-current={route.path===href?'page':undefined} onClick={()=>setMobile(false)}>{name}</Link>)}
    <div className="mobile-utilities">
      <button className="utility" onClick={e=>openSearch(e.currentTarget)}>Cari halaman</button>
      <button className="utility" onClick={toggleTheme}>{dark?'Tema terang':'Tema gelap'}</button>
    </div>
  </nav>
  <div className="nav-actions"><button onClick={e=>openSearch(e.currentTarget)} className="utility" aria-label="Cari halaman">Cari</button><button className="utility" onClick={toggleTheme} aria-label={dark?'Gunakan tema terang':'Gunakan tema gelap'}>{dark?'Terang':'Gelap'}</button><Link className="bag" href="/cart" aria-label={'Rencana pesanan, '+count+' jasa'}>Pesanan <span className={count>0?'has-items':undefined} aria-hidden="true">{count}</span></Link></div>
 </header>
 <div id="content" tabIndex={-1}>{children}</div>
 <footer className="site-footer"><div className="footer-top"><div><h2>Siapkan pesananmu</h2><Link href="/contact" className="solid-link">Isi draft pesanan</Link></div><div className="footer-links"><Link href="/about">Tentang studio</Link><Link href="/services">Layanan</Link><Link href="/packages">Daftar harga</Link><Link href="/cara-order">Cara order</Link><Link href="/blog-grid">Panduan pelanggan</Link><Link href="/faq">FAQ</Link><Link href="/ketentuan">Ketentuan</Link><Link href="/privacy">Privasi</Link></div></div><div className="footer-bottom"><Link className="brand" href="/">semestra<span>.</span></Link><p>Jasa digital untuk mahasiswa dan UMKM. Jam layanan setiap hari, 09.00–21.00 WIB.</p><a href="#top">Kembali ke atas</a></div></footer>
 <dialog ref={searchRef} className="search-dialog" onClose={()=>{setSearchOpen(false);searchTrigger.current?.focus()}} aria-labelledby="search-title">
  <div className="dialog-header"><h2 id="search-title">Cari halaman</h2><button aria-label="Tutup pencarian" onClick={()=>setSearchOpen(false)}>×</button></div>
  <label className="field">Pencarian<input autoFocus value={query} onChange={e=>setQuery(e.target.value)} placeholder="Misalnya website atau analisis data"/></label>
  <div className="search-results" aria-live="polite">{results.length?results.map(r=><Link key={r.path} href={r.path} onClick={()=>setSearchOpen(false)}><span>{r.title}</span><small>{r.group}</small></Link>):<p>Tidak ada halaman yang cocok.</p>}</div>
 </dialog>
 </div>
}
export function PageHead({title,description,tag='Semestra Studio'}:{title:string;description?:string;tag?:string}){return <div className="page-head"><div className="crumb"><Link href="/">Beranda</Link><span>/</span><span>{tag}</span></div><h1>{title}<span>.</span></h1>{description&&<p>{description}</p>}</div>}
export function SectionHead({title,description,tag}:{title:string;description?:string;tag?:string}){return <div className="section-heading"><div>{tag&&<p className="eyebrow">{tag}</p>}<h2>{title}</h2></div>{description&&<p>{description}</p>}</div>}
export function Carousel<T>({items,render,label}:{items:T[];render:(item:T,i:number)=>ReactNode;label:string}){
 const [index,setIndex]=useState(0);
 useEffect(()=>{setIndex(0)},[items.length]);if(!items.length)return <p className="empty-state">Tidak ada hasil.</p>;const active=Math.min(index,items.length-1);
 const canNavigate=items.length>1;
 return <div className="carousel" aria-roledescription={canNavigate?'carousel':undefined} aria-label={canNavigate?label:undefined} onKeyDown={e=>{if(!canNavigate)return;if(e.key==='ArrowLeft')setIndex((active+items.length-1)%items.length);if(e.key==='ArrowRight')setIndex((active+1)%items.length)}}>
 <div className="carousel-stage" aria-live="polite" key={active}>{render(items[active],active)}</div>{canNavigate&&<div className="carousel-controls"><button onClick={()=>setIndex((active+items.length-1)%items.length)} aria-label={'Sebelumnya '+label}>Sebelumnya</button><div className="carousel-dots">{items.map((_,i)=><button key={i} aria-label={'Tampilkan '+label+' '+(i+1)} aria-pressed={active===i} onClick={()=>setIndex(i)}>{i+1}</button>)}</div><button onClick={()=>setIndex((active+1)%items.length)} aria-label={'Berikutnya '+label}>Berikutnya</button></div>}</div>
}
export function Accordion({items}:{items:[string,string][]}){const [active,setActive]=useState(0);return <div className="accordion">{items.map(([q,a],i)=><section key={q}><h3><button onClick={()=>setActive(active===i?-1:i)} aria-expanded={active===i} aria-controls={'answer-'+i}>{q}<span aria-hidden="true">{active===i?'−':'+'}</span></button></h3><p id={'answer-'+i} hidden={active!==i}>{a}</p></section>)}</div>}
export function PriceTable({service}:{service:Service}){return <div className="price-table-wrap"><table className="price-table"><thead><tr><th scope="col">Sub-jasa</th><th scope="col">Harga</th><th scope="col">Durasi</th></tr></thead><tbody>{service.rows.map(row=><tr key={row.name}><th scope="row">{row.name}</th><td>{row.price}</td><td>{row.time}{row.note&&<small>{row.note}</small>}</td></tr>)}</tbody></table></div>}
export function OrderPicker({service}:{service:Service}){
 const {add,cart,ready}=useSite();const [offer,setOffer]=useState(service.rows[0].name),[qty,setQty]=useState(1),[status,setStatus]=useState('');
 const row=service.rows.find(r=>r.name===offer)!;const multiple=row.price.includes('/slide')||row.price.includes('/halaman');
 const selected=cart.some(e=>e.id===service.id&&e.offer===offer);
 return <div className="order-picker"><h3>Rencanakan pesanan</h3><label className="field">Pilih sub-jasa<select value={offer} onChange={e=>{setOffer(e.target.value);setQty(1);setStatus('')}}>{service.rows.map(r=><option key={r.name}>{r.name}</option>)}</select></label>{multiple&&<label className="field">Jumlah {row.price.includes('/slide')?'slide':'halaman'}<input type="number" min="1" max="9999" value={qty} onChange={e=>setQty(Math.max(1,Math.min(9999,Math.floor(Number(e.target.value))||1)))}/></label>}<div className="picker-price"><strong>{row.price}</strong><p>{row.time}{row.note?' · '+row.note:''}</p></div><button className="solid-link" type="button" disabled={!ready} onClick={()=>{add(service.id,offer,multiple?qty:1);setStatus('Jasa disimpan dalam rencana pesanan di browser ini.')}}>{selected?'Perbarui rencana':'Tambah ke rencana'}</button>{selected&&<Link className="outline-link" href="/cart">Lihat rencana pesanan</Link>}<p role="status">{status}</p></div>
}
