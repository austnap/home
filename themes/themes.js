// Switches between the beach, minimal and retro themes. Each theme covers the screen in its own way.
const root = document.documentElement, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], NAMES = ['beach', 'minimal', 'retro'];
const calm = matchMedia('(prefers-reduced-motion:reduce)'), fx = $('#fx'), X = fx.getContext('2d'), tabs = $$('#themes button');
const wait = ms => new Promise(r => setTimeout(r, ms)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), here = file => new URL(file, import.meta.url).href;
const play = (ms, draw) => new Promise(done => { const t0 = performance.now(); let over = false; const end = () => { if (!over) { over = true; draw(1); done(); } }; const f = t => { if (over) return; const u = clamp((t - t0) / ms, 0, 1); if (u >= 1) return end(); draw(u); requestAnimationFrame(f); }; requestAnimationFrame(f); setTimeout(end, ms + 700); });

/* The three takeovers */
let W, H; const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; fx.width = W * d; fx.height = H * d; X.setTransform(d, 0, 0, d, 0, 0); };
const inOut = u => u < .5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2;
const flood = at => play(720, u => { // white pours out of the button, with ink rings running ahead
  const far = Math.hypot(Math.max(at.x, W - at.x), Math.max(at.y, H - at.y)) + 60, r = inOut(u) * far; X.clearRect(0, 0, W, H); X.fillStyle = '#fff'; X.beginPath(); X.arc(at.x, at.y, r, 0, 7); X.fill();
  X.strokeStyle = '#000'; for (const [o, w] of [[0, 7], [26, 3], [46, 1.5]]) { X.lineWidth = w * (1 - u * .5); X.beginPath(); X.arc(at.x, at.y, r + o * Math.sin(u * Math.PI), 0, 7); X.stroke(); } });
const pixels = at => { const s = Math.max(20, Math.round(Math.max(innerWidth, innerHeight) / 46)), cells = [], far = Math.hypot(innerWidth, innerHeight); for (let y = 0; y < innerHeight; y += s) for (let x = 0; x < innerWidth; x += s) cells.push([x, y, Math.hypot(x - at.x, y - at.y) / far * .62 + Math.random() * .22]);
  return play(900, u => { u = Math.floor(u * 26) / 26; X.clearRect(0, 0, W, H); for (const [x, y, k] of cells) { const a = u - k; if (a < 0 && u < 1) continue; X.fillStyle = a > .12 || u >= 1 ? '#008080' : a > .08 ? '#000080' : a > .04 ? '#c0c0c0' : '#fff'; X.fillRect(x, y, s + .5, s + .5); } }); };
const sea = (from, to) => play(from < to ? 850 : 1000, u => { // a wave rolls up the page, then slides back down
  X.clearRect(0, 0, W, H); const p = from + (to - from) * inOut(u), t = u * 7; [['#087a93', 0], ['#19a3ae', .07], ['#fffaf0', .135], ['#2fd0c8', .16]].forEach(([c, lag], i) => { const top = H * 1.12 - (H * 1.42) * (p * 1.17 - lag); X.fillStyle = c; X.beginPath(); X.moveTo(0, H + 5); for (let x = 0; x <= W + 24; x += 24) X.lineTo(x, top + Math.sin(x / W * 7 + t + i * .9) * H * .035 + Math.sin(x / W * 15 - t * 1.4 + i) * H * .014); X.lineTo(W + 24, H + 5); X.fill(); }); });

