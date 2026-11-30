import { api, sb, getToken, setToken, DOCTORS, doctorById, TIMES, algiersNow, addDays, fmtDate, esc, badge, refreshIcons, toast, STATUS } from './util.js';
import { bookableDates } from './booking.js';
import { currentUser, logoutUser } from './auth.js';

let poll = null;
export function unmountStaff() { clearInterval(poll); poll = null; closeModal(); }

const modal = () => document.getElementById('modal');
const modalBody = () => document.getElementById('modal-body');
function openModal(html) { modalBody().innerHTML = html; modal().classList.remove('hidden'); modal().classList.add('flex'); refreshIcons(); }
function closeModal() { modal().classList.add('hidden'); modal().classList.remove('flex'); }
modal().addEventListener('click', (e) => { if (e.target === modal()) closeModal(); });

const ROLE_INFO = {
  reception: { title: 'لوحة الاستقبال', icon: 'concierge-bell', who: 'الاستقبال' },
  doctor: { title: 'عرض الطبيب', icon: 'stethoscope', who: 'الطبيب' },
};

// ---------- بوابة الدخول: حساب المستخدم (هاتف + كلمة سر) ----------
async function gate(el, role, onReady) {
  const info = ROLE_INFO[role];
  if (getToken(role)) return onReady();
  const u = currentUser();
  if (u && u.role === role) {
    try {
      const token = crypto.randomUUID() + crypto.randomUUID();
      await sb('sessions', { method: 'POST', body: { token, role, exp: Date.now() + 12 * 60 * 60 * 1000 } });
      setToken(role, token);
      return onReady();
    } catch (e) { /* رسالة الدخول بالأسفل */ }
  }
  el.innerHTML = `<div class="max-w-sm mx-auto bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 text-center mt-6">
    <div class="w-14 h-14 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-4"><i data-lucide="${info.icon}" class="w-7 h-7"></i></div>
    <h2 class="text-xl font-extrabold">${info.title}</h2>
    <p class="text-sm text-slate-500 mt-2 leading-relaxed">هذه الواجهة خاصة بـ${info.who}. سجّل الدخول بحسابك (رقم الهاتف وكلمة السر) وستنتقل إليها مباشرة.<br>ليس لديك حساب؟ أنشئه واختر نوع الحساب «${info.who}».</p>
    <div class="grid grid-cols-2 gap-2 mt-6">
      <a href="#/auth" class="bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl py-3 transition-colors">تسجيل الدخول</a>
      <a href="#/register" class="border border-slate-200 hover:border-brand-600 font-bold rounded-xl py-3 transition-colors">إنشاء حساب</a>
    </div></div>`;
  refreshIcons();
}

function logoutBtn(role) {
  return `<button data-logout class="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-rose-600 border border-slate-200 rounded-lg px-3 py-2 bg-white"><i data-lucide="log-out" class="w-4 h-4"></i> خروج</button>`;
}

function handleAuthFail(role, el, mount, e) {
  if (e.status === 401) { setToken(role, null); toast('انتهت الجلسة، سجّل الدخول من جديد', 'err'); mount(el); return true; }
  return false;
}

// ================= الاستقبال =================
let rec = { date: null, list: [] };

export function mountReception(el) {
  gate(el, 'reception', () => startReception(el));
}

