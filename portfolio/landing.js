// 랜딩의 두 링. 글자가 새겨진 띠와 흰 고리가 체인처럼 서로 걸려 있습니다. (WebGL)
const TEXT = 'HONG JINPYO UXUI DESIGN PORTFOLIO 2025';

// ── 여기 숫자만 바꾸면 모양과 움직임이 달라집니다 ──
const band = {              // 글자 띠
  x: .455, y: .385,         // 중심(화면 비율)
  size: 620,                // 반지름(1500px 화면 기준)
  repeat: 5,                // 문구가 반복되는 횟수. 줄이면 글자와 띠가 커집니다
  lap: 60,                  // 글자가 시계방향으로 한 바퀴 도는 시간(초)
};
const tall = { x: .43, y: .7, repeat: 3 }; // 휴대폰처럼 세로로 긴 화면일 때
const view = { lift: 27, roll: 8.5, far: 2.4 }; // 내려다보는 각도, 기울기(도), 카메라 거리(작을수록 원근이 강함)
const link = {              // 흰 고리 (크기는 띠 반지름에 대한 비율)
  // 아래 범위(at ± slide = -55~0, tip ± sway = 0~55) 안에서는 앞쪽 글자는 늘 흰 고리 위에, 뒤쪽 글자는 늘 아래에 있습니다.
  size: .56, thick: .021,
  at: -28, slide: 27, lapSlide: 26, // 띠의 어느 쪽에 걸리는지(도, 0 = 오른쪽, -90 = 앞), 미끄러지는 범위(도)와 시간(초)
  tip: 27, sway: 26, lapSway: 17,   // 기운 각도(도), 흔들리는 범위(도)와 시간(초)
};

const canvas = document.getElementById('rings');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2, RAD = Math.PI / 180;
const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
let W, H, time = 0, scene;

const VERT = `#version 300 es
in vec3 pos, normal; in vec2 uv;
uniform mat3 turn; uniform vec3 shift; uniform vec2 centre, half_; uniform float R, far;
out vec3 n; out vec2 t;
void main() {
  vec3 p = (turn * pos + shift) * R;           // z는 보는 사람 쪽
  float w = 1. - p.z / (far * R);
  gl_Position = vec4(centre * w + p.xy / half_, -p.z / (far * R) * w, w);
  n = turn * normal; t = uv;
}`;
const FRAG = `#version 300 es
precision highp float;
in vec3 n; in vec2 t;
uniform sampler2D ink; uniform float kind, flow; uniform float rep;
out vec4 c;
void main() {
  vec3 N = normalize(n);
  float lit = clamp(dot(N, normalize(vec3(-.45, .75, .6))) * .5 + .5, 0., 1.);
  vec3 col;
  if (kind < .5) {                              // 흰 고리
    col = mix(vec3(.50, .51, .97), vec3(1.), smoothstep(.12, .62, lit));
  } else if (kind < 1.5) {                      // 띠의 바깥면
    col = mix(vec3(.27, .28, .90), vec3(.55, .56, 1.), smoothstep(.25, .95, lit));
  } else if (kind < 2.5) {                      // 띠의 안쪽면
    col = mix(vec3(.25, .26, .84), vec3(.38, .39, .99), smoothstep(.2, .9, lit));
  } else col = vec3(.74, .75, 1.);              // 띠의 테두리
  if (kind > .5 && kind < 2.5) {
    vec2 q = vec2((kind < 1.5 ? 1. : -1.) * (t.x + flow) * rep, t.y);
    col = mix(col, vec3(0.), texture(ink, q).a);
  }
  c = vec4(col, 1.);
}`;

function build() {
  const program = gl.createProgram();
  [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([type, src]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  });
  ['pos', 'normal', 'uv'].forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program); gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const at = {};
  for (const name of ['turn', 'shift', 'centre', 'half_', 'R', 'far', 'kind', 'flow', 'rep']) at[name] = gl.getUniformLocation(program, name);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  return { at };
}

