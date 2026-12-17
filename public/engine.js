import {drugs,interactions,sources} from './data.js';
export const normalize = s => s.normalize('NFKC').toLowerCase().trim();
export function searchDrugs(query='',category='all') {
 const q=normalize(query);
 return drugs.filter(d=>(category==='all'||d.category===category)&&normalize([d.name,d.zh,d.ingredient,d.category,d.indication,...d.aliases].join(' ')).includes(q));
}
export function entities(query) {
 const q=normalize(query);
 return drugs.filter(d=>[d.name,d.zh,...d.aliases].some(a=>{
  const n=normalize(a); if (/^[\x00-\x7f]+$/.test(n)) return new RegExp(`(?<![a-z])${n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?![a-z])`,'i').test(q);
  return q.includes(n);
 }));
}
export function checkPairs(ids) {
 const unique=[...new Set(ids)].filter(id=>drugs.some(d=>d.id===id));
 const known=interactions.filter(e=>unique.includes(e.a)&&unique.includes(e.b));
 const unknown=[];
 for(let i=0;i<unique.length;i++)for(let j=i+1;j<unique.length;j++)if(!known.some(e=>[e.a,e.b].includes(unique[i])&&[e.a,e.b].includes(unique[j])))unknown.push([unique[i],unique[j]]);
 return {known,unknown,total:Math.max(0,unique.length*(unique.length-1)/2)};
}
export function retrieve(query) {
 const found=entities(query),ids=found.map(d=>d.id);
 let edges=interactions.filter(e=>ids.length>1?ids.includes(e.a)&&ids.includes(e.b):ids.includes(e.a)||ids.includes(e.b));
 if(!found.length) {
  const q=normalize(query); edges=interactions.filter(e=>[e.title,e.mechanism,e.action].some(t=>normalize(t).includes(q)));
 }
 const docs=[...found.map(d=>({id:d.id,title:`${d.name}（${d.zh}）`,text:`成分：${d.ingredient}。適應症：${d.indication} 機轉：${d.mechanism} ${d.note}`,source:d.id})),...edges.map(e=>({id:e.id,title:`${e.a} × ${e.b}：${e.title}`,text:`${e.mechanism} ${e.action}`,source:e.source}))];
 return {entities:found,docs:docs.map(d=>({...d,citation:sources[d.source]})),unknown:ids.length>1?checkPairs(ids).unknown:[]};
}
