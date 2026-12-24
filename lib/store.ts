import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {schema} from './schema.mjs';

export const isSandbox=()=>process.env.MIDTRANS_MODE!=='production';
export const dataDir=()=>process.env.SEMESTRA_DATA_DIR||join(/*turbopackIgnore: true*/ process.cwd(),'.data');
const shared=globalThis as typeof globalThis&{semestraDb?:DatabaseSync;semestraSchema?:string};

export function store(){
  // Skema dijalankan lagi bila berubah saat server pengembangan masih menyala
  if(shared.semestraDb&&shared.semestraSchema===schema)return shared.semestraDb;
  mkdirSync(dataDir(),{recursive:true,mode:0o700});
  const db=shared.semestraDb??new DatabaseSync(join(dataDir(),`semestra-${isSandbox()?'sandbox':'production'}.sqlite`));
  db.exec(schema);
  shared.semestraSchema=schema;
  return shared.semestraDb=db;
}

export const one=<T>(sql:string,...values:(string|number|null)[])=>store().prepare(sql).get(...values) as T|undefined;
export const all=<T>(sql:string,...values:(string|number|null)[])=>store().prepare(sql).all(...values) as T[];
export const run=(sql:string,...values:(string|number|null)[])=>Number(store().prepare(sql).run(...values).changes);

export function transaction<T>(work:()=>T):T{
  const db=store();
  db.exec('BEGIN IMMEDIATE');
  try{const result=work();db.exec('COMMIT');return result}
  catch(error){db.exec('ROLLBACK');throw error}
}
