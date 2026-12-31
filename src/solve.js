/* 解く部分：どのシールを開ければ答えが1つに決まるか、最短はどれか、どう説明するか。画面には触らない。
   シールは { v: 元の数を何個ずつ足したものか, val: 数字, cost: 加算の秒数, lock: めくれない, k: 最初から見えている } */
export const dot=(v,x)=>v.reduce((s,c,i)=>s+c*x[i],0);
export function combo(vs,t){ // t = Σ c_i v_i となる c を返す（なければ null）
  const n=t.length,k=vs.length,m=[...Array(n)].map((_,r)=>[...vs.map(v=>v[r]),t[r]]),piv=[];let r=0;
  for(let c=0;c<k&&r<n;c++){let p=r;for(let i=r;i<n;i++)if(Math.abs(m[i][c])>Math.abs(m[p][c]))p=i;
    if(Math.abs(m[p][c])<1e-9)continue;[m[r],m[p]]=[m[p],m[r]];const d=m[r][c];m[r]=m[r].map(x=>x/d);
    for(let i=0;i<n;i++)if(i!==r&&m[i][c]){const f=m[i][c];m[i]=m[i].map((x,j)=>x-f*m[r][j])}piv.push(c);r++}
  for(let i=r;i<n;i++)if(Math.abs(m[i][k])>1e-9)return null;
  const o=Array(k).fill(0);piv.forEach((c,i)=>o[c]=m[i][k]);return o}
// いちばん加算の少ない解き方。枚数では打ち切らない（打ち切ると、もっと安い解き方を見落とす）
export function best(hs,t){
  const f=hs.map((h,i)=>i).filter(i=>!hs[i].lock),L=[];
  for(let m=1;m<1<<f.length;m++){const s=f.filter((_,b)=>m>>b&1);L.push([s.reduce((a,i)=>a+hs[i].cost,0)+s.length/100,s])}
  L.sort((a,b)=>a[0]-b[0]);
  for(const[,s]of L){const c=combo(s.map(i=>hs[i].v),t);if(c)return{s,c,cost:s.reduce((a,i)=>a+hs[i].cost,0)}}
  return null}
export function formula(b,hs,val,u){
  let d=1;while(d<7&&b.c.some(c=>Math.abs(c*d-Math.round(c*d))>1e-6))d++;
  const T=b.s.map((i,k)=>[Math.round(b.c[k]*d),hs[i].val]).filter(x=>x[0]).sort((a,b)=>b[0]-a[0]);
  if(d>6||!T.length||T[0][0]<0||T.some(x=>Math.abs(x[0])>3))return null;
  const s=T.map(([c,v],i)=>(i?c<0?' − ':' ＋ ':'')+v+(Math.abs(c)>1?'×'+Math.abs(c):'')).join('');
  return(d>1?(T.length>1?`(${s})`:s)+'÷'+d:s)+' ＝ '+val+u}
/* 人が追える道筋：分かっている2つを足す・引く、同じ物だけになったら個数で割る */
export function derive(ns,t){
  const K=new Map,key=v=>v.join(),cap=t.length<3?5:t.length<4?4:2;
  const add=n=>{if(n.val<=0)return;const o=K.get(n.id=key(n.v));if(o&&o.c<=n.c)return;K.set(n.id,n);
    const nz=n.v.filter(Boolean);if(nz.length===1&&nz[0]>1)add({v:n.v.map(c=>c?1:0),val:n.val/nz[0],c:n.c+1,op:'÷',a:n,k:nz[0]})};
  ns.forEach(h=>add({v:h.v,val:h.val,c:0}));
  let old=new Set;for(let z=0;z<6;z++){const L=[...K.values()],w=K.size+L.reduce((a,n)=>a+n.c,0);
    for(const a of L)for(const b of L){if(a===b||old.has(a)&&old.has(b))continue;for(const g of[-1,1]){if(g>0&&a.id>b.id)continue;const v=a.v.map((c,i)=>c+g*b.v[i]);
      if(v.some(c=>c<0||c>cap)||!v.some(Boolean))continue;add({v,val:a.val+g*b.val,c:a.c+b.c+1,op:g<0?'−':'＋',a,b})}}
    old=new Set(L); // 一度調べた組は次の周で飛ばす（結果は変わらない）
    if(K.size+[...K.values()].reduce((a,n)=>a+n.c,0)===w)break}
  const e=K.get(key(t));if(!e)return null;
  const out=[],seen=new Set,go=n=>{if(!n.op||seen.has(key(n.v)))return;seen.add(key(n.v));go(n.a);n.b&&go(n.b);out.push({v:n.v,val:n.val,e:n.op==='÷'?`${n.a.val} ÷ ${n.k}`:`${n.a.val} ${n.op} ${n.b.val}`})};go(e);return out}
export function explain(p,idx){ // 開けたシールだけで解く説明。解けないときは null
  const hs=idx.map(i=>p.hs[i]),c=combo(hs.map(h=>h.v),p.t);if(!c)return null;
  const f=formula({s:idx,c},p.hs,p.val,p.u),flat=c.every(x=>Math.abs(x-Math.round(x))<1e-6)&&(c.every(x=>x>-1e-6)||c.every(x=>Math.abs(x)<1.01));
  if((p.kind==='fig'||p.kind==='table')&&f&&flat)return{f};
  const d=derive(hs,p.t);return d?{d}:{f:f||'',hard:true}}
