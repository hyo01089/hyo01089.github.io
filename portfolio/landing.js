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

// 흰 원은 궤도: 화면 아래쪽이 가깝고 위쪽이 멉니다. [먼 쪽, 가까운 쪽]
const orbit = {
  width: [1.2, 8],     // 선 굵기(px)
  fade: [.35, 1],      // 진하기
  zoom: [.45, 1.35],   // 공 크기 배율
  pace: [.55, 1.5],    // 공 속도 배율
};
// 궤도를 도는 공. size 반지름(px), lap 한 바퀴 도는 시간(초), at 시작 위치(0~1)
const moons = [
  { size: 15, lap: 16, at: .12 },
  { size: 9, lap: 23, at: .47 },
  { size: 6, lap: 12, at: .78 },
];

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
  const size = Math.max(S, .72) * Math.sqrt(l.k), rim = [[], []];
  for (let i = 0; i <= 360; i++) {
    const p = onOrbit(l, i / 360 * TAU), half = mix(orbit.width, p.near) * size / 2;
    rim[0].push([p.x + p.nx * half, p.y + p.ny * half]);
    rim[1].push([p.x - p.nx * half, p.y - p.ny * half]);
  }
  const { tall } = onOrbit(l, 0), shade = ctx.createLinearGradient(0, l.y - tall, 0, l.y + tall);
  orbit.fade.forEach((f, i) => shade.addColorStop(i, `rgba(255,255,255,${f})`));
  ctx.fillStyle = shade;
  ctx.beginPath();
  rim.forEach(side => { side.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); });
  ctx.fill('evenodd');

  // 공 둘레에 배경색 틈을 둬서 선에서 떠 보이게 합니다. 먼 공부터 그립니다.
  moons.map(m => ({ ...onOrbit(l, m.angle), size: m.size })).sort((a, b) => a.near - b.near).forEach(p => {
    const radius = p.size * mix(orbit.zoom, p.near) * size;
    ctx.beginPath(); ctx.arc(p.x, p.y, radius + 4 * size, 0, TAU); ctx.fillStyle = '#4749f4'; ctx.fill();
    ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
  });
}

const mix = ([far, near], t) => far + (near - far) * t;

// 흰 원 위 한 점의 위치, 바깥 방향, 가까운 정도(0 멀다 ~ 1 가깝다)
function onOrbit(l, angle) {
  const a = line.a * S * l.k, b = line.b * S * l.k, c = Math.cos(angle), s = Math.sin(angle), C = Math.cos(l.r), N = Math.sin(l.r);
  const len = Math.hypot(b * c, a * s), y = a * c * N + b * s * C, tall = Math.hypot(a * N, b * C);
  return {
    x: l.x + a * c * C - b * s * N, y: l.y + y, tall, near: (y / tall + 1) / 2,
    nx: (b * c * C - a * s * N) / len, ny: (b * c * N + a * s * C) / len,
  };
}