const hold = until => new Promise(done => { // open water while the beach loads
  const t0 = performance.now(); let end = 0, gone = false; until.then(() => end = performance.now()); const bands = ['#19a3ae', '#5fe0d8', '#19a3ae', '#5fe0d8', '#0b8a9a'];
  const f = now => { if (gone) return; const t = (now - t0) / 1000, a = Math.min(1, t * 2.5) * (end ? Math.max(0, 1 - (now - end) / 220) : 1); X.globalAlpha = 1; X.fillStyle = '#2fd0c8'; X.fillRect(0, 0, W, H); X.globalAlpha = a;
    bands.forEach((c, i) => { const y = H * (.17 + i * .165), h = H * (.045 + .012 * Math.sin(t * 1.3 + i)), top = x => y + Math.sin(x / W * 8 + t * (i % 2 ? 1.5 : -1.2) + i * 1.7) * H * .022; X.fillStyle = c; X.beginPath(); for (let x = -20; x <= W + 20; x += 20) X.lineTo(x, top(x)); for (let x = W + 20; x >= -20; x -= 20) X.lineTo(x, top(x) + h); X.fill(); });
    const s = Math.min(54, W / 11); X.globalAlpha = a * clamp((t - .5) * 3, 0, 1); X.font = `${s}px "Bowlby One",Impact,sans-serif`; X.textAlign = 'center'; X.textBaseline = 'middle'; [...'Tide’s coming in'].reduce((x, c, i) => { const w = X.measureText(c).width, y = H / 2 + Math.sin(t * 4 - i * .5) * s * .13; X.fillStyle = '#3a0f3d'; X.fillText(c, x + w / 2 + s * .06, y + s * .08); X.fillStyle = '#fff8ea'; X.fillText(c, x + w / 2, y); return x + w; }, W / 2 - X.measureText('Tide’s coming in').width / 2); X.globalAlpha = 1;
    if (end && now - end > 220) { gone = true; done(); } else requestAnimationFrame(f); }; requestAnimationFrame(f); });

/* Switching */
let now = root.dataset.theme, busy = false, next = null, loading;
function wear(name) {
  now = name; root.dataset.theme = name; root.classList.remove('out', 'live', 'ready', 'wait'); tabs.forEach(b => b.setAttribute('aria-pressed', b.value === name)); scrollTo(0, 0);
  if (name === 'beach') { if (window.shore) { root.classList.add('live', 'ready'); shore.enter(); } else if (!calm.matches) { root.classList.add('wait'); load().then(ok => { root.classList.remove('wait'); root.classList.toggle('flat', !ok); if (ok && now === 'beach') root.classList.add('live', 'ready'); }); } else root.classList.add('flat'); }
  if (name === 'minimal') dot.reset(); if (name === 'retro') boot();
}
const load = () => loading ||= import('../3d/beach.js?v=340e7841').then(w => w.ready).catch(e => { console.error('Staying on the flat page:', e); return false; });
const quit = () => new Promise(r => { const i = setInterval(() => { if (next) { clearInterval(i); r(); } }, 100); }); // someone picked another theme while waiting
async function dive() { if (!window.shore || !root.classList.contains('live')) { await hold(Promise.race([load(), quit()])); if (next) return; } window.shore?.enter?.(); await sea(1, 0); }
async function change(name, button) {
  if (busy) { next = [name, button]; return; } if (name === now) return; busy = true; const r = button.getBoundingClientRect(), at = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  history.replaceState(null, '', name === 'minimal' ? location.pathname + location.search : '#' + name);
  if (calm.matches) wear(name); else {
    size(); fx.style.display = 'block'; root.classList.add('out'); if (now === 'beach') root.classList.contains('live') && window.shore?.exit(); await wait(now === 'retro' ? 300 : 230);
    if (name === 'beach') { await sea(0, 1); wear(name); await dive(); } else { await (name === 'minimal' ? flood : pixels)(at); wear(name); }
    fx.style.display = 'none'; X.clearRect(0, 0, W, H);
  }
  busy = false; if (next) { const n = next; next = null; change(...n); }
}
tabs.forEach(b => b.onclick = () => change(b.value, b));
addEventListener('hashchange', () => { const n = location.hash.slice(1) || 'minimal', i = NAMES.indexOf(n); if (i >= 0) change(n, tabs[i]); });

