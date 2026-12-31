/* 描画と操作。ゲームの中身は game.js が持ち、ここは state を見て描くだけ */
import{NAMES,KINDS,LV}from'./generate.js';
import{createGame}from'./game.js';
import{createStore}from'./store.js';
import{createSound}from'./sound.js';
import{createMemo,hit}from'./memo.js';
import{setupUpdate}from'./update.js';
import{VERSION}from'./version.js';

const $=id=>document.getElementById(id);
const store=createStore(),sound=createSound({on:store.sound});
let cheerNow=false;
const game=createGame({records:store.records,level:store.level,emit(name){
  if(name==='end')sound.jingle(S.result.good);else sound.se(name);
  if(name==='ok')cheerNow=true}}),S=game.state;
const REASON={lack:'足りない',bad:'成り立たない'};
const fmt=s=>s<60?s.toFixed(1):Math.floor(s/60)+':'+(s%60).toFixed(1).padStart(4,'0');
const time=s=>fmt(Math.floor(s*10+1e-6)/10); // 切り捨てでそろえる（59.96が「60.0」にならないように）
const wide=t=>`<span class="wide" style="--n:${t.length}">${t}</span>`; // 横倍角（全角文字だけに使う）

/* ---- 部品 ---- */
const LOCK='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2" style="fill:none;stroke:currentColor;stroke-width:2"/><rect x="2.5" y="7" width="11" height="7.5" style="fill:currentColor"/></svg>';
const sticker=(h,i,css='')=>{
  const[cls,text,label]=h.open?[' on',h.val,h.val]:h.lock?[' lock',LOCK,'めくれない']:['','+'+h.cost,`めくる、${h.cost}秒追加`];
  return`<button type="button" class="st${cls}" data-h="${i}" style="${css}" aria-label="${label}"${h.lock&&!h.open?' disabled':''}>${text}</button>`};
const QUESTION='<span class="st q">？</span>';
const pos=o=>`left:${o.x/3.4}%;top:${o.y/2.4}%`;
const figure=p=>`<svg class="pic" viewBox="0 0 340 240" aria-hidden="true"><path d="M${p.pt.map(a=>a.map(n=>n.toFixed(1)).join()).join('L')}Z" style="fill:var(--fill);stroke:var(${p.round?'--mark':'--ink'});stroke-width:${p.round?5:3};stroke-linejoin:miter"/>${p.line?`<path d="${p.line}" style="stroke:var(--ink);stroke-width:3"/>`:''}</svg>${p.hs.map((h,i)=>h.k?'':sticker(h,i,pos(h))).join('')}${p.q?`<span class="st q" style="${pos(p.q)}">？</span>`:''}`;
const SHAPES=['<circle cx="0" cy="-13" r="11" style="fill:var(--s1)"/>','<path d="M0-25L13-2H-13Z" style="fill:var(--s2)"/>','<rect x="-11" y="-24" width="22" height="22" style="fill:var(--s3)"/>'];
const icon=(k,z)=>`<svg class="ic" viewBox="-14 -27 28 28" width="${z}" height="${z}" role="img" aria-label="${'○△□'[k]}">${SHAPES[k]}</svg>`;
const list=(n,f)=>Array.from({length:n},(_,i)=>`<div>${f(i)}</div>`).join('');

const DRAW={
  fig:p=>`<div class="fig">${figure(p)}</div>`,
  scale:p=>`<div class="plates">${p.hs.map((h,i)=>{const L=h.v.flatMap((c,k)=>Array(c).fill(k));
    return`<div><svg class="pan" viewBox="0 0 140 42" role="img" aria-label="${L.map(k=>'○△□'[k]).join('')}">${L.map((k,j)=>`<g transform="translate(${70+(j-(L.length-1)/2)*29} 31)">${SHAPES[k]}</g>`).join('')}<path d="M10 31H130L120 40H20Z" style="fill:var(--ink)"/></svg>${sticker(h,i)}</div>`}).join('')}</div>`,
  table:p=>{const c=at=>{if(p.qa===at)return QUESTION;const i=p.hs.findIndex(h=>h.at===at);return sticker(p.hs[i],i)};
    if(p.magic)return`<div class="tb"><div class="fr">${list(9,i=>c('c'+i))}</div><div>1列の計<br>${c('s')}</div></div>`;
    return`<div class="tb"><i></i><span>横の計</span><div class="fr">${list(6,i=>c('c'+i))}</div><div class="rt">${list(2,i=>c('r'+i))}</div><div class="ct">${list(3,i=>c('t'+i))}</div><span>縦の計</span></div>`},
  word:p=>`${p.road?`<div class="rd">${p.road.map((n,i)=>(i?`<i${p.t[i-1]?' class="g"><b>？</b>':'>'}</i>`:'')+`<span>${n}</span>`).join('')}</div>`:''}<div class="wd">${p.hs.map((h,i)=>`<div><span>${h.s}</span>${sticker(h,i)}</div>`).join('')}</div>`,
  judge:p=>`<p class="tx">${p.q}</p>`};

