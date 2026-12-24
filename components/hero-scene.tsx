import {useEffect,useRef,type CSSProperties} from 'react';
import {fullMotion,onMotionChange} from './motion';
import {aqua,deep,lines,mint,pale,paper,spark,teal,wait} from './service-scene';

const knots=[[-40,0],[330,-132],[720,-2],[1100,-162]] as const;
function height(x:number){
 const i=Math.max(0,knots.findIndex(([end])=>end>=x)-1),[x0,y0]=knots[i],[x1,y1]=knots[i+1];
 return y0+(y1-y0)*(1-Math.cos(Math.PI*(x-x0)/(x1-x0)))/2;
}
// Pita dari logo: bentuk dasar, ditambah riak dan tarikan kursor
function ribbon(base:number,time=0,ripple=0,center=0,pull=0){
 const points=Array.from({length:21},(_,i)=>{
  const x=-40+i*57,wave=Math.sin(x*.0105-time*1.1)*8+Math.sin(x*.021+time*.7+base)*4;
  return [x,base+height(x)+ripple*wave+pull*Math.exp(-(((x-center)/130)**2))];
 });
 let path=`M${points[0][0]} ${points[0][1].toFixed(1)}`;
 for(let i=1;i<points.length-1;i++){
  const [x,y]=points[i],[nextX,nextY]=points[i+1],last=i===points.length-2;
  path+=`Q${x} ${y.toFixed(1)} ${last?nextX:(x+nextX)/2} ${(last?nextY:(y+nextY)/2).toFixed(1)}`;
 }
 return path;
}
const low=206,high=170,lowPath=ribbon(low),highPath=ribbon(high);

