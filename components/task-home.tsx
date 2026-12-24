import Link from 'next/link';
import {adminWhatsAppUrl,services} from '../lib/content';

const taskDescriptions: Record<string, string> = {
  laporan: 'Pengetikan dan tata letak dokumen kampus atau usaha.',
  desain: 'Slide presentasi, poster, dan infografis dari materimu.',
  'analisis-data': 'Olah data survei, uji statistik, dan interpretasi hasil.',
  website: 'Website profil usaha, proyek web, dan debugging.',
  dashboard: 'Ringkasan data untuk laporan, survei, atau operasional.',
  'machine-learning': 'Model untuk proyek, chatbot, dan perbaikan kode.',
};

const taskServices = [services[1], services[0], services[3], services[2], services[4], services[5]];

export function TaskHome() {
  return (
    <main className="task-home">
      <section className="task-hero">
        <div className="task-hero-copy">
          <h1>Jasa digital untuk <span>mahasiswa dan UMKM</span></h1>
          <p className="task-intro">Joki tugas kuliah, website usaha, hingga olah data. Cek harga awal dan perkiraan durasi tiap layanan.</p>
          <div className="task-hero-actions">
            <a className="solid-link" href="#services">Pilih layanan</a>
            <Link className="text-link" href="/cara-order">Lihat cara order</Link>
          </div>
        </div>

        <section className="task-consult" aria-labelledby="task-consult-title">
          <div>
            <h2 id="task-consult-title">Butuh penawaran khusus?</h2>
            <p>Kalau pilihan di katalog belum pas, ceritakan kebutuhan dan tenggatmu ke admin untuk membahas biaya dan waktu pengerjaan.</p>
          </div>
          <div className="task-consult-actions">
            <a className="solid-link" href={adminWhatsAppUrl}>Chat admin WhatsApp</a>
            <Link className="text-link" href="/contact">Buat draft pesanan</Link>
          </div>
        </section>
      </section>

      <section className="task-catalog" id="services" aria-labelledby="task-catalog-title">
        <div className="task-section-heading">
          <div>
            <h2 id="task-catalog-title">Pilih layananmu</h2>
            <p>Cek harga awal, durasi, dan bahan yang perlu kamu siapkan.</p>
          </div>
          <Link className="text-link" href="/packages">Daftar harga lengkap</Link>
        </div>
        <ul className="task-catalog-list">
          {taskServices.map(service => (
            <li key={service.id}>
              <Link className="task-service" href={'/layanan/'+service.id}>
                <h3>{service.title}</h3>
                <p>{taskDescriptions[service.id]}</p>
                <span className="task-service-price">{service.from}</span>
                <span className="task-service-arrow" aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="task-next" aria-labelledby="task-next-title">
        <h2 id="task-next-title">Apa yang perlu disiapkan?</h2>
        <div>
          <p>Siapkan instruksi tugas atau kebutuhan usaha, bahan yang sudah kamu punya, dan format hasil yang diminta. Cantumkan tenggat supaya ruang lingkup dan biaya bisa dibahas sebelum pengerjaan.</p>
          <Link className="outline-link" href="/cara-order">Baca panduan pemesanan</Link>
        </div>
      </section>
    </main>
  );
}