/* ---- 解き方の説明 ---- */
const label=(p,v)=>p.kind==='scale'?v.flatMap((c,k)=>Array(c).fill(icon(k,20))).join(''):p.nm?v.map((c,i)=>c?p.nm[i]+(c>1?'×'+c:''):'').filter(Boolean).join('＋'):'';
const steps=(p,e)=>!e.d?`<p><b>${e.f}</b></p>`:`<ol class="${p.kind==='scale'&&e.d.length>3?'two':''}">${e.d.map((s,i)=>{
  const scale=p.kind==='scale',v=i===e.d.length-1?`<b>${s.val}${p.u}</b>`:s.val;
  return`<li><div>${scale?label(p,s.v)+' ＝ ':''}${s.e} ＝ ${v}</div>${scale?'':`<span>${label(p,s.v)}</span>`}</li>`}).join('')}</ol>`;
function why(p){
  const r=game.review();if(!r)return`<p><b>${{ok:'解ける',lack:'足りない',bad:'成り立たない'}[p.v]}</b></p><p>${p.why}</p>`;
  const flips=`めくり +${r.fee}秒`,best=`+${r.bestCost}秒`;
  if(r.mine)return`<p>${S.gave?'めくったシールだけで、こう解けます。':'その解き方で合っています。'}</p>${steps(p,r.mine)}<p>${r.same?(S.gave?`めくりは最短の +${r.fee}秒でした。`:`めくりは最短の +${r.fee}秒。見抜きました。`):`${flips}。枠の付いたシールだけでも解けて、${best}でした。`}</p>`;
  return`<p>${S.gave?'枠の付いたシールで、こう解けます。':r.fee>=r.bestCost?`もっと短い道がありました。枠の付いたシールの ${best}です。`:`${flips}だけで正解。確実に解くなら、枠の付いたシールの ${best}です。`}</p>${steps(p,r.best)}`}

/* ---- メモ ---- */
const memo=createMemo($('stage'),{tap:(x,y)=>{const b=hit($('body'),'[data-h]',x,y);if(b){game.flip(+b.dataset.h);draw()}},change:()=>memoKeys()});
function memoKeys(){$('undo').disabled=$('wipe-memo').disabled=memo.empty;$('hint').hidden=S.done;$('hint').style.visibility=memo.empty?'':'hidden'}

/* ---- 音 ---- */
function soundKeys(){for(const b of document.querySelectorAll('.snd')){b.lastElementChild.textContent=sound.on?'音 ON':'音 OFF';b.setAttribute('aria-label',`音 ${sound.on?'オン':'オフ'}`)}}
function toggleSound(){sound.on=store.sound=!sound.on;sound.se('start')}

/* ---- 正解の演出：昔の端末のように、結果が1文字ずつ打ち出される（設計書5.5） ---- */
let typing=0;
const uncheer=()=>{clearTimeout(typing);$('cheer')?.remove()};
function cheer(p){
  uncheer();const lines=[`> 答え ${REASON[p.v]||p.val+p.u}`,'> 照合 ........ OK','スッキリ！'],all=lines.join('').length;
  const el=document.createElement('div');el.id='cheer';el.setAttribute('aria-hidden','true');$('stage').append(el);
  const show=n=>{let k=n;el.innerHTML=lines.map((l,i)=>{if(k<=0)return'';const t=l.slice(0,k);k-=l.length;return`<div>${i<2?t.replace('>','&gt;'):'&gt; '+wide(t)}${k<=0&&n<all?'█':''}</div>`}).join('')};
  // 図や表に重なるときは、読み終わるころに片付ける
  const finish=()=>{show(all);if(el.getBoundingClientRect().top<$('body').lastElementChild.getBoundingClientRect().bottom)typing=setTimeout(uncheer,1200)};
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return finish();
  let n=0;const step=()=>{if(++n>=all)return finish();show(n);typing=setTimeout(step,26)};step()}

