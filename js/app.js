import { refreshIcons, DOCTORS, loadDoctors } from './util.js';
import { initMusic } from './music.js';
import { initBooking } from './booking.js';
import { mountReception, mountDoctor, unmountStaff } from './staff.js';
import { mountAuth, mountAccount, mountAdmin, mountOwner } from './panels.js';
import { mountPrivacy, mountTerms, mountJoin } from './legal.js';
import { currentUser, ROLES } from './auth.js';

const $ = (s) => document.querySelector(s);

// ---------- الكاروسيل ----------
function initCarousel() {
  const slides = [...document.querySelectorAll('.slide')];
  const dots = $('#dots');
  const label = $('#slide-label');
  let i = 0, timer;
  slides.forEach((_, n) => {
    const b = document.createElement('button');
    b.className = 'h-2 rounded-full bg-white/50 transition-all w-2';
    b.setAttribute('aria-label', 'الصورة ' + (n + 1));
    b.addEventListener('click', () => { go(n); restart(); });
    dots.appendChild(b);
  });
  function go(n) {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle('active', k === i));
    [...dots.children].forEach((d, k) => {
      d.classList.toggle('w-6', k === i); d.classList.toggle('bg-white', k === i);
      d.classList.toggle('w-2', k !== i); d.classList.toggle('bg-white/50', k !== i);
    });
    label.textContent = slides[i].dataset.label;
  }
  const restart = () => { clearInterval(timer); timer = setInterval(() => go(i + 1), 5000); };
  // في اتجاه RTL: السهم الأيمن = التالي
  $('#slide-next').addEventListener('click', () => { go(i + 1); restart(); });
  $('#slide-prev').addEventListener('click', () => { go(i - 1); restart(); });
  go(0); restart();
}

function renderDoctorsGrid() {
  $('#doctors-grid').innerHTML = DOCTORS.map((d, i) => `
    <div class="rv ${i % 3 === 1 ? 'rv-d1' : i % 3 === 2 ? 'rv-d2' : ''} lift bg-white border border-slate-200 rounded-3xl p-5 flex items-center gap-4">
      <div class="ring-grad shrink-0"><div class="w-14 h-14 bg-brand-50 text-brand-700 flex items-center justify-center"><i data-lucide="${d.icon}" class="w-7 h-7"></i></div></div>
      <div><div class="font-extrabold">${d.name}</div><div class="text-sm text-slate-500 font-medium">${d.spec}</div></div>
    </div>`).join('');
  observeReveals();
}

// ---------- الظهور عند التمرير + العدّادات ----------
let revealObs = null;
function observeReveals() {
  const els = document.querySelectorAll('.rv:not(.in)');
  if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('in')); return; }
  if (!revealObs) {
    revealObs = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); revealObs.unobserve(en.target); } });
    }, { threshold: 0.08 });
  }
  els.forEach((el) => revealObs.observe(el));
}
function initCounters() {
  const nums = document.querySelectorAll('[data-count]');
  if (!nums.length) return;
  const run = (el) => {
    const target = parseInt(el.dataset.count, 10) || 0;
    const t0 = performance.now(), dur = 1300;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), ease = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * ease);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (!('IntersectionObserver' in window)) { nums.forEach(run); return; }
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { run(en.target); obs.unobserve(en.target); } });
  }, { threshold: 0.4 });
  nums.forEach((el) => obs.observe(el));
}

// ---------- التوجيه ----------
let pendingScroll = null;
function updateNav() {
  const u = currentUser();
  $('#nav-auth').classList.toggle('hidden', !!u);
  $('#nav-auth').classList.toggle('inline-flex', !u);
  const acc = $('#nav-account');
  acc.classList.toggle('hidden', !u);
  acc.classList.toggle('inline-flex', !!u);
  if (u) { acc.setAttribute('href', ROLES[u.role].home); acc.lastChild.textContent = u.role === 'patient' ? ' حسابي' : ' لوحتي'; }
}
function route() {
  const h = location.hash || '#/';
  const view = h.startsWith('#/reception') ? 'reception' : h.startsWith('#/doctor') ? 'doctor'
    : h.startsWith('#/register') ? 'register' : h.startsWith('#/auth') ? 'auth'
    : h.startsWith('#/account') ? 'account' : h.startsWith('#/admin') ? 'admin' : h.startsWith('#/owner') ? 'owner'
    : (h.startsWith('#/privacy') || h.startsWith('#/terms') || h.startsWith('#/join')) ? 'legal' : 'home';
  for (const v of ['home', 'reception', 'doctor', 'auth', 'register', 'account', 'admin', 'legal', 'owner']) {
    const el = $('#view-' + v);
    if (el) el.classList.toggle('hidden', v !== view && !(view === 'register' && v === 'auth'));
  }
  $('#nav-staff-home').classList.toggle('hidden', view === 'home');
  $('#nav-staff-home').classList.toggle('inline-flex', view !== 'home');
  unmountStaff();
  if (view === 'reception') mountReception($('#view-reception'));
  if (view === 'doctor') mountDoctor($('#view-doctor'));
  if (view === 'auth') mountAuth($('#view-auth'), 'login');
  if (view === 'register') mountAuth($('#view-auth'), 'register');
  if (view === 'account') mountAccount($('#view-account'));
  if (view === 'admin') mountAdmin($('#view-admin'));
  if (view === 'owner') mountOwner($('#view-owner'));
  if (view === 'legal') {
    if (h.startsWith('#/privacy')) mountPrivacy($('#view-legal'));
    else if (h.startsWith('#/terms')) mountTerms($('#view-legal'));
    else mountJoin($('#view-legal'));
  }
  updateNav();
  window.scrollTo(0, 0);
  if (view === 'home' && pendingScroll) {
    const t = pendingScroll; pendingScroll = null;
    setTimeout(() => document.getElementById(t)?.scrollIntoView({ behavior: 'smooth' }), 50);
  }
  refreshIcons();
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-scroll]');
  if (!a) return;
  e.preventDefault();
  const id = a.dataset.scroll;
  if (location.hash && location.hash !== '#/' && location.hash !== '#') {
    pendingScroll = id;
    location.hash = '#/';
  } else {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }
});

window.addEventListener('hashchange', route);

loadDoctors().finally(() => {
  renderDoctorsGrid();
  initCarousel();
  initBooking();
  initMusic();
  observeReveals();
  initCounters();
  setTimeout(() => document.querySelectorAll('.rv:not(.in)').forEach((el) => { const r = el.getBoundingClientRect(); if (r.top < innerHeight) el.classList.add('in'); }), 1500);
  route();
  refreshIcons();
});
