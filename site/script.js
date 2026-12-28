const $ = id => document.getElementById(id);
const root = document.documentElement;
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* Dark and light switch */
const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : systemDark.matches;
const syncSwitch = () => $('theme').setAttribute('aria-checked', isDark());

$('theme').addEventListener('click', () => {
  const next = isDark() ? 'light' : 'dark';
  const apply = () => { root.dataset.theme = next; syncSwitch(); };
  try { localStorage.setItem('theme', next); } catch {}
  if (!document.startViewTransition || calm.matches) return apply();

  const box = $('theme').getBoundingClientRect();
  const x = box.left + box.width / 2, y = box.top + box.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(apply).ready.then(() => root.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
    { duration: 750, easing: 'cubic-bezier(.65,0,.2,1)', pseudoElement: '::view-transition-new(root)' }
  )).catch(() => {});
});
systemDark.addEventListener('change', syncSwitch);
new MutationObserver(syncSwitch).observe(root, { attributeFilter: ['data-theme'] });
syncSwitch();

/* Project details pop out when a card is clicked. Escape, Close or a click outside shuts them. */
document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => {
  $(b.dataset.open).showModal();
  $(b.dataset.open).scrollTop = 0;
  if (b.dataset.open === 'overall') countUp();
}));
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => {
  const box = d.getBoundingClientRect();
  const outside = e.target === d && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom);
  if (outside || e.target.closest('.close')) d.close();
}));

/* Health spending illustration */
const rupees = n => '₹' + n.toLocaleString('en-IN');
function updateShare() {
  const spend = +$('spend').value, bill = +$('bill').value;
  const share = bill / (spend * 12) * 100;
  $('spendOut').textContent = rupees(spend);
  $('billOut').textContent = rupees(bill);
  // One decimal near the lines, so the figure never contradicts the sentence under it.
  const nearLine = [10, 25].some(l => Math.abs(share - l) < 1);
  $('share').textContent = (nearLine ? Math.round(share * 10) / 10 : Math.round(share)) + '%';
  $('verdict').textContent = 'of annual spending. ' +
    (share > 25 ? 'Above both lines.' : share > 10 ? 'Above the 10% line.' : 'Below both lines.');
  $('fill').style.width = Math.min(share * 2, 100) + '%'; // the bar runs from 0 to 50%
}
$('spend').addEventListener('input', updateShare);
$('bill').addEventListener('input', updateShare);
updateShare();

$('year').textContent = new Date().getFullYear();

/* The percentage counts up when its pop-out opens, and stops if a slider is moved. */
let counting = 0;
function countUp() {
  cancelAnimationFrame(counting);
  updateShare();
  if (calm.matches) return;
  const text = $('share').textContent, target = parseFloat(text), start = performance.now();
  const step = now => {
    const t = Math.min(Math.max(now - start - 250, 0) / 1000, 1);
    $('share').textContent = t < 1 ? Math.round(target * (1 - (1 - t) ** 3)) + '%' : text;
    if (t < 1) counting = requestAnimationFrame(step);
  };
  step(start);
}
['spend', 'bill'].forEach(id => $(id).addEventListener('input', () => cancelAnimationFrame(counting), true));

/* The menu underlines the section being read. */
const links = [...document.querySelectorAll('nav a')];
let marking = false;
function markSection() {
  marking = false;
  const shown = links.filter(a => a.getClientRects().length);
  const atEnd = innerHeight + scrollY >= root.scrollHeight - 4;
  if (atEnd) document.querySelectorAll('.wait').forEach(el => el.classList.remove('wait')); // nothing left to scroll to
  const here = atEnd ? shown.at(-1) : shown.filter(a => $(a.hash.slice(1)).getBoundingClientRect().top < innerHeight * .4).at(-1);
  links.forEach(a => a.classList.toggle('on', a === here));
}
addEventListener('scroll', () => { if (!marking) { marking = true; requestAnimationFrame(markSection); } }, { passive: true });
addEventListener('resize', markSection);
markSection();

