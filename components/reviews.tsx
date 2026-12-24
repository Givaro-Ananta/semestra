'use client';
import {useEffect,useState} from 'react';
import {api,formatDate,type ReviewView} from '../lib/order-view';
import {PageHead} from './shared';
import {Stars} from './order-status';

export function Reviews(){
 const [reviews,setReviews]=useState<ReviewView[]|null>(null),[error,setError]=useState('');
 useEffect(()=>{api<{reviews:ReviewView[]}>('reviews/').then(result=>setReviews(result.reviews)).catch(cause=>setError(cause.message))},[]);
 return <main className="page-wrap"><PageHead title="Ulasan pelanggan" description="Ulasan ditulis oleh pelanggan yang pesanannya telah selesai dan ditampilkan atas izin mereka."/>
  {error?<p role="alert">{error}</p>:!reviews?<p role="status">Memuat ulasan…</p>:!reviews.length?<div className="empty-state"><h2>Belum ada ulasan.</h2><p>Ulasan dapat diisi melalui halaman Cek pesanan setelah pesanan selesai.</p></div>:
   <div className="quote-grid">{reviews.map((review,index)=><article className="quote-study" key={index}><Stars value={review.rating}/><p>{review.text}</p><h2>{review.name}</h2><p className="small-text">{review.service}, {formatDate(review.createdAt)}</p></article>)}</div>}
 </main>
}
