'use strict';
const $ = id => document.getElementById(id);
const INK = '#1b1a19', RED = '#cf372d', WOOL = '#f8f5ee';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 양 12종과 황금 양: 다리 위치(legs), 배 높이(belly), 결과 화면에서 털 너비(big)와 글자가 들어갈 너비(room) */
const FLEECE = [
  { name: '구름 털', legs: [-22, -10, 12, 24], belly: 22, half: 47, tall: 62, big: 438, room: 330 },
  { name: '동글 털', legs: [-15, -5, 7, 17], belly: 28, half: 35, tall: 68, big: 400, room: 330 },
  { name: '네모 털', legs: [-36, -27, 24, 33], belly: 24, half: 46, tall: 54, big: 366, room: 326 },
  { name: '길쭉 털', legs: [-10, -3, 4, 11], belly: 26, half: 19, tall: 108, big: 240, room: 204 },
  { name: '뾰족 털', legs: [-20, -9, 10, 21], belly: 24, half: 47, tall: 72, big: 446, room: 330 },
  { name: '꼬불 털', legs: [-20, -9, 10, 21], belly: 25, half: 42, tall: 62, big: 432, room: 330 },
  { name: '치렁 털', legs: [-22, -10, 12, 24], belly: 30, half: 45, tall: 76, big: 390, room: 330 },
  { name: '물결 털', legs: [-24, -13, 12, 23], belly: 24, half: 42, tall: 56, big: 400, room: 330 },
  { name: '꽃잎 털', legs: [-17, -8, 8, 17], belly: 30, half: 40.5, tall: 75, big: 420, room: 330 },
  { name: '계단 털', legs: [-32, -21, 18, 29], belly: 26, half: 48, tall: 58, big: 378, room: 250 },
  { name: '점박이 털', legs: [-24, -13, 12, 23], belly: 21, half: 45, tall: 52, big: 410, room: 330 },
  { name: '층층 털', legs: [-26, -15, 14, 25], belly: 25, half: 42, tall: 67, big: 396, room: 286 },
  { name: '황금 털', legs: [-22, -10, 12, 24], belly: 22, half: 47, tall: 62, big: 438, room: 330 },
];
const GOLD = 12, GOLD_CHANCE = .1; // 황금 양은 열 번에 한 번 들판에 나타난다 (주소 끝에 ?gold 를 붙이면 항상)
const TOP = 184, BOTTOM = 562; // 결과 화면에서 털이 시작하고 끝나는 높이 (너비 390 기준)

const loadImage = src => new Promise((ok, no) => {
  const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src;
});
const cache = {};
const load = src => cache[src] ??= loadImage(src).catch(e => { delete cache[src]; throw e; });
const sheepSrc = t => `assets/sheep-${t === GOLD ? 'gold' : t + 1}.webp`;
const fortunesOf = type => type === GOLD ? GOLD_FORTUNES : FORTUNES;

/* ───────── 들판 ───────── */
const canvas = $('meadow'), ctx = canvas.getContext('2d');
const CELL_W = 86, CELL_H = 92, BAKED = .66; // flock.webp 한 칸 크기와 그려진 배율
let W, H, S, top0, titleRight, flock = [], golden = false, atlas, goldAtlas, raf = 0, last = 0, chosen = null, lifted = false; // lifted: 고른 양이 들판에서 들어 올려졌는지
const rand = (a, b) => a + Math.random() * (b - a);

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2.5), oldW = W;
  W = innerWidth; H = innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  S = Math.min(.95, .66 + Math.max(0, W - 390) / 2600);
  const box = document.querySelector('header').getBoundingClientRect();
  top0 = box.bottom + 62 * S; titleRight = box.right + 80 * S;
  if (oldW !== W || !flock.length) fillFlock();
  draw();
}

// 제목 오른쪽에 자리가 남으면(넓은 화면) 양이 위까지 올라간다
const topAt = x => x > titleRight && W > 700 ? 70 * S : top0;

