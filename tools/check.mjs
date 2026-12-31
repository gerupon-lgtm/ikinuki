/* 問題を大量に作って検査する（設計書10.1）。
   使い方: node tools/check.mjs [--n 1500] [--seed 1] [--level 1|2|3] [--type shape など]
   食い違いが1件でもあれば終了コード1。作る側・解く側の計算は使わず、画面に出る数字と文から確かめ直す。 */
import{spawn}from'node:child_process';
import{availableParallelism}from'node:os';
import{makeProblem,dealKinds,KINDS,LV}from'../src/generate.js';
import{explain}from'../src/solve.js';
import{JUDGE_KINDS,JUDGE_BY_LEVEL}from'../src/judge-data.js';

const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);if(i<0)return d;const v=+process.argv[i+1];if(!Number.isInteger(v)||v<1){console.error(`--${k} には1以上の整数を指定してください`);process.exit(2)}return v};
const N=arg('n',1500),SEED=arg('seed',1),ONLY=arg('level',0);
let seed=SEED>>>0;
const random=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

const errors=new Map;let total=0;
const fail=(where,what,p)=>{total++;const k=where+'：'+what,e=errors.get(k)||{n:0,p};e.n++;errors.set(k,e)};
const pos=n=>Number.isInteger(n)&&n>=1;
const sum=a=>a.reduce((x,y)=>x+y,0);

/* 選んだシールだけで答えが1つに決まるか。小数の誤差が出ないよう、整数だけで計算する */
function determined(vs,t){
  const rows=[];
  const reduce=v=>{for(const[c,r]of rows)if(v[c]){const f=v[c],g=r[c];v=v.map((x,i)=>x*g-f*r[i]);if(!v.every(Number.isSafeInteger))throw new Error('検査の桁があふれた')}return v};
  for(const v0 of vs){const v=reduce(v0),c=v.findIndex(x=>x!==0);if(c>=0)rows.push([c,v])}
  return reduce(t).every(x=>x===0)}
/* 「(12 − 3)÷3 ＝ 3cm」のような画面の式を計算する */
function evaluate(s){
  const e=s.replaceAll('−','-').replaceAll('＋','+').replaceAll('×','*').replaceAll('÷','/');
  if(!/^[\d\s+\-*/().]+$/.test(e))throw new Error('読めない式 '+s);return Function(`return(${e})`)()}

/* 難易度と、その他の条件 */
const LOCKS={shape:[1,2],angle:[0,1],scale:[1,2],grid:[2,3],magic:[2,4],word:[1,1]};
const RULE={1:{lo:2,hi:2,steps:2,lock:-1},2:{lo:2,hi:5,steps:3,lock:0},3:{lo:3,hi:5,steps:4,lock:1}};

function common(type,lv,p,w){
  const r=RULE[lv],hs=p.hs;
  if(!pos(p.val))fail(w,'答えが1以上の整数でない',p);
  if(hs.some(h=>!pos(h.val)))fail(w,'シールの数字が1以上の整数でない',p);
  if(hs.some(h=>h.k?h.cost!==0:![2,3,4,6].includes(h.cost)))fail(w,'加算の秒数が2・3・4・6でない',p);
  if(hs.some(h=>h.open!==!!h.k))fail(w,'最初から数字が見えているシールがある',p);
  const locks=hs.filter(h=>h.lock).length,[a,b]=LOCKS[type].map(n=>Math.max(0,n+r.lock));
  if(locks<a||locks>b)fail(w,'めくれないシールの枚数が範囲外',p);
  // 最短の解き方
  const s=p.b.s,used=s.filter(i=>!hs[i].k);
  if(s.some(i=>hs[i].lock))fail(w,'めくれないシールを使う解き方になっている',p);
  if(!determined(s.map(i=>hs[i].v),p.t))fail(w,'最短とされたシールでは答えが決まらない',p);
  if(p.b.cost!==sum(s.map(i=>hs[i].cost)))fail(w,'最短の秒数が合わない',p);
  if(used.length<r.lo||used.length>r.hi)fail(w,'最短の枚数が難易度の条件に合わない',p);
  // もっと安い組み合わせが本当にないか、全部の組み合わせで調べる
  const f=hs.map((_,i)=>i).filter(i=>!hs[i].lock&&!hs[i].k),known=hs.filter(h=>h.k).map(h=>h.v);
  for(let m=0;m<1<<f.length;m++){let c=0;for(let j=0;j<f.length;j++)if(m>>j&1)c+=hs[f[j]].cost;
    if(c<p.b.cost&&determined([...known,...f.filter((_,j)=>m>>j&1).map(i=>hs[i].v)],p.t)){fail(w,'最短より安い解き方がある',p);break}}
  explained(type,p,s,w,r.steps);
  // 遊ぶ人が全部めくった場合の説明も、計算が合っているか
  explained(type,p,hs.map((_,i)=>i).filter(i=>!hs[i].lock),w,Infinity)}

