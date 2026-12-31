/* 進行・タイム・一時停止・記録の計算（設計書2章・6章）。画面には触らない。
   画面は、下の関数を呼んだあとに state を見て描く。emit には音の名前が届く（鳴らすのは sound.js） */
import{pickWord}from'./word.js';
import{makeProblem,dealKinds,LV}from'./generate.js';
import{combo,explain}from'./solve.js';

const FEE={wrong:10,wrongJudge:20,give:30}; // 加算の秒数（設計書2.1）
const REASON={lack:'足りない',bad:'成り立たない'};

/* 開いている間だけの記録。検査用。本番は store.js の記録を渡す */
export function memoryRecords(){
  const m={};const of=lv=>m[lv]??={best:0,streak:0,max:0};
  return{get:lv=>({...of(lv)}),set:(lv,k,v)=>{of(lv)[k]=v}}}

export function createGame({now=()=>performance.now(),random=Math.random,records=memoryRecords(),emit=()=>{},make=makeProblem,level=2}={}){
  const S={view:'home',level,paused:'',five:false,i:0,qs:[],ans:'',done:false,gave:false,msg:'',result:null};
  let kinds=[],lastFirst='',lastWord='';
  const Q=()=>S.qs[S.i],P=()=>Q().p;
  const question=k=>({p:make(k,S.level,random),think:0,since:null,fee:0,miss:0,clean:true,flips:0});
  const run=()=>{Q().since=now()},stop=()=>{const q=Q();if(q.since!==null){q.think+=(now()-q.since)/1000;q.since=null}};
  const think=q=>q.think+(q.since===null?0:(now()-q.since)/1000);
  const time=q=>think(q)+q.fee+q.miss;
  const total=()=>S.qs.reduce((a,q)=>a+time(q),0);
  const active=()=>S.view==='play'&&!S.paused&&!S.done;
  const enter=()=>{Object.assign(S,{view:'play',ans:'',done:false,gave:false,msg:'',paused:''});run()};
  const put=(k,v)=>records.set(S.level,k,v);
  const good=()=>S.qs.filter(q=>q.clean).length;

  function home(){Object.assign(S,{view:'home',paused:'',qs:[],i:0,done:false,ans:'',msg:'',result:null});kinds=[]}
  function setLevel(n){if(S.view!=='home'||!LV[n])return;S.level=n;emit('key')}
  /* 5問：カウントを始める。問題はカウントの間に1問ずつ作っておく */
  function startFive(){if(S.view!=='home'&&S.view!=='end')return;home();kinds=dealKinds(lastFirst,random);lastFirst=kinds[0];S.view='count';S.five=true}
  function prepareOne(){if(S.view==='count'&&S.qs.length<kinds.length)S.qs.push(question(kinds[S.qs.length]));return S.view==='count'&&S.qs.length<kinds.length}
  function countDone(){if(S.view!=='count')return;while(prepareOne());S.i=0;enter();emit('go')}
  function startOne(kind){if(S.view!=='home')return;S.five=false;S.i=0;S.qs=[question(kind)];enter();emit('start')}

  function flip(i){if(!active())return;const h=P().hs[i];if(!h||h.open||h.lock)return;h.open=true;Q().fee+=h.cost;Q().flips++;S.msg='';emit('flip')}
  function press(k){ // 0〜9、del：1文字消す、clear：全部消す、lack・bad：見極めの理由
    if(!active())return;
    const n=REASON[S.ans]?'':S.ans;
    if(REASON[k]){if(P().kind!=='judge')return;S.ans=S.ans===k?'':k}
    else if(k==='clear')S.ans='';else if(k==='del')S.ans=n.slice(0,-1);
    else if(/^\d$/.test(k)){if(n.length<5)S.ans=n==='0'?k:n+k}else return;
    S.msg='';emit('key')}
  function wrong(sec,msg){const q=Q();q.miss+=sec;q.clean=false;if(S.five)put('streak',0);S.msg=msg}
  function answer(){
    if(!active()||!S.ans)return;const p=P(),a=S.ans,num=!REASON[a],v=p.v||'ok';
    if(v==='ok'?num&&+a===p.val:a===v){finish(false);emit('ok');return}
    if(num&&v==='ok')wrong(FEE.wrong,`${a}${p.u} ではありません +${FEE.wrong}秒`);
    else wrong(FEE.wrongJudge,`${num?'数字では答えられません':`「${REASON[a]}」ではありません`} +${FEE.wrongJudge}秒`);
    S.ans='';emit('ng')}
  function give(){if(!active())return;wrong(FEE.give,'');finish(true);emit('give')}
  function finish(gave){
    stop();S.done=true;S.gave=gave;const q=Q(),p=q.p;q.gave=gave;
    if(S.five&&q.clean){const r=records.get(S.level),n=r.streak+1;put('streak',n);if(n>r.max)put('max',n)}
    // 最短の解き方に使うシールを、加算なしで見せる
    p.hs.forEach((h,i)=>{if(p.b.s.includes(i)&&!h.open){h.open=true;h.free=true}});
    S.msg=gave?`答えは ${REASON[p.v]?'こちら':p.val+p.u}`:S.five&&q.clean?`正解　連続${records.get(S.level).streak}問`:'正解'}
  function next(){
    if(S.view!=='play'||!S.done||S.paused)return;
    if(S.i<S.qs.length-1){S.i++;enter()}else if(S.five)results();else home()}
  function results(){
    const t=total(),old=records.get(S.level).best,isBest=!old||t<old;if(isBest)put('best',t);
    lastWord=pickWord(S.qs.map(q=>({kind:q.p.kind,think:q.think,fee:q.fee,miss:q.miss,clean:q.clean,gave:q.gave})),lastWord,random);
    S.view='end';S.result={total:t,old,isBest,good:good(),word:lastWord};emit('end')}

  /* 止める。why は pause / how / quit。答えを見ているときは quit だけ */
  function pause(why='pause'){if(S.view!=='play'||(S.done&&why!=='quit'))return;stop();S.paused=why;emit(why==='pause'?'give':'flip')}
  function resume(){if(!S.paused)return;S.paused='';if(!S.done)run();emit('start')}
  function quit(){if(S.view==='count'||S.paused==='quit'){home();emit('give')}}
  /* 別のアプリへ移ったとき */
  function hide(){if(S.view==='count')home();else if(S.view==='play'&&!S.paused&&!S.done){stop();S.paused='pause'}}

  /* 答え画面の説明（設計書4.6） */
  function review(){
    const q=Q(),p=q.p;if(!p.b)return null;
    const seen=p.hs.map((h,i)=>i).filter(i=>p.hs[i].open&&!p.hs[i].free);
    const mine=combo(seen.map(i=>p.hs[i].v),p.t)?explain(p,seen):null,m=mine&&!mine.hard&&!(mine.d?.length>5)?mine:null;
    return{mine:m,best:explain(p,p.b.s),fee:q.fee,bestCost:p.b.cost,same:q.fee===p.b.cost}}

  return{state:S,question:Q,time,think,total,review,records:()=>records.get(S.level),
    home,setLevel,startFive,prepareOne,countDone,startOne,flip,press,answer,give,next,pause,resume,quit,hide}}