function fillFlock() {
  const cw = 118 * S, ch = 97 * S, cols = Math.ceil(W / cw) + 1, rows = Math.max(3, Math.ceil((H - top0) / ch));
  const above = W > 700 ? Math.floor((top0 - 70 * S) / ch) : 0;
  flock = [];
  for (let r = -above; r < rows; r++) for (let c = 0; c < cols; c++) if (r >= 0 || c * cw > titleRight + 40) flock.push({
    type: (c * 5 + (r + above) * 7 + Math.floor(rand(0, 3))) % 12,
    x: c * cw - (r % 2 ? cw * .44 : 0) + rand(-8, 8), y: top0 + r * ch + rand(-10, 10),
    dir: Math.random() < .5 ? -1 : 1, slope: rand(-.25, .25), speed: rand(13, 30), step: rand(0, 6), rest: rand(-6, 1.5), moving: true,
  });
  for (const a of flock) { a.homeX = a.x; a.homeY = a.y; }
  placeGold();
}

// 이번 판에 황금 양이 있는지 정한다
function rollGold() { golden = new URLSearchParams(location.search).has('gold') || Math.random() < GOLD_CHANCE; placeGold(); }
function placeGold() {
  for (const a of flock) if (a.type === GOLD) a.type = 0;
  if (!golden || !flock.length) return;
  const seen = flock.filter(a => a.x > 60 && a.x < W - 60 && a.y > top0 + 30 * S && a.y < H - 60 * S);
  const a = seen[Math.floor(Math.random() * seen.length)];
  if (a) a.type = GOLD;
}

function move(dt) {
  for (const a of flock) {
    a.rest += dt;
    if (a.moving && a.rest > 0 && Math.random() < dt * .22) { a.moving = false; a.rest = rand(-2.2, -.7); }
    else if (!a.moving && a.rest > 0) {
      a.moving = true; a.rest = rand(-6, -2); a.slope = rand(-.3, .3);
      if (Math.random() < .45) a.dir *= -1;
    }
    if (a.moving) {
      a.x += a.dir * a.speed * dt; a.y += a.slope * a.speed * dt; a.step += a.speed * dt * .42;
    }
    // 자기 자리에서 너무 멀어지면 돌아온다 (한쪽으로 몰리지 않게)
    const far = 120 * S;
    if (a.x - a.homeX > far) a.dir = -1; else if (a.homeX - a.x > far) a.dir = 1;
    if (Math.abs(a.y - a.homeY) > far * .4) a.slope = Math.sign(a.homeY - a.y) * .25;
    if (a.x < -26) a.dir = 1; else if (a.x > W + 26) a.dir = -1;
    const t = topAt(a.x) + (a.type === 3 ? 32 * S : 0); // 길쭉한 양은 키만큼 더 아래에서
    if (a.y < t) {
      if (t - a.y > 20) { a.x = titleRight + 1; a.dir = 1; } // 제목 쪽으로 들어가지 않게 돌아선다
      else { a.y = t; a.slope = Math.abs(a.slope); }
    }
    if (a.y > H - 18 * S) { a.y = H - 18 * S; a.slope = -Math.abs(a.slope); }
  }
  // 너무 겹치면 살짝 밀어내기
  for (let i = 0; i < flock.length; i++) for (let j = i + 1; j < flock.length; j++) {
    const a = flock[i], b = flock[j], dx = (b.x - a.x) / (96 * S), dy = (b.y - a.y) / (74 * S), d = dx * dx + dy * dy;
    if (d < 1 && d > 0) { const k = (1 - Math.sqrt(d)) * dt * 60; a.x -= Math.sign(dx) * k; b.x += Math.sign(dx) * k; a.y -= Math.sign(dy) * k * .7; b.y += Math.sign(dy) * k * .7; }
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  if (!atlas) return;
  for (const a of [...flock].sort((p, q) => p.y - q.y)) {
    if (a === chosen && lifted) continue;
    const f = FLEECE[a.type], walk = a.moving && !chosen;
    ctx.save();
    ctx.translate(a.x, a.y); ctx.scale(a.dir * S, S);
    ctx.strokeStyle = INK; ctx.lineWidth = 4.8; ctx.lineCap = 'round'; ctx.beginPath();
    f.legs.forEach((x, i) => { ctx.moveTo(x, f.belly - 7); ctx.lineTo(x + (walk ? Math.sin(a.step + (i % 2) * Math.PI) * 6 : 0), f.belly + 17); });
    ctx.stroke();
    const k = 1 / BAKED, bob = walk ? -Math.abs(Math.sin(a.step)) * 2.5 : 0;
    const gold = a.type === GOLD && goldAtlas, cell = a.type === GOLD ? 0 : a.type;
    ctx.drawImage(gold || atlas, cell % 4 * CELL_W * 3, Math.floor(cell / 4) * CELL_H * 3, CELL_W * 3, CELL_H * 3, -41 * k, -56 * k + bob, CELL_W * k, CELL_H * k);
    ctx.restore();
  }
}

function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  move(dt); draw(); raf = requestAnimationFrame(tick);
}
function startField() {
  cancelAnimationFrame(raf); last = performance.now(); draw();
  if (!calm) raf = requestAnimationFrame(tick);
}