function explained(type,p,idx,w,maxSteps){
  const e=explain(p,idx),seen=idx.map(i=>p.hs[i].val);
  if(!e)return fail(w,'解き方の説明が作れない',p);
  if(maxSteps<Infinity&&e.hard)return fail(w,'人がたどれる説明になっていない',p);
  try{
    if(e.d){
      if(e.d.length>maxSteps)fail(w,'手数が難易度の条件をこえている',p);
      const known=new Set([...seen,...seen.map(String)]);
      for(const st of e.d){const[a,op,b]=st.e.split(' ');
        if(evaluate(st.e)!==st.val||!pos(st.val))fail(w,'途中の式の計算が合わない',p);
        if(!known.has(+a)||(op!=='÷'&&!known.has(+b)))fail(w,'まだ分かっていない数を式に使っている',p);
        known.add(st.val)}
      // 1手もないのは、めくったシールの中に答えそのものがある場合だけ
      if((e.d.length?e.d.at(-1).val:seen.includes(p.val)?p.val:null)!==p.val)fail(w,'最後の式が答えと合わない',p);
    }else if(e.f){
      const[l,r]=e.f.split(' ＝ ');
      if(evaluate(l)!==p.val||r!==p.val+p.u)fail(w,'画面の式を計算した値が答えと合わない',p);
      const nums=l.replace(/[×÷]\d+/g,'').match(/\d+/g).map(Number);
      if(nums.some(n=>!seen.includes(n)))fail(w,'めくっていない数を式に使っている',p);
      if(maxSteps<Infinity&&type!=='shape'&&type!=='angle'&&type!=='grid'&&type!=='magic')fail(w,'図形・表以外で1本の式になっている',p);
    }else if(maxSteps<Infinity)fail(w,'説明が空',p)
  }catch(x){fail(w,x.message,p)}}

/* 図の上の数字どうしが、図として成り立っているか */
const same=(a,b)=>Math.abs(a-b)<.01;
/* シールの実寸は幅48×高さ32ピクセル。基準の3機種では図の1目盛りがほぼ1ピクセル */
const overlap=(c,w,p)=>{if(c.some((a,i)=>c.some((b,j)=>j>i&&Math.abs(a.x-b.x)<48&&Math.abs(a.y-b.y)<32)))fail(w,'シールが重なる',p);
  if(c.some(a=>a.x<20||a.x>320||a.y<16||a.y>224))fail(w,'シールが図の外に出る',p)};
