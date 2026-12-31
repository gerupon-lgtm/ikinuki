/* 問題を作る部分（設計書4章）。画面には触らない。
   使い方: makeProblem('fig', 2) / dealKinds(前回の最初のジャンル) */
import{dot,best,explain}from'./solve.js';
import{JUDGE_KINDS,JUDGE_BY_LEVEL,judgeTemplates}from'./judge-data.js';

let rnd=Math.random,lv=2; // makeProblem の間だけ使う。検査では乱数を差し替えて、同じ問題を再現する
const R=(a,b)=>a+Math.floor(rnd()*(b-a+1)),pick=a=>a[R(0,a.length-1)];
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=R(0,i);[a[i],a[j]]=[a[j],a[i]]}return a};
export const NAMES={fig:'図形',scale:'はかり',table:'表',word:'文章題',judge:'見極め'},KINDS=Object.keys(NAMES);
/* n:名前 lo〜hi:最短の枚数 st:手数の上限 lk:めくれないシールの増減（設計書2.4） */
export const LV={1:{n:'やさしい',lo:2,hi:2,st:2,lk:-1},2:{n:'ふつう',lo:2,hi:5,st:3,lk:0},3:{n:'むずかしい',lo:3,hi:5,st:4,lk:1}};

function finish(p,x,locks){const{lo,hi,st,lk}=LV[lv];locks=Math.max(0,locks+lk); // 秒数とロックを割り当て、遊べる問題だけ通す
  p.hs.forEach(h=>{h.val=dot(h.v,x);h.cost=h.k?0:pick([2,3,4,6]);h.lock=false;h.open=!!h.k});if(p.hs.some(h=>h.val<=0))return null;
  shuf(p.hs.filter(h=>!h.k)).slice(0,locks).forEach(h=>h.lock=true);
  p.val=dot(p.t,x);p.b=best(p.hs,p.t);const nb=p.b?p.b.s.filter(i=>!p.hs[i].k).length:0;if(nb<lo||nb>hi)return null;
  const e=explain(p,p.b.s);return e&&!e.hard&&(e.f||e.d.length<=st)?p:null}
const until=f=>{for(;;){const p=f();if(p)return p}};

