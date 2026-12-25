import {readBytes,reply,RequestError,route} from '../../../../lib/guard';
import {fingerprint,maxUpload,readFile,restore,restoreFile,summary,takeSnapshot} from '../../../../lib/backup';
import {verifySetup} from '../../../../lib/setup';

// Dipakai scripts/cadangan.mjs. Tanda tangan diperiksa sebelum isi kiriman dibaca
export const POST=route(async request=>{
  const text=request.headers.get('x-setup-command')??'',hash=request.headers.get('x-setup-hash')??'';
  verifySetup(request,`cadangan.${text}.${hash}`);
  const bytes=await readBytes(request,maxUpload);
  if(fingerprint(bytes)!==hash)throw new RequestError('Kiriman rusak di jalan. Coba lagi.',400);
  const {command,id}=JSON.parse(text) as {command:string;id?:string};
  if(command==='isi')return reply(summary());
  if(command==='salin')return takeSnapshot();
  if(command==='file')return readFile(id);
  if(command==='pulihkan')return reply(restore(bytes));
  if(command==='pulihkan-file')return reply(restoreFile(id,bytes));
  throw new RequestError('Perintah tidak dikenali.',400);
});
