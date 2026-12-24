// Menyambungkan grup Telegram tim, lihat docs/NOTIFIKASI.md
import {existsSync} from 'node:fs';

for(const file of ['.env.local','.env'])if(existsSync(file))process.loadEnvFile(file);
const token=process.env.TELEGRAM_BOT_TOKEN?.trim()??'',chat=process.env.TELEGRAM_CHAT_ID?.trim()??'';

async function call(method,body={}){
  let reply;
  try{
    const response=await fetch(`https://api.telegram.org/bot${token}/${method}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20_000)});
    reply=await response.json();
  }catch{throw new Error('Telegram belum bisa dihubungi. Periksa koneksi internet.')}
  if(!reply.ok)throw new Error(reply.error_code===401?'Token bot ditolak Telegram. Salin ulang dari BotFather.':'Telegram menolak: '+reply.description);
  return reply.result;
}

try{
  if(!/^\d{5,}:[\w-]{30,}$/.test(token))throw new Error('Isi TELEGRAM_BOT_TOKEN di .env.local dengan token dari BotFather.');
  const bot=await call('getMe');
  if(chat){
    await call('sendMessage',{chat_id:chat,text:'Notifikasi Semestra Studio aktif. Pesanan baru akan muncul di grup ini.'});
    console.log('Pesan uji terkirim. Periksa grup Telegram tim.');
  }else{
    const groups=new Map();
    for(const update of await call('getUpdates')){
      const found=(update.my_chat_member??update.message)?.chat;
      if(found&&found.type!=='private')groups.set(update.message?.migrate_to_chat_id??found.id,found.title);
    }
    if(!groups.size)throw new Error(`Grup belum ditemukan. Masukkan @${bot.username} ke grup tim, kirim /mulai@${bot.username} di grup itu, lalu jalankan lagi.`);
    console.log('Salin baris grup yang benar ke .env.local, lalu jalankan perintah ini sekali lagi:');
    for(const [id,title] of groups)console.log(`TELEGRAM_CHAT_ID=${id}   (${title})`);
  }
}catch(error){
  console.error(error.message);
  process.exitCode=1;
}
