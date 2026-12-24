import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
const root=resolve('out');
if (!existsSync(root)) throw new Error('Run npm run build first.');
const args=process.argv.slice(2), option=(key,fallback)=>{const i=args.indexOf(key);return i>=0?args[i+1]:fallback};
const port=Number(option('--port',process.env.PORT||'3000')),host=option('--host',option('--hostname','127.0.0.1'));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.txt':'text/plain; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.mp4':'video/mp4','.ico':'image/x-icon'};
createServer((req,res)=>{
 try {
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  let file=resolve(root,'.'+path),status=200;
  if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return}
  if(existsSync(file)&&statSync(file).isDirectory())file=resolve(file,'index.html');
  if(!existsSync(file)||!statSync(file).isFile()){file=resolve(root,'404.html');status=404}
  const size=statSync(file).size, headers={'Content-Type':mime[extname(file)]||'application/octet-stream','Accept-Ranges':'bytes'};
  const range=req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
  if(range&&status===200){const start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2])),end=range[1]&&range[2]?Math.min(size-1,Number(range[2])):size-1;if(start>end||start>=size){res.writeHead(416,{'Content-Range':'bytes */'+size}).end();return}res.writeHead(206,{...headers,'Content-Range':`bytes ${start}-${end}/${size}`,'Content-Length':end-start+1});if(req.method==='HEAD')res.end();else createReadStream(file,{start,end}).pipe(res);return}
  res.writeHead(status,{...headers,'Content-Length':size});if(req.method==='HEAD')res.end();else createReadStream(file).pipe(res);
 }catch{res.writeHead(400).end('Bad request')}
}).listen(port,host,()=>console.log(`Semestra Studio: http://${host}:${port}`));