function sheepAt(x, y) {
  let best = null, score = 1;
  for (const a of flock) {
    const f = FLEECE[a.type], cy = a.y - (a.type === 3 ? 20 * S : 0);
    const d = Math.hypot((x - a.x) / ((f.half + 16) * S), (y - cy) / ((f.tall / 2 + 20) * S));
    if (d < score) { score = d; best = a; }
  }
  return best;
}
canvas.addEventListener('click', e => { const a = sheepAt(e.clientX, e.clientY); if (a) pick(a); });
canvas.addEventListener('pointermove', e => { canvas.style.cursor = sheepAt(e.clientX, e.clientY) ? 'pointer' : ''; });
$('any').addEventListener('click', () => {
  const seen = flock.filter(a => a.x > 0 && a.x < W && a.y < H);
  pick(seen[Math.floor(Math.random() * seen.length)]);
});

/* ───────── 뽑기 ───────── */
let lastFortune = null, current = null, cardReady = null; // current: 지금 뽑은 운세

// '해' → '해예요!', 받침이 있는 말로 끝나면 '이에요!'
function polite(title) {
  const code = title.charCodeAt(title.length - 1) - 0xAC00;
  return title + (code >= 0 && code < 11172 && code % 28 ? '이에요!' : '예요!');
}

// 털 위에 올릴 운세: 너비를 넘으면 두 줄로 나누고, 그래도 넘으면 글자를 줄인다
const pen = document.createElement('canvas').getContext('2d');
const measure = (s, size, weight, gap = 0) => { pen.font = `${weight} ${size}px Pretendard, sans-serif`; return pen.measureText(s).width + s.length * size * gap; };
function layout(type, title, name, saju = false) {
  const room = FLEECE[type].room, tight = type === 11; // 층층 털은 가운데 층이 좁다
  const who = `${name ? name + '님' : '나'}의 ${type === GOLD ? '대박 운세' : saju ? '사주 운세' : '운세 한 줄'}`, text = polite(title);
  let small = tight ? 15 : 19, large = tight ? 25 : 30, lines = [text];
  const wide = s => measure(s, large, 800, -.04);
  if (wide(text) > room) {
    const words = text.split(' '); let min = Infinity;
    for (let i = 1; i < words.length; i++) {
      const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')], w = Math.max(...two.map(wide));
      if (w < min) { min = w; lines = two; }
    }
    if (min > room && min < Infinity) large *= room / min;
  }
  small = Math.min(small, small * (room - 10) / measure(who, small, 600));
  return { who, lines, from: '', small, large, center: tight ? 388 : (TOP + BOTTOM) / 2 };
}

