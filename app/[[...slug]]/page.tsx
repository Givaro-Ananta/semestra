import {allRoutes,services} from '../../lib/content';
import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
import { SitePage } from '../../components/site-page';
type Params = Promise<{slug?:string[]}>;
export const dynamicParams=false;
export function generateStaticParams(){return allRoutes.map(route=>({slug:route.path==='/'?[]:route.path.slice(1).split('/')}))}
export async function generateMetadata({params}:{params:Params}):Promise<Metadata>{
 const p=await params; const path='/'+(p.slug??[]).join('/'); const route=allRoutes.find(r=>r.path===path);
 if(path==='/')return {};
 return {title:route?route.title+' | Semestra Studio':'Semestra Studio',description:services.find(service=>route?.kind==='service'&&service.id===route.id)?.detail??'Jasa desain, laporan, website, dan olah data untuk Mahasiswa dan UMKM. Lihat harga awal dan durasi pengerjaan setiap layanan.'};
}
export default async function Page({params}:{params:Params}) {
 const p=await params; const route=allRoutes.find(r=>r.path==='/'+(p.slug??[]).join('/')); if(!route)notFound();
 return <SitePage route={route}/>;
}
