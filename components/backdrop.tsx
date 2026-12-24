import type {CSSProperties} from 'react';

const wave='M2 44C22 6 44 6 64 30s42 24 62-10';
// [kiri %, atas %, lebar, lama gerak, geser x, geser y, putar, jenis]
const shapes:[number,number,number,number,number,number,number,string][]=[
 [3,14,150,46,46,38,16,'wave'],[84,9,104,58,-52,44,-30,'cut'],[60,24,34,40,30,-46,70,'dot'],
 [91,46,170,64,-60,-40,-14,'wave'],[7,55,92,52,44,-52,38,'ring'],[42,70,58,48,-46,-34,60,'cut'],
 [74,80,120,60,-40,-56,24,'ring'],[17,88,48,44,54,-30,-60,'cut'],[33,38,22,38,-34,40,0,'dot'],[52,93,140,66,40,-44,12,'wave'],
];
const art:Record<string,React.ReactNode>={
 wave:<svg viewBox="0 0 128 50"><path d={wave} fill="none" stroke="currentColor" strokeWidth="11" strokeLinecap="round"/></svg>,
 cut:<svg viewBox="0 0 60 60"><path d="M26 2H54a4 4 0 0 1 4 4V34A24 24 0 0 1 34 58H6a4 4 0 0 1-4-4V26A24 24 0 0 1 26 2Z" fill="currentColor"/></svg>,
 ring:<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="24" fill="none" stroke="currentColor" strokeWidth="9"/></svg>,
 dot:<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="30" fill="currentColor"/></svg>,
};

// Bentuk dari logo yang melayang pelan di belakang isi halaman
export function Backdrop(){
 return <div className="backdrop" aria-hidden="true">{shapes.map(([left,top,width,time,x,y,turn,kind],index)=><i key={index} style={{left:left+'%',top:top+'%',width,'--time':time+'s','--x':x+'px','--y':y+'px','--turn':turn+'deg','--start':-index*7+'s'} as CSSProperties}>{art[kind]}</i>)}</div>
}