/* Minimal: the pointer. White on "difference" reads as black over white, and white over black letters. */
$('.big').innerHTML = 'austin napierski'.split(' ').map((w, k) => `<span>${[...w].map((c, i) => `<i style="--i:${i + k * 6}">${c}</i>`).join('')}</span>`).join(' ');
const dot = (() => {
  const el = $('#dot'), m = { x: -50, y: -50 }, p = { x: 0, y: 0, w: 18, h: 18, r: 9 }, v = { x: 0, y: 0, w: 0, h: 0, r: 0 }; let on = null, big = false, mouse = false, down = false, last = 0;
  const target = e => e?.closest?.('#minimal a,#themes button');
  addEventListener('pointermove', e => { if (now !== 'minimal') return; if (e.pointerType !== 'mouse') return; if (!mouse) { mouse = true; p.x = e.clientX - 9; p.y = e.clientY - 9; } m.x = e.clientX; m.y = e.clientY; on = target(e.target); big = !on && !!e.target.closest?.('.big'); }, { passive: true });
  addEventListener('pointerdown', e => { down = true; if (e.pointerType !== 'mouse') on = target(e.target); }); addEventListener('pointerup', () => down = false);
  document.addEventListener('focusin', e => { if (now === 'minimal' && e.target.matches(':focus-visible')) on = target(e.target); }); document.addEventListener('focusout', () => { if (!mouse) on = null; }); root.addEventListener('mouseleave', () => { if (mouse) { on = null; mouse = false; } });
  addEventListener('scroll', () => { if (mouse && now === 'minimal') on = target(document.elementFromPoint(m.x, m.y)); }, { passive: true });
  const loop = t => { requestAnimationFrame(loop); if (now !== 'minimal') return; const dt = Math.min(.033, (t - last) / 1000 || .016); last = t; let g;
    if (on?.isConnected) { const r = on.getBoundingClientRect(), tab = on.tagName === 'BUTTON', q = tab ? 7 : 0; g = { x: r.left + (mouse ? (m.x - r.left - r.width / 2) * .012 : 0), y: r.top + q + (mouse ? (m.y - r.top - r.height / 2) * .06 : 0), w: r.width, h: r.height - q * 2, r: 0 }; if (tab && on.getAttribute('aria-pressed') === 'true') g = { x: m.x - 9, y: m.y - 9, w: 18, h: 18, r: 9 }; }
    else { const s = (big ? 104 : 18) * (down ? .7 : 1); g = { x: m.x - s / 2, y: m.y - s / 2, w: s, h: s, r: s / 2 }; }
    const k = on ? 520 : big ? 420 : 1100, c = on ? 38 : big ? 30 : 58; for (const q in p) { v[q] += ((g[q] - p[q]) * k - v[q] * c) * dt; p[q] += v[q] * dt; }
    el.style.opacity = (mouse || on) && !root.classList.contains('out') ? 1 : 0; el.style.width = Math.max(1, p.w) + 'px'; el.style.height = Math.max(1, p.h) + 'px'; el.style.borderRadius = Math.max(0, p.r) + 'px'; el.style.transform = `translate(${p.x}px,${p.y}px)`; }; requestAnimationFrame(loop);
  return { reset() { on = null; big = false; } };
})();

