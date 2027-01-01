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
  { name: '늑대', legs: [-22, -10, 12, 24], belly: 22, half: 47, tall: 62, big: 330, room: 250 },
];
const WOLF = 13, WOLF_CHANCE = 1 / 3; // 고른 양이 늑대일 확률. 두 번 잇달아 나오지는 않는다
const GOLD = 12, GOLD_CHANCE = 1 / 50; // 이름과 생일로 정해진다(saju.js 의 luck). 값을 올려도 이미 당첨된 사람은 그대로 당첨
const TOP = 184, BOTTOM = 562; // 결과 화면에서 털이 시작하고 끝나는 높이 (너비 390 기준)

const loadImage = src => new Promise((ok, no) => {
  const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src;
});
const cache = {};
const load = src => cache[src] ??= loadImage(src).catch(e => { delete cache[src]; throw e; });
const sheepSrc = t => `assets/sheep-${{ [GOLD]: 'gold', [WOLF]: 'wolf' }[t] ?? t + 1}.webp`;
const fortunesOf = type => type === GOLD ? GOLD_FORTUNES : FORTUNES;

/* ───────── 들판 ───────── */
const canvas = $('meadow'), ctx = canvas.getContext('2d');
const CELL_W = 86, CELL_H = 92, BAKED = .66; // flock.webp 한 칸 크기와 그려진 배율
let W, H, S, top0, titleRight, flock = [], chase = null, atlas, goldAtlas, raf = 0, last = 0, chosen = null, lifted = false; // lifted: 고른 양이 들판에서 들어 올려졌는지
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

// 추격전 도중에 화면 크기가 바뀌어 양들이 새로 놓이면 황금 양을 다시 세운다
function placeGold() {
  if (!chase) return;
  const a = flock.find(a => a.x > 60 && a.x < W - 60 && a.y > top0) ?? flock[0];
  chase.a = a; chase.was = a.type; a.type = GOLD; flee();
}

