export type Criterion={key:string;weight:number;required:boolean};
export type Response={criterionKey:string;rating:number};
export function scoreCompetency(criteria:Criterion[],responses:Response[]){
 const byKey=new Map(responses.map(r=>[r.criterionKey,r]));
 const requiredMissing=criteria.filter(c=>c.required&&!byKey.has(c.key)).map(c=>c.key);
 const weighted=criteria.reduce((sum,c)=>sum+(byKey.get(c.key)?.rating??0)*c.weight,0);
 const weight=criteria.reduce((sum,c)=>sum+(byKey.has(c.key)?c.weight:0),0);
 return {score:weight?Math.round(weighted/weight*100)/100:null,requiredMissing};
}
export function validEvidenceReference(reference:string){
 return /^(vault|s3|gs):\/\/[a-zA-Z0-9][a-zA-Z0-9._\/-]{2,490}$/.test(reference)&&!reference.split("/").includes("..");
}
