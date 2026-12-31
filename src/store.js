/* 端末に残すデータ（設計書7章）。この端末の中だけに保存し、外へは送らない。
   ■ 名前や形を変えるときは、必ず古い記録を読み替えること（合意なしに変えないもの：記録を消さない）
   保存できない・値が壊れている場合も、ゲームは止めない */
const LEVEL={1:'easy',2:'normal',3:'hard'},KEY='ikinuki.';
const count=s=>/^\d{1,9}$/.test(s)?+s:0; // 0以上の整数。ほかは0
const seconds=s=>/^\d+(\.\d+)?$/.test(s)&&+s>0&&+s<1e7?+s:0; // 0は「記録なし」

export function createStore(storage=()=>globalThis.localStorage){
  const mem={}; // 保存に失敗した値だけ、開いている間は覚えておく
  const read=k=>{if(k in mem)return mem[k];try{return storage().getItem(KEY+k)??''}catch{return''}};
  const write=(k,v)=>{v=String(v);try{storage().setItem(KEY+k,v);delete mem[k]}catch{mem[k]=v}};
  return{
    records:{
      get(lv){const n=LEVEL[lv],streak=count(read('streak.'+n));return{best:seconds(read('best.'+n)),streak,max:Math.max(streak,count(read('max.'+n)))}},
      set(lv,k,v){write(`${k}.${LEVEL[lv]}`,v)}},
    get level(){return+Object.keys(LEVEL).find(n=>LEVEL[n]===read('level'))||2},
    set level(n){if(LEVEL[n])write('level',LEVEL[n])},
    get sound(){return read('sound')!=='off'},
    set sound(on){write('sound',on?'on':'off')}}}
