import {Fragment,type CSSProperties} from 'react';
import Link from 'next/link';
import {adminWhatsAppUrl} from '../lib/content';
import {BeforeAfter} from './before-after';
import {ServiceGrid} from './service-grid';
import {HeroScene} from './hero-scene';

const title='Jasa digital untuk Mahasiswa dan UMKM';

export function TaskHome(){
 return <main className="home">
  <section className="hero">
   <h1>{title.split(' ').map((word,i)=><Fragment key={word}>{i>0&&' '}<span className="word" style={{'--order':i} as CSSProperties}>{word}</span></Fragment>)}</h1>
   <p>Desain, dokumen, website, hingga olah data dari bahan yang kamu siapkan. Cek harga awal dan perkiraan durasi tiap layanan.</p>
   <div className="actions">
    <a className="solid-link" href="#services">Pilih layanan</a>
    <Link className="text-link" href="/cara-order">Lihat cara order</Link>
   </div>
   <HeroScene/>
  </section>

  <section id="services" aria-labelledby="services-title">
   <div className="section-heading">
    <h2 id="services-title">Layanan kami</h2>
    <Link className="text-link" href="/packages">Daftar harga lengkap</Link>
   </div>
   <ServiceGrid level="h3"/>
  </section>

  <section aria-labelledby="compare-title">
   <h2 id="compare-title">Isi tetap milikmu, tampilannya kami rapikan</h2>
   <p>Contoh naskah yang sama sebelum dan sesudah diformat. Geser garis untuk membandingkan hasilnya. Isi naskah tidak diubah.</p>
   <BeforeAfter/>
   <Link className="text-link" href="/layanan/laporan">Lihat harga format laporan</Link>
  </section>

  <section aria-labelledby="prepare-title">
   <h2 id="prepare-title">Konsultasikan kebutuhanmu</h2>
   <p>Sampaikan jenis layanan, tenggat, dan bahan yang sudah tersedia. Admin akan mengirimkan rincian harga dan jadwal pengerjaan untuk kamu setujui sebelum pembayaran DP.</p>
   <div className="actions">
    <a className="solid-link" href={adminWhatsAppUrl}>Chat admin WhatsApp</a>
    <Link className="outline-link" href="/contact">Buat draft pesanan</Link>
   </div>
  </section>
 </main>
}
