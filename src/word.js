/* 今日のひとこと（設計書5.9）。
   前半は、いま遊んだ5問の事実。後半は言い切らない。結び方は1文ずつ変え、文の途中に読点を打たない。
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
  if(clean===5&&fee>0)W.push('5問とも1回目の答えで正解。いいリズムに乗れていたようです。');
  if(!gave&&clean<5)W.push('まちがえた問題も最後は自分で正解。ねばり勝ちと言えそうです。');
  if(gave)W.push('答えを見てひと休み。それも息抜きのうちではないでしょうか。');
  if(fee>think)W.push('考えた時間よりめくった秒数が多め。確かめながら進みたい気分だったのでしょうか。');
  if(fee>0&&think>fee*3)W.push('めくる前にじっくり考えた5問。落ち着いていたように見えます。');
  if(long)W.push(`いちばん時間を使ったのは「${NAMES[slow.kind]}」。つい考え込む何かがあったのかもしれません。`);
  if(quick)W.push(`いちばん速かったのは「${NAMES[fast.kind]}」。もしかして相性がいい？`);
  if(long&&slow===qs[0])W.push('いちばん長かったのは1問目。そのあと調子が出てきた気がします。');
  if(quick&&fast===qs.at(-1))W.push('いちばん速かったのは5問目。ちょうど温まってきたころでしょうか。');
  if(!W.length)W.push('5問おつかれさまでした。少しは息抜きになりましたか？');
  return W}

/* 候補から1つ選ぶ。ほかに候補があれば、前回と同じ言葉は避ける */
export function pickWord(qs,last='',random=Math.random){
  const all=wordsFor(qs),W=all.length>1?all.filter(w=>w!==last):all;
  return W[Math.floor(random()*W.length)]}