function startReception(el) {
  rec.date = algiersNow().date;
  rec.list = [];
  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div><h1 class="text-2xl font-extrabold flex items-center gap-2"><i data-lucide="concierge-bell" class="w-6 h-6 text-brand-700"></i> لوحة الاستقبال</h1>
      <p class="text-sm text-slate-500 mt-0.5" id="rc-date"></p></div>
      <div class="flex items-center gap-2">
        <button id="rc-prev" class="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center" aria-label="اليوم السابق"><i data-lucide="chevron-right" class="w-4 h-4"></i></button>
        <button id="rc-today" class="h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-bold">اليوم</button>
        <button id="rc-next" class="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center" aria-label="اليوم التالي"><i data-lucide="chevron-left" class="w-4 h-4"></i></button>
        <button id="rc-refresh" class="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center" aria-label="تحديث"><i data-lucide="refresh-cw" class="w-4 h-4"></i></button>
        ${logoutBtn('reception')}
      </div>
    </div>
    <div id="rc-counters" class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6"></div>
    <div class="grid lg:grid-cols-[1fr_330px] gap-5 items-start">
      <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between"><h2 class="font-extrabold">حجوزات اليوم</h2><span id="rc-count" class="text-xs font-bold text-slate-500"></span></div>
        <div id="rc-list"></div>
      </section>
      <aside class="bg-white border border-slate-200 rounded-2xl overflow-hidden lg:sticky lg:top-24">
        <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="users" class="w-5 h-5 text-violet-600"></i> طابور الانتظار</h2><p class="text-xs text-slate-500 mt-0.5">حسب ترتيب الوصول</p></div>
        <div id="rc-queue"></div>
      </aside>
    </div>`;
  const q = (s) => el.querySelector(s);
  q('#rc-prev').onclick = () => { rec.date = addDays(rec.date, -1); loadRec(el); };
  q('#rc-next').onclick = () => { rec.date = addDays(rec.date, 1); loadRec(el); };
  q('#rc-today').onclick = () => { rec.date = algiersNow().date; loadRec(el); };
  q('#rc-refresh').onclick = () => loadRec(el, true);
  el.addEventListener('click', (e) => {
    const lo = e.target.closest('[data-logout]');
    if (lo) { logoutUser(); toast('تم تسجيل الخروج', 'ok'); location.hash = '#/'; return; }
    const b = e.target.closest('[data-act]');
    if (b) doAction(el, b.dataset.act, b.dataset.ref);
  });
  loadRec(el);
  poll = setInterval(() => loadRec(el, false, true), 15000);
}

async function loadRec(el, manual, silent) {
  try {
    const r = await api('/staff/bookings?date=' + rec.date, { token: getToken('reception') });
    rec.list = r.bookings;
    renderRec(el);
    if (manual) toast('تم التحديث', 'ok');
  } catch (e) {
    if (handleAuthFail('reception', el, mountReception, e)) return;
    if (!silent) toast(e.message, 'err');
  }
}

function renderRec(el) {
  const q = (s) => el.querySelector(s);
  if (!q('#rc-list')) return;
  const L = rec.list;
  const today = algiersNow().date;
  q('#rc-date').textContent = fmtDate(rec.date) + (rec.date === today ? ' — اليوم' : '');
  const cnt = (s) => L.filter((b) => b.status === s).length;
  const cards = [
    ['pending', 'قيد الانتظار', 'hourglass', 'text-amber-600 bg-amber-50'],
    ['confirmed', 'مؤكد', 'check-circle-2', 'text-sky-600 bg-sky-50'],
    ['arrived', 'في الانتظار بالعيادة', 'armchair', 'text-violet-600 bg-violet-50'],
    ['completed', 'مكتمل', 'badge-check', 'text-emerald-600 bg-emerald-50'],
  ];
  q('#rc-counters').innerHTML = cards.map(([s, label, icon, c]) => `<div class="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3">
    <span class="w-11 h-11 rounded-xl flex items-center justify-center ${c}"><i data-lucide="${icon}" class="w-5 h-5"></i></span>
    <div><div class="text-2xl font-extrabold leading-none">${cnt(s)}</div><div class="text-xs font-semibold text-slate-500 mt-1">${label}</div></div></div>`).join('');

  q('#rc-count').textContent = L.length + ' حجز';
  q('#rc-list').innerHTML = L.length ? `<ul class="divide-y divide-slate-100">${L.map((b) => {
    const d = doctorById(b.doctor);
    const btn = (act, label, icon, cls) => `<button data-act="${act}" data-ref="${b.ref}" class="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2 transition-colors ${cls}"><i data-lucide="${icon}" class="w-3.5 h-3.5 pointer-events-none"></i>${label}</button>`;
    let actions = '';
    if (b.status === 'pending') actions = btn('confirm', 'تأكيد', 'check', 'bg-brand-700 text-white hover:bg-brand-800') + btn('reschedule', 'تأجيل', 'calendar-clock', 'bg-slate-100 text-slate-700 hover:bg-slate-200') + btn('reject', 'رفض', 'x', 'bg-rose-50 text-rose-700 hover:bg-rose-100');
    else if (b.status === 'confirmed') actions = btn('arrive', 'تسجيل الوصول', 'log-in', 'bg-violet-600 text-white hover:bg-violet-700') + btn('reschedule', 'تأجيل', 'calendar-clock', 'bg-slate-100 text-slate-700 hover:bg-slate-200') + btn('reject', 'رفض', 'x', 'bg-rose-50 text-rose-700 hover:bg-rose-100');
    else if (b.status === 'arrived') actions = btn('complete', 'إنهاء الزيارة', 'check-check', 'bg-emerald-600 text-white hover:bg-emerald-700');
    return `<li class="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center gap-3 ${b.status === 'rejected' ? 'opacity-60' : ''}">
      <div class="w-16 shrink-0 text-lg font-extrabold text-brand-800" dir="ltr">${b.time}</div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap"><span class="font-bold">${esc(b.name)}</span>${badge(b.status)}</div>
        <div class="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-3 gap-y-0.5"><span>${d.name} — ${d.spec}</span><span>${b.type}</span><span dir="ltr">${esc(b.phone)}</span><span dir="ltr" class="font-semibold">${b.ref}</span></div>
      </div>
      <div class="flex flex-wrap gap-1.5">${actions}</div></li>`;
  }).join('')}</ul>` : `<div class="p-10 text-center text-slate-500 text-sm"><i data-lucide="calendar-x" class="w-8 h-8 mx-auto mb-2 text-slate-300"></i>لا توجد حجوزات في هذا اليوم.</div>`;

  const queue = L.filter((b) => b.status === 'arrived').sort((a, b) => a.arrivedAt - b.arrivedAt);
  q('#rc-queue').innerHTML = queue.length ? `<ol class="divide-y divide-slate-100">${queue.map((b, i) => `<li class="px-5 py-3 flex items-center gap-3">
    <span class="w-8 h-8 rounded-full flex items-center justify-center font-extrabold text-sm ${i === 0 ? 'bg-violet-600 text-white' : 'bg-violet-50 text-violet-700'}">${i + 1}</span>
    <div class="flex-1 min-w-0"><div class="font-bold text-sm truncate">${esc(b.name)}</div><div class="text-xs text-slate-500">${doctorById(b.doctor).name} — <span dir="ltr">${b.time}</span></div></div>
    ${i === 0 ? '<span class="text-[11px] font-bold text-violet-700">التالي</span>' : ''}</li>`).join('')}</ol>` : `<div class="p-8 text-center text-slate-500 text-sm">لا يوجد مرضى في الانتظار حاليًا.</div>`;
  refreshIcons();
}

async function doAction(el, act, ref) {
  const b = rec.list.find((x) => x.ref === ref);
  if (!b) return;
  if (act === 'reschedule') return openReschedule(el, b);
  if (act === 'reject' && !confirm(`رفض حجز ${b.name}؟ ستُحرَّر الحصة.`)) return;
  try {
    await api('/staff/action', { method: 'POST', token: getToken('reception'), body: { action: act, ref } });
    toast({ confirm: 'تم تأكيد الحجز', reject: 'تم رفض الحجز', arrive: 'سُجّل وصول المريض', complete: 'اكتملت الزيارة' }[act], 'ok');
    await loadRec(el);
  } catch (e) {
    if (handleAuthFail('reception', el, mountReception, e)) return;
    toast(e.message, 'err'); loadRec(el, false, true);
  }
}

function openReschedule(el, b) {
  const st = { doctor: b.doctor, date: b.date, time: null, taken: [], busy: false };
  const dates = bookableDates(21);
  if (!dates.includes(st.date) && st.date >= algiersNow().date) dates.unshift(st.date);
  async function load() {
    try { st.taken = (await api(`/slots?doctor=${st.doctor}&date=${st.date}`)).taken; } catch (e) { st.taken = []; }
    draw();
  }
  function draw() {
    const now = algiersNow();
    openModal(`<div class="p-5 sm:p-6">
      <div class="flex items-center justify-between mb-4"><h3 class="font-extrabold text-lg">إعادة جدولة الموعد</h3><button data-x class="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center" aria-label="إغلاق"><i data-lucide="x" class="w-5 h-5"></i></button></div>
      <p class="text-sm text-slate-500 mb-4">${esc(b.name)} — الموعد الحالي: ${fmtDate(b.date)} <span dir="ltr">${b.time}</span></p>
      <label class="block mb-3"><span class="block text-sm font-bold mb-1.5">الطبيب</span><select id="rs-doc" class="field">${DOCTORS.map((d) => `<option value="${d.id}" ${d.id === st.doctor ? 'selected' : ''}>${d.name} — ${d.spec}</option>`).join('')}</select></label>
      <label class="block mb-3"><span class="block text-sm font-bold mb-1.5">اليوم</span><select id="rs-date" class="field">${dates.map((d) => `<option value="${d}" ${d === st.date ? 'selected' : ''}>${fmtDate(d)}</option>`).join('')}</select></label>
      <div class="text-sm font-bold mb-1.5">الوقت</div>
      <div class="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-52 overflow-y-auto p-0.5" dir="ltr">${TIMES.map((t) => {
        const off = st.taken.includes(t) || (st.date === now.date && t <= now.time) || (t === b.time && st.date === b.date && st.doctor === b.doctor);
        return `<button data-t="${t}" ${off ? 'disabled' : ''} class="slot rounded-lg border py-2 text-sm font-bold ${st.time === t ? 'chip-on' : 'border-slate-200 bg-white hover:border-brand-500'}">${t}</button>`;
      }).join('')}</div>
      <button id="rs-save" ${st.time && !st.busy ? '' : 'disabled'} class="mt-5 w-full bg-brand-700 hover:bg-brand-800 disabled:opacity-50 text-white font-bold rounded-xl py-3">حفظ الموعد الجديد</button>
    </div>`);
    const mb = modalBody();
    mb.querySelector('[data-x]').onclick = closeModal;
    mb.querySelector('#rs-doc').onchange = (e) => { st.doctor = e.target.value; st.time = null; load(); };
    mb.querySelector('#rs-date').onchange = (e) => { st.date = e.target.value; st.time = null; load(); };
    mb.querySelectorAll('[data-t]').forEach((x) => (x.onclick = () => { st.time = x.dataset.t; draw(); }));
    mb.querySelector('#rs-save').onclick = async () => {
      st.busy = true;
      try {
        await api('/staff/action', { method: 'POST', token: getToken('reception'), body: { action: 'reschedule', ref: b.ref, doctor: st.doctor, date: st.date, time: st.time } });
        closeModal(); toast('تمت إعادة جدولة الموعد', 'ok'); loadRec(el);
      } catch (e) {
        st.busy = false;
        if (handleAuthFail('reception', el, mountReception, e)) { closeModal(); return; }
        toast(e.message, 'err'); if (e.status === 409) { st.time = null; load(); } else draw();
      }
    };
  }
  load();
}

// ================= الطبيب =================
let dr = { doctor: 'd1', date: null, list: [] };

export function mountDoctor(el) {
  gate(el, 'doctor', () => startDoctor(el));
}

function startDoctor(el) {
  const u = currentUser();
  dr.date = algiersNow().date;
  if (!u || !u.doctorId) {
    el.innerHTML = `<div class="max-w-md mx-auto bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 text-center mt-6">
      <div class="w-14 h-14 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-4"><i data-lucide="stethoscope" class="w-7 h-7"></i></div>
      <h2 class="text-xl font-extrabold">حسابك غير مربوط بطبيب</h2>
      <p class="text-sm text-slate-500 mt-2 leading-relaxed">عند إنشاء حساب الطبيب يجب اختيار اسمك من قائمة الأطباء. أعد إنشاء الحساب واختر اسمك، أو راجع مدير العيادة.</p>
      <a href="#/register" class="inline-block mt-5 bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl px-6 py-3 transition-colors">إنشاء حساب جديد</a></div>`;
    refreshIcons();
    return;
  }
  dr.doctor = u.doctorId;
  const me = doctorById(dr.doctor);
  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div><h1 class="text-2xl font-extrabold flex items-center gap-2"><i data-lucide="stethoscope" class="w-6 h-6 text-brand-700"></i> عرض الطبيب</h1>
      <p class="text-sm text-slate-500 mt-0.5" id="dr-date"></p></div>
      <div class="flex items-center gap-2">
        <button id="dr-prev" class="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center" aria-label="اليوم السابق"><i data-lucide="chevron-right" class="w-4 h-4"></i></button>
        <button id="dr-today" class="h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-bold">اليوم</button>
        <button id="dr-next" class="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center" aria-label="اليوم التالي"><i data-lucide="chevron-left" class="w-4 h-4"></i></button>
        ${logoutBtn('doctor')}
      </div>
    </div>
    <div class="flex items-center gap-3 mb-5 flex-wrap">
      <span class="inline-flex items-center gap-2 text-sm font-bold bg-brand-50 text-brand-800 border border-brand-200 rounded-full px-4 py-2"><i data-lucide="${me.icon}" class="w-4 h-4"></i> ${me.name} — ${me.spec}</span>
      <span class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 bg-slate-100 rounded-full px-3 py-1.5"><i data-lucide="eye" class="w-3.5 h-3.5"></i> للقراءة فقط — مرضاك المؤكَّدون</span>
    </div>
    <div id="dr-list" class="space-y-3"></div>`;
  const q = (s) => el.querySelector(s);
  q('#dr-prev').onclick = () => { dr.date = addDays(dr.date, -1); loadDr(el); };
  q('#dr-next').onclick = () => { dr.date = addDays(dr.date, 1); loadDr(el); };
  q('#dr-today').onclick = () => { dr.date = algiersNow().date; loadDr(el); };
  el.addEventListener('click', (e) => { if (e.target.closest('[data-logout]')) { logoutUser(); toast('تم تسجيل الخروج', 'ok'); location.hash = '#/'; } });
  loadDr(el);
  poll = setInterval(() => loadDr(el, true), 15000);
}

