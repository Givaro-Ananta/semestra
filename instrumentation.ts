// Menghapus data pelanggan 30 hari setelah pesanan selesai, saat server mulai lalu tiap 6 jam
export async function register(){
  if(process.env.NEXT_RUNTIME!=='nodejs'||process.env.NEXT_PHASE==='phase-production-build')return;
  const {purgeExpired}=await import('./lib/orders');
  const clean=()=>{
    try{purgeExpired()}catch(error){console.error('Pembersihan data gagal:',error)}
  };
  clean();
  setInterval(clean,6*3_600_000).unref();
  const {startSync}=await import('./lib/google');
  startSync();
  const {startNotices}=await import('./lib/notices');
  startNotices();
  const {startPayments}=await import('./lib/midtrans');
  startPayments();
}
