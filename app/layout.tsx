import type { Metadata } from 'next';
import '@fontsource-variable/manrope';
import './globals.css';
import {Provider} from '../components/shared';
import {headScript} from '../lib/head-script';
export const metadata: Metadata = {
  title: 'Semestra Studio | Jasa digital untuk Mahasiswa dan UMKM',
  description: 'Jasa desain, dokumen, website, analisis data, dashboard, dan machine learning untuk Mahasiswa dan UMKM.',
};
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) {
  return <html lang="id" suppressHydrationWarning><head><meta name="darkreader-lock" content="true"/><script dangerouslySetInnerHTML={{__html:headScript}}/></head><body><Provider>{children}</Provider></body></html>;
}
