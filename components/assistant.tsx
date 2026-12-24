'use client';
import Link from 'next/link';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {assist,opening,type Reply} from '../lib/assistant';

type Entry={from:'you'|'bot';reply:Reply};
// Disimpan di memori halaman saja, hilang saat situs ditutup atau dimuat ulang
let saved:{open:boolean;log:Entry[]}={open:false,log:[{from:'bot',reply:opening}]};

export function Assistant(){
 const [open,setOpen]=useState(saved.open),[log,setLog]=useState(saved.log);
 const list=useRef<HTMLDivElement>(null),input=useRef<HTMLInputElement>(null),trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{saved={open,log}},[open,log]);
 // Jawaban panjang dibaca dari pertanyaannya, tidak dari baris terakhir
 useEffect(()=>{const asked=list.current?.querySelectorAll<HTMLElement>('[data-from=you]');list.current?.scrollTo({top:asked?.length?asked[asked.length-1].offsetTop-14:0})},[open,log]);
 function show(next:boolean){
  setOpen(next);
  // Di HP, papan ketik tidak langsung menutupi percakapan
  if(next&&matchMedia('(hover:hover)').matches)requestAnimationFrame(()=>input.current?.focus());
  if(!next)trigger.current?.focus();
 }
 const ask=(question:string)=>setLog(entries=>[...entries,{from:'you' as const,reply:{text:question}},{from:'bot' as const,reply:assist(question)}].slice(-40));
 function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const question=input.current!.value.trim();
  if(!question)return;
  input.current!.value='';
  ask(question);
 }
 const last=log.at(-1)!;
 return <div className="assistant no-print" onKeyDown={event=>{if(event.key==='Escape'&&open)show(false)}}>
  {open&&<section className="assistant-panel" id="assistant-panel" role="dialog" aria-labelledby="assistant-title">
   <header><div><h2 id="assistant-title">Asisten Semestra Studio</h2><p>Jawaban otomatis, percakapan tidak disimpan.</p></div><button type="button" aria-label="Tutup asisten" onClick={()=>show(false)}>×</button></header>
   <div className="assistant-log" ref={list} role="log" aria-live="polite" tabIndex={0} aria-label="Percakapan">
    {log.map(({from,reply},index)=><div className="bubble" data-from={from} key={index}><p>{reply.text}</p>{reply.links&&<div className="bubble-links">{reply.links.map(([label,href])=>href.startsWith('/')?<Link key={href} href={href}>{label}</Link>:<a key={href} href={href} target="_blank" rel="noreferrer">{label}</a>)}</div>}</div>)}
    {last.reply.chips&&<div className="chips">{last.reply.chips.map(chip=><button type="button" key={chip} onClick={()=>ask(chip)}>{chip}</button>)}</div>}
   </div>
   <form onSubmit={submit}><input ref={input} aria-label="Pertanyaan" placeholder="Tulis pertanyaan" maxLength={300} autoComplete="off"/><button className="solid-link">Kirim</button></form>
  </section>}
  <button ref={trigger} type="button" className="assistant-button" aria-expanded={open} aria-controls="assistant-panel" onClick={()=>show(!open)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h12.5A3.5 3.5 0 0 1 20 9v9.5l-3.6-3H7.5A3.5 3.5 0 0 1 4 12Z"/><path d="M8 9.3h8M8 12.2h5"/></svg><span>{open?'Tutup':'Tanya'}</span></button>
 </div>
}
