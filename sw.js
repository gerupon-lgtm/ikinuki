/* 電波がなくても遊べるように、ファイル一式を端末に入れておく係（設計書9.5）。
   扱うのはファイルだけ。遊んだ記録（localStorage）には触らない。 */
/* 自動で書かれる部分：ここから（node tools/release.mjs --write） */
const VERSION='1.0.0';
const FILES={
  'index.html':'cb672aca4a5de164a06ddf141bf8086f08503f33085e390f4ea67efd6386a395',
  'style.css':'2d85d18ba43c0c370bd610851f3af41ec5c0efb20cef0109c505fde66c5a21c4',
  'manifest.webmanifest':'0670a9101216052583a1d5251ff70753d9e07027b56d5f4c3e2bb98816bbeaae',
  'fonts/DotGothic16-ikinuki.woff2':'0d0279cae54e3f559b11829a0fa1ff82798f27546bd295b44ea149cbb07933b6',
  'src/game.js':'5c08ad06b66f43150b2e3334256a8098ba28a07142261573a71d4497e652a7ac',
  'src/generate.js':'b18b1e9b5a9b71c3cfc506eece36e634991409acbb07395a43212286bc4fd591',
  'src/judge-data.js':'fa5d79c84ef02aada24827de801fe405ec2dfa653207f0c2e767bc2e5c2bd475',
  'src/memo.js':'e76d1054e7d80d36123a995eacaf3a7346147aa47c11821d2c96d37d61aab86b',
  'src/solve.js':'d9aabfc0c47fde7311b3ed134757ba23a0edde5073699e84086862050b6c7cce',
  'src/sound.js':'ef68043990c14654b7a89f3ba620447b6728b1c744892b2ec0002c68926d8de7',
  'src/store.js':'3a8c6a5963bc6986d48807cb4c8da01d7dc2e4fe267a79bf6a24cc8d8e4a9a63',
  'src/update.js':'4b13a5b54bf5a4fb50b07bb37bff038a4ebae0bc5c2f70e8a6d83382fb6b231c',
  'src/version.js':'ba5cc59a82b733161057cdf5a14d7f55d5d74f53a4246a058b23561b6ab67c17',
  'src/view.js':'8eeee585fef4667f976d16ad4258b8ce8697bee7f67142a2866ef5ea76bf7359',
  'icons/favicon.svg':'3edca4d47c9ef4f0b3d2ce49b170efb4592eb0fe62b102ae32f0feef27ab777a',
  'icons/favicon-32.png':'618975d0d1bb9d9c870cd614903ba105c4dc3dc4c13e4f85fd9f134b3f8dee57',
  'icons/favicon-16.png':'8c9dfd8fdc8418b77a0f03d726c0118817cc7b0aeb45303fad72a37922ebbf99',
  'icons/apple-touch-icon.png':'deb12073960d96918dfe29e10f83a7c139c555440eec5ec9ce4782a9f5131ce7',
  'icons/icon-192.png':'3750b079cd1bf8ff115ef3a1739964b9c7613294718da0b9901fc8c9135041b7',
  'icons/icon-512.png':'a6b574d799f0a1c5eb718210ba28b5f3a3709bdb2b5d08eb45fc9a7db1413de3',
  'icons/icon-maskable-512.png':'a6b574d799f0a1c5eb718210ba28b5f3a3709bdb2b5d08eb45fc9a7db1413de3',
};
/* 自動で書かれる部分：ここまで */
const PREFIX='ikinuki-files-',KEYS=Object.values(FILES).map(h=>h.slice(0,4)).join(''),CACHE=`${PREFIX}${VERSION}-${KEYS}`;
const url=f=>new URL(f,registration.scope).href,HOME=url('index.html');
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');

/* 新しい一式をそろえる。1つでも中身がちがえば取りやめ、次に開いたときにやり直す（新旧を混ぜない） */
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const got=await Promise.all(Object.entries(FILES).map(async([f,want])=>{
    const r=await fetch(`${url(f)}?v=${want.slice(0,12)}`,{cache:'no-store'}),body=await r.arrayBuffer();
    if(!r.ok||hex(await crypto.subtle.digest('SHA-256',body))!==want)throw new Error('まだ新しい中身が届いていない: '+f);
    return[url(f),new Response(body,{headers:{'Content-Type':r.headers.get('Content-Type')||''}})]}));
  const c=await caches.open(CACHE);await Promise.all(got.map(([u,r])=>c.put(u,r)))})()));

self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k)})()));

/* 切り替えの合図は画面から来る。遊んでいる途中では切り替えない（src/update.js） */
self.addEventListener('message',e=>{if(e.data==='switch')self.skipWaiting()});

self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  u.search=u.hash='';const key=u.href===registration.scope?HOME:u.href;
  if(!Object.keys(FILES).some(f=>url(f)===key))return; // 一式にないもの（設計書など）は、ふつうに読みにいく
  e.respondWith(caches.open(CACHE).then(c=>c.match(key)).then(r=>r||fetch(e.request)))});
