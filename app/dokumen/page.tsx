import type {Metadata} from 'next';
import {OrderDocument} from '../../components/order-document';

export const metadata:Metadata={title:'Dokumen pesanan | Semestra Studio',robots:{index:false,follow:false}};
export default function Page(){return <OrderDocument/>}