async function loadDr(el, silent) {
  try {
    const r = await api(`/staff/doctor?date=${dr.date}&doctor=${dr.doctor}`, { token: getToken('doctor') });
    dr.list = r.bookings;
    renderDr(el);
  } catch (e) {
    if (handleAuthFail('doctor', el, mountDoctor, e)) return;
    if (!silent) toast(e.message, 'err');
  }
}

function renderDr(el) {
  const box = el.querySelector('#dr-list');
  if (!box) return;
  el.querySelector('#dr-date').textContent = fmtDate(dr.date) + (dr.date === algiersNow().date ? ' — اليوم' : '');
  const L = dr.list;
  const waiting = L.filter((b) => b.status === 'arrived').sort((a, b) => a.arrivedAt - b.arrivedAt);
  const rank = (b) => waiting.indexOf(b) + 1;
  box.innerHTML = L.length ? `<div class="text-sm font-semibold text-slate-500 mb-1">${L.length} مريض مؤكَّد — ${waiting.length} في قاعة الانتظار</div>` + L.map((b) => `
    <div class="bg-white border rounded-2xl p-4 flex items-center gap-4 ${b.status === 'arrived' ? 'border-violet-300' : 'border-slate-200'} ${b.status === 'completed' ? 'opacity-60' : ''}">
      <div class="w-16 text-xl font-extrabold text-brand-800" dir="ltr">${b.time}</div>
      <div class="flex-1 min-w-0"><div class="font-bold">${esc(b.name)}</div><div class="text-xs text-slate-500 mt-0.5">موعد ${b.type}</div></div>
      <div class="text-left">${b.status === 'arrived' ? `<span class="inline-flex items-center rounded-full border border-violet-200 bg-violet-50 text-violet-700 px-3 py-1 text-xs font-bold">في العيادة — الدور ${rank(b)}</span>` : b.status === 'completed' ? badge('completed') : badge('confirmed')}</div>
    </div>`).join('') : `<div class="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-sm"><i data-lucide="calendar-check" class="w-9 h-9 mx-auto mb-2 text-slate-300"></i>لا يوجد مرضى مؤكَّدون لهذا الطبيب في هذا اليوم.</div>`;
  refreshIcons();
}
