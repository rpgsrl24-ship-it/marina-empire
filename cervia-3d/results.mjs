const key='cervia-results-v2';
export function makeResult(state, meters, radians) {
  const miss=Math.max(0,meters)*19+Math.max(0,radians)*32;
  return {contacts:state.bumps,precision:Math.max(0,Math.min(100,Math.round(100-miss))),seconds:Math.round(state.t)};
}
export const better=(a,b)=>!b||a.contacts<b.contacts||(a.contacts===b.contacts&&(a.precision>b.precision||(a.precision===b.precision&&a.seconds<b.seconds)));
const valid=r=>r&&Number.isInteger(r.contacts)&&r.contacts>=0&&Number.isInteger(r.precision)&&r.precision>=0&&r.precision<=100&&Number.isInteger(r.seconds)&&r.seconds>=0;
export function loadRecords(getStorage){
  try{const parsed=JSON.parse(getStorage().getItem(key)||'{}');
    return Object.fromEntries([0,1,2].filter(i=>valid(parsed?.[i])).map(i=>[i,parsed[i]]));
  }catch{return {};}
}
export function saveRecords(getStorage,records){try{getStorage().setItem(key,JSON.stringify(records));return true;}catch{return false;}}
