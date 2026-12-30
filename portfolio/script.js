// 첫 화면: 고른 말(li)에 답하는 화면(figure)을 보여줍니다. 순서대로 1:1로 짝지어집니다.
const lines = [...document.querySelectorAll('.quotes li')];
const shots = [...document.querySelectorAll('.shot')];
const stage = document.querySelector('.stage');

function pick(i) {
  lines.forEach((el, n) => {
    el.classList.toggle('on', n === i);
    el.firstElementChild.setAttribute('aria-pressed', n === i);
  });
  shots.forEach((el, n) => el.classList.toggle('on', n === i));
  stage.className = 'stage s-' + shots[i].dataset.p;
}

const narrow = matchMedia('(max-width: 900px)');
lines.forEach((li, i) => {
  const b = li.firstElementChild;
  b.addEventListener('click', () => {
    pick(i);
    // 아래 관찰선(화면 높이의 73%)에 고른 문장을 맞춥니다.
    if (narrow.matches) {
      const r = li.getBoundingClientRect();
      scrollBy(0, r.top + r.height / 2 - innerHeight * 0.73);
    }
  });
  b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !narrow.matches) pick(i); });
});

// 모바일: 화면이 위에 고정되고, 스크롤로 읽는 말에 맞춰 바뀝니다.
const io = new IntersectionObserver(entries => entries.forEach(e => {
  if (e.isIntersecting && narrow.matches) pick(lines.indexOf(e.target));
}), { rootMargin: '-72% 0px -26% 0px' });
lines.forEach(li => io.observe(li));