// 글과 양을 결과 화면에 올린다
function showWool(type, t) {
  $('who').textContent = t.who; $('line').textContent = t.lines.join('\n'); $('from').textContent = t.from;
  $('title').style.cssText = `--cy: ${t.center}; --small: ${t.small}; --large: ${t.large}`;
  $('result').classList.toggle('gold', type === GOLD);
}
function showSaju(f) {
  $('lead-who').textContent = '재미로 보는 2027년 사주';
  $('lead-title').textContent = `${f.like}, ${f.name}`;
  $('lead-note').textContent = f.note;
}
const HINT = $('hint').textContent;
function hint(s = HINT) { $('hint').textContent = s; }
function showFortune(f) {
  for (const k of ['work', 'money', 'love', 'health', 'color', 'item']) $(k).textContent = f[k];
  $('swatch').style.background = f.colorCode;
}
// 아래쪽에 무엇을 보여 줄지: fortune(내 운세), write(연하장 쓰기), card(받은 연하장)
function setMode(mode) {
  $('mine').hidden = mode !== 'card';
  $('lead').hidden = !(mode === 'card' || mode === 'fortune' && current?.f.saju);
  $('fortune').hidden = mode === 'write'; $('write').hidden = mode !== 'write'; $('actions').hidden = mode !== 'fortune';
  $('status').textContent = '';
}
// 결과 화면을 열고 양이 한 바퀴 도는 모션을 보여 준다
async function open(a, type, img) {
  const result = $('result'), sheep = document.querySelector('.sheep');
  if (img) { sheep.src = img.src; await sheep.decode().catch(() => {}); }
  result.classList.add('flying'); result.hidden = false;
  lifted = true; draw(); scrollTo(0, 0);
  if (!calm && sheep.animate) await reveal(a, FLEECE[type]).catch(() => {});
  result.classList.remove('flying');
  $('field').hidden = true; cancelAnimationFrame(raf);
  $('title').focus({ preventScroll: true });
}

/* 폴짝 뛰어 한 바퀴: [시점, 가로 배율, 세로 배율, 높이, 회전] */
const HOP = [[0, .5, .5, 0, 0], [4, .62, .36, 0, 0], [7, .5, .58, -90, 60], [10, .62, .62, -150, 180], [13, .78, .78, -70, 310],
  [15, .92, .94, 0, 360], [17, 1.12, .84, 0, 360], [20, .95, 1.07, 0, 360], [23, 1.03, .98, 0, 360], [26, 1, 1, 0, 360]];
const FRAME = 66, WALK_IN = 480, LANDING = WALK_IN + 15 * FRAME, WHOLE = WALK_IN + 26 * FRAME;

