/* 指の操作と手書きメモ（設計書5.3）。なぞればメモ、動かさずに離せば「押した」とみなす。
   枠の上に透明の紙（canvas）を1枚かぶせ、指はすべて紙で受ける。
   こうすると、書いている途中でシールが描き直されても線が途切れない */
const MOVE=8; // これ以上動いたらメモ（ピクセル）

export function createMemo(box,{tap=()=>{},change=()=>{}}={}){
  const cv=document.createElement('canvas'),cx=cv.getContext('2d');
  cv.className='ink';cv.setAttribute('aria-hidden','true');box.append(cv);
  let lines=[],line=null,from=null; // line：いま書いている線　from：指を置いた場所
  const at=e=>{const r=cv.getBoundingClientRect();return[Math.round(e.clientX-r.left),Math.round(e.clientY-r.top)]};
  const seg=(a,b)=>{cx.beginPath();cx.moveTo(...a);cx.lineTo(...b);cx.stroke()};
  function redraw(){
    const w=cv.clientWidth,h=cv.clientHeight,d=devicePixelRatio||1;if(!w)return;
    const W=Math.round(w*d),H=Math.round(h*d);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
    cx.setTransform(d,0,0,d,0,0);cx.clearRect(0,0,w,h);
    cx.lineWidth=3.5;cx.lineCap=cx.lineJoin='round';cx.strokeStyle=getComputedStyle(cv).color;
    for(const l of lines)for(let i=1;i<l.length;i++)seg(l[i-1],l[i])}

  const down=e=>{from=at(e);line=null};
  const move=e=>{
    if(!from)return;const p=at(e);
    if(!line){if(Math.hypot(p[0]-from[0],p[1]-from[1])<MOVE)return;line=[from];lines.push(line);change()}
    seg(line.at(-1),p);line.push(p)};
  const up=(e,ok)=>{const f=from,wrote=line;from=line=null;if(ok&&f&&!wrote)tap(e.clientX,e.clientY)};

  /* 指は touch で受けて、画面のスクロールに取られないようにする（設計書9.6）。マウスとペンは pointer で受ける */
  let finger=null,pointer=null;
  const mine=(e,f)=>{for(const t of e.changedTouches)if(t.identifier===finger)f(t)};
  const stop=e=>{if(e.cancelable)e.preventDefault()};
  cv.addEventListener('touchstart',e=>{stop(e);if(e.touches.length>1||pointer!==null)return;const t=e.changedTouches[0];finger=t.identifier;down(t)},{passive:false});
  cv.addEventListener('touchmove',e=>{stop(e);mine(e,move)},{passive:false});
  cv.addEventListener('touchend',e=>{stop(e);mine(e,t=>{finger=null;up(t,true)})},{passive:false});
  cv.addEventListener('touchcancel',e=>mine(e,t=>{finger=null;up(t,false)}));
  cv.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||pointer!==null||e.button)return;pointer=e.pointerId;try{cv.setPointerCapture(pointer)}catch{}down(e)});
  cv.addEventListener('pointermove',e=>{if(e.pointerId===pointer)move(e)});
  for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{if(e.pointerId===pointer){pointer=null;up(e,n==='pointerup')}});
  new ResizeObserver(redraw).observe(cv);

  const drop=()=>{from=line=null}; // 書いている途中の線はそこで終える
  return{
    get empty(){return!lines.length},
    use(l){if(l!==lines){drop();lines=l;redraw()}}, // 問題ごとの線の束を渡す
    undo(){drop();lines.pop();redraw();change()},
    clear(){drop();lines.length=0;redraw();change()},
    cancel:drop}}

/* 押した場所にあるシールを探す。指は大きいので、少し外れても当たりにする */
export function hit(box,selector,x,y){
  return[...box.querySelectorAll(selector)].find(b=>{const r=b.getBoundingClientRect();return x>r.left-5&&x<r.right+5&&y>r.top-6&&y<r.bottom+6})}