/* Scroll animations */
// Puts a word in a span that can move by itself.
const piece = (word, n) => {
  const span = document.createElement('span');
  span.textContent = word;
  span.className = 'w';
  span.style.setProperty('--w', n);
  return span;
};
if (!calm.matches && 'IntersectionObserver' in window) {
  const arrive = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.remove('wait');
    arrive.unobserve(e.target);
  }), { rootMargin: '0px 0px -12% 0px' });
  const move = selector => document.querySelectorAll(selector).forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight) return; // already on screen
    el.style.setProperty('--i', [...el.parentNode.children].indexOf(el) % 4);
    el.classList.add('move', 'wait');
    if (el.matches('h2, .about p')) {
      el.classList.add('split');
      el.replaceChildren(...el.textContent.split(' ').flatMap((w, i) => i ? [' ', piece(w, i)] : [piece(w, i)]));
    }
    arrive.observe(el);
  });
  document.documentElement.style.overflowX = 'clip';
  move('main section h2, footer h2, .cards li, .past li, dl > div, .cv li, .cv .act, figure:not(.chart), .lens, .about p, .lead, footer p');
}

/* Loading: the screen lifts once the first photo is in, or after six seconds on a very slow connection. */
const ready = img => img.complete ? Promise.resolve() : new Promise(done => ['load', 'error'].forEach(type => img.addEventListener(type, done, { once: true })));
document.querySelectorAll('.pic img, .lens img').forEach(img => {
  if (img.complete) return;
  img.parentNode.classList.add('busy');
  ready(img).then(() => img.parentNode.classList.remove('busy'));
});
const firstPhoto = document.querySelector(isDark() ? '.view .night' : '.view .day');
const view = document.querySelector('.view');
if (!firstPhoto.complete) view.classList.add('busy');
ready(firstPhoto).then(() => view.classList.remove('busy'));
Promise.race([ready(firstPhoto), new Promise(done => setTimeout(done, 6000))]).then(() => {
  // If the loading scene has already come into view, let it be seen rather than flicker.
  clearTimeout(rescue);
  const shown = performance.now();
  setTimeout(() => tellStory().finally(loaded), shown < 500 ? 0 : Math.max(0, 1300 - shown));
});

