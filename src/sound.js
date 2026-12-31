/* PC-98のようなビープ音（設計書5.6）。音声ファイルは使わず、角ばった波形をその場で鳴らす。
   同時に鳴る音は1つだけ。音が出ない端末でも、ゲームは止めない */
const SE={ // [高さHz, 長さ秒, 始まり秒]
  start:[[2000,.09,0],[1000,.12,.09]],
  key:[[1600,.018,0]],
  flip:[[1000,.05,0]],
  ok:[[1000,.07,0],[1500,.07,.08],[2000,.16,.16]],
  ng:[[180,.13,0],[180,.24,.18]],
  give:[[600,.08,0],[400,.14,.09]],
  count:[[1000,.1,0]],
  go:[[2000,.35,0]]};
/* 結果の曲。[音の高さ（MIDI番号。60がC4、0は休み）, 16分音符いくつ分]。並びは正答率の低い順 */
export const JINGLES=[
  {unit:.085,notes:[[72,2],[71,2],[70,2],[69,3],[0,1],[67,1.5],[0,.5],[60,1.5],[0,.5],[60,3]]}, // 0%：とほほ
  {unit:.085,notes:[[76,2],[74,1],[72,3],[74,2],[76,1],[79,5]]}, // 20・40%：言い切らずに終わる
  {unit:.08,notes:[[72,1],[76,1],[79,2],[81,1],[79,1],[76,2],[79,2],[84,5]]}, // 60・80%：明るく終わる
  {unit:.075,notes:[[72,1],[76,1],[79,1],[84,1],[77,1],[81,1],[84,1],[89,1],[79,1],[83,1],[86,1],[91,1],[88,2],[86,1],[88,1],[91,2],[0,1],[91,1],[96,6]]}]; // 100%
export const jingleFor=good=>good>=5?3:good>=3?2:good>=1?1:0; // 5問中の1回で正解した数

export function createSound({on=true,Context=globalThis.AudioContext||globalThis.webkitAudioContext}={}){
  let ac=null,live=[];
  const stop=()=>{for(const o of live)try{o.stop()}catch{}live=[]};
  function play(seq){
    if(!on)return;stop();
    try{
      ac??=new Context();if(ac.state!=='running')ac.resume()?.catch?.(()=>{}); // 電話などで止められたあとも、次の音で戻す
      for(const[hz,len,at]of seq){const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+at+.005;
        o.type='square';o.frequency.value=hz;
        g.gain.setValueAtTime(.05,t);g.gain.setValueAtTime(.05,t+len-.004);g.gain.linearRampToValueAtTime(0,t+len); // 終わりの「プツ」を防ぐ
        o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+len+.002);live.push(o)}
    }catch{}}
  return{
    get on(){return on},set on(v){if(!v)stop();on=v},stop,
    se(name){if(SE[name])play(SE[name])},
    jingle(good){const{unit,notes}=JINGLES[jingleFor(good)];let at=0;const seq=[];
      for(const[m,n]of notes){if(m)seq.push([440*2**((m-69)/12),n*unit*.9,at]);at+=n*unit}play(seq)}}}