function move(dt) {
  if (chase) runChase(dt);
  for (const a of flock) {
    if (a === chase?.a) continue;
    a.rest += dt;
    if (a.moving && a.rest > 0 && Math.random() < dt * .22) { a.moving = false; a.rest = rand(-2.2, -.7); }
    else if (!a.moving && a.rest > 0) {
      a.moving = true; a.rest = rand(-6, -2); a.slope = rand(-.3, .3);
      if (Math.random() < .45) a.dir *= -1;
    }
    if (a.moving) {
      const v = a.speed * (chase ? 2.4 : 1); // 추격전에서는 모두 우왕좌왕
      a.x += a.dir * v * dt; a.y += a.slope * v * dt; a.step += v * dt * .42;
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
    const a = flock[i], b = flock[j]; if (a === chase?.a || b === chase?.a) continue;
    const dx = (b.x - a.x) / (96 * S), dy = (b.y - a.y) / (74 * S), d = dx * dx + dy * dy;
    if (d < 1 && d > 0) { const k = (1 - Math.sqrt(d)) * dt * 60; a.x -= Math.sign(dx) * k; b.x += Math.sign(dx) * k; a.y -= Math.sign(dy) * k * .7; b.y += Math.sign(dy) * k * .7; }
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  if (!atlas) return;
  for (const a of [...flock].sort((p, q) => p.y - q.y)) if (!(a === chosen && lifted) && a !== chase?.a) drawSheep(a);
  if (chase) {
    // 황금 양만 비추고 나머지는 어둡게
    const { a } = chase, light = ctx.createRadialGradient(a.x, a.y, 50 * S, a.x, a.y, 240 * S);
    light.addColorStop(0, 'rgba(27,14,10,0)'); light.addColorStop(1, 'rgba(27,14,10,.68)');
    ctx.fillStyle = light; ctx.fillRect(0, 0, W, H);
    drawSheep(a, 1.3);
  }
}
function drawSheep(a, zoom = 1) {
  ctx.save(); ctx.translate(a.x, a.y); ctx.scale(a.dir * S * zoom, S * zoom);
  paintSheep(ctx, FLEECE[a.type], a.type, a.step, a.moving && !chosen);
  ctx.restore();
}
function paintSheep(ctx, f, type, step, walk) {
  ctx.strokeStyle = INK; ctx.lineWidth = 4.8; ctx.lineCap = 'round'; ctx.beginPath();
  f.legs.forEach((x, i) => { ctx.moveTo(x, f.belly - 7); ctx.lineTo(x + (walk ? Math.sin(step + (i % 2) * Math.PI) * 6 : 0), f.belly + 17); });
  ctx.stroke();
  const k = 1 / BAKED, bob = walk ? -Math.abs(Math.sin(step)) * 2.5 : 0;
  const gold = type === GOLD && goldAtlas, cell = type === GOLD ? 0 : type;
  ctx.drawImage(gold || atlas, cell % 4 * CELL_W * 3, Math.floor(cell / 4) * CELL_H * 3, CELL_W * 3, CELL_H * 3, -41 * k, -56 * k + bob, CELL_W * k, CELL_H * k);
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
canvas.addEventListener('click', e => { const a = sheepAt(e.clientX, e.clientY); if (a) touch(a); });
canvas.addEventListener('pointerdown', e => { if (chase) grab(e.clientX, e.clientY); });
canvas.addEventListener('pointermove', e => { canvas.style.cursor = sheepAt(e.clientX, e.clientY) ? 'pointer' : ''; });
$('any').addEventListener('click', () => {
  if (chase) return caught();
  const seen = flock.filter(a => a.x > 0 && a.x < W && a.y < H);
  if (!checkWho()) return;
  const a = seen[Math.floor(Math.random() * seen.length)];
  if (lucky()) a.type = GOLD;
  pick(a);
});

// 이름과 생일을 모두 적어야 뽑을 수 있다
function checkWho() {
  const noName = !$('name').value.trim(), birth = $('birth').value.trim(), noBirth = !parseBirth(birth);
  $('name').classList.toggle('bad', noName); $('birth').classList.toggle('bad', noBirth);
  if (!noName && !noBirth) return true;
  hint(!noName && birth ? '생일을 19950312처럼 적어 주세요' : '이름과 생일을 모두 적어 주세요');
  $(noName ? 'name' : 'birth').focus(); return false;
}
const lucky = () => luck($('name').value, $('birth').value) < GOLD_CHANCE;
// 양을 누르면 메에. 당첨된 사람이 누른 양은 황금 양으로 변해 도망간다
function touch(a) {
  if (chosen || chase || performance.now() - chaseEnd < 500 || !checkWho()) return;
  Sound.play('baa', 0, 1.25 - FLEECE[a.type].tall / 260 + rand(-.08, .08));
  if (!lucky()) return pick(a);
  const was = a.type; a.type = GOLD;
  if (calm) pick(a); else startChase(a, was);
}
const showSound = () => { $('sound').classList.toggle('off', !Sound.on); $('sound').setAttribute('aria-pressed', Sound.on); };
$('sound').addEventListener('click', () => { Sound.on = !Sound.on; showSound(); Sound.play('baa'); });
showSound();

/* ───────── 황금 양 추격전 ───────── */
const CHASE_TIME = 15, CATCHES = 3; // 15초 안에 세 번 누르면 잡힌다
let chaseEnd = -1e9, misses = 0; // 놓칠 때마다 조금씩 느려진다
function startChase(a, was) {
  $('name').blur(); $('birth').blur();
  chase = { a, was, hits: 0, left: CHASE_TIME, rest: 0 };
  $('field').classList.add('chasing'); $('chase').hidden = false;
  say3('황금 양이다!\n도망가기 전에 잡으세요', `${CATCHES}번 누르면 잡을 수 있어요`);
  $('time').style.transform = ''; Sound.play('dash', .25); flee();
}
function say3(title, text) { $('chase-title').textContent = title; $('chase-text').textContent = text; }
// 멀리 떨어진 곳을 골라 달아난다
function flee() {
  const { a } = chase, x0 = 50, x1 = W - 50, y0 = Math.min(top0 + 24, H - 160), y1 = H - 56;
  let far = -1;
  for (let i = 0; i < 6; i++) {
    const x = rand(x0, x1), y = rand(y0, y1), d = Math.min(Math.hypot(x - a.x, y - a.y), 560);
    if (d > far) { far = d; chase.x = x; chase.y = y; }
  }
}
function runChase(dt) {
  const c = chase, a = c.a, before = Math.ceil(c.left);
  if (!c.gone) {
    c.left -= dt; $('time').style.transform = `scaleX(${Math.max(0, c.left / CHASE_TIME)})`;
    if (Math.ceil(c.left) !== before && c.left > 0) Sound.play('tick');
    if (c.left <= 0) { // 시간이 다 되면 화면 밖으로
      c.gone = true; c.rest = 0; c.x = a.x < W / 2 ? -90 : W + 90; c.y = a.y;
      say3('놓쳤어요!', '아무 양이나 누르면 또 나타나요'); Sound.play('lose');
    }
  }
  c.rest -= dt; a.moving = c.rest <= 0;
  if (!a.moving) return;
  const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy), v = (250 + 55 * c.hits) * Math.max(.5, .8 ** misses) * Math.min(1.7, Math.max(1, W / 620)) * (c.gone ? 1.6 : 1) * dt;
  if (Math.abs(dx) > 4) a.dir = Math.sign(dx);
  a.step += dt * 20;
  if (d > v) { a.x += dx / d * v; a.y += dy / d * v; return; }
  a.x = c.x; a.y = c.y;
  if (!c.gone) { c.rest = rand(.25, .5); flee(); return; } // 잠깐 숨을 고르는 틈이 기회
  if (!c.wait) { c.wait = true; setTimeout(() => { if (chase === c) { misses++; stopChase(); a.type = c.was; a.x = a.homeX; a.y = a.homeY; } }, 1200); }
}
function stopChase() {
  chase = null; chaseEnd = performance.now();
  $('field').classList.remove('chasing'); $('chase').hidden = true;
}
function caught() { const { a } = chase; stopChase(); pick(a); }
function grab(x, y) {
  const c = chase, { a } = c;
  if (c.gone || Math.hypot(x - a.x, y - a.y) > Math.max(56, 74 * S)) return;
  if (++c.hits >= CATCHES) return caught();
  Sound.play('dash'); c.rest = 0; flee();
  say3(['앗, 도망갔다!', '거의 다 잡았어요!'][c.hits - 1], `${CATCHES - c.hits}번만 더 누르세요`);
  $('field').animate?.([0, -9, 8, -6, 4, 0].map(x => ({ transform: `translateX(${x}px)` })), 260);
}

// 금가루: 위에서 쏟아져 내린다
let dustRun = 0;
function pourGold(wait) {
  const c = $('dust'), g = c.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight, run = ++dustRun, start = performance.now() + wait;
  c.hidden = false; c.width = w * dpr; c.height = h * dpr; g.scale(dpr, dpr);
  const bits = Array.from({ length: Math.min(1100, Math.round(520 + w * h / 2600)) }, () => ({
    x: rand(0, w), t: rand(0, 1) ** 1.4 * 3.6, v: rand(.45, 1) * h * .62 + 90, r: Math.random() < .12 ? rand(7, 12) : rand(2, 6), sway: rand(8, 34), w: rand(2, 6), p: rand(0, 6),
    c: ['#f5bd2b', '#ffd86b', '#d9961a', '#fff0b8'][Math.floor(rand(0, 4))],
  }));
  (function frame(now) {
    if (run !== dustRun) return;
    const s = (now - start) / 1000; let alive = s < 0;
    g.clearRect(0, 0, w, h);
    for (const b of bits) {
      const age = s - b.t; if (age < 0) { alive = true; continue; }
      const y = -14 + b.v * age + 60 * age * age; if (y > h + 14) continue;
      alive = true;
      g.save(); g.translate(b.x + Math.sin(age * 2 + b.p) * b.sway, y); g.rotate(b.p + age * 2); g.scale(1, .25 + .75 * Math.abs(Math.cos(age * b.w + b.p)));
      g.fillStyle = b.c; g.beginPath(); g.moveTo(-b.r, -b.r * .3); g.lineTo(-b.r * .2, -b.r); g.lineTo(b.r, -b.r * .4); g.lineTo(b.r * .6, b.r * .8); g.lineTo(-b.r * .7, b.r * .7); g.fill(); g.restore();
    }
    if (alive) requestAnimationFrame(frame); else c.hidden = true;
  })(performance.now());
}
const stopGold = () => { dustRun++; $('dust').hidden = true; };

/* ───────── 뽑기 ───────── */
let lastWolf = false, current = null, cardReady = null; // current: 지금 뽑은 운세

// '해' → '해예요!', 받침이 있는 말로 끝나면 '이에요!'
function polite(title) {
  const code = title.charCodeAt(title.length - 1) - 0xAC00;
  return title + (code >= 0 && code < 11172 && code % 28 ? '이에요!' : '예요!');
}

// 털 위에 올릴 운세: 너비를 넘으면 두 줄로 나누고, 그래도 넘으면 글자를 줄인다
const pen = document.createElement('canvas').getContext('2d');
const measure = (s, size, weight, gap = 0) => { pen.font = `${weight} ${size}px Pretendard, sans-serif`; return pen.measureText(s).width + s.length * size * gap; };
function layout(type, title, name) {
  const room = FLEECE[type].room, tight = type === 11; // 층층 털은 가운데 층이 좁다
  const who = `${name}님의 사주 운세`, text = polite(title);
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
function showWool(t, gold = false) {
  $('who').textContent = t.who; $('line').textContent = t.lines.join('\n'); $('from').textContent = t.from;
  $('title').style.cssText = `--cy: ${t.center}; --small: ${t.small}; --large: ${t.large}`;
  $('result').classList.toggle('gold', gold);
}
function showSaju(f) {
  $('lead-who').textContent = '재미로 보는 2027년 사주';
  $('lead-title').textContent = `${f.like}, ${f.name}`;
}
const HINT = $('hint').textContent;
function hint(s = HINT) { $('hint').textContent = s; }
function showFortune(f) {
  // 예전 링크의 짧은 운세에는 흐름과 달이 없다
  for (const k of ['flow', 'work', 'money', 'love', 'health', 'good', 'rest', 'color', 'item']) { $(k).textContent = f[k] ?? ''; $(k).parentElement.hidden = !f[k] && k !== 'color'; }
  $('swatch').style.background = f.colorCode;
}
// 아래쪽에 무엇을 보여 줄지: fortune(내 운세), wolf, salon(양 미용실), write(인사말 쓰기),
// card(받은 연하장), shorn(다 깎은 연하장), peek(보낸 사람의 운세까지)
function setMode(mode) {
  const on = (id, ...modes) => { $(id).hidden = !modes.includes(mode); };
  on('wolf', 'wolf'); on('salon', 'salon'); on('write', 'write'); on('actions', 'fortune');
  on('shear', 'card', 'shorn', 'peek'); on('mine', 'shorn', 'peek'); on('peek', 'shorn');
  on('lead', 'fortune', 'peek'); on('fortune', 'fortune', 'peek');
  $('coupon').hidden = !(mode === 'fortune' && current?.type === GOLD && Date.now() < Date.parse(COUPON.until));
  $('title').hidden = mode === 'salon';
  $('result').classList.toggle('compact', mode === 'salon' || mode === 'write');
  $('status').textContent = '';
}

/* ───────── 양 꾸미기: 털 모양(cut), 염색(dye), 소품(props) ───────── */
const CUTS = ['구름 펌', '동글 컷', '네모 컷', '롱 컷', '삐죽 컷', '뽀글 펌', '치렁 펌', '통통 컷', '꽃잎 펌', '계단 컷', '솜 펌', '층층 컷'];
const DYES = [['크림', [248, 245, 238]], ['딸기 우유', [246, 198, 207]], ['버터', [245, 220, 140]], ['쑥', [191, 224, 180]], ['하늘', [185, 217, 238]], ['라벤더', [214, 198, 234]], ['황금', [245, 189, 43]]];
const GOLD_DYE = 6;
// 소품 그림과 자리(너비 390 기준, 얼굴이 x 278 에 있을 때). 고른 소품은 비트로 담는다
const PROPS = [
  { id: 'gat', name: '갓', at: [170.9, 97.5, 214.1, 196.1] }, { id: 'job', name: '조바위', at: [224, 137.2, 108.3, 82.3] },
  { id: 'sun', name: '선글라스', at: [222.5, 190.3, 110.5, 54.9] }, { id: 'scf', name: '목도리', at: [226.9, 265.1, 121, 63.2] },
  { id: 'pin', name: '꽃핀', at: [190.4, 144.4, 69.7, 68.6] }, { id: 'bag', name: '복주머니', at: [43.1, 434.8, 76.6, 87.4] },
];
const FACE_AT = [189.3, 163.9, 176.9, 132.5], SCARF = 8;
const propSrc = p => `assets/prop-${p.id}.webp`;
const faceX = cut => ({ 3: 195, 9: 205, 11: 205 })[cut] ?? 278;
// 얼굴 소품은 얼굴을, 복주머니는 털 너비를 따라간다
const shiftOf = (p, cut) => p.id === 'bag' ? 195 - FLEECE[cut].big * .28 - 80 : faceX(cut) - 278;
const wornBy = props => PROPS.filter((_, i) => props >> i & 1);

// 털의 밝은 부분만 물들인다
function tint(img, rgb, w = img.width, h = img.height) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  c.width = w; c.height = h; g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h), p = d.data, k = rgb.map((v, i) => v / DYES[0][1][i] - 1);
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const m = Math.min(1, Math.max(0, ((p[i] + p[i + 1] + p[i + 2]) / 765 - .35) / .3));
    for (let j = 0; j < 3; j++) p[i + j] *= 1 + k[j] * m;
  }
  g.putImageData(d, 0, 0); return c;
}
const dyed = {};
const woolImage = ({ cut, dye }) => dye ? dyed[cut + '-' + dye] ??= load(sheepSrc(cut))
  .then(img => new Promise((ok, no) => tint(img, DYES[dye][1]).toBlob(b => b ? ok(b) : no(new Error('염색 실패')))))
  .then(b => loadImage(URL.createObjectURL(b))).catch(e => { delete dyed[cut + '-' + dye]; throw e; }) : load(sheepSrc(cut));