/* Retro: pixel pointers, a window you can drag, a start menu and a crab on the taskbar */
const pixel = (rows, hx, hy, s = 2) => { const c = document.createElement('canvas'), w = Math.max(...rows.map(r => r.length)); c.width = w * s; c.height = rows.length * s; const x = c.getContext('2d'); rows.forEach((r, j) => [...r].forEach((q, i) => { if (q !== ' ') { x.fillStyle = q === '#' ? '#000' : '#fff'; x.fillRect(i * s, j * s, s, s); } })); return `url(${c.toDataURL()}) ${hx * s} ${hy * s}`; };
root.style.setProperty('--arrow', pixel(['#', '##', '#.#', '#..#', '#...#', '#....#', '#.....#', '#......#', '#.....###', '#..#..#', '#.# #..#', '##  #..#', '     ##'], 0, 0));
root.style.setProperty('--hand', pixel(['    ##', '   #..#', '   #..#', '   #..###', '   #..#..##', ' ###..#..#.#', '#..#..#..#..#', '#...........#', ' #..........#', '  #.........#', '  #........#', '   #.......#', '   #########'], 4, 0));
const win = $('#main'), menu = $('.menu'), go = $('#go'), status = $('#status'), pet = $('#pet'), idle = status.textContent, tab = $('#tab');
const pop = (el, x, y) => { const r = el.getBoundingClientRect(); el.animate([{ clipPath: `inset(50% 50% 50% 50%)`, translate: `${x - r.left - r.width / 2}px ${y - r.top - r.height / 2}px` }, { clipPath: 'inset(0 -8px -8px 0)', translate: '0 0' }], { duration: calm.matches ? 1 : 340, easing: 'steps(8)' }); };
const openWin = () => { win.hidden = false; tab.setAttribute('aria-expanded', true); const r = tab.getBoundingClientRect(); pop(win, r.left + 60, r.top); }, shut = () => { const r = win.getBoundingClientRect(), a = win.animate([{ clipPath: 'inset(0)', translate: '0 0' }, { clipPath: 'inset(48%)', translate: `${tab.getBoundingClientRect().left + 60 - r.left - r.width / 2}px ${innerHeight - r.top - r.height / 2}px` }], { duration: 260, easing: 'steps(7)' }); a.onfinish = () => { win.hidden = true; tab.setAttribute('aria-expanded', false); }; };
$('#min').onclick = $('#close').onclick = shut; $('#max').onclick = () => win.classList.toggle('max'); tab.onclick = () => win.hidden ? openWin() : shut();
const toggle = (v = menu.hidden) => { menu.hidden = !v; go.setAttribute('aria-expanded', v); if (v) menu.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0)' }], { duration: 200, easing: 'steps(6)' }); };
go.onclick = () => toggle(); addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('.menu,#go')) toggle(false); }); addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { toggle(false); go.focus(); } });
$('#shut').onclick = () => { toggle(false); $('#off').classList.add('on'); $('#off').focus(); }; $('#off').onclick = () => { $('#off').classList.remove('on'); boot(); };
$$('#main li a').forEach(a => { const say = () => status.textContent = a.querySelector('i').textContent, hush = () => status.textContent = idle; a.addEventListener('pointerenter', say); a.addEventListener('focus', say); a.addEventListener('pointerleave', hush); a.addEventListener('blur', hush); a.draggable = false; });
$('.bar').addEventListener('pointerdown', e => { if (e.target.closest('button') || win.classList.contains('max')) return; const r = win.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top, move = q => { win.style.transform = 'none'; win.style.left = clamp(q.clientX - ox, 60 - r.width, innerWidth - 60) + 'px'; win.style.top = clamp(q.clientY - oy, 0, innerHeight - 90) + 'px'; }, up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }; addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); });
const clock = () => $('#clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); clock(); setInterval(clock, 5000);
function boot() { win.classList.remove('max'); win.style.cssText = ''; menu.hidden = true; go.setAttribute('aria-expanded', false); win.hidden = true; status.textContent = idle; $('#task').animate([{ translate: '0 48px' }, { translate: '0 0' }], { duration: 260, easing: 'steps(6)' }); setTimeout(() => now === 'retro' && openWin(), calm.matches ? 0 : 330); }
let cx = 60, dir = 1, rest = 0, air = 0, tick = 0; pet.onclick = () => air = 8; setInterval(() => { if (now !== 'retro' || calm.matches || document.hidden) return; tick++; if (rest > 0) rest--; else { cx += dir * 6; if (cx > innerWidth - 80 || cx < 4) dir *= -1; if (Math.random() < .012) rest = 14; if (Math.random() < .006) dir *= -1; } cx = clamp(cx, 0, innerWidth - 64); if (air) air--; pet.style.transform = `translate(${cx}px,${-Math.round(Math.sin(air / 8 * Math.PI) * 9) * 8 - (rest ? 0 : tick % 2 * 2)}px)`; }, 95);

wear(now);
if (now === 'beach' && !calm.matches) { busy = true; size(); fx.style.display = 'block'; dive().then(() => { fx.style.display = 'none'; X.clearRect(0, 0, W, H); busy = false; if (next) { const n = next; next = null; change(...n); } }); }
// Get the beach ready quietly once the page has settled, so switching to it is instant. On phones and slow connections, only when someone reaches for the switcher.
else if (!calm.matches) { const net = navigator.connection, roomy = matchMedia('(hover:hover)').matches && !net?.saveData && !/2g|3g/.test(net?.effectiveType || ''); if (roomy) setTimeout(() => (window.requestIdleCallback || setTimeout)(() => load()), 1600); }
$('#themes').addEventListener('pointerover', () => { if (!calm.matches && now !== 'beach') load(); });
document.fonts?.load('20px "Jersey 10"'); document.fonts?.load('20px "Bowlby One"');
