/* 公開前の仕上げと検査。
   node tools/release.mjs          … 検査だけ（文字の抜け、sw.js の一覧が今のファイルと合うか）
   node tools/release.mjs --write  … sw.js の版数とファイル一覧を書き直してから検査
   node tools/release.mjs --chars  … 画面で使う文字の一覧（make-font.py が使う） */
import{createHash}from'node:crypto';
import{readFileSync,writeFileSync,readdirSync}from'node:fs';
const root=new URL('../',import.meta.url),read=f=>readFileSync(new URL(f,root)),text=f=>read(f).toString('utf8');
const src=readdirSync(new URL('src/',root)).filter(f=>f.endsWith('.js')).sort().map(f=>'src/'+f);

/* 画面に出る文字：説明書き（コメント）を除いた全部の文字と、英数字・記号 */
const strip=(f,s)=>f.endsWith('.html')?s.replace(/<!--[\s\S]*?-->/g,''):s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|\s)\/\/.*$/gm,'');
const ascii=Array.from({length:95},(_,i)=>String.fromCharCode(32+i));
const chars=[...new Set([...ascii,...['index.html','style.css',...src].flatMap(f=>[...strip(f,text(f))])])].filter(c=>c>=' ').sort((a,b)=>a.codePointAt(0)-b.codePointAt(0));
if(process.argv.includes('--chars')){console.log(JSON.stringify(chars));process.exit(0)}

/* オフライン用に端末へ入れておくファイル。中身の印（ハッシュ）を付けて、新旧が混ざるのを防ぐ */
const files=['index.html','style.css','manifest.webmanifest','fonts/DotGothic16-ikinuki.woff2',...src,'icons/favicon.svg','icons/favicon-32.png','icons/favicon-16.png','icons/apple-touch-icon.png','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png'];
const version=/VERSION='([\d.]+)'/.exec(text('src/version.js'))[1];
const block=`/* 自動で書かれる部分：ここから（node tools/release.mjs --write） */\nconst VERSION='${version}';\nconst FILES={\n${files.map(f=>`  '${f}':'${createHash('sha256').update(read(f)).digest('hex')}',`).join('\n')}\n};\n/* 自動で書かれる部分：ここまで */`;
const RE=/\/\* 自動で書かれる部分：ここから[\s\S]*?ここまで \*\//,sw=text('sw.js');
if(process.argv.includes('--write'))writeFileSync(new URL('sw.js',root),sw.replace(RE,()=>block));

let ng=0;const check=(ok,name,more='')=>{console.log((ok?'○ ':'× ')+name+(ok?'':'　'+more));if(!ok)ng++};
const have=new Set(text('fonts/chars.txt')),lost=chars.filter(c=>!have.has(c));
check(!lost.length,'書体に文字の抜けがない','足りない文字: '+lost.join('')+'（tools/make-font.py で作り直す）');
check(RE.exec(text('sw.js'))?.[0]===block,'sw.js の版数とファイル一覧が今の中身と合う','--write を付けて書き直す');
const used=[...text('index.html').matchAll(/(?:href|src)="((?!https?:)[^"#]+)"/g)].map(m=>m[1]);
check(used.every(f=>files.includes(f)),'画面が使うファイルが、すべてオフライン用に入っている',used.filter(f=>!files.includes(f)).join(' '));
check(!/https?:\/\/(?!ikinuki\.sikumilab\.com)/.test(['index.html','style.css',...src].map(text).join('')),'外のサイトを読みにいかない');
console.log(`v${version}　${ng?'不合格':'合格'}`);process.exit(ng?1:0);