function wear({ cut, props }) {
  $('worn').replaceChildren(...wornBy(props).map(p => {
    const i = new Image(), [x, y, w, h] = p.at;
    i.alt = ''; i.src = propSrc(p);
    i.style.cssText = `left: ${(x + 40 + shiftOf(p, cut)) / 4.7}%; top: ${y / 5.96}%; width: ${w / 4.7}%; height: ${h / 5.96}%`;
    return i;
  }));
}
async function drawProps(g, { cut, props }) {
  for (const p of wornBy(props)) { const i = await load(propSrc(p)), [x, y, w, h] = p.at; g.drawImage(i, x + shiftOf(p, cut), y, w, h); }
}

// 결과 화면을 열고 양이 한 바퀴 도는 모션을 보여 준다
// swap: 도는 사이에 바꿔치기할 그림 (늑대)
async function open(a, type, img, swap) {
  const result = $('result'), sheep = $('wool');
  if (img) { sheep.src = img.src; await sheep.decode().catch(() => {}); }
  result.classList.add('flying'); result.hidden = false;
  lifted = true; draw(); scrollTo(0, 0);
  if (swap) setTimeout(() => { sheep.src = swap.src; }, calm ? 0 : WALK_IN + 10 * FRAME);
  if (!calm) Sound.play('pop', LANDING / 1000);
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
  if (chosen || !checkWho()) return;
  const name = $('name').value.trim(), f = sajuFortune(dayPillar(parseBirth($('birth').value)));
  $('name').blur(); $('birth').blur();
  chosen = a; cancelAnimationFrame(raf);
  flock.forEach(o => { if (o !== a) o.dir = a.x < o.x ? -1 : 1; }); // 다른 양들이 쳐다본다
  draw(); wear({ cut: 0, props: 0 });

  lastWolf = a.type !== GOLD && !lastWolf && Math.random() < WOLF_CHANCE;
  if (lastWolf) return meetWolf(a);

  const gold = a.type === GOLD;
  const [img] = await Promise.all([load(sheepSrc(a.type)), load('assets/2027.webp'), document.fonts.load('800 30px Pretendard', f.title)].map(p => p.catch(() => null)));
  current = { f, type: a.type, name, text: layout(a.type, f.title, name), style: { cut: gold ? 0 : a.type, dye: gold ? GOLD_DYE : 0, props: 0 } };
  showSaju(f); showWool(current.text, gold); showFortune(f); setMode('fortune');
  if (gold) {
    $('coupon-title').textContent = COUPON.title; $('coupon-text').textContent = COUPON.text;
    $('coupon-time').textContent = `${name}님이 잡은 시각 ` + new Date().toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' });
    if (!calm) pourGold(LANDING);
    Sound.play('win', calm ? 0 : LANDING / 1000);
  }
  await open(a, a.type, img);
  cardReady = makeImage(current); cardReady.catch(() => {});
}
async function meetWolf(a) {
  const [img, wolf] = await Promise.all([load(sheepSrc(a.type)), load(sheepSrc(WOLF)), load('assets/2027.webp')].map(p => p.catch(() => null)));
  if (wolf) await wolf.decode().catch(() => {});
  showWool({ who: '양털을 뒤집어쓴', lines: ['늑대다!'], from: '', small: 19, large: 44, center: (TOP + BOTTOM) / 2 + 14 });
  setMode('wolf');
  Sound.play('howl', calm ? 0 : LANDING / 1000 + .1);
  await open(a, a.type, img, wolf);
}
$('retry').addEventListener('click', () => backToField());
function backToField() {
  stopGold(); endShear();
  $('result').hidden = true; $('field').hidden = false; document.body.classList.remove('received');
  chosen = null; lifted = false; current = null; cardReady = null;
  scrollTo(0, 0); resize(); startField();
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
function layoutCard({ cut: type, props }, { to, msg, by, formal }) {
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
  return { who, lines, from, small, large, center: (tight ? 388 : (TOP + BOTTOM) / 2 + 4) + (props & SCARF ? 24 : 0) }; // 목도리를 두르면 글을 조금 내린다
}

// 받는 사람, 인사말, 보내는 사람은 서버에 저장하지 않고 주소의 # 뒤에만 담는다
const encode = data => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const decode = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
function readCard() {
  if (!location.hash.startsWith('#card=')) return null;
  try {
    const [to, msg, by, formal, type, n, dye = type === GOLD ? GOLD_DYE : 0, props = 0] = decode(location.hash.slice(6));
    const f = FLEECE[type] && type !== WOLF && (Array.isArray(n) ? sajuFortune(n) : fortunesOf(type)[n]);
    if (!f || !DYES[dye] || !(Number.isInteger(props) && props >= 0 && props < 64) || ![to, msg, by].every(s => typeof s === 'string') || !tidy(msg)) return null;
    return { to: cut(to.trim(), 8), msg: tidy(msg), by: cut(by.trim(), 8), formal: !!formal, style: { cut: type === GOLD ? 0 : type, dye, props }, f };
  } catch { return null; }
}

const formal = () => document.querySelector('[name=tone]:checked').value === '1';
const greeting = () => ({
  to: cut($('to').value.trim(), 8), msg: tidy($('msg').value) || $('msg').placeholder,
  by: current.name, formal: formal(),
});
function preview() {
  const to = cut($('to').value.trim(), 8) || '○○';
  $('tone0').textContent = to + '에게'; $('tone1').textContent = to + '께';
  $('msg').placeholder = formal() ? '새해 복 많이 받으세요!' : '새해 복 많이 받아!';
  $('count').textContent = `${Math.min(40, [...$('msg').value].length)}/40`;
  $('status').textContent = '';
  showWool(layoutCard(current.style, { ...greeting(), to }));
}
const goTo = (mode, id) => { setMode(mode); scrollTo(0, 0); $(id).focus({ preventScroll: true }); };

/* 양 미용실 */
let styling = 0;
async function restyle() {
  const st = current.style, turn = ++styling;
  for (const b of $('salon').querySelectorAll('.menu button')) {
    const i = +b.dataset.i, kind = b.parentElement.id;
    b.setAttribute('aria-pressed', kind === 'cuts' ? i === st.cut : kind === 'dyes' ? i === st.dye : !!(st.props >> i & 1));
  }
  const img = await woolImage(st).catch(() => null);
  if (turn !== styling || !current) return;
  if (img) $('wool').src = img.src;
  wear(st);
}
function buildSalon() {
  const item = (box, i, name, pic) => {
    const b = document.createElement('button'), span = document.createElement('span');
    b.type = 'button'; b.dataset.i = i; span.className = 'pic'; span.append(pic); b.append(span, name); $(box).append(b);
  };
  CUTS.forEach((name, i) => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), f = FLEECE[i];
    c.width = 210; c.height = 174; g.fillStyle = '#64b23f'; g.fillRect(0, 0, 210, 174);
    g.translate(105, i === 3 ? 114 : 90); g.scale(1.45, 1.45); if (i === 3) g.scale(.82, .82);
    paintSheep(g, f, i, 0, false); item('cuts', i, name, c);
  });
  DYES.forEach(([name, rgb], i) => { const d = document.createElement('span'); d.className = 'dye'; d.style.background = `rgb(${rgb})`; item('dyes', i, name, d); });
  PROPS.forEach((p, i) => { const m = new Image(); m.alt = ''; m.src = propSrc(p); item('props', i, p.name, m); });
}
$('salon').addEventListener('click', e => {
  const b = e.target.closest('button'), st = current?.style; if (!b || !st) return;
  if (b.dataset.tab) {
    for (const t of $('salon').querySelectorAll('[data-tab]')) { t.setAttribute('aria-pressed', t === b); $(t.dataset.tab).hidden = t !== b; }
    return;
  }
  if (!b.dataset.i) return;
  const i = +b.dataset.i, kind = b.parentElement.id;
  if (kind === 'cuts') st.cut = i; else if (kind === 'dyes') st.dye = i;
  else { st.props ^= 1 << i; if (i < 2) st.props &= ~(1 << 1 - i); } // 갓과 조바위는 하나만
  Sound.play('pop'); restyle();
  if (!calm) document.querySelector('.sheep').animate?.([{ transform: 'none' }, { transform: 'scale(1.05, .93)' }, { transform: 'scale(.97, 1.04)' }, { transform: 'none' }], 320);
});
$('send').addEventListener('click', () => {
  stopGold();
  if (!$('cuts').children.length) buildSalon();
  $('dyes').lastElementChild.hidden = current.type !== GOLD; // 황금색은 황금 양을 잡은 사람만
  restyle(); goTo('salon', 'salon');
});
$('leave').addEventListener('click', async () => {
  styling++; wear({ cut: 0, props: 0 });
  $('wool').src = sheepSrc(current.type);
  showWool(current.text, current.type === GOLD); goTo('fortune', 'title');
});
$('to-write').addEventListener('click', () => { goTo('write', 'write'); preview(); });
$('back').addEventListener('click', () => goTo('salon', 'salon'));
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
  const url = home + '#card=' + encode([g.to, g.msg, g.by, +g.formal, current.style.cut, current.f.saju, current.style.dye, current.style.props]);
  if (matchMedia('(pointer: coarse)').matches && navigator.share) {
    try { await navigator.share({ title: '2027년 새해 연하장', url }); return; } catch (err) { if (err.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); $('status').textContent = '링크를 복사했어요. 대화창에 붙여 넣어 보내세요.'; }
  catch { $('link').value = url; $('linkbox').showModal(); $('link').select(); }
});
$('close-link').addEventListener('click', () => $('linkbox').close());
$('save-card').addEventListener('click', () => {
  if (needName()) return;
  const style = { ...current.style };
  saveImage(() => makeImage({ style, text: layoutCard(style, greeting()), greeting: true }), '2027-sheep-card.jpg');
});

