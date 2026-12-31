/* 新しい版への切り替え（設計書9.5）。裏で用意しておき、最初の画面にいるときだけ切り替える */
export function setupUpdate(canSwitch){
  const sw=navigator.serviceWorker;if(!sw)return()=>{};
  const hadOld=!!sw.controller;let reg=null,ready=false,done=false;
  const tryNow=()=>{
    if(done||!canSwitch())return;
    if(ready){done=true;location.reload()}
    else if(hadOld&&reg?.waiting)reg.waiting.postMessage('switch')};
  sw.addEventListener('controllerchange',()=>{if(hadOld){ready=true;tryNow()}});
  const watch=w=>w?.addEventListener('statechange',()=>{if(w.state==='installed')tryNow()});
  sw.register('sw.js',{updateViaCache:'none'}).then(r=>{
    reg=r;watch(r.installing);r.addEventListener('updatefound',()=>watch(r.installing));tryNow();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})}).catch(()=>{}); // 使えない端末では、ふつうのページとして動く
  return tryNow}
