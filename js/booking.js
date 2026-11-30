import { api, ApiError, DOCTORS, doctorById, TIMES, algiersNow, addDays, dow, parseDate, DAYS, MONTHS, fmtDate, esc, badge, refreshIcons, toast } from './util.js';
import { currentUser, addMyRef, normPhone } from './auth.js';

const state = { doctor: null, date: null, time: null, name: '', phone: '', type: 'عام', taken: [], loading: false, busy: false, done: null, error: '' };
let root;

export function bookableDates(n = 18) {
  const out = [];
  let d = algiersNow().date;
  const now = algiersNow();
  while (out.length < n) {
    if (dow(d) !== 5) {
      // اليوم الحالي متاح فقط إن بقيت حصة قادمة
      if (d !== now.date || TIMES.some((t) => t > now.time)) out.push(d);
    }
    d = addDays(d, 1);
  }
  return out;
}

export function isPast(date, time) {
  const now = algiersNow();
  return date === now.date && time <= now.time;
}

async function loadTaken() {
  if (!state.doctor || !state.date) { render(); return; }
  state.loading = true;
  render();
  try {
    const r = await api(`/slots?doctor=${state.doctor}&date=${state.date}`);
    state.taken = r.taken;
  } catch (e) {
    state.taken = [];
    toast(e.message, 'err');
  }
  state.loading = false;
  if (state.taken.includes(state.time)) state.time = null;
  render();
}

function section(n, title, body, done) {
  return `<div class="min-w-0 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-[0_14px_34px_-24px_rgba(15,118,110,0.35)]">
    <div class="flex items-center gap-3 mb-4">
      <span class="w-7 h-7 rounded-full flex items-center justify-center text-sm font-extrabold ${done ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-500'}">${done ? '<i data-lucide="check" class="w-4 h-4"></i>' : n}</span>
      <h3 class="font-extrabold">${title}</h3>
    </div>${body}</div>`;
}

