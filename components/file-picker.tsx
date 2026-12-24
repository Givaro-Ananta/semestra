'use client';
import {useEffect,useRef,useState} from 'react';
import {formatSize} from '../lib/order-view';

export const maxFileSize=10_000_000;
const imageName=/\.(png|jpe?g|webp)$/i;

// data: dipakai karena CSP situs tidak mengizinkan gambar blob:
function Preview({file}:{file:File}){
 const [source,setSource]=useState(''),image=imageName.test(file.name);
 useEffect(()=>{
  if(!image)return;
  const reader=new FileReader();
  reader.onload=()=>setSource(String(reader.result));
  reader.readAsDataURL(file);
  return ()=>{reader.onload=null;reader.abort()};
 },[file,image]);
 return source?<img src={source} alt={'Pratinjau '+file.name}/>:<span className="picker-type" aria-hidden="true">{file.name.split('.').pop()!.slice(0,4).toUpperCase()}</span>;
}

// File hanya dipilih di sini. Pengirimannya menunggu tombol Kirim di formulir
export function FilePicker({name,label,hint,accept,files,change,max=1,disabled}:{name:string;label:string;hint:string;accept:string;files:File[];change:(files:File[])=>void;max?:number;disabled:boolean}){
 const input=useRef<HTMLInputElement>(null),replacing=useRef<File|null>(null),[error,setError]=useState('');
 function pick(picked:File[]){
  const old=replacing.current,kept=files.filter(file=>file!==old),allowed=accept.split(',');
  replacing.current=null;
  if(input.current)input.current.value='';
  const wrong=picked.find(file=>!allowed.includes('.'+file.name.split('.').pop()!.toLowerCase())),large=picked.find(file=>file.size>maxFileSize),empty=picked.find(file=>!file.size);
  const fresh=picked.filter(file=>!wrong&&!large&&!empty&&!kept.some(entry=>entry.name===file.name&&entry.size===file.size&&entry.lastModified===file.lastModified));
  setError(wrong?`${wrong.name} tidak bisa dipakai. Pilih jenis file yang tertulis di bawah.`:large?`${large.name} lebih dari 10 MB.`:empty?`${empty.name} kosong.`:kept.length+fresh.length>max?`Maksimal ${max} file.`:'');
  if(!fresh.length||kept.length+fresh.length>max)return;
  change(old&&files.includes(old)?files.flatMap(file=>file===old?fresh:[file]):[...kept,...fresh]);
 }
 function open(file:File|null){replacing.current=file;input.current?.click()}
 return <div className="picker" data-single={max===1||undefined}>
  <span className="picker-label" id={name+'-label'}>{label}</span>
  {files.length>0&&<ul>{files.map(file=><li key={file.name+file.size+file.lastModified}>
   <Preview file={file}/>
   <div><strong>{file.name}</strong><span className="small-text">{formatSize(file.size)}, belum dikirim</span>
    <span className="picker-actions"><button className="text-button" type="button" disabled={disabled} aria-label={'Ganti '+file.name} onClick={()=>open(file)}>Ganti</button><button className="text-button" type="button" disabled={disabled} aria-label={'Hapus '+file.name} onClick={()=>{setError('');change(files.filter(entry=>entry!==file))}}>Hapus</button></span></div>
  </li>)}</ul>}
  <input ref={input} className="visually-hidden" name={name} type="file" tabIndex={-1} aria-labelledby={name+'-label'} multiple={max>1} accept={accept} disabled={disabled} onChange={event=>pick([...event.target.files??[]])}/>
  {files.length<max&&<button className="outline-link" type="button" disabled={disabled} onClick={()=>open(null)}>{files.length?'Tambah file':'Pilih file'}</button>}
  {error&&<p role="alert">{error}</p>}
  <p className="small-text">{hint}</p>
 </div>
}
