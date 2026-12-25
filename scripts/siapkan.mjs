// Membuat berkas pengaturan sekali saja. Berkas yang sudah ada tidak diubah
import {randomBytes} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';

const example=readFileSync('.env.example','utf8');
for(const file of ['.env.produksi','.dev.vars']){
  if(existsSync(file)){console.log(`${file} sudah ada, tidak diubah.`);continue}
  writeFileSync(file,example.replace(/^ADMIN_SECRET=.*$/m,`ADMIN_SECRET=${randomBytes(32).toString('hex')}`),{mode:0o600});
  console.log(`${file} dibuat.`);
}