/* 図形：頂点を「区切りの番号」で持つ */
const SH=[[2,2,'00 20 21 11 12 02'],[3,3,'00 30 31 11 12 22 23 03'],[3,2,'10 20 21 31 32 02 01 11'],[3,3,'00 10 11 21 22 32 33 03'],[3,2,'00 10 11 21 20 30 32 02'],[3,2,'00 20 21 31 32 12 11 01'],[3,3,'10 20 21 31 32 22 23 13 12 02 01 11'],[2,3,'00 20 21 11 12 22 23 03'],[3,2,'00 30 31 21 22 12 11 01']];
const MAKE={
fig:()=>R(0,2)?MAKE.shape():MAKE.angle(),
angle:()=>until(()=>{ // 三角形を1本の線で分けた形。[左下, 左上, 右上, 180]
  const x=[R(6,15)*5,R(3,12)*5,R(3,12)*5,180];const cc=180-x[0]-x[1]-x[2],ad=180-x[0]-x[1];if(cc<20||Math.abs(ad-90)<15||Math.abs(cc-90)<15)return null; // 直角とまぎらわしい角は出さない
  // 分ける線は、実際に鋭角・鈍角になる側へはっきり傾ける
  const g=ad<90,F=(l,r)=>g?l:r,A=[{v:[1,0,0,0],x:F(74,56),y:183},{v:[0,1,0,0],x:F(145,123),y:110},{v:[0,0,1,0],x:F(217,195),y:110},{v:[-1,-1,-1,1],x:F(284,266),y:183},{v:[-1,-1,0,1],x:F(175,108),y:183},{v:[1,1,0,0],x:F(232,165),y:183}],m=R(0,1);
  if(m)A.forEach(a=>a.x=340-a.x);const k=R(0,5),X=n=>m?340-n:n;
  const p={kind:'fig',u:'度',pt:[[X(170),20],[X(20),205],[X(320),205]],line:`M${X(170)} 20L${X(F(208,132))} 205`,q:{x:A[k].x,y:A[k].y},t:A[k].v,hs:[...A.filter((_,i)=>i!==k),{v:[0,0,0,1],k:true}],ask:'「？」の角は、何度？',note:'三角形と一直線は180度。図の角度は不正確。'};
  return finish(p,x,R(0,1))}),
shape:()=>until(()=>{
  let[nx,ny,s]=pick(SH),P=s.split(' ').map(a=>[+a[0],+a[1]]);
  if(R(0,1))P=P.map(([a,b])=>[nx-a,b]);if(R(0,1))P=P.map(([a,b])=>[a,ny-b]);if(R(0,1)){P=P.map(([a,b])=>[b,a]);[nx,ny]=[ny,nx]}
  const x=[...Array(nx+ny)].map(()=>R(2,13)),cut=(n,L)=>{const w=[...Array(n)].map(()=>1+rnd()*.35),t=w.reduce((a,b)=>a+b);let c=0;return[0,...w.map(v=>(c+=v)/t*L)]};
  const X=cut(nx,280),Y=cut(ny,190),pt=P.map(([a,b])=>[30+X[a],25+Y[b]]);
  const E=P.map((a,i)=>{const b=P[(i+1)%P.length],v=Array(nx+ny).fill(0),k=a[0]===b[0]?1:0,o=k?nx:0;for(let j=Math.min(a[k],b[k]);j<Math.max(a[k],b[k]);j++)v[o+j]=1;
    const q=pt[(i+1)%P.length];return{v,x:(pt[i][0]+q[0])/2,y:(pt[i][1]+q[1])/2}});
  const p={kind:'fig',u:'cm',pt,hs:E};
  if(P.length<8||P.length>10||R(0,1)){const k=R(0,E.length-1),e=E[k];p.q={x:e.x,y:e.y};p.t=e.v;p.hs=E.filter((_,i)=>i!==k);p.ask='「？」の辺は、何cm？'}
  else{p.t=E.reduce((s,e)=>s.map((c,i)=>c+e.v[i]),Array(nx+ny).fill(0));p.ask='図形のまわりを1周すると、何cm？';p.round=1}
  const C=[...p.hs,...(p.q?[p.q]:[])];if(C.some((a,i)=>C.some((b,j)=>j>i&&Math.abs(a.x-b.x)<52&&Math.abs(a.y-b.y)<36)))return null; // シールの実寸は48×32。すき間を4ずつ取る
  p.note='角は直角。見た目の長さは当てになりません。';
  return finish(p,x,R(1,2))}),
scale:()=>until(()=>{
  const x=shuf([2,3,4,5,6,7,8,9,11,12]).slice(0,3),vs=new Map;
  while(vs.size<6){const v=[R(0,2),R(0,2),R(0,2)],s=v[0]+v[1]+v[2];if(s>1&&s<5&&v.filter(Boolean).length>1)vs.set(v.join(),v)}
  const t=pick([[1,0,0],[0,1,0],[0,0,1],[1,1,0],[0,1,1],[1,0,1],[1,1,1],[2,0,1],[1,2,0]]);if(vs.has(t.join()))return null;
  const nm=t.map((c,i)=>c?'○△□'[i]:'').filter(Boolean).join('と');
  return finish({kind:'scale',u:'g',t,hs:[...vs.values()].map(v=>({v})),ask:'',eq:t,note:'数字は皿の上の合計。同じ形は同じ重さです。'},x,R(1,2))}),
table:()=>R(0,1)?MAKE.grid():MAKE.magic(),
magic:()=>until(()=>{ // [中央, a, b] で必ず魔方陣になる
  const M=[[1,1,0],[1,-1,-1],[1,0,1],[1,-1,1],[1,0,0],[1,1,-1],[1,0,-1],[1,1,1],[1,-1,0]],x=[R(6,14),R(1,6),R(1,6)],vals=M.map(v=>dot(v,x));if(Math.min(...vals)<1||new Set(vals).size<9)return null;
  const k=R(0,8),hs=M.map((v,i)=>({v,at:'c'+i})).filter((_,i)=>i!==k);hs.push({v:[3,0,0],at:'s'});
  return finish({kind:'table',magic:1,u:'',t:M[k],qa:'c'+k,hs,ask:'「？」のマスに入る数は？',note:'縦・横・ななめ、どの列も合計が同じ。'},x,R(2,4))}),
grid:()=>until(()=>{
  const x=[...Array(6)].map(()=>R(2,15)),un=f=>x.map((_,i)=>f(i)?1:0),hs=[];
  for(let i=0;i<6;i++)hs.push({v:un(j=>j===i),at:'c'+i});
  for(let r=0;r<2;r++)hs.push({v:un(j=>(j/3|0)===r),at:'r'+r});for(let c=0;c<3;c++)hs.push({v:un(j=>j%3===c),at:'t'+c});
  const p={kind:'table',u:'',note:'「計」は、枠の中を横・縦に足した数です。'};
  if(R(0,1)){p.t=un(()=>1);p.hs=hs;p.ask='太い枠の中を、全部足すと？'}else{const k=R(0,5);p.t=hs[k].v;p.qa='c'+k;p.hs=hs.filter((_,i)=>i!==k);p.ask='「？」のマスに入る数は？'}
  return finish(p,x,R(2,3))}),
word:()=>until(()=>{
  const T=pick([
  ()=>{const[A,B,c,d,i,m,n]=pick([['りんご','みかん','個','個','くだもの屋での買い物。値引きはありません。',[8,18],[4,12]],['ノート','えんぴつ','冊','本','文房具店での買い物。値引きはありません。',[12,25],[5,11]],['大人','子ども','人','人','動物園の入園料。割引はありません。',[50,90],[20,45]]]),f=(a,b)=>[[a,b],`${A}${a}${c}と${B}${b}${d}で`];return{x:[R(...m)*10,R(...n)*10],u:'円',nm:[A,B],i,h:[f(3,2),f(3,4),f(1,3),f(2,1),f(1,1),f(2,5)],t:[[[1,0],`${A}1${c}は、何円？`],[[0,1],`${B}1${d}は、何円？`]]}},
  ()=>{const m=R(60,88),e=R(50,80);return{x:[m+R(3,12),m,e],u:'点',nm:['国語','数学','英語'],i:'国語・数学・英語のテストを受けました。',h:[[[1,1,0],'国語と数学を足すと'],[[0,1,1],'数学と英語を足すと'],[[1,0,1],'国語と英語を足すと'],[[1,-1,0],'国語が数学より高い分'],[[1,1,1],'3教科を足すと']],t:[[[1,0,0],'国語は、何点？'],[[0,1,0],'数学は、何点？'],[[0,0,1],'英語は、何点？']]}},
  ()=>({x:[R(2,8)*50,R(3,9)*50,R(10,20)*50],u:'g',nm:['箱','本','辞書'],i:'箱に、本や辞書を入れて重さを量ります。本はどれも同じ重さです。',h:[[[1,1,0],'箱に、本1冊を入れると'],[[1,3,0],'箱に、本3冊を入れると'],[[1,0,1],'箱に、辞書1冊を入れると'],[[0,1,1],'本1冊と辞書1冊だけで'],[[1,1,1],'箱に、本と辞書を1冊ずつで']],t:[[[1,0,0],'箱だけでは、何g？'],[[0,1,0],'本1冊は、何g？'],[[0,0,1],'辞書1冊は、何g？']]}),
  ()=>{const y=R(12,30);return{x:[y+R(3,15),y,R(10,35)],u:'枚',nm:['兄','姉','弟'],i:'兄・姉・弟が、カードを集めています。',h:[[[1,1,0],'兄と姉を合わせると'],[[0,1,1],'姉と弟を合わせると'],[[1,0,1],'兄と弟を合わせると'],[[1,-1,0],'兄が姉より多い分'],[[1,1,1],'3人を合わせると']],t:[[[1,0,0],'兄は、何枚？'],[[0,1,0],'姉は、何枚？'],[[0,0,1],'弟は、何枚？']]}},
  ()=>({x:[R(4,25),R(4,25),R(4,25)],u:'分',nm:['東〜中央','中央〜西','西〜港'],road:['東','中央','西','港'],i:'電車が、東・中央・西・港の順に止まります。停車時間は考えません。',h:[[[1,0,0],'東から中央まで'],[[0,0,1],'西から港まで'],[[1,1,0],'東から西まで'],[[0,1,1],'中央から港まで'],[[1,1,1],'東から港まで']],t:[[[0,1,0],'中央から西までは、何分？'],[[1,0,0],'東から中央までは、何分？'],[[0,0,1],'西から港までは、何分？']]}),
  ()=>{const c=R(5,20),m=c+R(24,32),f=m+R(1,7);return{x:[f,m,c],u:'歳',nm:['父','母','子'],i:'父・母・子の3人家族です。',h:[[[1,1,0],'父と母の年齢を足すと'],[[1,0,1],'父と子の年齢を足すと'],[[0,1,1],'母と子の年齢を足すと'],[[1,-1,0],'父と母の年齢の差（父が年上）'],[[1,0,-1],'父と子の年齢の差'],[[1,1,1],'3人の年齢を足すと']],t:[[[1,0,0],'父は何歳？'],[[0,1,0],'母は何歳？'],[[0,0,1],'子は何歳？']]}},
  ()=>({x:[R(2,12)*100,R(2,12)*100,R(2,12)*100],u:'m',nm:['家〜駅','駅〜図書館','図書館〜公園'],road:['家','駅','図書館','公園'],i:'一本道に、家・駅・図書館・公園がこの順に並んでいます。',h:[[[1,0,0],'家から駅まで'],[[0,0,1],'図書館から公園まで'],[[1,1,0],'家から図書館まで'],[[0,1,1],'駅から公園まで'],[[1,1,1],'家から公園まで']],t:[[[0,1,0],'駅から図書館までは何m？']]}),
  ()=>{const a=R(10,30);return{x:[a,a+R(2,15),R(10,40)],u:'ページ',nm:['月','火','水'],i:'月・火・水の3日間、本を読みました。',h:[[[1,1,0],'月と火に読んだ合計'],[[0,1,1],'火と水に読んだ合計'],[[1,0,1],'月と水に読んだ合計'],[[-1,1,0],'火に、月より多く読んだ分'],[[0,0,1],'水に読んだ分']],t:[[[1,1,1],'3日間の合計は、何ページ？'],[[1,0,0],'月に読んだのは、何ページ？'],[[0,1,0],'火に読んだのは、何ページ？']]}}])();
  const[t,ask]=pick(T.t);T.h=T.h.filter(([v])=>v.join()!==t.join());
  return finish({kind:'word',u:T.u,nm:T.nm,road:T.road,t,ask,note:T.i,hs:shuf(T.h).slice(0,5).map(([v,s])=>({v,s}))},T.x,1)}),
judge:()=>{
  const g=R(0,2),a=judgeTemplates(R,pick)[JUDGE_KINDS[g]],no=pick(JUDGE_BY_LEVEL[lv]?.[g]??a.map((_,i)=>i)),j=a[no]();
  // 解けない問題にも単位を出す（単位の有無で正解が分かるのを防ぐ）
  const u=/いくら？$/.test(j.q)?'円':(j.q.match(/何([^何？]+)？$/)||[,''])[1];return{kind:'judge',id:j.v+no,u,val:j.a,v:j.v,q:j.q,why:j.w,hs:[],ask:'答えは？ 出せないなら、理由は？',note:'解けるなら数字を。解けないなら「足りない」か「成り立たない」を選びます。'}}};

/* kind は KINDS のどれか。検査用に shape / angle / grid / magic も指定できる */
export function makeProblem(kind,level=2,random=Math.random){rnd=random;lv=LV[level]?level:2;return MAKE[kind]()}
/* 5ジャンルを1問ずつ。最初のジャンルは前回と変える */
export function dealKinds(lastFirst='',random=Math.random){rnd=random;let o;do o=shuf(KINDS);while(o[0]===lastFirst);return o}
