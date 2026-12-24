import type {CSSProperties,ReactNode} from 'react';

// Warna ilustrasi tetap sama di mode terang dan gelap
export const deep='#07363e',teal='#21766e',mint='#28a99e',aqua='#a5d9d2',pale='#dcebe8',paper='#fbfdfc',spark='#f2b84b';
export const wait=(seconds:number)=>({'--wait':seconds}) as CSSProperties;
export const lines=(x:number,y:number,widths:number[],color=pale,gap=11,height=5)=>widths.map((width,i)=><rect key={i} x={x} y={y+i*gap} width={width} height={height} rx={height/2} fill={color}/>);

const scenes:Record<string,{background:string;art:ReactNode}>={
 desain:{background:aqua,art:<>
  <g transform="rotate(4 330 160)"><g className="a-rise" style={wait(.1)}>
   <rect x="222" y="88" width="214" height="134" rx="5" fill={paper}/>
   <rect x="222" y="88" width="74" height="134" rx="5" fill={teal}/>
   <circle cx="259" cy="136" r="19" fill={spark}/>
   {lines(236,172,[46,32],aqua)}
   <rect x="314" y="106" width="88" height="10" rx="5" fill={deep}/>
   {lines(314,128,[100,92,104,70])}
   <path d="M314 200h104" stroke={mint} strokeWidth="6" strokeLinecap="round"/>
  </g></g>
  <g transform="rotate(-6 146 152)"><g className="a-rise">
   <rect x="76" y="40" width="148" height="216" rx="5" fill={deep}/>
   <circle className="a-pop" style={wait(.35)} cx="176" cy="96" r="29" fill={spark}/>
   <path className="a-rise" style={wait(.2)} d="M76 184c34-46 60-46 84-14 18 23 38 20 64-10v91a5 5 0 0 1-5 5H81a5 5 0 0 1-5-5Z" fill={mint}/>
   <path className="a-rise" style={wait(.3)} d="M76 214c44-24 84 14 148-18v55a5 5 0 0 1-5 5H81a5 5 0 0 1-5-5Z" fill={teal}/>
   <rect x="92" y="60" width="48" height="11" rx="5.5" fill={paper}/><rect x="92" y="78" width="32" height="11" rx="5.5" fill={paper}/>
   {lines(92,232,[62,44],aqua,10,4)}
  </g></g>
 </>},
 laporan:{background:teal,art:<>
  <g transform="rotate(-9 150 160)"><g className="a-rise">
   <rect x="78" y="62" width="142" height="194" rx="4" fill={aqua}/>
   {([[96,84,70],[88,102,104],[108,116,58],[92,137,112],[100,150,84],[86,171,60],[112,183,92],[94,206,38],[90,220,108]] as const).map(([x,y,width],i)=><rect key={i} x={x} y={y} width={width} height={i%3?5:8} rx="2.5" fill={teal} opacity=".55"/>)}
  </g></g>
  <g transform="rotate(3 310 150)"><g className="a-rise" style={wait(.15)}>
   <rect x="222" y="30" width="176" height="240" rx="4" fill={paper}/>
   <path className="a-draw" style={wait(.5)} pathLength="1" d="M244 30v240M376 30v240" stroke={mint} strokeWidth="1.5" opacity=".6"/>
   <rect x="270" y="52" width="80" height="9" rx="4.5" fill={deep}/>
   {lines(244,78,[132,132,132,86])}
   <g className="a-pop" style={wait(.45)}><rect x="244" y="130" width="132" height="58" fill={pale}/><rect x="244" y="130" width="132" height="15" fill={teal}/><path d="M288 130v58M332 130v58M244 166h132" stroke={paper} strokeWidth="2"/></g>
   {lines(244,204,[132,132,96])}
   <rect x="304" y="250" width="12" height="5" rx="2.5" fill={mint}/>
  </g></g>
 </>},
 website:{background:deep,art:<>
  <g className="a-rise">
   <rect x="58" y="44" width="316" height="206" rx="8" fill={paper}/>
   <path d="M58 52a8 8 0 0 1 8-8h300a8 8 0 0 1 8 8v16H58Z" fill={aqua}/>
   <circle cx="72" cy="56" r="3.5" fill={teal}/><circle cx="84" cy="56" r="3.5" fill={teal}/><rect x="110" y="51" width="160" height="10" rx="5" fill={paper}/>
   <rect x="78" y="90" width="112" height="13" rx="6.5" fill={deep}/><rect x="78" y="110" width="82" height="13" rx="6.5" fill={deep}/>
   {lines(78,134,[116,98])}
   <rect className="a-pop" style={wait(.4)} x="78" y="158" width="60" height="20" rx="6" fill={spark}/>
   <g className="a-pop" style={wait(.25)}><path d="M224 86h118a12 12 0 0 1 12 12v68a12 12 0 0 1-12 12H224Z" fill={mint}/><path d="M224 178c22-44 48-46 70-20 16 18 34 14 60-14v22a12 12 0 0 1-12 12Z" fill={teal}/></g>
   {[78,174,270].map((x,i)=><rect key={x} className="a-rise" style={wait(.35+i*.1)} x={x} y="196" width="84" height="38" rx="5" fill={pale}/>)}
  </g>
  <g className="a-rise" style={wait(.3)}>
   <rect x="346" y="98" width="86" height="168" rx="13" fill={teal}/><rect x="352" y="104" width="74" height="156" rx="8" fill={paper}/>
   <rect x="352" y="118" width="74" height="50" fill={mint}/><rect x="362" y="178" width="44" height="8" rx="4" fill={deep}/>{lines(362,194,[54,48])}
   <rect x="362" y="222" width="54" height="18" rx="6" fill={spark}/>
  </g>
  <path className="a-pop" style={wait(.6)} d="m128 168 5 27 7-8 10-1Z" fill={deep} stroke={paper} strokeWidth="2.5" strokeLinejoin="round"/>
 </>},
 'analisis-data':{background:teal,art:<>
  <g className="a-rise">
   <rect x="66" y="36" width="348" height="228" rx="6" fill={paper}/>
   <path d="M102 60v170h286" fill="none" stroke={deep} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
   <path d="M102 104h286M102 146h286M102 188h286" stroke={pale} strokeWidth="1.5"/>
   <path className="a-pop" style={wait(.2)} d="M116 200C200 176 290 122 376 62v46C292 156 204 200 116 224Z" fill={aqua} opacity=".55"/>
   {([[126,206],[148,218],[160,186],[186,200],[200,170],[222,184],[238,150],[262,166],[274,132],[298,146],[312,108],[334,122],[352,84],[372,98]] as const).map(([cx,cy],i)=><circle key={i} className="a-pop" style={wait(.05*i)} cx={cx} cy={cy} r="6.5" fill={i===8?spark:teal}/>)}
   <path className="a-draw" style={wait(.5)} pathLength="1" d="M116 213C204 188 290 140 376 84" fill="none" stroke={mint} strokeWidth="5" strokeLinecap="round"/>
  </g>
 </>},
 dashboard:{background:deep,art:<>
  <g className="a-rise">
   <rect x="50" y="36" width="380" height="228" rx="8" fill={paper}/>
   <path d="M50 44a8 8 0 0 1 8-8h40v228H58a8 8 0 0 1-8-8Z" fill={teal}/>
   {[64,92,120].map((y,i)=><rect key={y} x="64" y={y} width="20" height="14" rx="4" fill={i?mint:spark}/>)}
   <rect x="114" y="52" width="180" height="104" rx="6" fill={pale}/>
   {[38,58,46,74,64,86].map((height,i)=><rect key={i} className="a-grow" style={wait(.1+i*.07)} x={128+i*27} y={146-height} width="17" height={height} rx="3" fill={i===5?spark:mint}/>)}
   <rect x="306" y="52" width="108" height="104" rx="6" fill={pale}/>
   <circle cx="360" cy="104" r="32" fill="none" stroke={aqua} strokeWidth="13"/>
   <path className="a-draw" style={wait(.3)} pathLength="1" d="M360 72A32 32 0 1 1 331 117.6" fill="none" stroke={teal} strokeWidth="13"/>
   <rect x="114" y="168" width="300" height="82" rx="6" fill={deep}/>
   <path className="a-draw" style={wait(.4)} pathLength="1" d="M130 228c26-4 34-30 58-26s34 20 58 8 32-34 58-28 40 10 92-6" fill="none" stroke={aqua} strokeWidth="4.5" strokeLinecap="round"/>
   <circle className="a-pop" style={wait(1)} cx="396" cy="176" r="6" fill={spark}/>
  </g>
 </>},
 'machine-learning':{background:aqua,art:<>
  <g fill="none" stroke={teal} strokeWidth="2.5">{[84,150,216].flatMap(y=>[112,188].map(end=><path key={y+'-'+end} className="a-draw" pathLength="1" d={`M70 ${y} 146 ${end}`}/>))}{[112,188].map(y=><path key={y} className="a-draw" style={wait(.25)} pathLength="1" d={`M146 ${y} 216 150`}/>)}</g>
  {([[70,84],[70,150],[70,216],[146,112],[146,188],[216,150]] as const).map(([cx,cy],i)=><circle key={i} className="a-pop" style={wait(i*.08)} cx={cx} cy={cy} r={i===5?18:13} fill={i===5?spark:i>2?teal:deep}/>)}
  <g className="a-rise" style={wait(.2)}>
   <rect x="250" y="34" width="180" height="232" rx="16" fill={deep}/>
   <rect x="260" y="62" width="160" height="194" rx="8" fill={paper}/><circle cx="276" cy="48" r="6" fill={mint}/><rect x="290" y="44" width="54" height="8" rx="4" fill={aqua}/>
   <g className="a-pop" style={wait(.4)}><path d="M306 76h94a10 10 0 0 1 10 10v28H316a10 10 0 0 1-10-10Z" fill={aqua}/>{lines(318,88,[78,54],teal,11,5)}</g>
   <g className="a-pop" style={wait(.65)}><path d="M270 126h106a10 10 0 0 1 10 10v36a10 10 0 0 1-10 10H270Z" fill={teal}/>{lines(282,138,[88,76,58],aqua,12,5)}</g>
   <g className="a-pop" style={wait(.9)}><path d="M346 194h54a10 10 0 0 1 10 10v20h-54a10 10 0 0 1-10-10Z" fill={aqua}/>{lines(358,206,[38],teal)}</g>
   <g className="a-pop" style={wait(1.15)}><path d="M270 222h46a8 8 0 0 1 8 8v16h-54Z" fill={teal}/>{[284,297,310].map(x=><circle key={x} cx={x} cy="234" r="3.5" fill={paper}/>)}</g>
  </g>
 </>},
};

export function ServiceScene({id,className=''}:{id:string;className?:string}){
 const scene=scenes[id];
 return <span className={'scene '+className} style={{background:scene.background}} aria-hidden="true"><svg viewBox="0 0 480 300" focusable="false">{scene.art}</svg></span>
}
