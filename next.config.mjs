// Halaman dibangun menjadi berkas statis di out/. Alamat /api/ dijalankan worker/index.ts, header keamanan ada di public/_headers
export default {
  output: 'export',
  pageExtensions: ['tsx'],
  images: { unoptimized: true },
  trailingSlash: true,
  experimental: { useTypeScriptCli: false },
};
