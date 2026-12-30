// 랜딩의 두 원. 수치는 원본 시안(1500 × 1042)에서 잰 값이고, 그 배치에서 출발해 떠다닙니다.
const TEXT = 'HONG JINPYO UXUI DESIGN PORTFOLIO 2025';
const REPEAT = 5;

// ── 여기 숫자만 바꾸면 움직임이 달라집니다 ──
const line = {
  x: .607, y: .522, a: 848, b: 295, tilt: 8.5,  // 시작 위치(화면 비율), 반지름, 기울기(도)
  roamX: .34, roamY: .30,                       // 돌아다니는 범위(화면 비율)
  lapX: 34, lapY: 25,                           // 좌우, 상하로 한 번 오가는 시간(초)
  turn: 60,                                     // 한 바퀴 도는 시간(초)
  min: .9, max: 1.45, lapSize: 19,             // 가장 작을 때, 가장 클 때(원본 = 1), 커졌다 작아지는 시간(초)
};
const words = {
  x: .573, y: .722, a: 558, b: 198, tilt: 8.5,
  roamX: .32, roamY: .32,
  lapX: 27, lapY: 38,
  turn: 48,                                     // 양수는 시계방향, 음수는 반대 방향
  min: 1, max: 1.8, lapSize: 23,
  flow: 45,                                     // 글자가 선을 따라 흐르는 속도(px/초)
};

// 원근감: 가장 멀 때(작을 때)와 가장 가까울 때(클 때)의 속도 배율.
// 이동과 크기 변화만 이 배율을 따르고, 회전은 늘 일정합니다. 둘 다 1이면 늘 같은 속도입니다.
const speed = { far: 3, near: .8 };

const canvas = document.getElementById('rings');
const ctx = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
let W, H, S, path, glyphs;

function place(o, t) {
  const swing = (home, range, lap) =>
    .5 + range * Math.sin(Math.asin((home - .5) / range) + t / lap * TAU);
  // 크기는 비율로 오가야 커질 때와 작아질 때의 속도가 같게 느껴집니다. t = 0에서 정확히 1배.
  const mid = Math.log(o.min * o.max) / 2, half = Math.log(o.max / o.min) / 2;
  return {
    k: Math.exp(mid + half * Math.sin(Math.asin(-mid / half) + t / o.lapSize * TAU)),
    x: W * swing(o.x, o.roamX, o.lapX),
    y: H * swing(o.y, o.roamY, o.lapY),
    r: o.tilt / 360 * TAU + o.spin / o.turn * TAU,
  };
}

// 원마다 자기 시계(o.t)가 있고, 작을수록 시계가 빨리 갑니다.
function advance(o, dt) {
  const near = Math.log(place(o, o.t).k / o.min) / Math.log(o.max / o.min); // 0 = 멀다, 1 = 가깝다
  o.spin += dt; // 회전과 글자 흐름은 크기와 상관없이 늘 같은 속도
  o.t += dt * (speed.far + (speed.near - speed.far) * near);
}

function setup() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  S = Math.max(W / 1500, .6);

  // 타원 둘레를 같은 간격으로 걷기 위한 표
  path = [{ d: 0, t: 0 }];
  const start = -119 / 360 * TAU, a = words.a * S, b = words.b * S;
  let px = a * Math.cos(start), py = b * Math.sin(start), d = 0;
  for (let i = 1; i <= 1440; i++) {
    const t = i / 1440 * TAU, x = a * Math.cos(start + t), y = b * Math.sin(start + t);
    d += Math.hypot(x - px, y - py); px = x; py = y;
    path.push({ d, t });
  }
  path.forEach(p => { p.t += start; });

  ctx.font = `600 ${21 * S}px Pretendard, sans-serif`;
  const unit = d / REPEAT;
  glyphs = [];
  for (let n = 0; n < REPEAT; n++)
    [...TEXT].forEach((c, i) => {
      const end = ctx.measureText(TEXT.slice(0, i + 1)).width;
      if (c !== ' ') glyphs.push({ c, d: n * unit + end - ctx.measureText(c).width / 2 });
    });
}

function angleAt(d) {
  const total = path[path.length - 1].d;
  d = (d % total + total) % total;
  let lo = 0, hi = path.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; path[m].d <= d ? lo = m : hi = m; }
  const p = path[lo], q = path[hi];
  return p.t + (q.t - p.t) * (d - p.d) / (q.d - p.d);
}

function draw() {
  ctx.clearRect(0, 0, W, H);

  const w = place(words, words.t), a = words.a * S, b = words.b * S;
  ctx.save();
  ctx.translate(w.x, w.y); ctx.rotate(w.r); ctx.scale(w.k, w.k);
  ctx.fillStyle = '#000'; ctx.textAlign = 'center';
  ctx.font = `600 ${21 * S}px Pretendard, sans-serif`;
  for (const g of glyphs) {
    const k = angleAt(g.d + words.spin * words.flow * S), c = Math.cos(k), s = Math.sin(k);
    ctx.save();
    ctx.translate(a * c, b * s); ctx.rotate(Math.atan2(b * c, -a * s));
    ctx.fillText(g.c, 0, 0);
    ctx.restore();
  }
  ctx.restore();

  const l = place(line, line.t);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(4 * S, 2.5);
  ctx.beginPath(); ctx.ellipse(l.x, l.y, line.a * S * l.k, line.b * S * l.k, l.r, 0, TAU); ctx.stroke();
}

line.t = words.t = line.spin = words.spin = 0;
let time = 0, last = 0, seen = true, running = false;
function frame(now) {
  if (still.matches || !seen) { last = 0; running = false; return; }
  if (last) {
    const dt = Math.min(now - last, 50) / 1000;
    time += dt;
    const ease = Math.min(1, .1 + time / 2.5); // 천천히 출발
    advance(line, dt * ease);
    advance(words, dt * ease);
  }
  last = now;
  draw();
  requestAnimationFrame(frame);
}

function play() {
  if (running) return;
  running = true;
  requestAnimationFrame(frame);
}

function refresh() { setup(); draw(); }
new ResizeObserver(refresh).observe(canvas);
document.fonts.load('600 20px Pretendard', TEXT).then(refresh);
still.addEventListener('change', play);
// 랜딩이 화면 밖으로 나가면 쉬었다가, 돌아오면 이어서 움직입니다.
new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) play(); }).observe(canvas);
refresh();
play();

// ── 제목의 네 글자 단어 ── 여기에 네 글자 단어를 더하거나 빼면 됩니다.
const WORDS = ['공감하는', '창의적인', '도전하는', '성장하는', '소통하는', '탐구하는'];
const EVERY = 1800; // 단어가 바뀌는 간격(ms)

const slots = [...document.querySelectorAll('#swap i')];
let word = 0;

function swap() {
  if (still.matches || !seen || document.hidden) return;
  word = (word + 1) % WORDS.length;
  let order = 0;
  slots.forEach((slot, i) => {
    const old = slot.lastElementChild, c = WORDS[word][i];
    if (old.textContent === c) return;
    const next = document.createElement('b');
    next.textContent = next.dataset.c = c;
    slot.append(next);
    slot.className = 'moving';
    const done = () => { old.remove(); slot.className = ''; };
    const o = { duration: 400, delay: order++ * 40, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' };
    next.animate([{ opacity: 0, transform: 'translateY(.5em)' }, { opacity: 1, transform: 'none' }], o);
    old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-.5em)' }], { ...o, fill: 'both' })
      .finished.then(done, done);
  });
}
setInterval(swap, EVERY);
