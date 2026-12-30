// 상세 페이지의 등장 애니메이션.
// 각 조각의 data-fx 가 들어오는 방식, data-in 은 어느 조각 안에 들어 있는지, data-float 는 들어온 뒤 떠 있는지를 뜻합니다.
const SPEED = 1;    // 전체 빠르기. 1.5면 1.5배 빠르게
const GAP = 70;     // 옆 조각과의 시차(ms)

const out = 'cubic-bezier(.16,1,.3,1)', spring = 'cubic-bezier(.34,1.56,.64,1)', steady = 'cubic-bezier(.65,0,.35,1)';
const slide = (x, y) => ({ time: 900, ease: out, from: { opacity: 0, transform: `translate(${x}, ${y})` } });
const FX = {
  up: slide('0', 'clamp(18px, 3.6vw, 70px)'),
  down: slide('0', 'clamp(-60px, -3vw, -16px)'),
  left: slide('clamp(-140px, -7vw, -30px)', '0'),
  right: slide('clamp(30px, 7vw, 140px)', '0'),
  fade: { time: 900, ease: 'ease-out', from: { opacity: 0, transform: 'scale(1.04)' } },
  pop: { time: 650, ease: spring, from: { opacity: 0, transform: 'scale(.6)' } },
  spin: { time: 1100, ease: spring, from: { opacity: 0, transform: 'rotate(-100deg) scale(.5)' } },
  wipe: { time: 1100, ease: steady, from: { clipPath: 'inset(0 100% 0 0)' }, to: { clipPath: 'inset(0 0 0 0)' } },
  rise: { time: 1000, ease: out, from: { clipPath: 'inset(100% 0 0 0)' }, to: { clipPath: 'inset(0 0 0 0)' } },
  pie: { time: 1200, ease: steady, from: { '--turn': '0deg' }, to: { '--turn': '360deg' } },
};

if (document.documentElement.classList.contains('fx')) {
  const boards = [...document.querySelectorAll('.board')];
  const info = new Map(); // 조각 → { 부모, 들어오는 시각 }

  for (const board of boards) {
    const all = [...board.querySelectorAll('i')];
    for (const el of all) info.set(el, { parent: all[el.dataset.in], at: null });
  }

  const floating = new IntersectionObserver(list => {
    for (const { target, isIntersecting } of list) {
      const a = info.get(target).float;
      isIntersecting ? a.play() : a.pause();
    }
  });

  function show(el, at, instant) {
    const it = info.get(el), fx = FX[el.dataset.fx];
    it.at = at;
    enter.unobserve(el);
    last.unobserve(el);
    el.style.opacity = 1;
    if (instant) return start(el);
    el.animate([{ opacity: 1, ...fx.from }, { opacity: 1, transform: 'none', ...fx.to }].map(({ transform, ...k }) =>
      fx.from.transform ? { transform, ...k } : k),
      { duration: fx.time / SPEED, delay: Math.max(0, at - performance.now()), easing: fx.ease, fill: 'backwards' })
      .finished.then(() => start(el));
  }

  function start(el) {
    if (!('float' in el.dataset)) return;
    const n = [...el.parentNode.children].indexOf(el);
    info.get(el).float = el.animate([{ translate: '0 0' }, { translate: `0 ${n % 2 ? '-' : ''}min(6%, .6vw)` }, { translate: '0 0' }],
      { duration: 3200 + n % 5 * 420, easing: 'ease-in-out', iterations: Infinity });
    floating.observe(el);
  }

  // 화면에 들어온 조각을 위에서 아래, 왼쪽에서 오른쪽 순서로 차례차례. 카드 안의 조각은 카드가 자리를 잡은 뒤에.
  const arrive = list => {
    const now = performance.now();
    let n = 0;
    list.filter(e => e.isIntersecting || e.boundingClientRect.bottom < 0)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
      .sort((a, b) => !!info.get(a.target).parent - !!info.get(b.target).parent)
      .forEach(e => {
        if (!e.isIntersecting) return show(e.target, now, true); // 이미 지나친 조각은 바로 보이게
        const { parent } = info.get(e.target);
        if (parent && info.get(parent).at === null) show(parent, now + n++ * GAP / SPEED);
        const base = parent ? Math.max(now, info.get(parent).at + 380 / SPEED) : now;
        show(e.target, base + Math.min(parent ? n++ * GAP * .5 : n++ * GAP, 900) / SPEED);
      });
  };
  const enter = new IntersectionObserver(arrive, { rootMargin: '0px 0px -10% 0px', threshold: .12 });
  const last = new IntersectionObserver(arrive); // 마지막 보드는 더 내릴 곳이 없으니 보이기만 하면 바로

  // 가까워진 보드의 조각 그림을 먼저 내려받고, 준비되면 지켜보기 시작합니다.
  const near = new IntersectionObserver(list => {
    for (const { target: board, isIntersecting } of list) {
      if (!isIntersecting) continue;
      near.unobserve(board);
      const img = new Image();
      img.src = board.style.getPropertyValue('--s').slice(4, -1).replace(/["']/g, '');
      const go = () => { board.classList.add('near'); board.querySelectorAll('i').forEach(el => (board === boards.at(-1) ? last : enter).observe(el)); };
      img.decode().then(go, go);
    }
  }, { rootMargin: '150% 0px' });
  boards.forEach(b => near.observe(b));
}
