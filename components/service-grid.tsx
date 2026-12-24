import Link from 'next/link';
import type {ReactNode} from 'react';
import {services,Service} from '../lib/content';
import {ServiceScene} from './service-scene';

const summaries:Record<string,string>={
 desain:'Poster, X-banner, infografis, dan PPT yang informatif dari materimu.',
 laporan:'Format rapi dan konsisten sesuai pedoman kampus.',
 website:'Website untuk usaha, organisasi, dan proyek, termasuk perbaikan bug.',
 'analisis-data':'Olah data survei dan uji statistik, lengkap dengan penjelasan hasil.',
 dashboard:'Data usaha atau survei diringkas dalam satu tampilan.',
 'machine-learning':'Model prediksi, chatbot, serta bot Telegram atau WhatsApp.',
};

const drawings:Record<string,ReactNode>={
 desain:<><rect x="4" y="3.5" width="16" height="17" rx="1.5"/><circle cx="9" cy="8.5" r="1.8"/><path d="m4.5 17 4.6-4.4 3 2.8 3.4-4.2 4.2 4.8"/></>,
 laporan:<><path d="M6 3.5h8.5L19 8v12.5H6z"/><path d="M14.3 3.7V8.2H19M9 12h7M9 15h7M9 18h4"/></>,
 website:<><rect x="3" y="4.5" width="18" height="15" rx="1.5"/><path d="M3 9h18M9.8 12l-2.3 2.3 2.3 2.3M14.2 12l2.3 2.3-2.3 2.3"/></>,
 'analisis-data':<><path d="M4 3.5v17h17"/><path d="M7.5 16.5 19 7"/><circle cx="8.5" cy="12" r="1"/><circle cx="12" cy="14.8" r="1"/><circle cx="13" cy="9" r="1"/><circle cx="17" cy="11.8" r="1"/></>,
 dashboard:<><path d="M3.5 17a8.5 8.5 0 1 1 17 0"/><path d="m12 17 4-5.5M3.5 20h17M12 8.5v1.6M6 11l1.2 1"/></>,
 'machine-learning':<><circle cx="5" cy="7" r="1.9"/><circle cx="5" cy="17" r="1.9"/><circle cx="12.5" cy="12" r="1.9"/><circle cx="19.2" cy="7" r="1.9"/><circle cx="19.2" cy="17" r="1.9"/><path d="m6.6 8.1 4.3 2.8M6.6 15.9l4.3-2.8M14.1 10.9l3.5-2.8M14.1 13.1l3.5 2.8"/></>,
};

export function ServiceIcon({id}:{id:string}){
 return <span className="service-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{drawings[id]}</svg></span>
}

export function ServiceGrid({items=services,level='h2'}:{items?:Service[];level?:'h2'|'h3'}){
 const Title=level;
 return <ul className="service-grid">{items.map(s=><li key={s.id}><Link href={'/layanan/'+s.id}>
  <ServiceScene id={s.id}/>
  <Title>{s.title}</Title>
  <p>{summaries[s.id]}</p>
  <strong>{s.from}</strong>
 </Link></li>)}</ul>
}

// Tab aktif digulir ke dalam layar di HP
function showCurrent(nav:HTMLElement|null){
 const tab=nav?.querySelector<HTMLElement>('[aria-current]');
 if(nav&&tab)nav.scrollLeft=tab.offsetLeft-nav.offsetLeft-(nav.clientWidth-tab.offsetWidth)/2;
}

export function ServiceTabs({current}:{current:string}){
 return <nav className="tabs" aria-label="Kategori layanan" ref={showCurrent}>{services.map(s=><Link key={s.id} href={'/layanan/'+s.id} aria-current={s.id===current?'page':undefined}>{s.title}</Link>)}</nav>
}
