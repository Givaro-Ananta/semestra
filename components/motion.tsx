import {useEffect,useLayoutEffect,useState} from 'react';

const store='semestra-motion',changed='semestra-motion-change';
export const fullMotion=()=>document.documentElement.dataset.motion!=='calm';
export function onMotionChange(run:()=>void){addEventListener(changed,run);return ()=>removeEventListener(changed,run)}

export function MotionToggle(){
 const [full,setFull]=useState(true);
 useEffect(()=>setFull(fullMotion()),[]);
 function toggle(){
  const next=!full;
  document.documentElement.dataset.motion=next?'full':'calm';
  try{localStorage.setItem(store,JSON.stringify(next?'full':'calm'))}catch{}
  dispatchEvent(new Event(changed));
  setFull(next);
 }
 return <button type="button" className="footer-button" onClick={toggle}>{full?'Kurangi animasi':'Aktifkan animasi penuh'}</button>
}

const revealed='.service-grid li,.work-card,.post-card,.role-card,.quote-study,.order-steps li,.price-list>*,.home>section:not(.hero)>*';

// Isi di bawah layar muncul berurutan saat digulir
export function useReveal(page:string){
 useLayoutEffect(()=>{
  if(!('IntersectionObserver' in window))return;
  const items=[...document.querySelectorAll<HTMLElement>(revealed)].filter(item=>item.getBoundingClientRect().top+scrollY>innerHeight*.9&&!item.matches('.home .service-grid'));
  const observer=new IntersectionObserver(entries=>{
   entries.filter(entry=>entry.isIntersecting||entry.boundingClientRect.bottom<0).forEach((entry,order)=>{
    const item=entry.target as HTMLElement;
    item.style.setProperty('--order',String(order));
    item.dataset.reveal='in';
    observer.unobserve(item);
   });
  },{rootMargin:'0px 0px -7% 0px'});
  items.forEach(item=>{item.dataset.reveal='wait';observer.observe(item)});
  // Yang belum sempat muncul ditampilkan lagi, agar tidak ada isi yang tertinggal
  return ()=>{observer.disconnect();items.forEach(item=>{if(item.dataset.reveal==='wait')delete item.dataset.reveal})};
 },[page]);
}

// Gambar kartu miring mengikuti kursor
export function useTilt(){
 useEffect(()=>{
  let scene:HTMLElement|null=null;
  const rest=()=>{scene?.style.removeProperty('--rx');scene?.style.removeProperty('--ry');scene=null};
  const move=(event:PointerEvent)=>{
   const card=event.pointerType==='mouse'&&fullMotion()&&event.target instanceof Element?event.target.closest('.service-grid a,.image-link'):null;
   const next=card?.querySelector<HTMLElement>('.scene')??null;
   if(next!==scene)rest();
   if(!card||!next)return;
   scene=next;
   const box=card.getBoundingClientRect();
   next.style.setProperty('--rx',((event.clientY-box.top)/box.height-.5)*-9+'deg');
   next.style.setProperty('--ry',((event.clientX-box.left)/box.width-.5)*11+'deg');
  };
  document.addEventListener('pointermove',move,{passive:true});
  document.documentElement.addEventListener('pointerleave',rest);
  return ()=>{document.removeEventListener('pointermove',move);document.documentElement.removeEventListener('pointerleave',rest)};
 },[]);
}