function render() {
  if (state.done) return renderDone();
  const dates = bookableDates();
  const doctorHtml = `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">${DOCTORS.map((d) => `
    <button type="button" data-doctor="${d.id}" class="text-right flex items-center gap-3 border rounded-xl p-3 transition-colors ${state.doctor === d.id ? 'border-brand-700 bg-brand-50 outline outline-2 outline-brand-200' : 'border-slate-200 hover:border-brand-500'}">
      <span class="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${state.doctor === d.id ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-600'}"><i data-lucide="${d.icon}" class="w-5 h-5"></i></span>
      <span class="leading-tight"><span class="block font-bold text-sm">${d.name}</span><span class="block text-xs text-slate-500 mt-0.5">${d.spec}</span></span>
    </button>`).join('')}</div>`;

  const dateHtml = `<div class="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">${dates.map((d) => {
    const p = parseDate(d); const on = state.date === d;
    return `<button type="button" data-date="${d}" class="shrink-0 w-[68px] rounded-xl border py-2.5 text-center transition-colors ${on ? 'chip-on' : 'border-slate-200 bg-white hover:border-brand-500'}">
      <span class="block text-[11px] font-semibold ${on ? 'text-white/90' : 'text-slate-500'}">${DAYS[p.getUTCDay()]}</span>
      <span class="block text-xl font-extrabold leading-tight">${p.getUTCDate()}</span>
      <span class="block text-[11px] font-semibold ${on ? 'text-white/90' : 'text-slate-500'}">${MONTHS[p.getUTCMonth()]}</span></button>`;
  }).join('')}</div><p class="text-xs text-slate-500 mt-3 flex items-center gap-1.5"><i data-lucide="info" class="w-3.5 h-3.5"></i> أيام العمل من السبت إلى الخميس — الجمعة عطلة.</p>`;

  let timeHtml;
  if (!state.doctor || !state.date) {
    timeHtml = `<p class="text-sm text-slate-500">اختر الطبيب واليوم أولًا لعرض الأوقات المتاحة.</p>`;
  } else {
    const free = TIMES.filter((t) => !state.taken.includes(t) && !isPast(state.date, t)).length;
    timeHtml = `<div class="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2" dir="ltr">${TIMES.map((t) => {
      const off = state.taken.includes(t) || isPast(state.date, t);
      return `<button type="button" data-time="${t}" ${off || state.loading ? 'disabled' : ''} class="slot rounded-lg border py-2 text-sm font-bold transition-colors ${state.time === t ? 'chip-on' : 'border-slate-200 bg-white hover:border-brand-500'}">${t}</button>`;
    }).join('')}</div>
    <p class="text-xs text-slate-500 mt-3 flex items-center gap-1.5">${state.loading ? '<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i> جارٍ تحديث الحصص المحجوزة…' : `${free} حصة متاحة — كل حصة 15 دقيقة. الحصص المشطوبة محجوزة.`}</p>`;
  }

  const formHtml = `<div class="grid sm:grid-cols-2 gap-4">
      <label class="block"><span class="block text-sm font-bold mb-1.5">الاسم الكامل</span><input id="f-name" class="field" maxlength="60" autocomplete="name" placeholder="مثال: محمد بن علي" value="${esc(state.name)}"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">رقم الهاتف</span><input id="f-phone" class="field" dir="ltr" style="text-align:right" inputmode="tel" autocomplete="tel" placeholder="05 50 12 34 56" value="${esc(state.phone)}"></label>
    </div>
    <div class="mt-4"><span class="block text-sm font-bold mb-1.5">نوع الموعد</span>
      <div class="grid grid-cols-2 gap-3 max-w-sm">${['عام', 'متابعة'].map((t) => `<button type="button" data-type="${t}" class="rounded-xl border py-2.5 font-bold text-sm transition-colors ${state.type === t ? 'chip-on' : 'border-slate-200 bg-white hover:border-brand-500'}">${t}</button>`).join('')}</div></div>`;

  const doc = state.doctor ? doctorById(state.doctor) : null;
  const ready = state.doctor && state.date && state.time;
  const summary = `<aside class="min-w-0 lg:sticky lg:top-24 bg-white border border-slate-200 rounded-3xl p-5 shadow-[0_14px_34px_-24px_rgba(15,118,110,0.35)]">
    <div class="font-extrabold mb-4 flex items-center gap-2"><i data-lucide="clipboard-list" class="w-5 h-5 text-brand-700"></i> ملخص الحجز</div>
    <dl class="space-y-3 text-sm">
      <div class="flex justify-between gap-3"><dt class="text-slate-500">الطبيب</dt><dd class="font-bold text-left">${doc ? doc.name : '—'}</dd></div>
      <div class="flex justify-between gap-3"><dt class="text-slate-500">الاختصاص</dt><dd class="font-bold text-left">${doc ? doc.spec : '—'}</dd></div>
      <div class="flex justify-between gap-3"><dt class="text-slate-500">اليوم</dt><dd class="font-bold text-left">${state.date ? fmtDate(state.date) : '—'}</dd></div>
      <div class="flex justify-between gap-3"><dt class="text-slate-500">الساعة</dt><dd class="font-bold" dir="ltr">${state.time || '—'}</dd></div>
      <div class="flex justify-between gap-3"><dt class="text-slate-500">النوع</dt><dd class="font-bold">${state.type}</dd></div>
    </dl>
    ${state.error ? `<div class="mt-4 text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3 flex gap-2"><i data-lucide="alert-circle" class="w-4 h-4 mt-0.5 shrink-0"></i><span>${esc(state.error)}</span></div>` : ''}
    <button id="submit-booking" ${state.busy ? 'disabled' : ''} class="mt-5 w-full bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 transition-colors">
      ${state.busy ? '<i data-lucide="loader-2" class="w-5 h-5 animate-spin"></i> جارٍ الحجز…' : '<i data-lucide="calendar-check" class="w-5 h-5"></i> تأكيد طلب الحجز'}
    </button>
    <p class="text-xs text-slate-500 mt-3 leading-relaxed">${ready ? 'سيصلك رقم مرجعي بعد الإرسال، ويؤكد الاستقبال موعدك.' : 'أكمل الخطوات لتفعيل الحجز.'}</p>
  </aside>`;

  root.innerHTML = `<div class="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
    <div class="space-y-5 min-w-0">
      ${section(1, 'اختر الطبيب', doctorHtml, !!state.doctor)}
      ${section(2, 'اختر اليوم', dateHtml, !!state.date)}
      ${section(3, 'اختر الوقت', timeHtml, !!state.time)}
      ${section(4, 'بيانات المريض', formHtml, state.name.trim().length >= 3 && state.phone.replace(/\D/g, '').length >= 9)}
    </div>${summary}</div>`;
  refreshIcons();
}

function renderDone() {
  const b = state.done;
  const doc = doctorById(b.doctor);
  root.innerHTML = `<div class="max-w-xl mx-auto bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 text-center">
    <div class="w-16 h-16 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-4"><i data-lucide="calendar-check" class="w-8 h-8"></i></div>
    <h3 class="text-2xl font-extrabold">تم استلام طلب حجزك</h3>
    <p class="text-slate-500 mt-1 text-sm">احتفظ برقم المرجع، فهو مطلوب لتتبّع موعدك.</p>
    <div class="my-5 bg-brand-50 border border-brand-200 rounded-2xl py-4">
      <div class="text-xs font-bold text-brand-700 mb-1">رقم المرجع</div>
      <div class="text-3xl font-extrabold tracking-widest text-brand-800" dir="ltr" id="done-ref">${esc(b.ref)}</div>
      <button id="copy-ref" class="mt-2 text-xs font-bold text-brand-700 inline-flex items-center gap-1 hover:underline"><i data-lucide="copy" class="w-3.5 h-3.5"></i> نسخ الرقم</button>
    </div>
    <dl class="text-sm text-right space-y-2.5 border-t border-slate-100 pt-4">
      <div class="flex justify-between"><dt class="text-slate-500">المريض</dt><dd class="font-bold">${esc(b.name)}</dd></div>
      <div class="flex justify-between"><dt class="text-slate-500">الطبيب</dt><dd class="font-bold">${doc.name} — ${doc.spec}</dd></div>
      <div class="flex justify-between"><dt class="text-slate-500">الموعد</dt><dd class="font-bold">${fmtDate(b.date)} — <span dir="ltr">${b.time}</span></dd></div>
      <div class="flex justify-between"><dt class="text-slate-500">النوع</dt><dd class="font-bold">${b.type}</dd></div>
      <div class="flex justify-between items-center"><dt class="text-slate-500">الحالة</dt><dd>${badge(b.status)}</dd></div>
    </dl>
    <p class="text-xs text-slate-500 mt-4 leading-relaxed">سيراجع الاستقبال طلبك ويؤكده. يُرجى الحضور قبل الموعد بعشر دقائق.</p>
    <button id="new-booking" class="mt-5 bg-slate-900 hover:bg-slate-700 text-white font-bold rounded-xl px-6 py-3 transition-colors">حجز موعد جديد</button>
  </div>`;
  refreshIcons();
}