const SEM={
  shape(p,w){
    const L=p.pt.map((a,i)=>{const b=p.pt[(i+1)%p.pt.length],x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,h=p.hs.find(h=>same(h.x,x)&&same(h.y,y));
      const v=h?h.val:p.q&&same(p.q.x,x)&&same(p.q.y,y)?p.val:NaN,dx=Math.sign(Math.round(b[0]-a[0])),dy=Math.sign(Math.round(b[1]-a[1]));
      if(!dx===!dy)fail(w,'角が直角でない',p);return{v,dx,dy}});
    if(sum(L.map(e=>e.v*e.dx))!==0||sum(L.map(e=>e.v*e.dy))!==0)fail(w,'辺の長さが図形として閉じない',p);
    if(p.round&&sum(L.map(e=>e.v))!==p.val)fail(w,'周りの長さが合わない',p);
    overlap([...p.hs,...(p.q?[p.q]:[])],w,p)},
  angle(p,w){
    const c=[...p.hs.filter(h=>!h.k),{...p.q,val:p.val}],bot=c.filter(h=>h.y>150).sort((a,b)=>a.x-b.x),top=c.filter(h=>h.y<150).sort((a,b)=>a.x-b.x);
    if(bot.length!==4||top.length!==2)return fail(w,'角の並びが6つでない',p);
    const[l,fl,fr,r]=bot.map(h=>h.val),[tl,tr]=top.map(h=>h.val);
    if(l+tl+fl!==180||fr+tr+r!==180||fl+fr!==180)fail(w,'三角形や一直線が180度にならない',p);
    if([l,fl,fr,r,tl,tr].some(n=>n%5))fail(w,'角が5度きざみでない',p);
    if(Math.abs(fl-90)<15)fail(w,'足元の角が90度に近い',p);
    const mir=p.pt[1][0]>p.pt[2][0];if(Math.abs((mir?l:r)-90)<15)fail(w,'分けていない側の角が90度に近い',p);
    const[,ax,,fx]=/^M([\d.]+) ([\d.]+)L([\d.]+)/.exec(p.line).map(Number); // 頂点と足元の横の位置
    if((fl<90)!==(ax<fx)||Math.abs(ax-fx)<20)fail(w,'線の傾きと角の大小が合わない',p);
    overlap(c,w,p)},
  scale(p,w){
    // 皿の重さから○△□を総当たりで求め直す
    const ok=[];for(let a=2;a<=12;a++)for(let b=2;b<=12;b++)for(let c=2;c<=12;c++)if(p.hs.every(h=>h.v[0]*a+h.v[1]*b+h.v[2]*c===h.val))ok.push([a,b,c]);
    if(!ok.length)return fail(w,'皿の重さがつじつまに合わない',p);
    if(!ok.some(o=>new Set(o).size===3))fail(w,'3つの重さが互いにちがわない',p);
    if(ok.some(o=>sum(o.map((n,i)=>n*p.t[i]))!==p.val))fail(w,'答えの重さが合わない',p);
    if(p.hs.length!==6||new Set(p.hs.map(h=>h.v.join())).size!==6)fail(w,'皿が6種類でない',p);
    if(p.hs.some(h=>sum(h.v)<2||sum(h.v)>4||h.v.filter(Boolean).length<2))fail(w,'皿の上の個数が範囲外',p)},
  grid(p,w){const g=k=>p.qa===k?p.val:p.hs.find(h=>h.at===k)?.val,c=[0,1,2,3,4,5].map(i=>g('c'+i));
    if([0,1].some(r=>g('r'+r)!==sum(c.slice(r*3,r*3+3)))||[0,1,2].some(i=>g('t'+i)!==c[i]+c[i+3]))fail(w,'縦横の計が合わない',p);
    if(!p.qa&&sum(c)!==p.val)fail(w,'全体の合計が合わない',p)},
  magic(p,w){const g=k=>p.qa===k?p.val:p.hs.find(h=>h.at===k)?.val,c=[0,1,2,3,4,5,6,7,8].map(i=>g('c'+i));
    if([[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]].some(l=>sum(l.map(i=>c[i]))!==g('s')))fail(w,'魔方陣になっていない',p);
    if(new Set(c).size!==9)fail(w,'同じ数が2回出る',p)},
  word(p,w){
    // 条件の文を読んで、シールの中身（何を足したものか）と合うか
    const people={国語:0,数学:1,英語:2,兄:0,姉:1,弟:2,父:0,母:1,子:2,月:0,火:1,水:2};
    const read=s=>{
      if(p.road){const[,a,b]=/^(.+?)から(.+?)まで/.exec(s),i=p.road.indexOf(a),j=p.road.indexOf(b);return[0,1,2].map(k=>+(k>=i&&k<j))}
      if(p.nm[0]==='箱'){const box=/箱(に|だけ)/.test(s),both=/本と辞書を1冊ずつ/.test(s);
        return[+box,both?1:+(/(?<!辞)本(\d)冊/.exec(s)?.[1]||0),both?1:+(/辞書(\d)冊/.exec(s)?.[1]||0)]}
      if(p.nm.length===2)return p.nm.map(n=>+(new RegExp(n+'(\\d)').exec(s)?.[1]||0));
      if(/^3|^３/.test(s))return[1,1,1];
      const t=s.replace(/（.*）|年齢|合計|月より多く/g,m=>m==='月より多く'?m:''),keys=Object.keys(people).filter(k=>p.nm.includes(k)).filter(k=>t.includes(k)).sort((a,b)=>t.indexOf(a)-t.indexOf(b)),v=[0,0,0];
      keys.forEach((k,i)=>v[people[k]]=i&&/より|差/.test(t)?-1:1);return v};
    for(const h of[...p.hs,{s:p.ask,v:p.t}]){const v=read(h.s);if(v.join()!==h.v.join())fail(w,`文とシールの中身が合わない「${h.s}」`,p)}
    if(p.hs.some(h=>h.s===p.ask))fail(w,'答えがそのまま条件に出ている',p)}};

