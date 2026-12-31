/* 今日のひとこと（設計書5.9）。
   前半は、いま遊んだ5問の事実。後半は「〜かも」で終える。
   頭のよさ・脳への効果・体調・性格は言わない。記録は増やさず、外へも送らない */
import{NAMES}from'./generate.js';
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);

/* qs：{kind, think, fee, miss, clean, gave} を出題順に。当てはまる候補をすべて返す */
export function wordsFor(qs){
  const time=q=>q.think+q.fee+q.miss,by=[...qs].sort((a,b)=>time(a)-time(b)),fast=by[0],slow=by.at(-1);
  const think=sum(qs,q=>q.think),fee=sum(qs,q=>q.fee),clean=qs.filter(q=>q.clean).length,gave=qs.filter(q=>q.gave).length;
  const W=[];
  const long=time(slow)>=time(by.at(-2))*1.2,quick=fast.clean&&time(fast)*1.2<=time(by[1]); // はっきり差があるときだけ言う
  if(fee===0&&!gave)W.push('一度もめくらずに5問。ひらめきが冴えていたのかも。');
  if(clean===5&&fee>0)W.push('5問とも、1回目の答えで正解。いいリズムだったのかも。');
  if(!gave&&clean<5)W.push('まちがえた問題も、最後は自分で正解。ねばりが効いたのかも。');
  if(gave)W.push('答えを見るのも、ひと休みのうち、かもしれません。');
  if(fee>think)W.push('考えた時間より、めくった秒数のほうが多め。確かめながら進みたい気分だったのかも。');
  if(fee>0&&think>fee*3)W.push('めくる前に、じっくり考えた5問。落ち着いていたのかも。');
  if(long)W.push(`いちばん時間を使ったのは「${NAMES[slow.kind]}」。気になる問題だったのかも。`);
  if(quick)W.push(`いちばん速かったのは「${NAMES[fast.kind]}」。相性がいいのかも。`);
  if(long&&slow===qs[0])W.push('いちばん長かったのは1問目。そのあと調子が出てきたのかも。');
  if(quick&&fast===qs.at(-1))W.push('いちばん速かったのは5問目。ちょうど温まってきたところかも。');
  if(!W.length)W.push('5問おつかれさまでした。少しは息抜きになった、かもしれません。');
  return W}

/* 候補から1つ選ぶ。ほかに候補があれば、前回と同じ言葉は避ける */
export function pickWord(qs,last='',random=Math.random){
  const all=wordsFor(qs),W=all.length>1?all.filter(w=>w!==last):all;
  return W[Math.floor(random()*W.length)]}