/* ---- 画面 ---- */
const HOW=['白いシールを押すと、数字が見える。書いてある秒数がタイムに足される','全部は要らない。足りる分だけめくって答える','カギのシールはめくれない','問題の上を指でなぞると、メモが書ける','見極めは、解けるなら数字を、解けないなら理由を選ぶ','まちがいは +10秒。見極めは +20秒になることがある'];
const VIEWS={
  home(){const r=game.records();
    $('levels').innerHTML=[1,2,3].map(n=>`<button type="button" data-level="${n}" aria-pressed="${n===S.level}">${LV[n].n}</button>`).join('');
    $('r-best').textContent=r.best?time(r.best):'–';$('r-streak').textContent=r.streak;$('r-max').textContent=r.max},
  count(){$('cl').textContent=`${LV[S.level].n}・5問`},
  play(){const q=game.question(),p=q.p,add=q.fee+q.miss,W=REASON[S.ans],judge=p.kind==='judge';
    $('dots').innerHTML=S.qs.map((_,k)=>`<i class="${k<S.i?'d':k===S.i?'n':''}"></i>`).join('');$('dots').setAttribute('aria-label',`${S.qs.length}問中 ${S.i+1}問目`);
    $('plus').hidden=!add;$('plus').textContent='+'+add;
    $('stage').dataset.t=`${NAMES[p.kind]}・${LV[S.level].n}`;
    if(p.eq)$('ask').innerHTML=`<span class="eq">${p.eq.flatMap((c,i)=>Array(c).fill(icon(i,32))).join('<i>＋</i>')}<i>＝</i><b>？</b><small>g</small></span>`;else $('ask').textContent=p.ask;
    $('note').textContent=p.note;$('body').innerHTML=DRAW[p.kind](p);
    $('pad').hidden=$('bar').hidden=S.done;$('judge').hidden=S.done||!judge;$('done').hidden=!S.done;
    for(const b of $('judge').children)b.setAttribute('aria-pressed',b.dataset.k===S.ans);
    $('ok').disabled=!S.ans;$('ans').className=W?'w':'';$('ans').innerHTML=W||`${S.ans}<i></i> <small>${p.u}</small>`;$('fb').textContent=S.msg||'答え';
    $('give').disabled=$('hold').disabled=$('how').disabled=S.done;$('wipe').disabled=S.done||!S.ans;
    q.memo??=[];memo.use(q.memo);memoKeys();
    if(S.done){p.b?.s.forEach(i=>$('body').querySelector(`[data-h="${i}"]`)?.classList.add('best'));
      $('res').innerHTML=S.msg.replace(/^正解/,wide('正解'));$('why').innerHTML=why(p);
      $('next').textContent=S.i<S.qs.length-1?'次の問題':S.five?'結果を見る':'終わる';
      $('play').classList.remove('tight'); // 長い解き方で画面からはみ出すときだけ、行間を詰める
      if(document.documentElement.scrollHeight>innerHeight)$('play').classList.add('tight')}},
  end(){const r=S.result,b=game.records();
    $('et').innerHTML=wide(r.isBest?(r.old?'自己ベスト更新':'はじめての記録'):r.good===5?'全問正解':'５問おわり');
    $('big').innerHTML=time(r.total)+(r.total<60?'<small> 秒</small>':'');
    $('eg').innerHTML=`${LV[S.level].n}　正答率 <b>${r.good*20}%</b>（${r.good}／5問）`;
    $('em').textContent=(r.isBest?(r.old?`前回のベストより ${(r.old-r.total).toFixed(1)}秒 速い。`:''):`自己ベストまで ${(r.total-r.old).toFixed(1)}秒。`)+`連続正解 ${b.streak}問。`;
    $('word').lastElementChild.textContent=r.word;
    const max=Math.max(...S.qs.map(game.time));
    $('rows').innerHTML=S.qs.map(q=>`<div class="row"><span>${NAMES[q.p.kind]}</span><span class="bar">${[q.think,q.fee,q.miss].map(v=>`<i style="width:${v/max*100}%"></i>`).join('')}</span><span>${time(game.time(q))}</span></div>`).join('')}};
function cover(){
  const w=S.view==='play'&&S.paused;if(w)memo.cancel();$('cover').hidden=!w;$('play').style.visibility=w?'hidden':'';if(!w)return;
  $('ct').innerHTML=wide({pause:'一時停止',how:'遊び方',quit:'やめますか？'}[w]);
  $('cb').innerHTML=w==='how'?`<ul>${HOW.map(t=>`<li>・${t}</li>`).join('')}</ul>`:w==='quit'?(S.five?'ここまでのタイムは消えます。<br>連続正解の記録は残ります。':'最初の画面に戻ります。'):'タイムは止まっています。<br>問題は隠してあります。';
  $('cs').textContent=`${S.i+1}問目　${time(game.total())}`;
  $('yn').hidden=w!=='quit';$('resume').hidden=$('quit2').disabled=$('resume2').disabled=w==='quit'}