// 받은 연하장 열기
async function openCard(card) {
  document.body.classList.add('received');
  chosen = {}; // 연하장이 열리는 동안에는 양을 고를 수 없다
  const { f, style } = card, by = card.by ? card.by + '님' : '친구';
  const [img, ...art] = await Promise.all([woolImage(style), ...['puff', 'face', 'clipper'].map(n => load(`assets/${n}.webp`)), ...wornBy(style.props).map(p => load(propSrc(p))),
    load('assets/2027.webp'), document.fonts.load('800 30px Pretendard', card.msg), document.fonts.load('600 19px Pretendard', card.to)].map(p => p.catch(() => null)));
  resize();
  $('lead-who').textContent = `${by}이 뽑은 ${f.saju ? '사주 운세' : '운세'}`.replace('친구이', '친구가');
  $('lead-title').textContent = polite(f.title);
  $('shear-title').textContent = `${by}이 양을 보냈어요`.replace('친구이', '친구가'); $('shear-text').textContent = '털을 문질러 깎으면 인사말이 나와요';
  $('peek').textContent = `${by} 운세 보기`;
  showWool(layoutCard(style, card)); showFortune(f); wear(style); setMode('card');
  if (art[0] && art[1]) startShear(style, art); // 그림을 못 받았으면 털 없이 바로 보여 준다
  await open({ x: W / 2, y: H * .6 }, style.cut, img);
  if (shear) shear.settle(); else finishShear();
}

