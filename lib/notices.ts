import {all,isSandbox,one,run} from './store';
import type {NoticeState,NoticeView} from './order-view';

// Pemberitahuan untuk tim: tampil di halaman admin dan dikirim ke grup Telegram.
// Isinya nomor pesanan dan jasa saja, tanpa nama atau kontak pelanggan.
type Row={id:number;orderId:string;text:string;tries:number};
type Reply={ok?:boolean;description?:string;parameters?:{retry_after?:number;migrate_to_chat_id?:number}};
const shared=globalThis as typeof globalThis&{semestraNotice?:boolean;semestraNoticeTimer?:NodeJS.Timeout};
const day=86_400_000;

export const notify=(orderId:string,text:string)=>run('INSERT INTO notices(orderId,at,text) VALUES(?,?,?)',orderId,Date.now(),text);
const setting=(name:string)=>one<{value:string}>('SELECT value FROM settings WHERE name=?',name)?.value??null;
const save=(name:string,value:string)=>run('INSERT INTO settings(name,value) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET value=excluded.value',name,value);

function telegram(){
  const token=process.env.TELEGRAM_BOT_TOKEN?.trim()??'',chat=process.env.TELEGRAM_CHAT_ID?.trim()??'';
  if(!/^\d{5,}:[\w-]{30,}$/.test(token)||!/^-?\d{5,20}$/.test(chat))return null;
  // Grup yang menjadi supergrup mendapat nomor baru dari Telegram
  const moved=setting('telegramChat')?.split('>');
  return {token,chat:moved?.[0]===chat?moved[1]:chat,first:chat};
}

function adminLink(orderId:string){
  const site=process.env.SITE_URL?.trim().replace(/\/+$/,'')??'';
  return /^https:\/\/[\w.-]+$/.test(site)?`\n${site}/admin/#${orderId}`:'';
}

export async function sendNotices(){
  const target=telegram();
  if(shared.semestraNotice||!target)return;
  shared.semestraNotice=true;
  try{
    // Yang lebih dari sehari tidak dikirim lagi supaya grup tidak kebanjiran saat baru disambungkan
    const waiting=all<Row>('SELECT id,orderId,text,tries FROM notices WHERE sentAt IS NULL AND at>? AND nextAt<=? ORDER BY id LIMIT 10',Date.now()-day,Date.now());
    for(const {id,orderId,text,tries} of waiting){
      let reply:Reply|null=null;
      try{
        const response=await fetch(`https://api.telegram.org/bot${target.token}/sendMessage`,{
          method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(15_000),
          body:JSON.stringify({chat_id:target.chat,text:`${isSandbox()?'[Uji coba] ':''}${orderId}\n${text}${adminLink(orderId)}`,link_preview_options:{is_disabled:true}}),
        });
        reply=await response.json() as Reply;
      }catch{/* dicatat di bawah, tanpa alamat yang memuat token */}
      if(reply?.ok){run('UPDATE notices SET sentAt=?,error=NULL WHERE id=?',Date.now(),id);continue}
      const moved=reply?.parameters?.migrate_to_chat_id,wait=moved?0:reply?.parameters?.retry_after?reply.parameters.retry_after*1000:Math.min(900_000,10_000*2**tries);
      if(moved)save('telegramChat',`${target.first}>${moved}`);
      run('UPDATE notices SET tries=tries+1,nextAt=?,error=? WHERE id=?',Date.now()+wait,(reply?.description??'Telegram belum bisa dihubungi.').slice(0,200),id);
      break;
    }
  }catch(error){console.error('Pemberitahuan gagal:',(error as Error).name)}
  finally{shared.semestraNotice=false}
}

export function startNotices(){
  clearInterval(shared.semestraNoticeTimer);
  shared.semestraNoticeTimer=setInterval(()=>void sendNotices(),4000);
  shared.semestraNoticeTimer.unref();
}

export const clearNotices=(now:number)=>run('DELETE FROM notices WHERE at<?',now-30*day);

export function noticeState():NoticeState{
  return {
    notices:all<NoticeView>('SELECT id,orderId AS code,at,text FROM notices ORDER BY id DESC LIMIT 40').map(notice=>({...notice})),
    telegram:telegram()!==null,
    error:one<{error:string|null}>('SELECT error FROM notices WHERE sentAt IS NULL AND error IS NOT NULL AND at>? ORDER BY id LIMIT 1',Date.now()-day)?.error??null,
  };
}
