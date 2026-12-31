/* 進行・タイム・記録の検査（設計書10.1）。使い方: node tools/check-game.mjs */
import assert from'node:assert/strict';
import{createGame,memoryRecords}from'../src/game.js';
import{createStore}from'../src/store.js';
import{createSound}from'../src/sound.js';
import{wordsFor,pickWord}from'../src/word.js';
import{KINDS,NAMES}from'../src/generate.js';

let t=0;const wait=s=>{t+=s*1000},near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} と ${b} が合わない`);
const setup=()=>{const records=memoryRecords(),sounds=[];return Object.assign(createGame({now:()=>t,records,emit:n=>sounds.push(n)}),{rec:records,sounds})};
const type=(g,s)=>{for(const c of String(s))g.press(c)};
const solve=g=>{const p=g.question().p;p.v&&p.v!=='ok'?g.press(p.v):type(g,p.val);g.answer();assert.ok(g.state.done,'正しい答えで正解にならない')};
const miss=g=>{const p=g.question().p;type(g,p.val===99999?1:99999);g.answer();assert.ok(!g.state.done)};
const five=(g,f=solve)=>{g.startFive();g.countDone();for(let i=0;i<5;i++){f(g,i);g.next()}assert.equal(g.state.view,'end')};
const until=(g,ok)=>{for(;;){g.startOne(KINDS[Math.random()*5|0]);if(ok(g.question().p))return;g.pause('quit');g.quit()}};

const disk=()=>{const m=new Map;return{m,getItem:k=>m.get(k)??null,setItem:(k,v)=>void m.set(k,String(v))}};

/* 鳴らす代わりに、音の高さと始まり・終わりを書き取る */
const recorder=()=>{const notes=[],param={setValueAtTime(){},linearRampToValueAtTime(){}};
  return{notes,Context:class{state='running';currentTime=0;createOscillator(){const n={};notes.push(n);return{frequency:{set value(v){n.hz=v}},set type(v){n.type=v},connect(){},start(t){n.from=t},stop(t){if(t===undefined)n.cut=true;else n.to=t}}}createGain(){return{gain:param,connect(){}}}}}};
const NAME={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
/* 設計書5.6の書き方「E6(2)」を、高さと長さに直す */
const score=(s,u)=>{let at=0;const o=[];for(const[,n,oct,len]of s.matchAll(/([A-G]♭?|休み)(\d?)\(([\d.]+)\)/g)){if(n!=='休み')o.push([440*2**((12*(+oct+1)+NAME[n[0]]-(n[1]?1:0)-69)/12),at*u]);at+=+len}return[o,at*u]};

const T={
'カウント中は進まず、1問目が出てから計る'(){const g=setup();g.startFive();wait(3);assert.equal(g.state.view,'count');near(g.total(),0);g.prepareOne();wait(1);near(g.total(),0);g.countDone();near(g.total(),0);wait(2);near(g.total(),2)},
'5ジャンルが1問ずつ出て、続けると最初が変わる'(){const g=setup();let last='';for(let i=0;i<40;i++){const seen=[];five(g,g=>{seen.push(g.question().p.kind);solve(g)});assert.deepEqual([...seen].sort(),[...KINDS].sort());assert.notEqual(seen[0],last);last=seen[0]}},
'考えた時間＋めくり＋まちがいが、合計と合う'(){const g=setup();let want=0;
  g.startFive();g.countDone();for(let i=0;i<5;i++){const p=g.question().p;wait(4);want+=4;p.hs.forEach((h,k)=>{if(!h.k&&!h.lock&&k%2){g.flip(k);g.flip(k);want+=h.cost}});
    if(i===1){miss(g);want+=p.v&&p.v!=='ok'?20:10}if(i===2){g.give();want+=30}else solve(g);wait(50);g.next()}
  near(g.total(),want);near(g.state.result.total,want)},
'めくれないシールは押しても変わらない'(){const g=setup();until(g,p=>p.hs.some(h=>h.lock));const p=g.question().p,i=p.hs.findIndex(h=>h.lock);g.flip(i);assert.ok(!p.hs[i].open);assert.equal(g.question().fee,0)},
'一時停止・遊び方・やめる確認の間は進まず、入力も受けない'(){for(const w of['pause','how','quit']){const g=setup();g.startOne('scale');wait(3);g.press('4');g.pause(w);wait(60);g.press('5');g.flip(0);g.answer();g.give();near(g.total(),3);assert.equal(g.state.ans,'4');assert.ok(!g.state.done);g.resume();wait(1);near(g.total(),4);assert.equal(g.state.ans,'4')}},
'停止からやめる確認へ移り、いいえで問題に戻る'(){const g=setup();g.startOne('table');wait(2);g.pause('pause');wait(9);g.pause('quit');wait(9);assert.equal(g.state.paused,'quit');g.resume();wait(1);near(g.total(),3)},
'答えを見ている間は進まず、やめる確認から答えに戻れる'(){const g=setup();g.startOne('fig');wait(2);solve(g);wait(9);g.pause('pause');assert.equal(g.state.paused,'');g.pause('quit');g.resume();wait(5);assert.ok(g.state.done);near(g.total(),2);g.next();assert.equal(g.state.view,'home')},
'別のアプリへ移ると止まる。カウント中なら最初へ戻る'(){const g=setup();g.startOne('fig');wait(1);g.hide();wait(9);near(g.total(),1);assert.equal(g.state.paused,'pause');const h=setup();h.startFive();h.hide();assert.equal(h.state.view,'home');h.countDone();assert.equal(h.state.view,'home')},
'正答率と自己ベスト'(){const g=setup();five(g,(g,i)=>{wait(10);if(i<2)miss(g);if(i===2)g.give();else solve(g)});assert.equal(g.state.result.good,2);assert.ok(g.state.result.isBest);
  const b=g.records().best;five(g,g=>{wait(1);solve(g)});assert.equal(g.state.result.good,5);near(g.records().best,5);assert.equal(g.state.result.old,b);five(g,g=>{wait(2);solve(g)});assert.ok(!g.state.result.isBest);near(g.records().best,5)},
'連続正解：まちがいと答えを見るで0に戻り、最高は残る'(){const g=setup();five(g);assert.equal(g.records().streak,5);g.startFive();g.countDone();solve(g);g.next();assert.equal(g.records().streak,6);miss(g);assert.equal(g.records().streak,0);solve(g);assert.equal(g.records().streak,0,'まちがえた問題は数えない');g.next();solve(g);assert.equal(g.records().streak,1);g.next();g.give();assert.equal(g.records().streak,0);assert.equal(g.records().max,6)},
'途中でやめても連続は残り、ベストには入らない'(){const g=setup();g.startFive();g.countDone();solve(g);g.next();g.pause('quit');g.quit();assert.equal(g.state.view,'home');assert.equal(g.records().streak,1);assert.equal(g.records().best,0)},
'1問だけのときは記録に入れない'(){const g=setup();g.startOne('word');solve(g);g.next();assert.deepEqual(g.records(),{best:0,streak:0,max:0});five(g);g.home();g.startOne('word');miss(g);assert.equal(g.records().streak,5)},
'記録が難易度どうしで混ざらない'(){const g=setup();g.setLevel(1);five(g);g.home();g.setLevel(3);assert.deepEqual(g.records(),{best:0,streak:0,max:0});g.setLevel(1);assert.equal(g.records().streak,5)},
'見極めの加算と、理由の選び直し'(){const g=setup();until(g,p=>p.v==='lack');g.press('bad');g.answer();assert.equal(g.question().miss,20);type(g,7);g.answer();assert.equal(g.question().miss,40);g.press('lack');g.press('lack');assert.equal(g.state.ans,'');g.press('lack');g.press('del');assert.equal(g.state.ans,'');g.press('lack');g.press('5');assert.equal(g.state.ans,'5');
  const h=setup();until(h,p=>p.v==='ok');h.press('lack');h.answer();assert.equal(h.question().miss,20);type(h,99999);h.answer();assert.equal(h.question().miss,30)},
'DELは1文字、Cは全部消す。0は先頭に残らない'(){const g=setup();g.startOne('scale');type(g,'0123456');assert.equal(g.state.ans,'12345');g.press('del');assert.equal(g.state.ans,'1234');g.press('clear');assert.equal(g.state.ans,'');g.press('lack');assert.equal(g.state.ans,'')},
'答えの説明：最短で解けば「同じ」になる'(){const g=setup();for(let n=0;n<200;n++){until(g,p=>p.b);const p=g.question().p;p.b.s.filter(i=>!p.hs[i].k).forEach(i=>g.flip(i));solve(g);const r=g.review();assert.ok(r.same&&r.mine&&r.best);g.next()}},
'音：正答率ごとの曲が設計書の楽譜どおりで、音が重ならない'(){const one=s=>s.split(' ').map(n=>n+'(1)').join(' ');
  const low='E5(2) D5(1) C5(3) D5(2) E5(1) G5(5)',mid='C5(1) E5(1) G5(2) A5(1) G5(1) E5(2) G5(2) C6(5)';
  const want=[['C5(2) B4(2) B♭4(2) A4(3) 休み(1) G4(1.5) 休み(0.5) C4(1.5) 休み(0.5) C4(3)',.085],[low,.085],[low,.085],[mid,.08],[mid,.08],[one('C5 E5 G5 C6 F5 A5 C6 F6 G5 B5 D6 G6')+' E6(2) D6(1) E6(1) G6(2) 休み(1) G6(1) C7(6)',.075]];
  want.forEach(([s,u],good)=>{const r=recorder();createSound({Context:r.Context}).jingle(good);const[sc,len]=score(s,u);assert.equal(r.notes.length,sc.length);
    r.notes.forEach((n,i)=>{near(n.hz,sc[i][0]);near(n.from-.005,sc[i][1]);assert.equal(n.type,'square');if(i)assert.ok(r.notes[i-1].to<=n.from+1e-9,'音が重なる')});assert.ok(r.notes.at(-1).to<=len+.02)})},
'音：次の音で前の曲を止める。OFFでは鳴らない。鳴らせない端末でも止まらない'(){const r=recorder(),s=createSound({Context:r.Context});s.jingle(5);const n=r.notes.length;s.se('key');assert.ok(r.notes.slice(0,n).every(x=>x.cut));s.on=false;assert.ok(r.notes.every(x=>x.cut));const m=r.notes.length;s.se('ok');s.jingle(3);assert.equal(r.notes.length,m);
  for(const C of[undefined,class{constructor(){throw new Error('だめ')}}]){const z=createSound({Context:C});z.se('ok');z.jingle(0);z.stop()}},
'音：できごとに合った音が出て、正解の数で曲が決まる'(){const g=setup();g.startFive();g.countDone();for(let i=0;i<5;i++){if(i===0)miss(g);if(i===1)g.give();else solve(g);g.next()}
  assert.deepEqual(g.sounds.filter(x=>x!=='key'),['go','ng','ok','give','ok','ok','ok','end']);assert.equal(g.state.result.good,3)},
'ひとこと：どんな結果でも必ず出て、言い切らない。言ってはいけない言葉がない'(){const seen=new Set,ends={};let n=0;const r=()=>Math.random();
  for(let i=0;i<60000;i++){const ks=[...KINDS].sort(()=>r()-.5),wide=r()<.5?90:8,qs=ks.map(kind=>{const x=r(),gave=x<.12,miss=gave?30:x<.3?10:0;return{kind,think:.5+r()*wide,fee:r()<.4?0:Math.ceil(r()*20),miss,clean:!miss,gave}});
    const T=q=>q.think+q.fee+q.miss,W=wordsFor(qs),max=Math.max(...qs.map(T)),min=Math.min(...qs.map(T));assert.ok(W.length);
    for(const w of W){seen.add(w);n++;const end=/(のかも。|ようです。|と言えそうです。|ではないでしょうか。|のでしょうか。|ように見えます。|のかもしれません。|？|気がします。|ころでしょうか。)$/.exec(w);assert.ok(end,'言い切っている: '+w);const kindless=w.replace(/「.+」/,'');ends[end[1]]??=kindless;assert.equal(ends[end[1]],kindless,'結び方が重なる');assert.ok(!w.includes('、'),w);assert.ok(w.length<=44,w);assert.doesNotMatch(w,/脳|頭がい|頭の回転|IQ|老化|認知|予防|健康|疲れ|ストレス|性格|能力|才能|診断|効果|効きます/);
      // 前半の事実が、結果と合っているか
      if(/一度もめくらず/.test(w))assert.ok(qs.every(q=>!q.fee&&!q.gave));if(/5問とも/.test(w))assert.ok(qs.every(q=>q.clean));
      if(/最後は自分で/.test(w))assert.ok(qs.some(q=>!q.clean)&&qs.every(q=>!q.gave));if(/答えを見て/.test(w))assert.ok(qs.some(q=>q.gave));
      const k=/いちばん時間を使ったのは「(.+)」/.exec(w),f=/いちばん速かったのは「(.+)」/.exec(w);if(k)assert.equal(k[1],NAMES[qs.find(q=>T(q)===max).kind]);if(f)assert.equal(f[1],NAMES[qs.find(q=>T(q)===min).kind]);
      if(/長かったのは1問目/.test(w))assert.equal(T(qs[0]),max);if(/速かったのは5問目/.test(w))assert.equal(T(qs[4]),min);
      const a=qs.reduce((s,q)=>s+q.think,0),b=qs.reduce((s,q)=>s+q.fee,0);if(/めくった秒数が多め/.test(w))assert.ok(b>a);if(/じっくり考えた/.test(w))assert.ok(a>b*3)}
    if(W.length>1)assert.notEqual(pickWord(qs,W[0]),W[0])}
  const same=KINDS.map(kind=>({kind,think:5,fee:2,miss:0,clean:false,gave:false}));assert.ok(wordsFor(same).length);
  assert.ok(seen.size>=8+KINDS.length*2-1,`出た言葉 ${seen.size}種`)},
'ひとこと：5問の結果で1つ決まり、保存は増えない'(){const d=disk(),st=createStore(()=>d),g=createGame({now:()=>t,records:st.records});five(g,(g,i)=>{wait(1+i);if(i===2)g.give();else solve(g)});const w=g.state.result.word;assert.ok(wordsFor(g.state.qs.map(q=>({...q,kind:q.p.kind}))).includes(w));assert.ok(!JSON.stringify([...d.m]).includes(w));assert.ok([...d.m.keys()].every(k=>/^ikinuki\.(best|streak|max)\.normal$/.test(k)))},
'保存：閉じて開いても残り、難易度どうしで混ざらない'(){const d=disk(),a=createStore(()=>d);const g=createGame({now:()=>t,records:a.records,level:3});five(g,g=>{wait(2);solve(g)});a.level=3;a.sound=false;
  const b=createStore(()=>d);near(b.records.get(3).best,10);assert.equal(b.records.get(3).streak,5);assert.equal(b.records.get(3).max,5);assert.equal(b.level,3);assert.equal(b.sound,false);assert.deepEqual(b.records.get(2),{best:0,streak:0,max:0});
  assert.deepEqual([...d.m.keys()].sort(),['best.hard','level','max.hard','sound','streak.hard'].map(k=>'ikinuki.'+k))},
'保存：初めてのときと、値が壊れているときは初期値'(){for(const v of[null,'','NaN','-3','abc','1e999','{}','Infinity','undefined','５']){const d=disk();if(v!==null)for(const k of['best','streak','max'])for(const n of['easy','normal','hard'])d.setItem(`ikinuki.${k}.${n}`,v);if(v!==null){d.setItem('ikinuki.level',v);d.setItem('ikinuki.sound',v)}
  const s=createStore(()=>d);for(const l of[1,2,3])assert.deepEqual(s.records.get(l),{best:0,streak:0,max:0},String(v));assert.equal(s.level,2);assert.equal(s.sound,true)}},
'保存：1つ壊れても、ほかの記録は残る'(){const d=disk();d.setItem('ikinuki.best.normal','壊れた');d.setItem('ikinuki.max.normal','12');d.setItem('ikinuki.best.easy','70.25');const s=createStore(()=>d);assert.deepEqual(s.records.get(2),{best:0,streak:0,max:12});assert.equal(s.records.get(1).best,70.25)},
'保存できない端末でも、最後まで遊べる'(){for(const f of[()=>{throw new Error('禁止')},()=>undefined,()=>({getItem:()=>null,setItem(){throw new Error('満杯')}})]){const s=createStore(f),g=createGame({now:()=>t,records:s.records,level:s.level});five(g,g=>{wait(1);solve(g)});near(s.records.get(2).best,5);assert.equal(s.records.get(2).streak,5);s.level=1;assert.equal(s.level,1);s.sound=false;assert.equal(s.sound,false)}},
};
let ng=0;for(const[n,f]of Object.entries(T)){try{f();console.log('○ '+n)}catch(e){ng++;console.log('× '+n+'\n   '+(e.stack||e).split('\n').slice(0,4).join('\n   '))}}
console.log(ng?`結果：不合格（${ng}項目）`:`結果：合格（${Object.keys(T).length}項目）`);process.exit(ng?1:0);