function reveal(a, fleece) {
  const sheep = document.querySelector('.sheep'), wipe = $('wipe'), wide = matchMedia('(min-width: 900px) and (orientation: landscape)').matches;
  const hero = document.querySelector('.hero').getBoundingClientRect(), u = hero.width / 390;
  const cx = hero.left + 195 * u, cy = hero.top + (TOP + BOTTOM) / 2 * u;
  const sx = fleece.half * 2 * S / (fleece.big * u), sy = fleece.tall * S / ((BOTTOM - TOP) * u);
  const far = Math.hypot(Math.max(a.x, W - a.x), Math.max(a.y, H - a.y)) + 20;
  const soft = 'cubic-bezier(.37,0,.63,1)', run = [];
  const go = (el, frames, o) => run.push(el.animate(frames, { fill: 'both', ...o }));

  wipe.style.visibility = 'visible';
  go(wipe, [{ clipPath: `circle(${30 * S}px at ${a.x}px ${a.y}px)` }, { clipPath: `circle(${far}px at ${a.x}px ${a.y}px)` }], { duration: WALK_IN, easing: 'cubic-bezier(.5,0,.8,.6)' });
  go(sheep, [
    { offset: 0, transform: `translate(${a.x - cx}px, ${a.y - cy}px) scale(${sx}, ${sy}) rotate(0deg)`, easing: 'cubic-bezier(.2,.8,.3,1)' },
    // 발이 땅에 닿은 채로 눌리고 늘어나도록 높이를 맞춘다
    ...HOP.map(([t, x, y, up, turn]) => ({ offset: (WALK_IN + t * FRAME) / WHOLE, transform: `translate(0px, ${(223 * (1 - y) + up) * u}px) scale(${x}, ${y}) rotate(${turn}deg)`, easing: soft })),
  ], { duration: WHOLE });
  go(document.querySelector('.year'), [{ opacity: 0, transform: 'translateY(75%)' }, { opacity: 1, offset: .35 }, { opacity: 1, transform: 'none' }], { duration: 380, delay: LANDING, easing: 'cubic-bezier(.2,1.2,.4,1)' });
  go($('title'), [{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'scale(1.12)', offset: .65 }, { opacity: 1, transform: 'none' }], { duration: 420, delay: LANDING + 3 * FRAME, easing: 'ease-out' });
  go(document.querySelector('.sheet'), [{ transform: wide ? 'translateX(100%)' : 'translateY(60vh)' }, { transform: 'none' }], { duration: 480, delay: LANDING + 7 * FRAME, easing: 'cubic-bezier(.2,.8,.2,1)' });

  // 착지할 때 솜뭉치가 팡
  const box = document.querySelector('.puffs');
  box.innerHTML = '<i></i>'.repeat(26);
  [...box.children].forEach((p, i) => {
    const angle = Math.PI * (1.02 + .96 * i / 25), d = 310 + i * 7 % 5 * 38, r = (i % 4 === 1 ? 8 : 12 + i % 3 * 5) * u;
    p.style.width = p.style.height = r * 2 + 'px';
    const at = (k, fall, size) => `translate(${Math.cos(angle) * d * k * .72 * u - r}px, ${(Math.sin(angle) * d * k + fall) * u - r}px) scale(${size})`;
    go(p, [{ opacity: 1, transform: at(.2, 0, 1), easing: 'cubic-bezier(.1,.7,.4,1)' }, { opacity: 1, transform: at(.9, 20, .8), offset: .6, easing: 'ease-in' }, { opacity: 1, transform: at(1, 120, 0) }], { duration: 850, delay: LANDING, fill: 'forwards' });
  });
  return Promise.all(run.map(x => x.finished)).then(() => {
    $('result').classList.remove('flying');
    run.forEach(x => x.cancel()); box.innerHTML = ''; wipe.style.visibility = 'hidden';
  });
}

async function pick(a) {
  if (chosen) return;
  const birth = $('birth').value.trim(), day = parseBirth(birth);
  if (birth && !day) { hint('생일을 19950312처럼 적어 주세요'); $('birth').focus(); return; }
  $('name').blur(); $('birth').blur();
  chosen = a; cancelAnimationFrame(raf);
  flock.forEach(o => { if (o !== a) o.dir = a.x < o.x ? -1 : 1; }); // 다른 양들이 쳐다본다
  draw();

  const list = fortunesOf(a.type), name = $('name').value.trim();
  // 생일을 적었으면 사주로, 아니면 무작위로. 황금 양은 언제나 대박 운세
  let f = day && a.type !== GOLD ? sajuFortune(dayPillar(day), a.type) : null;
  if (!f) do f = list[Math.floor(Math.random() * list.length)]; while (f === lastFortune && list.length > 1);
  lastFortune = f;
  const [img] = await Promise.all([load(sheepSrc(a.type)), load('assets/2027.webp'), document.fonts.load('800 30px Pretendard', f.title)].map(p => p.catch(() => null)));
  current = { f, type: a.type, name, text: layout(a.type, f.title, name, !!f.saju) };
  if (f.saju) showSaju(f);
  showWool(a.type, current.text); showFortune(f); setMode('fortune');
  await open(a, a.type, img);
  cardReady = makeImage(current); cardReady.catch(() => {});
}
function backToField() {
  $('result').hidden = true; $('field').hidden = false; document.body.classList.remove('received');
  chosen = null; lifted = false; current = null; cardReady = null;
  scrollTo(0, 0); resize(); rollGold(); startField();
}
$('again').addEventListener('click', backToField);