line.t = words.t = line.spin = words.spin = 0;
moons.forEach(m => { m.angle = m.at * TAU; });
let time = 0, last = 0, seen = true, running = false;
function frame(now) {
  if (still.matches || !seen) { last = 0; running = false; return; }
  if (last) {
    const dt = Math.min(now - last, 50) / 1000;
    time += dt;
    const ease = Math.min(1, .1 + time / 2.5); // 천천히 출발
    advance(line, dt * ease);
    advance(words, dt * ease);
    const l = place(line, line.t);
    for (const m of moons) m.angle += dt * ease / m.lap * TAU * mix(orbit.pace, onOrbit(l, m.angle).near);
    bounce(dt);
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

// ── 제목 위를 튀는 공 ── 공이 글자에 닿을 때마다 다음 단어로 바뀝니다.
const WORDS = ['공감하는', '창의적인', '도전하는', '성장하는', '소통하는', '탐구하는']; // 네 글자 단어만
const HOP = 1.15;   // 한 번 튀는 시간(초) = 단어가 바뀌는 간격
const HEIGHT = 2.5; // 튀는 높이(글자 크기의 배수)
const WAIT = 1;     // 처음 공이 떨어지기 전 기다리는 시간(초)

const title = document.getElementById('swap');
const ball = document.getElementById('ball');
const hit = makeSwap(title);
const STEPS = [0, 1, 2, 3, 2, 1]; // 공이 밟는 글자 순서
let step = 0, air = -WAIT, first = true, em, wide;

new ResizeObserver(() => {
  em = parseFloat(getComputedStyle(title).fontSize);
  wide = title.offsetWidth;
}).observe(title);

function bounce(dt) {
  air += dt;
  if (air < 0) return;
  let u = air / HOP;
  if (u >= 1) {
    if (first) first = false; else step = (step + 1) % STEPS.length;
    air %= HOP; u = air / HOP;
    hit(STEPS[step]);
  }
  const from = STEPS[step], to = first ? from : STEPS[(step + 1) % STEPS.length];
  const x = (from + (to - from) * u + .5) / 4 * wide;
  // 처음에는 화면 위에서 떨어지고, 그다음부터는 포물선으로 튑니다.
  const y = first ? -H * .45 * (1 - u * u) : -HEIGHT * em * 4 * u * (1 - u);
  // 닿는 순간 납작해지고, 빠를 때 살짝 길어집니다.
  const press = Math.max(0, 1 - Math.min(u, first ? 1 : 1 - u) / .07);
  const fast = first ? u : Math.abs(1 - 2 * u);
  const sy = 1 + .14 * fast * (1 - press) - .32 * press;
  ball.style.opacity = 1;
  ball.style.transform = `translate(${x}px, ${y}px) translateX(-50%) scale(${1 / sy}, ${sy})`;
}

// el 안의 네 글자를 다음 단어로 바꾸는 함수를 만듭니다. at = 먼저 눌리는 글자.
function makeSwap(el) {
  const slots = [...el.querySelectorAll('i')];
  let word = 0;
  return at => {
  word = (word + 1) % WORDS.length;
  slots.forEach((slot, i) => {
    const old = slot.lastElementChild, c = WORDS[word][i], far = Math.abs(i - at);
    const o = { duration: 420, delay: far * 45, fill: 'backwards' };
    slot.className = 'moving';
    if (old.textContent === c) { // 같은 글자는 눌렸다가 돌아오기만
      old.animate([{ transform: 'none' }, { transform: `scaleY(${.55 + far * .12})`, offset: .25 }, { transform: 'scaleY(1.08)', offset: .6 }, { transform: 'none' }], o)
        .finished.finally(() => { slot.className = ''; });
      return;
    }
    const next = document.createElement('b');
    next.textContent = next.dataset.c = c;
    slot.append(next);
    old.animate([{ transform: 'none', opacity: 1 }, { transform: 'scaleY(.15)', opacity: 0 }], { ...o, duration: 110, fill: 'both', easing: 'ease-out' });
    next.animate([{ transform: 'scaleY(.15)', opacity: 0 }, { transform: 'scaleY(.15)', opacity: 0, offset: .2 }, { transform: 'scaleY(1.14)', opacity: 1, offset: .6 }, { transform: 'scaleY(.97)', offset: .82 }, { transform: 'none', opacity: 1 }], o)
      .finished.finally(() => { old.remove(); slot.className = ''; });
  });
  };
}

// ── 레쥬메: MISSION 붓칠 ──
const PAINT = 1500;  // 붓칠 전체 시간(ms)

// 지그재그 일곱 획. [끝점 x, y, 휘는 정도]. 붓 굵기는 index.html의 stroke-width.
const STROKES = [[131, 788], [266, 685, 12], [180, 844, 9], [376, 688, 14], [274, 882, 9], [482, 684, 15], [384, 880, 9], [544, 762, 12]];

document.querySelectorAll('.intro').forEach(me => {
  const svg = me.querySelector('.mission'), path = svg.querySelector('path');
  let painting;

  let d = `M${STROKES[0]}`;
  const ends = STROKES.slice(1).map(([x, y, bend], i) => {
    const [px, py] = STROKES[i], len = Math.hypot(x - px, y - py);
    d += ` Q${(px + x) / 2 - Math.abs(y - py) / len * bend},${(py + y) / 2 - Math.abs(x - px) / len * bend} ${x},${y}`;
    path.setAttribute('d', d);
    return path.getTotalLength();
  });
  const total = ends[ends.length - 1];

  function paint() {
    // 획마다 손이 움직이듯: 꺾이는 곳에서 느려지고 가운데서 빨라집니다. 긴 획은 조금 더 오래.
    const time = ends.map((e, i) => (e - (ends[i - 1] || 0)) ** .7);
    const sum = time.reduce((a, b) => a + b);
    let at = 0;
    const easing = 'cubic-bezier(.5,.05,.4,.95)';
    const keys = [{ strokeDashoffset: total, offset: 0, easing }, ...ends.map((e, i) => {
      at += time[i] / sum;
      return { strokeDashoffset: total - e, offset: Math.min(at, 1), easing };
    })];
    path.style.strokeDasharray = `${total} ${total}`;
    svg.classList.remove('wait');
    painting = path.animate(keys, { duration: PAINT, fill: 'both' });
  }

  if (!still.matches) svg.classList.add('wait');
  new IntersectionObserver(([e]) => {
    if (still.matches) { svg.classList.remove('wait'); return; }
    if (e.intersectionRatio > .6 && svg.classList.contains('wait')) paint();
    if (!e.isIntersecting) { painting?.cancel(); svg.classList.add('wait'); } // 다시 오면 다시 칠합니다
  }, { threshold: [0, .65] }).observe(svg);
});
