import {schema} from './schema.mjs';

type Value=string|number|null|ArrayBuffer;
type Storage={sql:{exec(sql:string,...values:Value[]):{toArray():unknown[];rowsWritten:number}};transactionSync<T>(work:()=>T):T};

// Database hidup di dalam satu Durable Object, dipasang oleh worker/index.ts
let storage:Storage,written=0;

export const isSandbox=()=>process.env.MIDTRANS_MODE!=='production';

export function openStore(target:Storage){
  storage=target;
  storage.sql.exec(schema);
}

export const all=<T>(sql:string,...values:Value[])=>storage.sql.exec(sql,...values).toArray() as T[];
export const one=<T>(sql:string,...values:Value[])=>all<T>(sql,...values)[0];
export function run(sql:string,...values:Value[]){
  const result=storage.sql.exec(sql,...values);
  result.toArray();
  written+=result.rowsWritten;
  return one<{count:number}>('SELECT changes() AS count').count;
}

export const transaction=<T>(work:()=>T):T=>storage.transactionSync(work);

// Jumlah baris yang ditulis sejak terakhir ditanya
export function takeWritten(){
  const result=written;
  written=0;
  return result;
}