/* ───────── 털 깎기 ───────── */
// 복슬복슬한 털 뭉치로 양을 덮고, 손가락이 지나간 자리만 떨어뜨린다
let shear = null;
function startShear({ cut, dye, props }, [puff, face, clipper]) {
  const c = $('fluff'), g = c.getContext('2d'), q = Math.min(2.6, document.querySelector('.hero').clientWidth / 390 * (devicePixelRatio || 1) || 2);
  const shades = [1, .955, 1.03].map(k => tint(puff, DYES[dye][1].map(v => Math.min(255, v * k))));
  const tufts = [];
  for (let y = -160, row = 0; y <= 165; y += 25, row++) for (let x = -205; x <= 205; x += 27) {
    const px = x + rand(-6, 6) + (row % 2 ? 13 : 0), py = y + rand(-5, 5);
    if ((px / 212) ** 2 + (py / 172) ** 2 < 1) tufts.push({ x: 195 + px, y: 380 + py, r: rand(21, 28), s: shades[Math.floor(rand(0, 3))], turn: rand(0, 6) });
  }
  const worn = wornBy(props).map(p => [cache[propSrc(p)], p]), all = tufts.length;
  let falling = [], pile = [], tool = { x: 300, y: 480 }, busy = false, from = null, over = false, buzz = 0, art = [];
  Promise.all(worn.map(async ([i, p]) => [await i, p])).then(a => { art = a; paint(); }).catch(() => {});
  c.width = 470 * q; c.height = 596 * q; c.hidden = false; c.classList.remove('done'); $('title').classList.add('shaggy');
  document.querySelector('.sheep').append(c); // 도는 동안에는 양과 함께 움직인다

  const blob = (t, k = 1) => { g.save(); g.translate(t.x, t.y); g.rotate(t.turn); g.drawImage(t.s, -t.r * k * 1.08, -t.r * k * 1.08, t.r * 2.16 * k, t.r * 2.16 * k); g.restore(); };
  function paint() {
    g.setTransform(q, 0, 0, q, 40 * q, 0); g.clearRect(-40, 0, 470, 596);
    tufts.forEach(t => blob(t));
    if (tufts.length) {
      g.drawImage(face, FACE_AT[0] + faceX(cut) - 278, ...FACE_AT.slice(1));
      for (const [i, p] of art) { const [x, y, w, h] = p.at; g.drawImage(i, x + shiftOf(p, cut), y, w, h); }
    }
    pile.forEach(t => blob(t, .62)); falling.forEach(t => blob(t, .8));
    if (clipper && !over) g.drawImage(clipper, tool.x - 31, tool.y - 35, 90.3, 108.7);
  }
  function drop(t) {
    if (calm) return;
    falling.push({ ...t, vx: rand(-50, 50), vy: rand(-120, 20), floor: rand(568, 588), stay: pile.length + falling.length < 60 && Math.random() < .45 });
  }
  function step(now) {
    const dt = Math.min(.04, (now - buzzAt) / 1000); buzzAt = now;
    falling = falling.filter(t => {
      t.vy += 900 * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.turn += t.vx * dt * .05;
      if (t.y < t.floor) return true;
      if (t.stay) pile.push({ ...t, y: t.floor }); return false;
    });
    paint();
    if (falling.length && shear === me) requestAnimationFrame(step); else busy = false;
  }
  let buzzAt = 0;
  const wake = () => { if (!busy) { busy = true; buzzAt = performance.now(); requestAnimationFrame(step); } };
  function rub(x, y) {
    const a = from ?? { x, y }, dx = x - a.x, dy = y - a.y, len = dx * dx + dy * dy || 1; let n = 0;
    for (let i = tufts.length - 1; i >= 0; i--) {
      const t = tufts[i], u = Math.max(0, Math.min(1, ((t.x - a.x) * dx + (t.y - a.y) * dy) / len));
      if (Math.hypot(t.x - a.x - u * dx, t.y - a.y - u * dy) < 40) { tufts.splice(i, 1); drop(t); n++; }
    }
    from = tool = { x, y };
    if (n && performance.now() - buzz > 90) { buzz = performance.now(); Sound.play('snip'); }
    const done = 1 - tufts.length / all;
    $('shorn').style.transform = `scaleX(${Math.min(1, done / .75)})`;
    if (n) { $('shear-title').textContent = done > .45 ? '거의 다 깎았어요' : '싹둑싹둑'; $('shear-text').textContent = done > .45 ? '인사말이 보이기 시작해요' : '조금만 더 깎아 보세요'; }
    wake(); if (done >= .75) finish();
  }
  function finish() {
    if (over) return;
    over = true; tufts.splice(0).forEach(drop); c.classList.add('done');
    Sound.play('baa', .1, 1.2); wake(); paint(); finishShear();
  }
  const spot = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 470 - 40, (e.clientY - b.top) / b.height * 596]; };
  c.onpointerdown = e => { if (over) return; try { c.setPointerCapture(e.pointerId); } catch {} from = null; rub(...spot(e)); };
  c.onpointermove = e => { if (!over && from && (e.buttons || e.pointerType === 'touch')) for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) if (!over) rub(...spot(p)); };
  c.onpointerup = c.onpointercancel = () => { from = null; };
  const me = shear = { finish, settle() { document.querySelector('.hero').append(c); $('title').classList.remove('shaggy'); paint(); } };
  paint();
}
function finishShear() {
  setMode('shorn');
  $('shear-title').textContent = '다 깎았어요!'; $('shear-text').textContent = $('peek').textContent.replace(' 보기', '도 볼 수 있어요');
  $('shave').hidden = true; $('shorn').parentElement.hidden = true;
}
function endShear() { shear = null; $('fluff').hidden = true; $('title').classList.remove('shaggy'); }
$('shave').addEventListener('click', () => shear?.finish());
$('peek').addEventListener('click', () => { setMode('peek'); $('lead').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); });
$('mine').addEventListener('click', () => { history.replaceState(null, '', location.pathname + location.search); backToField(); });
addEventListener('hashchange', () => { if (readCard()) location.reload(); });

