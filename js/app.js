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
  $('#doctors-grid').innerHTML = DOCTORS.map((d) => `
    <div class="bg-white border border-slate-200 rounded-2xl p-5 flex items-center gap-4">
      <div class="w-14 h-14 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><i data-lucide="${d.icon}" class="w-7 h-7"></i></div>
      <div><div class="font-extrabold">${d.name}</div><div class="text-sm text-slate-500 font-medium">${d.spec}</div></div>
    </div>`).join('');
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
  route();
  refreshIcons();
});
