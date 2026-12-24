import {useState,type CSSProperties} from 'react';

// Teks kedua lembar diambil dari sumber yang sama, hanya gayanya yang berbeda
const sheet=<>
 <h3>1. Pendahuluan</h3>
 <h4>1.1 Latar belakang</h4>
 <p>Kantin kampus ramai pada jam istirahat siang. Antrean yang panjang membuat sebagian mahasiswa terlambat masuk kelas berikutnya.</p>
 <p>Laporan ini mencatat lama antrean di tiga kasir selama satu minggu, lalu mengusulkan cara mengaturnya.</p>
 <table><thead><tr><th>Kasir</th><th>Jam ramai</th><th>Lama antre</th></tr></thead><tbody>
  <tr><td>Kasir 1</td><td>12.00</td><td>9 menit</td></tr>
  <tr><td>Kasir 2</td><td>12.15</td><td>7 menit</td></tr>
  <tr><td>Kasir 3</td><td>12.30</td><td>4 menit</td></tr>
 </tbody></table>
</>;

export function BeforeAfter(){
 const [at,setAt]=useState(50),[touched,setTouched]=useState(false);
 return <div className="compare" data-touched={touched||undefined} style={{'--at':at+'%'} as CSSProperties}>
  <div className="sheet tidy">{sheet}</div>
  <div className="sheet messy" aria-hidden="true">{sheet}</div>
  <span className="compare-line" aria-hidden="true"/>
  <input type="range" min={0} max={100} value={at} aria-label="Geser untuk membandingkan naskah sebelum dan sesudah diformat" aria-valuetext={at+'% sebelum diformat'} onPointerDown={()=>setTouched(true)} onChange={event=>{setTouched(true);setAt(Number(event.target.value))}}/>
 </div>
}