async function submit() {
  state.error = '';
  const missing = !state.doctor ? 'اختر الطبيب أولًا' : !state.date ? 'اختر يوم الموعد' : !state.time ? 'اختر وقت الموعد'
    : state.name.trim().length < 3 ? 'أدخل اسمك الكامل' : state.phone.replace(/\D/g, '').length < 9 ? 'أدخل رقم هاتف صحيح' : '';
  if (missing) { state.error = missing; render(); return; }
  state.busy = true; render();
  try {
    const r = await api('/book', { method: 'POST', body: { name: state.name, phone: state.phone, type: state.type, doctor: state.doctor, date: state.date, time: state.time } });
    state.done = r.booking;
    const u = currentUser();
    if (u && u.role === 'patient' && normPhone(u.phone) === normPhone(state.phone)) addMyRef(u.phone, r.booking.ref);
    toast('تم حفظ حجزك بنجاح', 'ok');
  } catch (e) {
    state.error = e.message;
    if (e.status === 409) { state.time = null; state.busy = false; await loadTaken(); state.error = e.message; }
  }
  state.busy = false;
  render();
  if (state.done) document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
}

function initLookup() {
  const form = document.getElementById('lookup-form');
  const out = document.getElementById('lookup-result');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    out.innerHTML = '<p class="text-sm text-slate-500">جارٍ البحث…</p>';
    try {
      const ref = document.getElementById('lk-ref').value.trim();
      const phone = document.getElementById('lk-phone').value.trim();
      const r = await api(`/lookup?ref=${encodeURIComponent(ref)}&phone=${encodeURIComponent(phone)}`);
      const b = r.booking; const doc = doctorById(b.doctor);
      out.innerHTML = `<div class="border border-slate-200 rounded-xl p-4 bg-slate-50 text-sm">
        <div class="flex items-center justify-between mb-3"><span class="font-extrabold" dir="ltr">${esc(b.ref)}</span>${badge(b.status)}</div>
        <div class="grid sm:grid-cols-2 gap-2">
          <div><span class="text-slate-500">المريض: </span><b>${esc(b.name)}</b></div>
          <div><span class="text-slate-500">الطبيب: </span><b>${doc.name}</b></div>
          <div><span class="text-slate-500">الموعد: </span><b>${fmtDate(b.date)} — <span dir="ltr">${b.time}</span></b></div>
          <div><span class="text-slate-500">النوع: </span><b>${b.type}</b></div>
        </div>
        ${r.position ? `<div class="mt-3 bg-violet-50 border border-violet-200 text-violet-700 rounded-lg px-3 py-2 font-bold">ترتيبك في طابور الانتظار: ${r.position}</div>` : ''}
        ${b.status === 'rejected' ? '<div class="mt-3 text-rose-700 font-semibold">تعذّر قبول هذا الموعد، يمكنك حجز وقت آخر.</div>' : ''}
      </div>`;
    } catch (err) {
      out.innerHTML = `<div class="text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">${esc(err.message)}</div>`;
    }
  });
}

export function initBooking() {
  root = document.getElementById('booking-root');
  const u = currentUser();
  if (u && u.role === 'patient') { state.name = u.name; state.phone = u.phone; }
  root.addEventListener('click', async (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.doctor) { state.doctor = t.dataset.doctor; state.time = null; state.error = ''; await loadTaken(); }
    else if (t.dataset.date) { state.date = t.dataset.date; state.time = null; state.error = ''; await loadTaken(); }
    else if (t.dataset.time) { state.time = t.dataset.time; state.error = ''; render(); }
    else if (t.dataset.type) { state.type = t.dataset.type; render(); }
    else if (t.id === 'submit-booking') submit();
    else if (t.id === 'new-booking') { Object.assign(state, { doctor: null, date: null, time: null, name: '', phone: '', type: 'عام', taken: [], done: null, error: '' }); render(); }
    else if (t.id === 'copy-ref') { try { await navigator.clipboard.writeText(state.done.ref); toast('تم نسخ رقم المرجع', 'ok'); } catch (_) {} }
  });
  root.addEventListener('input', (e) => {
    if (e.target.id === 'f-name') state.name = e.target.value;
    if (e.target.id === 'f-phone') state.phone = e.target.value;
  });
  render();
  initLookup();
}
