// T-02: 画面の大きさを測って表示する。数値は端末の外へ送らない（設計書0章 C-2）。
const $ = id => document.getElementById(id);
const round = n => Math.round(n * 10) / 10;

// CSSの長さを、実際の要素で測る
const probe = document.createElement('div');
probe.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;box-sizing:content-box;width:0;height:100dvh;'
  + 'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
document.documentElement.append(probe);
const unit = u => { // vhなどの単位が、実際に何ピクセルになるか
  const e = document.createElement('div');
  e.style.cssText = `position:fixed;top:0;visibility:hidden;width:0;height:100${u}`;
  document.documentElement.append(e);
  const h = round(e.getBoundingClientRect().height);
  e.remove();
  return h;
};

const root = document.documentElement;
let last = '';

function measure() {
  const cs = getComputedStyle(probe);
  const px = name => parseFloat(cs[name]) || 0;
  const dvh = px('height');
  const top = px('paddingTop'), bottom = px('paddingBottom');
  const left = px('paddingLeft'), right = px('paddingRight');
  const pwa = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

  const v = {
    useH: round(dvh - top - bottom),
    useW: round(innerWidth - left - right),
    top: round(top),
    bottom: round(bottom),
    dvh: round(dvh),
    inner: innerHeight,
    screen: `${screen.width}×${screen.height}`,
    side: `左${round(left)} 右${round(right)}`,
    units: ['vh', 'lvh', 'svh'].map(unit).join('／'),
    font: round(parseFloat(getComputedStyle(document.body).fontSize)),
  };
  for (const id in v) $(id).textContent = v[id];

  $('mode').textContent = pwa
    ? '○ PWAとして開けています'
    : '× ブラウザで開いています。ホーム画面に追加して、そこから開いてください';
  $('mode').classList.toggle('no', !pwa);

  last = [
    `PWA: ${pwa ? 'はい' : 'いいえ'}`,
    `使える高さ: ${v.useH} / 使える幅: ${v.useW}`,
    `上の余白: ${v.top} / 下の余白: ${v.bottom} / ${v.side}`,
    `dvh: ${v.dvh} / inner: ${v.inner} / 画面全体: ${v.screen} / 倍率: ${round(devicePixelRatio * 100) / 100}`,
    `vh／lvh／svh: ${v.units} / 下まで広げる: ${root.classList.contains('fill') ? 'ON' : 'OFF'} / 枠の高さ: ${round(document.querySelector('main').getBoundingClientRect().height)} / 上下に動く量: ${root.scrollHeight - innerHeight}`,
    `16の文字: ${v.font}`,
    navigator.userAgent,
  ].join('\n');
}

measure();
// 開いた直後は余白の値が遅れて届くことがあるため、測り続ける
setInterval(measure, 500);
addEventListener('resize', measure);

$('fill').addEventListener('click', () => {
  const on = root.classList.toggle('fill');
  $('fill').textContent = `下まで広げる：${on ? 'ON' : 'OFF'}`;
  $('fill').setAttribute('aria-pressed', on);
  measure();
});

$('copy').addEventListener('click', async () => {
  let ok = true;
  try { await navigator.clipboard.writeText(last); } catch { ok = false; }
  $('copy').textContent = ok ? 'コピーしました' : 'コピーできません。画面の写真を撮ってください';
  setTimeout(() => { $('copy').textContent = '数値をコピー'; }, 2500);
});