/* Opening scene, once per visit. A click, a key, a scroll or the Skip button ends it at any point. */
async function tellStory() {
  try {
    if (sessionStorage.getItem('met')) return;
    sessionStorage.setItem('met', 1);
  } catch {}
  if (calm.matches || scrollY > 0 || location.hash) return;

  const make = (tag, name) => Object.assign(document.createElement(tag), { className: name });
  const scene = make('div', 'scene'), stage = make('div', 'stage'), hero = make('span', 'mini swing masked');
  const words = make('p', 'lines'), skip = make('button', 'skip-story');
  words.role = 'status';
  skip.type = 'button';
  skip.textContent = 'Skip intro';
  buildMini(hero);
  stage.append(hero);
  scene.append(stage, words, skip);
  $('load').classList.add('story');
  document.body.append(scene);
  const behind = [...document.body.children].filter(el => el !== scene);
  behind.forEach(el => { el.inert = true; });

  const skipped = new AbortController(), over = { signal: skipped.signal, passive: true };
  const stop = () => skipped.abort();
  ['click', 'wheel', 'touchmove'].forEach(type => scene.addEventListener(type, stop, over));
  addEventListener('keydown', e => { if (!['Tab', 'Shift'].includes(e.key)) stop(); }, over);
  const pause = ms => new Promise((next, end) => {
    if (skipped.signal.aborted) return end();
    setTimeout(next, ms);
    skipped.signal.addEventListener('abort', end, { once: true });
  });
  const soft = 'cubic-bezier(.16,1,.3,1)', glide = 'cubic-bezier(.6,0,.15,1)';
  const fly = (frames, ms, easing) => stage.animate({ transform: frames }, { duration: ms, easing, fill: 'both' });
  const tell = line => words.replaceChildren(...line.split(' ').flatMap((w, i) => i ? [' ', piece(w, i)] : [piece(w, i)]));
  const page = document.querySelector('main');

  try {
    // Far away, he swings in and hangs there for a moment.
    const far = 'translate(0,-6vh) scale(.26)';
    fly(['translate(-62vw,-34vh) scale(.16)', far], 1300, 'cubic-bezier(.3,.1,.2,1)');
    await pause(1300);
    hero.className = 'mini aim masked';
    await pause(520);

    // His web flies at the screen, sticks to it, and pulls him in close.
    const web = shootWeb(scene, hero.querySelector('.arm.two'));
    await pause(230);
    scene.animate({ translate: ['0 0', '-7px 5px', '5px -4px', '-2px 2px', '0 0'] }, 260);
    await pause(330);
    hero.className = 'mini leap masked';
    fly([far, 'translate(0,3vh) scale(1.35)', 'none'], 950, 'cubic-bezier(.5,0,.2,1)');
    await pause(800);
    hero.className = 'mini masked';
    web.letGo();
    await pause(450);

    hero.className = 'mini wave';
    tell('Alright, let’s do this one last time.');
    await pause(2000);
    tell('My name is Utkarsh Kherwal.');
    await pause(1800);
    hero.classList.remove('wave');
    tell('I was bitten by a radioactive spider,');
    const spider = drawSpider();
    stage.append(spider);
    spider.animate({ transform: ['translateY(-80vh)', 'none'] }, { duration: 900, easing: soft });
    await pause(950);
    spider.animate({ transform: ['none', 'translateX(-46px)', 'none'] }, { duration: 450, easing: 'ease-in-out' });
    await pause(220);
    stage.classList.add('bitten');
    await pause(950);
    spider.animate({ transform: ['none', 'translateY(-90vh)'] }, { duration: 700, easing: 'ease-in', fill: 'forwards' });
    tell('and I am the one and only Spider-Man of this universe.');
    await pause(900);
    hero.classList.add('masked');
    await pause(1700);
    spider.remove();

    // The view pulls back: he shrinks to his place in the corner while the page zooms out around him.
    figure.className = 'mini';
    mini.style.visibility = 'hidden';
    const spot = mini.getBoundingClientRect(), tall = figure.offsetHeight;
    const x = spot.left + 6 + figure.offsetWidth / 2, y = spot.top + 8 + tall / 2;
    const fromX = stage.offsetLeft + stage.offsetWidth / 2, fromY = stage.offsetTop + stage.offsetHeight / 2;
    hero.className = 'mini leap masked';
    scene.classList.add('leaving');
    page.style.transformOrigin = `${x}px ${y - page.offsetTop}px`;
    page.animate({ transform: ['scale(3.2)', 'none'] }, { duration: 1700, easing: glide, fill: 'backwards' });
    fly(['none', `translate(${x - fromX}px,${y - fromY}px) scale(${tall / stage.offsetHeight})`], 1700, glide);
    loaded();
    await pause(1300);
    hero.className = 'mini';
    await pause(420);
  } catch {
    page.getAnimations().forEach(a => a.cancel());
    scene.classList.add('over');
    setTimeout(() => scene.remove(), 400);
  } finally {
    skipped.abort();
    page.style.transformOrigin = '';
    mini.style.visibility = '';
    if (!scene.classList.contains('over')) scene.remove();
    behind.forEach(el => { el.inert = false; });
    follow();
  }
}
/* A strand from the mini's hand to a splat on the glass of the screen. It follows the hand until let go. */
function shootWeb(scene, hand) {
  const w = innerWidth, h = innerHeight, x = w * (w < 700 ? .74 : .66), y = h * .24, size = Math.min(w, h) * .27;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const spokes = [...Array(13)].map((_, i) => [(i + (i % 3) * .17) / 13 * Math.PI * 2, size * (.72 + (i * 7 % 5) * .09)]);
  const at = ([turn, reach], part) => `${(Math.cos(turn) * reach * part).toFixed(1)},${(Math.sin(turn) * reach * part).toFixed(1)}`;
  const lines = spokes.map(s => `M0,0L${at(s, 1)}`).join('');
  const rings = [.2, .4, .6, .82].map(part => spokes.map((s, i) => {
    const next = spokes[(i + 1) % spokes.length], turn = next[0] + (i === spokes.length - 1 ? Math.PI * 2 : 0);
    return `${i ? '' : 'M' + at(s, part)}Q${at([(s[0] + turn) / 2, (s[1] + next[1]) / 2], part * .8)} ${at(next, part)}`;
  }).join('')).join('');
  svg.setAttribute('class', 'webbing');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<polygon/><g transform="translate(${x},${y})"><path d="${lines}${rings}"/></g>`;
  scene.append(svg);
  const strand = svg.firstChild, splat = svg.querySelector('path'), start = performance.now();
  splat.animate({ transform: ['scale(0)', 'scale(1)'] }, { duration: 420, delay: 200, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
  let holding = true;
  const draw = now => {
    if (!holding || !svg.isConnected) return;
    const box = hand.getBoundingClientRect(), hx = box.left + box.width / 2, hy = box.top + box.height / 2;
    const t = Math.min(Math.max(now - start, 0) / 220, 1), ex = hx + (x - hx) * t, ey = hy + (y - hy) * t;
    const long = Math.hypot(x - hx, y - hy) || 1, nx = -(y - hy) / long, ny = (x - hx) / long;
    const near = 1 + box.width * .03, wide = near + 6 * t; // thicker where it is closer to the viewer
    strand.setAttribute('points', [[hx + nx * near, hy + ny * near], [ex + nx * wide, ey + ny * wide], [ex - nx * wide, ey - ny * wide], [hx - nx * near, hy - ny * near]].join(' '));
    requestAnimationFrame(draw);
  };
  draw(start);
  return {
    letGo() {
      holding = false;
      strand.remove();
      svg.animate({ opacity: [1, 0], transform: ['none', 'translateY(46px)'] }, { duration: 1100, easing: 'ease-in', fill: 'forwards' });
    }
  };
}
function drawSpider() {
  const rows = ['X..X...X..X', '.X..XXX..X.', '..XXXGXXX..', 'XXXXGGGXXXX', '..XXXGXXX..', '.X..XXX..X.', 'X..X...X..X'];
  const c = document.createElement('canvas'), g = c.getContext('2d'), box = document.createElement('span'), img = new Image();
  c.width = rows[0].length;
  c.height = rows.length;
  rows.forEach((row, y) => [...row].forEach((p, x) => { if (p !== '.') { g.fillStyle = p === 'G' ? '#7dff5a' : '#1a1020'; g.fillRect(x, y, 1, 1); } }));
  img.src = c.toDataURL();
  img.alt = '';
  box.className = 'spider';
  box.append(img);
  return box;
}

/* The mini. It swings along as the page scrolls, hangs upside down with a burger when the page is still,
   runs from anyone who tries to catch it,
   and says something when clicked. */
const mini = document.createElement('button');
mini.id = 'mini';
mini.type = 'button';
mini.ariaLabel = 'Say hello to mini Utkarsh';
mini.innerHTML = '<span class="say" role="status"></span><span class="mini"></span>';
buildMini(mini.lastChild);
document.body.append(mini);
const figure = mini.lastChild, say = mini.firstChild;
const lines = ['Hi, I’m mini Utkarsh!', 'Your friendly neighbourhood research analyst.', 'Keep scrolling, I’ll swing along.', 'Good analysis runs on burgers.'];
let place = 0, pacing = false, line = 0, quiet = 0, hungry = 0;
let dodge = 0, fled = -1e4, tries = 0, tired = 0, home = 0;
// On a phone he waits in the right-hand margin, so his web stays clear of the text, and swings out as the page scrolls.
const phone = matchMedia('(max-width: 860px)');
let outing = 0, back = 0;
const edge = () => root.clientWidth - mini.offsetWidth + (phone.matches ? 8 : -12);
const goal = () => {
  const far = root.scrollHeight - innerHeight, room = edge();
  const spot = phone.matches ? room - outing * room * .5 : 12 + (far > 0 ? scrollY / far : 0) * (room - 12);
  return Math.min(Math.max(spot + dodge, 12), room);
};
const stand = () => {
  mini.style.transform = `translateX(${place}px)`;
  mini.classList.toggle('right', place > innerWidth / 2);
};
let last = 0;
function pace(now) {
  const gap = goal() - place, time = Math.min(now - last, 50);
  last = now;
  if (Math.abs(gap) < 1) {
    pacing = false;
    figure.classList.remove('walk', 'swing', 'masked', 'back');
    rest();
    return;
  }
  const speed = Math.min(Math.max(Math.abs(gap) * 3, now - fled < 1500 ? 520 : 90), 1500); // pixels a second
  place += Math.sign(gap) * Math.min(Math.abs(gap), speed * time / 1000);
  // A long way to go is a swing on the web, with the mask on. A few steps are walked.
  const far = Math.abs(gap) > (figure.classList.contains('swing') ? 6 : 24);
  figure.classList.toggle('swing', far);
  figure.classList.toggle('masked', far);
  figure.classList.toggle('walk', !far);
  figure.classList.toggle('back', gap < 0);
  stand();
  requestAnimationFrame(pace);
}
function rest() {
  clearTimeout(hungry);
  hungry = setTimeout(() => { figure.classList.remove('wave'); figure.classList.add('hang'); }, 1500);
}
function follow() {
  if (calm.matches) { place = goal(); return stand(); }
  clearTimeout(hungry);
  if (Math.abs(goal() - place) >= 1) figure.classList.remove('hang', 'wave');
  if (pacing) return;
  pacing = true;
  last = performance.now();
  requestAnimationFrame(pace);
}
place = goal();
stand();
if (!calm.matches) rest();
addEventListener('scroll', () => {
  if (phone.matches && !calm.matches) {
    outing = Math.abs(Math.sin(scrollY / 450));
    clearTimeout(back);
    back = setTimeout(() => { outing = 0; follow(); }, 350);
  }
  follow();
}, { passive: true });
addEventListener('resize', follow);
function speak(text) {
  say.textContent = text;
  mini.classList.add('talk');
  if (!figure.classList.contains('hang') && !pacing) figure.classList.add('wave');
  clearTimeout(quiet);
  quiet = setTimeout(() => { mini.classList.remove('talk'); figure.classList.remove('wave'); }, 2600);
}
mini.addEventListener('click', () => {
  // On a touch screen the tap that scares or catches it has already had its answer.
  const now = performance.now();
  if (now - fled > 700 && tired - now < 2800) speak(lines[line++ % lines.length]);
});

/* Anyone who reaches for the mini sees it swing off. The fifth try catches it for a moment. */
const taunts = ['Too slow!', 'Nice try!', 'Not today!', 'Almost!'];
function scare(e) {
  const now = performance.now(), box = figure.getBoundingClientRect();
  const middle = box.left + box.width / 2;
  if (now - fled < 450 || now < tired || document.querySelector('dialog[open]')) return;
  if (Math.hypot(e.clientX - middle, e.clientY - box.top - box.height / 2) > 85) return;
  if (++tries % 5 === 0) {
    tired = now + 3500;
    return speak('Okay, you got me!');
  }
  fled = now;
  const room = edge(), leap = Math.min(260 + Math.random() * 180, room * .7);
  const away = e.clientX < middle ? 1 : -1;
  let spot = place + away * leap;
  if (spot < 12 || spot > room) spot = place - away * leap; // cornered, so it swings over the top
  dodge += spot - goal();
  follow();
  speak(taunts[tries % taunts.length]);
  clearTimeout(home);
  home = setTimeout(() => { dodge = 0; follow(); }, 6000);
}
if (!calm.matches) ['pointermove', 'pointerdown'].forEach(type => addEventListener(type, scare, { passive: true }));
