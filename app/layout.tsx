import type { Metadata } from 'next';
import '@fontsource-variable/manrope';
import './globals.css';
import {Provider} from '../components/shared';
export const metadata: Metadata = {
  title: 'Semestra Studio | Jasa digital untuk mahasiswa dan UMKM',
  description: 'Jasa joki tugas kuliah, desain, website usaha, analisis data, dashboard, dan machine learning untuk mahasiswa dan UMKM.',
};
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) {
  return <html lang="id"><body><Provider>{children}</Provider></body></html>;
}
