import Link from 'next/link';
export default function NotFound(){return <main className="page-wrap empty"><p>404</p><h1>Halaman tidak ditemukan.</h1><p>Kembali ke beranda atau jelajahi daftar halaman.</p><Link href="/" className="solid-link">Kembali ke beranda</Link><Link href="/sitemap/" className="text-link">Daftar halaman</Link></main>}
