// Build a single-file, file://-compatible edition using the site's React components.
// This intentionally excludes all Next.js and payment-server runtime code.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nativeRequire = createRequire(import.meta.url);
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const dataURL = (file, type) => 'data:'+type+';base64,'+fs.readFileSync(path.join(root,file)).toString('base64');
const assets = {};
const types = {'.webp':'image/webp','.png':'image/png','.mp4':'video/mp4'};
for (const dir of ['images','media']) {
  for (const name of fs.readdirSync(path.join(root,'public',dir))) {
    const type = types[path.extname(name)];
    if(type && !(dir==='images' && name.startsWith('semestra-'))) assets['/'+dir+'/'+name] = dataURL('public/'+dir+'/'+name,type);
  }
}

const fontDir = 'node_modules/@fontsource-variable/manrope';
const fonts = read(fontDir+'/index.css').replace(/url\(\.\/files\/([^\)]+)\)/g,(_,file)=>'url('+dataURL(fontDir+'/files/'+file,'font/woff2')+')');
const css = fonts+'\n'+read('app/globals.css')+'\nhtml{color-scheme:light} .offline-note{margin:0;padding:12px 20px;background:#a5d9d2;color:#07363e;font:600 14px Manrope Variable,Arial,sans-serif}';

const modules = new Map();
const libs = {
  react:'node_modules/react/cjs/react.production.js',
  'react/jsx-runtime':'node_modules/react/cjs/react-jsx-runtime.production.js',
  'react-dom':'node_modules/react-dom/cjs/react-dom.production.js',
  'react-dom/client':'node_modules/react-dom/cjs/react-dom-client.production.js',
  scheduler:'node_modules/scheduler/cjs/scheduler.production.js',
};
for (const [id,file] of Object.entries(libs)) modules.set(id,read(file));
modules.set('next/link',`
const React=require('react');
module.exports=function Link({href,children,prefetch,replace,scroll,onClick,...props}){
  const dest=typeof href==='string'?href:href.pathname;
  return React.createElement('a',{...props,href:dest.startsWith('/')?'#'+dest:dest,onClick},children);
};
`);

const appFiles = ['lib/content.ts','lib/checkout.ts',...fs.readdirSync(path.join(root,'components')).filter(f=>f.endsWith('.tsx')).map(f=>'components/'+f)];
for(const id of appFiles) {
  let source = read(id);
  if(id==='components/qris-checkout.tsx') {
    source=read('scripts/offline/qris-checkout.tsx').replaceAll('../../lib/','../lib/');
  }
  if(id==='lib/content.ts') {
    source=source.replace("'/images/'+name+'.webp'","assets['/images/'+name+'.webp']");
  }
  if(id==='components/commerce.tsx') {
    source=source.replace('src="/images/whatsapp-admin-qr.png"','src={assets["/images/whatsapp-admin-qr.png"]}')
      .replace('href={path}','href={"#"+path}');
  }
  if(id==='components/editorial.tsx') {
    source=source.replace('window.location.search','window.location.hash.split("?")[1] || ""');
  }
  const output = ts.transpileModule(source,{fileName:id,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  modules.set(id,output);
}
function loader(registry, assets, external) {
  const cache = {};
  function resolve(from,id){
    if(!id.startsWith('.'))return id;
    const parts=from.split('/');parts.pop();
    for(const part of id.split('/')){
      if(part==='..')parts.pop();else if(part!=='.')parts.push(part);
    }
    const key=parts.join('/');
    return [key,key+'.ts',key+'.tsx',key+'/index.ts'].find(k=>registry[k]) || key;
  }
  function load(id){
    if(external && ['react','react/jsx-runtime','react-dom','react-dom/client','scheduler'].includes(id))return external(id);
    if(cache[id])return cache[id].exports;
    const factory=registry[id];
    if(!factory)throw new Error('Missing offline module: '+id);
    const module={exports:{}};cache[id]=module;
    factory(module,module.exports,dep=>load(resolve(id,dep)),assets);
    return module.exports;
  }
  return load;
}
const registry = '{'+[...modules].map(([id,source])=>JSON.stringify(id)+':function(module,exports,require,assets){\n'+source+'\n}').join(',\n')+'}';
const factories = new Function('return '+registry)();
const load = loader(factories,assets,nativeRequire);
const React = nativeRequire('react');
const {renderToStaticMarkup}=nativeRequire('react-dom/server');
const {allRoutes}=load('lib/content.ts');
const {Provider}=load('components/shared.tsx');
const {SitePage}=load('components/site-page.tsx');
function renderRoute(route){
  const markup=renderToStaticMarkup(React.createElement(Provider,null,React.createElement(SitePage,{route})));
  if(/\b(?:src|href)="\/(?!\/)/.test(markup))throw new Error('Unbundled URL on '+route.path);
  return markup;
}
const staticHome=renderRoute(allRoutes[0]);
for(const route of allRoutes.slice(1))renderRoute(route);

const entry = `
const React=load('react');
const {createRoot}=load('react-dom/client');
const {allRoutes}=load('lib/content.ts');
const {Provider}=load('components/shared.tsx');
const {SitePage}=load('components/site-page.tsx');
const h=React.createElement;
function routeFromHash(){
 const raw=location.hash.startsWith('#/')?location.hash.slice(1).split('?')[0]:'/';
 return allRoutes.find(route=>route.path===(raw.replace(/\\/$/,'')||'/'))||allRoutes[0];
}
function App(){
 const [route,setRoute]=React.useState(routeFromHash);
 React.useEffect(()=>{
   const changed=()=>{if(!location.hash || location.hash.startsWith('#/')){setRoute(routeFromHash());window.scrollTo(0,0);}};
   const anchor=event=>{
     const link=event.target.closest?.('a[href^="#"]');
     const dest=link?.getAttribute('href');
     if(!dest||dest.startsWith('#/'))return;
     const target=document.getElementById(dest.slice(1));
     if(target){event.preventDefault();target.scrollIntoView({block:'start'});if(dest==='#content')target.focus();}
   };
   window.addEventListener('hashchange',changed);
   document.addEventListener('click',anchor);
   return ()=>{window.removeEventListener('hashchange',changed);document.removeEventListener('click',anchor);};
 },[]);
 React.useEffect(()=>{document.title=route.path==='/'?'Semestra Studio | Jasa digital untuk mahasiswa dan UMKM':route.title+' | Semestra Studio';},[route]);
 return h(Provider,null,h(SitePage,{route}));
}
createRoot(document.getElementById('app')).render(h(App));
`;
const script='(()=>{const load=('+loader.toString()+')('+registry+','+JSON.stringify(assets)+');'+entry+'})();';
const safeScript=script.replace(/<\/script/gi,'<\\/script');
const html='<!doctype html>\n<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>Semestra Studio | Jasa digital untuk mahasiswa dan UMKM</title><style>'+css+'</style></head><body><noscript><p class="offline-note">Desain dapat dilihat tanpa internet. Untuk membuka katalog, menu, dan pesanan, buka file ini di browser dengan JavaScript aktif.</p></noscript><div id="app">'+staticHome+'</div><script>'+safeScript+'</script></body></html>';
const output=path.join(root,'semestra-android.html');
fs.writeFileSync(output,html);
fs.writeFileSync(path.join(root,'semestra.html'),html);
console.log('Saved '+output+' ('+Math.round(Buffer.byteLength(html)/1024)+' KiB) — '+allRoutes.length+' routes');