/* ───────── 연하장 ───────── */
const cut = (s, n) => [...s].slice(0, n).join('');
// 40자, 세 줄까지. 줄을 더 나누면 글자가 너무 작아져서 마지막 줄에 이어 붙인다
function tidy(s) {
  const lines = cut(s, 40).split('\n').map(l => l.trim()).filter(Boolean);
  return [...lines.slice(0, 2), lines.slice(2).join(' ')].filter(Boolean).join('\n');
}
const lastCode = s => s.charCodeAt(s.length - 1) - 0xAC00;

// 보내는 사람: 민지가, 지훈이가, 김지훈이, 민지 드림
function signed(name, formal) {
  if (!name) return '';
  if (formal) return name + ' 드림';
  const code = lastCode(name);
  if (!(code >= 0 && code < 11172)) return name + ' 보냄';
  return name + (code % 28 ? name.length === 2 ? '이가' : '이' : '가');
}

// 새해 인사를 털 안에 들어갈 때까지 줄을 나누고 글자를 줄인다
function layoutCard(type, { to, msg, by, formal }) {
  const tight = type === 11, room = FLEECE[type].room - (tight ? 20 : 30), tall = tight ? 90 : 146;
  const who = to ? to + (formal ? '께' : '에게') : '', from = signed(by, formal);
  let small = tight ? 13 : 19;
  small = Math.min(small, small * Math.min(room, 200) / Math.max(measure(who, small, 600), measure(from, small, 600), 1));
  const wrap = (size, max) => msg.split('\n').flatMap(par => {
    const out = ['']; const fits = s => measure(s, size, 800, -.04) <= max;
    for (const word of par.split(/\s+/)) {
      const joined = out.at(-1) ? out.at(-1) + ' ' + word : word;
      if (fits(joined)) { out[out.length - 1] = joined; continue; }
      if (out.at(-1)) out.push('');
      for (const ch of word) { if (out.at(-1) && !fits(out.at(-1) + ch)) out.push(''); out[out.length - 1] += ch; }
    }
    return out;
  });
  const edge = (who ? small * 1.4 + 4 : 0) + (from ? small * 1.4 + 4 : 0);
  let large = tight ? 21 : 29, lines = wrap(large, room);
  while (large > 9 && edge + lines.length * large * 1.26 > tall) lines = wrap(--large, room);
  // 줄 길이를 고르게 맞춘다
  for (let max = room - 6; max > 60; max -= 6) { const even = wrap(large, max); if (even.length > lines.length) break; lines = even; }
  return { who, lines, from, small, large, center: tight ? 388 : (TOP + BOTTOM) / 2 + 4 };
}

// 받는 사람, 인사말, 보내는 사람은 서버에 저장하지 않고 주소의 # 뒤에만 담는다
const encode = data => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const decode = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
function readCard() {
  if (!location.hash.startsWith('#card=')) return null;
  try {
    const [to, msg, by, formal, type, n] = decode(location.hash.slice(6)), f = FLEECE[type] && (Array.isArray(n) ? type !== GOLD && sajuFortune(n, type) : fortunesOf(type)[n]);
    if (!f || ![to, msg, by].every(s => typeof s === 'string') || !tidy(msg)) return null;
    return { to: cut(to.trim(), 8), msg: tidy(msg), by: cut(by.trim(), 8), formal: !!formal, type, f };
  } catch { return null; }
}

const formal = () => document.querySelector('[name=tone]:checked').value === '1';
const greeting = () => ({
  to: cut($('to').value.trim(), 8), msg: tidy($('msg').value) || $('msg').placeholder,
  by: current.name || cut($('by').value.trim(), 8), formal: formal(),
});
function preview() {
  const to = cut($('to').value.trim(), 8) || '○○';
  $('tone0').textContent = to + '에게'; $('tone1').textContent = to + '께';
  $('msg').placeholder = formal() ? '새해 복 많이 받으세요!' : '새해 복 많이 받아!';
  $('count').textContent = `${Math.min(40, [...$('msg').value].length)}/40`;
  $('status').textContent = '';
  showWool(current.type, layoutCard(current.type, { ...greeting(), to }));
}
$('send').addEventListener('click', () => {
  $('sender').hidden = !!current.name;
  setMode('write'); preview(); scrollTo(0, 0);
  $('write').focus({ preventScroll: true });
});
$('back').addEventListener('click', () => {
  setMode('fortune'); showWool(current.type, current.text); scrollTo(0, 0); $('title').focus({ preventScroll: true });
});
$('write').addEventListener('input', preview);

