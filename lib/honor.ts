export type HonorSplit={cash:number;role:number;production:number};

// Honor peran dibagi rata, honor produksi menurut porsi. Sisa pembulatan masuk Kas.
export function splitHonor(value:number,split:HonorSplit,members:{id:number}[],shares:{id:number;share:number}[]){
  const role=members.length?Math.floor(value*split.role/100/members.length):0;
  const honor=members.map(({id})=>({id,amount:role+Math.floor(value*split.production*(shares.find(entry=>entry.id===id)?.share??0)/10_000)}));
  return {honor,cash:value-honor.reduce((sum,entry)=>sum+entry.amount,0)};
}