// 가로 a칸 × 세로 b칸의 면을 만듭니다. f(가로 0~1, 세로 0~1) → [x,y,z, 법선 x,y,z, u,v]
function mesh(a, b, f) {
  const data = [], index = [];
  for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) data.push(...f(i / a, j / b));
  for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) {
    const k = i * (b + 1) + j;
    index.push(k, k + 1, k + b + 1, k + 1, k + b + 2, k + b + 1);
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  [3, 3, 2].forEach((n, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, [0, 12, 24][i]);
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
  return { vao, count: index.length };
}

function setup() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  if (!gl) return;
  scene ??= build();
  gl.viewport(0, 0, canvas.width, canvas.height);

  const upright = W / H < 1.25, spot = upright ? { ...band, ...tall } : band;
  scene.spot = spot;
  scene.R = upright ? W * .47 : band.size * Math.min(W / 1500, H / 860);

  // 문구 한 번을 텍스처 한 장에. 띠의 높이는 글자 크기에 맞춥니다.
  const ink = document.createElement('canvas'), c = ink.getContext('2d');
  ink.width = 4096;
  const font = f => `600 ${f}px Pretendard, sans-serif`;
  c.font = font(100);
  const size = ink.width * .92 / c.measureText(TEXT).width * 100;
  ink.height = Math.round(size * 1.75);
  c.font = font(size); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.fillText(TEXT, ink.width / 2, ink.height / 2 + size * .36);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);

  if (scene.repeat === spot.repeat && scene.tile === ink.height) return;
  scene.repeat = spot.repeat; scene.tile = ink.height;
  const h = TAU / spot.repeat * ink.height / ink.width / 2, inner = 1 - .022;
  const wall = (r, side) => mesh(240, 1, (i, j) => {
    const a = i * TAU, x = Math.cos(a), y = Math.sin(a);
    return [x * r, y * r, h - j * 2 * h, x * side, y * side, 0, i, j];
  });
  const rim = (z, up) => mesh(240, 1, (i, j) => {
    const a = i * TAU, r = j ? 1 : inner;
    return [Math.cos(a) * r, Math.sin(a) * r, z, 0, 0, up, 0, 0];
  });
  scene.band = [[1, wall(1, 1)], [2, wall(inner, -1)], [3, rim(h, 1)], [3, rim(-h, -1)]];
  scene.link = [[0, mesh(240, 24, (i, j) => {
    const a = i * TAU, b = j * TAU, x = Math.cos(a), y = Math.sin(a), k = Math.cos(b), r = link.size + link.thick * k;
    return [x * r, y * r, Math.sin(b) * link.thick, x * k, y * k, Math.sin(b), 0, 0];
  })]];
}

// 띠를 기준으로 한 방향(가로, 뒤쪽, 위)을 화면 방향으로
function world([x, y, z]) {
  const s = Math.sin(view.lift * RAD), c = Math.cos(view.lift * RAD), S = Math.sin(-view.roll * RAD), C = Math.cos(view.roll * RAD);
  const up = y * s + z * c;
  return [x * C - up * S, x * S + up * C, z * s - y * c];
}

function draw() {
  if (!gl || !scene) return;
  const { at, spot, R } = scene;
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniform2f(at.centre, spot.x * 2 - 1, 1 - spot.y * 2);
  gl.uniform2f(at.half_, W / 2, H / 2);
  gl.uniform1f(at.R, R); gl.uniform1f(at.far, view.far);
  gl.uniform1f(at.rep, spot.repeat);
  gl.uniform1f(at.flow, time / band.lap % 1);
  const put = (parts, turn, shift) => {
    gl.uniformMatrix3fv(at.turn, false, turn.flat()); gl.uniform3fv(at.shift, shift);
    for (const [kind, m] of parts) {
      gl.uniform1f(at.kind, kind); gl.bindVertexArray(m.vao);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    }
  };
  put(scene.band, [world([1, 0, 0]), world([0, 1, 0]), world([0, 0, 1])], [0, 0, 0]);

  // 흰 고리의 중심은 늘 띠 위에 있고, 띠를 감싸는 방향으로 서 있어서 빠지지 않습니다.
  const a = (link.at + link.slide * Math.sin(time / link.lapSlide * TAU)) * RAD;
  const b = (link.tip + link.sway * Math.sin(time / link.lapSway * TAU)) * RAD;
  const outward = [Math.cos(a), Math.sin(a), 0], along = [-Math.sin(a), Math.cos(a), 0];
  const rise = [along[0] * Math.sin(b), along[1] * Math.sin(b), Math.cos(b)];
  const face = [along[0] * -Math.cos(b), along[1] * -Math.cos(b), Math.sin(b)];
  put(scene.link, [world(outward), world(rise), world(face)], world(outward));
}

let last = 0, seen = true, running = false, begun = 0;
function frame(now) {
  if (still.matches || !seen) { last = 0; running = false; return; }
  if (last) {
    const dt = Math.min(now - last, 50) / 1000;
    begun += dt;
    time += dt * Math.min(1, .1 + begun / 2.5); // 천천히 출발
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
// 휴대폰 등에서 그래픽 연결이 끊겼다 돌아오면 다시 만듭니다.
canvas.addEventListener('webglcontextlost', e => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => { scene = null; refresh(); });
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
