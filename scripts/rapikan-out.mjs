// Build Next.js di Windows menaruh potongan halaman di subfolder (__next.a/b.txt), padahal browser memintanya sebagai __next.a.b.txt
import {readdirSync,renameSync,rmSync,statSync} from 'node:fs';
import {dirname,join,relative,sep} from 'node:path';

for(const entry of readdirSync('out',{recursive:true}).map(String).filter(path=>/(^|[\\/])__next\.[^\\/]*$/.test(path))){
  const folder=join('out',entry);
  if(!statSync(folder).isDirectory())continue;
  for(const part of readdirSync(folder,{recursive:true}).map(String)){
    const file=join(folder,part);
    if(statSync(file).isFile())renameSync(file,join(dirname(folder),relative(dirname(folder),file).split(sep).join('.')));
  }
  rmSync(folder,{recursive:true});
}