const clock=()=>{if(S.view==='play')$('clock').textContent=time(game.total())};
let shown='',update=()=>{};
function draw(){
  for(const v in VIEWS)$(v).hidden=v!==S.view;
  VIEWS[S.view]();clock();cover();soundKeys();
  if(!S.done)uncheer();if(cheerNow){cheerNow=false;cheer(game.question().p)}
  const key=`${S.view}/${S.i}/${S.paused}`;if(key!==shown){shown=key;scrollTo(0,0);if(S.paused)$(S.paused==='quit'?'no':'resume').focus({preventScroll:true})}
  if(S.view==='home')update()}
setInterval(()=>{if(S.view==='play'&&!S.paused&&!S.done)clock()},100);

/* 3・2・1。数えている間に問題を作っておく */
let timer=0;
function start(){
  clearTimeout(timer);game.startFive();if(S.view!=='count')return;
  let n=3;const tick=()=>{if(S.view!=='count')return;if(!n){game.countDone();draw();return}
    $('cn').textContent=n--;sound.se('count');const at=performance.now()+1000;
    const prep=()=>{if(game.prepareOne())timer=setTimeout(prep,50);else timer=setTimeout(tick,Math.max(0,at-performance.now()))};timer=setTimeout(prep,30)};
  draw();tick()}

/* ---- 操作 ---- */
const ACT={sound:toggleSound,undo:memo.undo,'clear-memo':memo.clear,start,home:game.home,next:game.next,give:game.give,del:()=>game.press('del'),pause:()=>game.pause('pause'),how:()=>game.pause('how'),'ask-quit':()=>game.pause('quit'),resume:game.resume,yes:game.quit,'quit-count':game.quit};
$('pad').innerHTML=[1,2,3,4,5,6,7,8,9,'clear',0,'ok'].map(k=>`<button type="button" data-k="${k}"${k==='ok'?' id="ok"':k==='clear'?' aria-label="入力を全部消す"':''}>${k==='clear'?'C':k==='ok'?'決定':k}</button>`).join('');
$('practice').innerHTML=KINDS.map((k,i)=>`<button type="button" data-one="${k}"><small>F${i+1}</small>${NAMES[k]}</button>`).join('');
$('ver').textContent=`v${VERSION}　© 2026 SIKUMI LAB`;
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
  if(e.detail)b.blur(); // 指やマウスで押したボタンに、あとのEnterキーを取られないようにする
  if(d.act)ACT[d.act]();else if(d.k)d.k==='ok'?game.answer():game.press(d.k);else if(d.h)game.flip(+d.h);
  else if(d.level){game.setLevel(+d.level);store.level=S.level}else if(d.one)game.startOne(d.one);else return;
  draw()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){sound.stop();game.hide();draw()}});
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  const screen=S.paused?$('cover'):$(S.view),f=/^F([1-8])$/.exec(e.key);
  if(f){const b=screen.querySelectorAll('.fk button')[f[1]-1];if(b){e.preventDefault();if(!e.repeat)b.click()}return}
  if(S.paused==='quit'){const k=e.key.toLowerCase();if(k==='y'){game.quit();draw()}else if(k==='n'||k==='escape'){game.resume();draw()}return}
  if(S.view!=='play'||S.paused)return;
  const k=/^\d$/.test(e.key)?e.key:e.key==='Backspace'?'del':/^c$/i.test(e.key)?'clear':'';
  if(k){e.preventDefault();game.press(k);draw()}
  else if(e.key==='Enter'&&!e.repeat&&!e.target.closest?.('button')){e.preventDefault();S.done?game.next():game.answer();draw()}});

/* 最初の画面の見本。なぞる・押すをその場で試せる */
const sample=[[170,25,4,14],[310,60,2,6],[225,95,0,9,'open'],[140,125,3,5],[195,155,2,4],[250,185,0,6,'lock'],[140,215,3,9],[30,120,6,17]].map(([x,y,cost,val,s])=>({x,y,cost,val,open:s==='open',lock:s==='lock'}));
const trial=[];
function drawDemo(){$('demo').innerHTML=figure({pt:[[30,25],[310,25],[310,95],[140,95],[140,155],[250,155],[250,215],[30,215]],hs:sample}).replaceAll('<button type="button"','<button type="button" tabindex="-1"')}
createMemo($('sample'),{tap:(x,y)=>{const b=hit($('demo'),'[data-h]',x,y),h=b&&sample[b.dataset.h];if(h&&!h.lock){h.open=true;drawDemo()}}}).use(trial);
drawDemo();draw();
update=setupUpdate(()=>S.view==='home');
// ホーム画面から開いているときは、空き容量が減っても記録を消さないよう端末に頼む
if(matchMedia('(display-mode: standalone)').matches)navigator.storage?.persist?.().catch(()=>{});