/* 見極め：「解ける」の答えを、問題文の数字だけから計算し直す */
const JUDGE_OK=[
  ([n,m])=>(n-1)*m, ([,s])=>s/3, ([n])=>n-1, ([f,c])=>f-c, ([a,b,n,L])=>(L-a*n)/(b-a),
  ([a,b,s,c,d,t])=>a===c?(t-s)/(d-b):NaN, ([g,,s])=>undefined, ([n,o,i])=>n-o+i, ([L,d])=>(L/2+d)/2, ([s])=>s];
JUDGE_OK[6]=q=>{const[g]=q,s=q.at(-1);return(s+g)/2};
function judge(p,lv,w){
  const no=+p.id.match(/\d+$/)[0],g=JUDGE_KINDS.indexOf(p.v);
  if(JUDGE_BY_LEVEL[lv]&&!JUDGE_BY_LEVEL[lv][g].includes(no))fail(w,'この難易度で使わないひな形が出た',p);
  if(p.v==='ok'){if(!pos(p.val))fail(w,'答えが1以上の整数でない',p);
    const v=JUDGE_OK[no](p.q.match(/\d+/g).map(Number));if(v!==p.val)fail(w,`ひな形${p.id}の答えが問題文と合わない（${v}と${p.val}）`,p)}
  if(!p.u&&!/いくつ？$/.test(p.q))fail(w,'答えの単位がない',p);
  if(!p.why)fail(w,'理由の説明がない',p);
  for(const m of(p.q+p.why).matchAll(/undefined|NaN|-\d/g))fail(w,'文に壊れた数字がある '+m[0],p);
  for(const m of p.why.matchAll(/([(\d][\d()＋−×÷]*[＋−×÷][\d()＋−×÷]*) ＝ (\d+)/g))if(evaluate(m[1])!==+m[2])fail(w,'理由の中の式が合わない '+m[0],p)}

/* ---- 実行 ---- */
const T={shape:'図形（直角）',angle:'図形（三角形）',scale:'はかり',grid:'表（2×3）',magic:'表（魔方陣）',word:'文章題',judge:'見極め',order:'出題の順番と割合'};
const strArg=k=>{const i=process.argv.indexOf('--'+k);return i<0?'':process.argv[i+1]||''},TYPE=strArg('type');
if(TYPE&&!T[TYPE]){console.error('--type は '+Object.keys(T).join(' / ')+' のどれか');process.exit(2)}
if(!ONLY||!TYPE){ // 難易度と種類ごとに分けて、同時に調べる
  const jobs=[1,2,3].filter(l=>!ONLY||l===ONLY).flatMap(l=>Object.keys(T).filter(t=>!TYPE||t===TYPE).map(t=>[l,t]));
  const outs=[],codes=[],start=Date.now();let next=0;
  const worker=async()=>{while(next<jobs.length){const i=next++,[l,t]=jobs[i];outs[i]='';
    codes[i]=await new Promise(ok=>{const c=spawn(process.execPath,[process.argv[1],'--level',l,'--type',t,'--n',N,'--seed',SEED]);
      c.stdout.on('data',d=>outs[i]+=d);c.stderr.on('data',d=>outs[i]+=d);c.on('close',ok)})}};
  await Promise.all(Array.from({length:availableParallelism()},worker));
  const ng=codes.filter(c=>c!==0).length;
  console.log(`乱数の種 ${SEED}、各${N}問\n`+outs.join('')+`${ng?`結果：不合格（${ng}項目）`:`結果：合格（${jobs.length}項目、食い違い0件）`}　${((Date.now()-start)/1000).toFixed(0)}秒`);
  process.exit(ng?1:0)}

const lv=ONLY,L=LV[lv].n,w=`${L}・${T[TYPE]}`;let slow=0,info='';
const make=k=>{const t=performance.now(),p=makeProblem(k,lv,random);slow=Math.max(slow,performance.now()-t);return p};
if(TYPE==='judge'){
  const ids={},vs={};
  for(let i=0;i<N;i++){const p=make('judge');judge(p,lv,w);ids[p.id]=(ids[p.id]||0)+1;vs[p.v]=(vs[p.v]||0)+1}
  const want=JUDGE_BY_LEVEL[lv]?sum(JUDGE_BY_LEVEL[lv].map(a=>a.length)):30;
  if(N>=1000){if(Object.keys(ids).length!==want)fail(w,`ひな形が${want}種そろわない`);if(JUDGE_KINDS.some(k=>Math.abs(vs[k]/N-1/3)>.07))fail(w,'3つの判定がほぼ3分の1ずつでない')}
  info=`ひな形 ${Object.keys(ids).length}/${want}種　解ける${vs.ok} 足りない${vs.lack} 成り立たない${vs.bad}`;
}else if(TYPE==='order'){
  let last='';
  for(let i=0;i<N;i++){const o=dealKinds(last,random);if([...o].sort().join()!==[...KINDS].sort().join())fail(w,'5ジャンルが1問ずつでない');if(o[0]===last)fail(w,'最初のジャンルが前回と同じ');last=o[0]}
  let tri=0,mag=0;for(let i=0;i<N;i++){tri+=!!make('fig').line;mag+=!!make('table').magic} // 4.1の割合
  if(N>=1000&&(Math.abs(tri/N-1/3)>.07||Math.abs(mag/N-1/2)>.07))fail(w,'図形・表の出る割合が仕様とちがう');
  info=`三角形${(tri/N*100).toFixed(0)}% 魔方陣${(mag/N*100).toFixed(0)}%`;
}else{
  const cards={};
  for(let i=0;i<N;i++){const p=make(TYPE);common(TYPE,lv,p,w);SEM[TYPE](p,w);const n=p.b.s.filter(i=>!p.hs[i].k).length;cards[n]=(cards[n]||0)+1}
  info='最短の枚数 '+Object.entries(cards).map(([k,v])=>`${k}枚:${v}`).join(' ')}
console.log(`${total?'×':'○'} ${w}　${info}　1問の作成 最長${slow.toFixed(0)}ミリ秒`);
for(const[k,{n,p}]of errors){console.log(`   × ${k}　${n}件`);if(p)console.log('     例: '+JSON.stringify(p).slice(0,900))}
process.exit(total?1:0);