// Beranda: bahan mentah di kiri, hasil jadi di kanan, disambung pita dari logo
export function HeroScene(){
 const art=useRef<SVGSVGElement>(null),lowRibbon=useRef<SVGPathElement>(null),highRibbon=useRef<SVGPathElement>(null);
 useEffect(()=>{
  const svg=art.current,hero=svg?.closest<HTMLElement>('.hero');
  if(!svg||!hero)return;
  const aim={x:0,y:0,center:520,pull:0},now={...aim};
  let frame=0,visible=false,time=0,last=0,ripple=0;
  const draw=(stamp:number)=>{
   const step=Math.min((stamp-last)/1000,.05);
   last=stamp;time+=step;ripple=Math.min(1,ripple+step/1.8);
   const follow=1-Math.exp(-step*5);
   for(const key of ['x','y','center','pull'] as const)now[key]+=(aim[key]-now[key])*follow;
   lowRibbon.current?.setAttribute('d',ribbon(low,time-.35,ripple,now.center,now.pull*.7));
   highRibbon.current?.setAttribute('d',ribbon(high,time,ripple,now.center,now.pull));
   svg.style.setProperty('--px',now.x.toFixed(3));
   svg.style.setProperty('--py',now.y.toFixed(3));
   frame=requestAnimationFrame(draw);
  };
  const sync=()=>{
   cancelAnimationFrame(frame);
   if(visible&&fullMotion()){last=performance.now();frame=requestAnimationFrame(draw)}
  };
  const move=(event:PointerEvent)=>{
   const box=hero.getBoundingClientRect(),matrix=svg.getScreenCTM();
   if(!matrix)return;
   const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
   aim.x=((event.clientX-box.left)/box.width-.5)*2;
   aim.y=((event.clientY-box.top)/box.height-.5)*2;
   aim.center=point.x;
   aim.pull=Math.max(-54,Math.min(54,(point.y-high-height(Math.max(-40,Math.min(1100,point.x))))*.5));
  };
  const leave=()=>{aim.x=aim.y=aim.pull=0};
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()});
  observer.observe(svg);
  hero.addEventListener('pointermove',move,{passive:true});
  hero.addEventListener('pointerleave',leave);
  const stop=onMotionChange(sync);
  return ()=>{cancelAnimationFrame(frame);observer.disconnect();stop();hero.removeEventListener('pointermove',move);hero.removeEventListener('pointerleave',leave)};
 },[]);
 return <svg ref={art} className="hero-scene" viewBox="0 0 1040 250" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
  <path ref={lowRibbon} className="ribbon" pathLength="1" d={lowPath} stroke={teal}/>
  <path ref={highRibbon} className="ribbon" style={wait(.15)} pathLength="1" d={highPath} stroke={mint}/>
  <g className="float" style={{'--depth':14,'--beat':'5.4s'} as CSSProperties}>
   <g transform="rotate(-8 100 150)"><g className="a-land" style={wait(.3)}><rect x="40" y="88" width="112" height="146" rx="4" fill={aqua}/>{([[54,104,60],[48,120,88],[62,136,46],[52,152,80],[58,170,92],[50,186,40]] as const).map(([x,y,width],i)=><rect key={i} x={x} y={y} width={width} height="5" rx="2.5" fill={teal} opacity=".6"/>)}</g></g>
  </g>
  <g className="float is-table" style={{'--depth':9,'--beat':'6.6s'} as CSSProperties}>
   <g transform="rotate(5 244 160)"><g className="a-land" style={wait(.4)}><rect x="176" y="112" width="140" height="108" rx="4" fill={paper}/><rect x="176" y="112" width="140" height="18" rx="4" fill={teal}/><path d="M211 130v90M246 130v90M281 130v90M176 152h140M176 174h140M176 197h140" stroke={pale} strokeWidth="2"/></g></g>
  </g>
  <g className="float" style={{'--depth':4,'--beat':'7.4s'} as CSSProperties}>
   <g className="a-land" style={wait(.55)}>
   <rect x="374" y="52" width="292" height="220" rx="8" fill={paper}/><path d="M374 60a8 8 0 0 1 8-8h276a8 8 0 0 1 8 8v14H374Z" fill={aqua}/><circle cx="388" cy="63" r="3.5" fill={teal}/><circle cx="400" cy="63" r="3.5" fill={teal}/>
   <rect x="394" y="96" width="104" height="13" rx="6.5" fill={deep}/><rect x="394" y="116" width="76" height="13" rx="6.5" fill={deep}/>{lines(394,142,[108,92])}<rect x="394" y="168" width="58" height="20" rx="6" fill={spark}/>
   <path d="M524 94h112a12 12 0 0 1 12 12v70a12 12 0 0 1-12 12H524Z" fill={mint}/><path d="M524 188c20-46 44-48 66-22 16 18 34 14 58-14v24a12 12 0 0 1-12 12Z" fill={teal}/>
   {[394,482,570].map(x=><rect key={x} x={x} y="206" width="78" height="60" rx="5" fill={pale}/>)}
  </g>
  </g>
  <g className="float is-poster" style={{'--depth':11,'--beat':'5.8s'} as CSSProperties}>
   <g transform="rotate(6 764 150)"><g className="a-land" style={wait(.7)}><rect x="706" y="58" width="118" height="172" rx="4" fill={deep} stroke={teal} strokeWidth="1.5"/><circle cx="784" cy="106" r="23" fill={spark}/><path d="M706 176c28-38 50-36 68-10 14 18 30 14 50-8v68a4 4 0 0 1-4 4H710a4 4 0 0 1-4-4Z" fill={mint}/><rect x="718" y="74" width="38" height="9" rx="4.5" fill={paper}/><rect x="718" y="89" width="26" height="9" rx="4.5" fill={paper}/></g></g>
  </g>
  <g className="float" style={{'--depth':16,'--beat':'6.2s'} as CSSProperties}>
   <g transform="rotate(-4 926 160)"><g className="a-land" style={wait(.85)}><rect x="850" y="96" width="156" height="126" rx="6" fill={paper}/>{[30,48,40,66,80].map((height,i)=><rect key={i} x={866+i*26} y={206-height} width="17" height={height} rx="3" fill={i===4?spark:teal}/>)}</g></g>
  </g>
 </svg>
}