const needName = () => {
  if ($('to').value.trim()) return false;
  $('to').focus(); $('status').textContent = '받는 사람을 적어 주세요'; return true;
};
$('write').addEventListener('submit', async e => {
  e.preventDefault();
  if (needName()) return;
  const g = greeting();
  // 다른 페이지 안에 끼워져 있을 때는 실제 사이트 주소를 쓴다
  const home = self !== top ? document.querySelector('meta[property="og:url"]').content : location.origin + location.pathname;
  const url = home + '#card=' + encode([g.to, g.msg, g.by, +g.formal, current.type, current.f.saju ?? fortunesOf(current.type).indexOf(current.f)]);
  if (matchMedia('(pointer: coarse)').matches && navigator.share) {
    try { await navigator.share({ title: '2027년 새해 연하장', url }); return; } catch (err) { if (err.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); $('status').textContent = '링크를 복사했어요. 대화창에 붙여 넣어 보내세요.'; }
  catch { $('link').value = url; $('linkbox').showModal(); $('link').select(); }
});
$('close-link').addEventListener('click', () => $('linkbox').close());
$('save-card').addEventListener('click', () => {
  if (needName()) return;
  const { f, type } = current;
  saveImage(() => makeImage({ f, type, text: layoutCard(type, greeting()), greeting: true }), '2027-sheep-card.jpg');
});

// 받은 연하장 열기
async function openCard(card) {
  document.body.classList.add('received');
  chosen = {}; // 연하장이 열리는 동안에는 양을 고를 수 없다
  const { f, type } = card;
  const [img] = await Promise.all([load(sheepSrc(type)), load('assets/2027.webp'), document.fonts.load('800 30px Pretendard', card.msg), document.fonts.load('600 19px Pretendard', card.to)].map(p => p.catch(() => null)));
  resize();
  $('lead-who').textContent = `${card.by ? card.by + '님이' : '친구가'} 뽑은 ${type === GOLD ? '대박 운세' : f.saju ? '사주 운세' : '운세'}`;
  $('lead-title').textContent = polite(f.title); $('lead-note').textContent = '';
  showWool(type, layoutCard(type, card)); showFortune(f); setMode('card');
  await open({ x: W / 2, y: H * .6 }, type, img);
}
$('mine').addEventListener('click', () => { history.replaceState(null, '', location.pathname + location.search); backToField(); });
addEventListener('hashchange', () => { if (readCard()) location.reload(); });

/* ───────── 이미지로 저장 ───────── */
// 운세는 상세 운세까지, 연하장(greeting)은 양과 인사말만 담는다
async function makeImage({ f, type, text: t, greeting }) {
  const tall = greeting ? 660 : 912, w = 1080, u = w / 390, h = Math.round(tall * u), c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const [sheep, year, felt] = await Promise.all([load(sheepSrc(type)), load('assets/2027.webp'), load('assets/felt.webp'),
    ...[400, 600, 800].map(k => document.fonts.load(`${k} 17px Pretendard`, '운세'))]);
  g.scale(u, u);
  g.fillStyle = WOOL; g.fillRect(0, 0, 390, tall);
  g.fillStyle = RED; g.fillRect(0, 0, 390, 596);
  g.drawImage(year, 0, 0, 390, 200);
  g.drawImage(sheep, -40, 0, 470, 596);
  const text = (s, x, y, size, weight = 400, color = INK, align = 'left', gap = 0) => {
    g.font = `${weight} ${size}px Pretendard, sans-serif`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    if ('letterSpacing' in g) g.letterSpacing = gap + 'px';
    g.fillText(s, x, y);
  };
  const lh = t.large * 1.26, edge = t.small * 1.4 + 4, head = t.who ? edge : 0;
  const y0 = t.center - (head + lh * t.lines.length + (t.from ? edge : 0)) / 2, y1 = y0 + head + lh * t.lines.length;
  if (t.who) text(t.who, 195, y0 + t.small * .7, t.small, 600, INK, 'center');
  t.lines.forEach((s, i) => text(s, 195, y0 + head + lh * (i + .5), t.large, 800, INK, 'center', -.04 * t.large));
  if (t.from) text(t.from, 195, y1 + 4 + t.small * .7, t.small, 600, INK, 'center');
  if (greeting) text('2027년 붉은 양의 해 연하장', 195, 628, 16, 600, INK, 'center');
  else {
    [['일', f.work], ['돈', f.money], ['사랑', f.love], ['건강', f.health]].forEach(([k, v], i) => {
      text(k, 28, 637 + i * 35.5, 17, 800, '#b92c23'); text(v, 80, 637 + i * 35.5, 17);
    });
    g.fillStyle = INK; g.fillRect(28, 778, 334, 2);
    text('행운의 색', 28, 807, 15); text('행운의 물건', 195, 807, 15);
    g.beginPath(); g.arc(39, 836, 10.5, 0, 7); g.fillStyle = f.colorCode; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
    text(f.color, 58, 836, 22, 800); text(f.item, 195, 836, 22, 800);
    text('2027년 붉은 양의 해, 새해 복 많이 받으세요', 195, 882, 15, 600, INK, 'center');
  }
  for (let y = 0; y < tall; y += 512) g.drawImage(felt, 0, y, 512, 512);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('이미지를 만들지 못함')), 'image/jpeg', .92));
}