/* ───────── 이미지로 저장 ───────── */
// 운세는 상세 운세까지, 연하장(greeting)은 양과 인사말만 담는다
// 글을 너비에 맞춰 여러 줄로 나눈다
function wrapText(s, size, max) {
  const out = [''];
  for (const word of s.split(' ')) { const j = out.at(-1) ? out.at(-1) + ' ' + word : word; if (measure(j, size, 400) <= max) out[out.length - 1] = j; else out.push(word); }
  return out;
}
async function makeImage({ f, type, style, text: t, greeting }) {
  await Promise.all([400, 600, 800].map(k => document.fonts.load(`${k} 17px Pretendard`, '운세')));
  const parts = greeting ? [] : [['올해의 흐름', f.flow], ['일', f.work], ['돈', f.money], ['사랑', f.love], ['건강', f.health]].map(([k, v]) => [k, wrapText(v, 16, 334)]);
  const LINE = 25, body = parts.reduce((n, [, v]) => n + 46 + v.length * LINE, 0);
  const tall = greeting ? 660 : 596 + 88 + body + 226, w = 1080, u = w / 390, h = Math.round(tall * u), c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const [sheep, year, felt] = await Promise.all([greeting ? woolImage(style) : load(sheepSrc(type)), load('assets/2027.webp'), load('assets/felt.webp')]);
  g.scale(u, u);
  g.fillStyle = WOOL; g.fillRect(0, 0, 390, tall);
  g.fillStyle = RED; g.fillRect(0, 0, 390, 596);
  g.drawImage(year, 0, 0, 390, 200);
  g.drawImage(sheep, -40, 0, 470, 596);
  if (greeting) await drawProps(g, style);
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
    text('재미로 보는 2027년 사주', 28, 628, 15, 600); text(`${f.like}, ${f.name}`, 28, 656, 23, 800, INK, 'left', -.6);
    let y = 684;
    for (const [k, v] of parts) { text(k, 28, y + 17, 17.5, 800, '#b92c23'); v.forEach((s, i) => text(s, 28, y + 43 + i * LINE, 16)); y += 46 + v.length * LINE; }
    y += 12; g.fillStyle = INK; g.fillRect(28, y, 334, 2);
    text('잘 풀리는 달', 28, y + 27, 15); text('한 박자 쉬어 갈 달', 195, y + 27, 15);
    text(f.good, 28, y + 55, 22, 800); text(f.rest, 195, y + 55, 22, 800);
    text('행운의 색', 28, y + 94, 15); text('행운의 물건', 195, y + 94, 15);
    g.beginPath(); g.arc(39, y + 122, 10.5, 0, 7); g.fillStyle = f.colorCode; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
    text(f.color, 58, y + 122, 22, 800); text(f.item, 195, y + 122, 22, 800);
    text('2027년 붉은 양의 해, 새해 복 많이 받으세요', 195, y + 176, 15, 600, INK, 'center');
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
  atlas = i; resize(); startField();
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
for (const id of ['name', 'birth']) $(id).addEventListener('input', () => { hint(); $(id).classList.remove('bad'); });
document.addEventListener('visibilitychange', () => { last = performance.now(); });
// 양 그림을 미리 받아 두면 뽑을 때 기다리지 않는다
addEventListener('load', () => { load('assets/2027.webp').catch(() => {}); FLEECE.forEach((_, t) => load(sheepSrc(t)).catch(() => {})); PROPS.forEach(p => load(propSrc(p)).catch(() => {})); });