function showCard(blob) {
  const r = new FileReader();
  r.onload = () => { $('card').src = r.result; $('viewer').showModal(); };
  r.readAsDataURL(blob);
}
$('close').addEventListener('click', () => $('viewer').close());

async function saveImage(make, name) {
  const say = s => { $('status').textContent = s; };
  let blob;
  try { say('이미지를 만드는 중이에요'); blob = await make(); say(''); }
  catch { say('이미지를 만들지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'); return; }

  const file = new File([blob], name, { type: 'image/jpeg' });
  const inApp = /KAKAOTALK|Instagram|FBAN|FBAV|NAVER|Line\//i.test(navigator.userAgent) || self !== top;
  if (inApp) return showCard(blob);
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') showCard(blob); }
    return;
  }
  const a = document.createElement('a'), url = URL.createObjectURL(blob);
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  say('이미지를 저장했어요');
}
$('save').addEventListener('click', () => saveImage(() => {
  const made = cardReady ??= makeImage(current);
  made.catch(() => { cardReady = null; });
  return made;
}, '2027-sheep-fortune.jpg'));

/* ───────── 시작 ───────── */
load('assets/flock.webp').then(async i => {
  goldAtlas = await load('assets/flock-gold.webp').catch(() => null);
  atlas = i; resize(); rollGold(); startField();
});
const received = readCard();
if (received) openCard(received);
document.fonts.ready.then(resize);
// 이름을 적는 동안 키보드가 올라와도 양들이 밀려나지 않게 한다
addEventListener('resize', () => { if (!$('field').hidden && !chosen && !document.activeElement.closest('.who')) resize(); });
for (const el of [$('name'), $('birth')]) {
  el.addEventListener('blur', () => setTimeout(() => { if (!$('field').hidden && !chosen && !document.activeElement.closest('.who')) resize(); }, 300));
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) el.blur(); });
}
$('birth').addEventListener('input', () => hint());
document.addEventListener('visibilitychange', () => { last = performance.now(); });
// 양 그림을 미리 받아 두면 뽑을 때 기다리지 않는다
addEventListener('load', () => { load('assets/2027.webp').catch(() => {}); FLEECE.forEach((_, t) => load(sheepSrc(t)).catch(() => {})); });
