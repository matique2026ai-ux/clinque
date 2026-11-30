import { api, ApiError, sb, DOCTORS, doctorById, slotTimes, algiersNow, addDays, dow, parseDate, fmtDate, esc, badge, refreshIcons, toast, bookingCheck, qrPayload, qrSvg, fetchClosures, clinicWaNumber, openWa } from './util.js';
import { LANG, LOCALE, tr, specL, docNameL, dayShortL } from './i18n.js';

const dName = (d) => (LANG !== 'ar' ? docNameL(d.name) : d.name);
const monthShortL = (d) => new Intl.DateTimeFormat(LOCALE, { month: 'short', timeZone: 'UTC' }).format(d);
import { currentUser, addMyRef, normPhone, logAudit } from './auth.js';

const state = { doctor: null, date: null, time: null, name: '', phone: '', type: 'عام', consent: false, taken: [], loading: false, busy: false, done: null, error: '', step: 1, spec: '', query: '', closures: [], closuresFor: null };
let root;
let pendingDoctor = null;

export function bookableDates(n = 18) {
  const out = [];
  let d = algiersNow().date;
  const now = algiersNow();
  while (out.length < n) {
    if (dow(d) !== 5) {
      // اليوم الحالي متاح فقط إن بقيت حصة قادمة
      if (d !== now.date || slotTimes().some((t) => t > now.time)) out.push(d);
    }
    d = addDays(d, 1);
  }
  return out;
}

export function isPast(date, time) {
  const now = algiersNow();
  return date === now.date && time <= now.time;
}

// إغلاقات الطبيب الاستثنائية (أيام التوقف) — تُجلب مرة واحدة لكل طبيب
const closureOn = (date) => state.closures.find((c) => c.date === date) || null;
async function loadClosures() {
  if (!state.doctor) { state.closures = []; state.closuresFor = null; return; }
  if (state.closuresFor === state.doctor) return;
  state.closuresFor = state.doctor;
  try { state.closures = await fetchClosures({ doctorId: state.doctor }); } catch (e) { state.closures = []; }
  if (state.step === 2 || state.step === 3) render();
}

// إلغاء المريض حجزَه بنفسه (pending/confirmed وموعده في المستقبل) — يحرّر الحصة
export async function cancelOwnBooking(ref, phone) {
  const r = await api(`/lookup?ref=${encodeURIComponent(ref)}&phone=${encodeURIComponent(phone)}`);
  const b = r.booking;
  if (!['pending', 'confirmed'].includes(b.status)) throw new Error(tr('تعذّر إلغاء الحجز'));
  if (!bookingInFuture(b)) throw new Error(tr('تعذّر إلغاء الحجز'));
  const nb = { ...b, status: 'cancelled', cancelledAt: Date.now() };
  await sb('bookings?ref=eq.' + encodeURIComponent(ref), { method: 'PATCH', body: { status: 'cancelled', data: nb } });
  logAudit('cancel', 'booking', ref, 'by=patient');
  return nb;
}
export const bookingInFuture = (b) => {
  const now = algiersNow();
  return b.date > now.date || (b.date === now.date && b.time > now.time);
};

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

// ================= معالج الحجز: بطاقة واحدة، خطوة واحدة في كل مرة =================
const STEPS = [
  { n: 1, label: 'الطبيب', title: 'اختر الطبيب', done: () => !!state.doctor },
  { n: 2, label: 'يوم الموعد', title: 'اختر اليوم', done: () => !!state.date },
  { n: 3, label: 'الساعة', title: 'اختر الوقت', done: () => !!state.time },
  { n: 4, label: 'بياناتك', title: 'بيانات المريض', done: () => state.name.trim().length >= 3 && state.phone.replace(/\D/g, '').length >= 9 },
];

function canGo(n) {
  if (n === 1) return true;
  if (n === 2) return !!state.doctor;
  if (n === 3) return !!state.date;
  if (n === 4) return !!state.time;
  return false;
}

function stepsHeader() {
  return `<div class="flex items-start mb-5">${STEPS.map((s, i) => {
    const done = s.done();
    const cur = state.step === s.n;
    const circle = done
      ? 'bg-brand-700 border-brand-700 text-white'
      : cur ? 'bg-white border-brand-700 text-brand-700'
      : 'bg-slate-50 border-slate-200 text-slate-400';
    const label = cur ? 'text-brand-800' : done ? 'text-brand-700' : 'text-slate-400';
    const bar = i === 0 ? '' : `<span class="flex-1 h-[3px] rounded-full mt-[17px] mx-1 ${STEPS[i - 1].done() ? 'bg-brand-600' : 'bg-slate-200'}"></span>`;
    return `${bar}<button type="button" data-goto="${s.n}" class="flex flex-col items-center gap-1.5 w-14 sm:w-16 shrink-0" aria-label="${tr(s.title)}">
      <span class="w-9 h-9 rounded-full border-2 flex items-center justify-center text-sm font-extrabold transition-colors ${circle}">${done ? '<i data-lucide="check" class="w-4 h-4"></i>' : s.n}</span>
      <span class="text-[11px] font-bold ${label}">${tr(s.label)}</span>
    </button>`;
  }).join('')}</div>`;
}

function summaryStrip() {
  if (!state.doctor && !state.date && !state.time) return '';
  const doc = state.doctor ? doctorById(state.doctor) : null;
  const chip = (icon, text, goto) => `<span class="inline-flex items-center gap-2 bg-brand-50 border border-brand-200 text-brand-800 rounded-full ps-3 pe-1.5 py-1 text-xs font-bold">
    <i data-lucide="${icon}" class="w-3.5 h-3.5"></i><span>${text}</span>
    <button type="button" data-goto="${goto}" class="bg-white border border-brand-200 hover:border-brand-500 rounded-full px-2 py-0.5 text-[11px] font-bold text-brand-700 transition-colors">${tr('تعديل')}</button></span>`;
  const dateTxt = state.date ? `${dayShortL(state.date)} ${parseDate(state.date).getUTCDate()} ${monthShortL(parseDate(state.date))}` : '';
  return `<div class="flex flex-wrap gap-2 mb-5">
    ${doc ? chip('stethoscope', esc(dName(doc)), 1) : ''}
    ${state.date ? chip('calendar', esc(dateTxt), 2) : ''}
    ${state.time ? chip('clock', `<span dir="ltr">${state.time}</span>`, 3) : ''}
  </div>`;
}

function filteredDoctors() {
  const q = state.query.trim().toLowerCase();
  return DOCTORS.filter((d) => {
    if (state.spec && d.spec !== state.spec) return false;
    if (!q) return true;
    return d.name.toLowerCase().includes(q) || d.spec.toLowerCase().includes(q)
      || docNameL(d.name).toLowerCase().includes(q) || specL(d.spec).toLowerCase().includes(q);
  });
}

function docRowsHtml() {
  const list = filteredDoctors();
  if (!list.length) return `<p class="text-sm text-slate-500 text-center py-6">${tr('لا يوجد طبيب مطابق لبحثك.')}</p>`;
  return list.map((d) => `
    <button type="button" data-doctor="${d.id}" class="w-full text-right flex items-center gap-3 border rounded-xl px-3 py-2.5 transition-colors ${state.doctor === d.id ? 'border-brand-700 bg-brand-50 outline outline-2 outline-brand-200' : 'border-slate-200 hover:border-brand-500'}">
      <span class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${state.doctor === d.id ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-600'}"><i data-lucide="${d.icon}" class="w-5 h-5"></i></span>
      <span class="leading-tight min-w-0"><span class="block font-bold text-sm truncate">${dName(d)}</span><span class="block text-xs text-slate-500 mt-0.5">${specL(d.spec)}</span></span>
      ${state.doctor === d.id ? '<i data-lucide="check-circle-2" class="w-5 h-5 text-brand-700 shrink-0 ms-auto"></i>' : ''}
    </button>`).join('');
}

function stepDoctor() {
  const specs = [...new Set(DOCTORS.map((d) => d.spec))];
  const chipCls = (on) => `shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${on ? 'chip-on' : 'border-slate-200 bg-white hover:border-brand-500'}`;
  return `<div class="relative mb-3">
      <i data-lucide="search" class="w-4 h-4 absolute top-1/2 -translate-y-1/2 text-slate-400" style="inset-inline-start:0.8rem"></i>
      <input id="f-search" class="field" style="padding-inline-start:2.4rem" autocomplete="off" placeholder="${tr('ابحث باسم الطبيب أو اختصاصه…')}" value="${esc(state.query)}">
    </div>
    <div class="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1 mb-3">
      <button type="button" data-spec="" class="${chipCls(!state.spec)}">${tr('كل الاختصاصات')}</button>
      ${specs.map((s) => `<button type="button" data-spec="${esc(s)}" class="${chipCls(state.spec === s)}">${specL(s)}</button>`).join('')}
    </div>
    <div id="wiz-docs" class="space-y-2 max-h-[330px] overflow-y-auto">${docRowsHtml()}</div>`;
}

function stepDate() {
  const dates = bookableDates(14);
  return `<div class="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">${dates.map((d) => {
    const p = parseDate(d); const on = state.date === d;
    const closed = !!closureOn(d);
    if (closed) return `<button type="button" disabled title="${esc(tr('الطبيب متوقف في هذا اليوم'))}" class="shrink-0 w-[68px] rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-center opacity-55 cursor-not-allowed">
      <span class="block text-[11px] font-semibold text-slate-400">${dayShortL(d)}</span>
      <span class="block text-xl font-extrabold leading-tight text-slate-400 line-through">${p.getUTCDate()}</span>
      <span class="block text-[11px] font-bold text-rose-500">${tr('متوقف')}</span></button>`;
    return `<button type="button" data-date="${d}" class="shrink-0 w-[68px] rounded-xl border py-2.5 text-center transition-colors ${on ? 'chip-on' : 'border-slate-200 bg-white hover:border-brand-500'}">
      <span class="block text-[11px] font-semibold ${on ? 'text-white/90' : 'text-slate-500'}">${dayShortL(d)}</span>
      <span class="block text-xl font-extrabold leading-tight">${p.getUTCDate()}</span>
      <span class="block text-[11px] font-semibold ${on ? 'text-white/90' : 'text-slate-500'}">${monthShortL(p)}</span></button>`;
  }).join('')}</div><p class="text-xs text-slate-500 mt-3 flex items-center gap-1.5"><i data-lucide="info" class="w-3.5 h-3.5"></i> ${tr('أيام العمل من السبت إلى الخميس — الجمعة عطلة.')}</p>`;
}

function stepTime() {
  if (!state.doctor || !state.date) {
    return `<p class="text-sm text-slate-500">${tr('اختر الطبيب واليوم أولًا لعرض الأوقات المتاحة.')}</p>`;
  }
  const cl = closureOn(state.date);
  if (cl) {
    return `<div class="text-center bg-rose-50 border border-rose-200 rounded-2xl p-5">
      <i data-lucide="calendar-off" class="w-8 h-8 mx-auto mb-2 text-rose-400"></i>
      <div class="font-extrabold text-rose-700">${tr('الطبيب متوقف في هذا اليوم')}</div>
      ${cl.reason ? `<div class="text-sm text-rose-600 mt-1">${esc(cl.reason)}</div>` : ''}
      <div class="text-xs text-slate-500 mt-2">${tr('اختر يومًا آخر من الخطوة السابقة.')}</div>
    </div>`;
  }
  // تُعرض فقط الحصص القابلة للحجز فعلًا: المحجوزة والماضية لا تظهر أصلًا (لا عدّ ولا تمييز بصري)
  const bookable = slotTimes().filter((t) => !state.taken.includes(t) && !isPast(state.date, t));
  if (state.loading) {
    return `<p class="text-sm text-slate-500 flex items-center gap-1.5"><i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> ${tr('جارٍ تحميل الأوقات المتاحة…')}</p>`;
  }
  if (!bookable.length) {
    return `<div class="text-center bg-slate-50 border border-slate-200 rounded-2xl p-5">
      <i data-lucide="calendar-x" class="w-8 h-8 mx-auto mb-2 text-slate-400"></i>
      <div class="font-extrabold text-slate-700">${tr('لا توجد أوقات متاحة في هذا اليوم')}</div>
      <div class="text-xs text-slate-500 mt-2">${tr('اختر يومًا آخر من الخطوة السابقة.')}</div>
    </div>`;
  }
  return `<div class="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2" dir="ltr">${bookable.map((t) => `<button type="button" data-time="${t}" class="slot rounded-lg border py-2 text-sm font-bold transition-colors ${state.time === t ? 'chip-on' : 'border-slate-200 bg-white hover:border-brand-500'}">${t}</button>`).join('')}</div>
  <p class="text-xs text-slate-500 mt-3 flex items-center gap-1.5"><i data-lucide="info" class="w-3.5 h-3.5"></i> ${tr('كل حصة 15 دقيقة — اختر الوقت الذي يناسبك.')}</p>`;
}

function stepDetails() {
  const doc = state.doctor ? doctorById(state.doctor) : null;
  const ready = state.doctor && state.date && state.time;
  return `<div class="grid sm:grid-cols-2 gap-4">
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('الاسم الكامل')}</span><input id="f-name" class="field" maxlength="60" autocomplete="name" placeholder="${tr('مثال: محمد بن علي')}" value="${esc(state.name)}"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('رقم الهاتف')}</span><input id="f-phone" class="field" dir="ltr" style="text-align:right" inputmode="tel" autocomplete="tel" placeholder="05 50 12 34 56" value="${esc(state.phone)}"></label>
    </div>
    <div class="mt-4"><span class="block text-sm font-bold mb-1.5">${tr('نوع الموعد')}</span>
      <div class="grid grid-cols-2 gap-3 max-w-sm">${['عام', 'متابعة'].map((t) => `<button type="button" data-type="${t}" class="rounded-xl border py-2.5 font-bold text-sm transition-colors ${state.type === t ? 'chip-on' : 'border-slate-200 bg-white hover:border-brand-500'}">${tr(t)}</button>`).join('')}</div></div>
    <div class="mt-5 bg-slate-50 border border-slate-200 rounded-2xl p-4">
      <div class="font-extrabold mb-3 flex items-center gap-2 text-sm"><i data-lucide="clipboard-list" class="w-5 h-5 text-brand-700"></i> ${tr('ملخص الحجز')}</div>
      <dl class="space-y-2.5 text-sm">
        <div class="flex justify-between gap-3"><dt class="text-slate-500">${tr('الطبيب')}</dt><dd class="font-bold text-left">${doc ? dName(doc) : '—'}</dd></div>
        <div class="flex justify-between gap-3"><dt class="text-slate-500">${tr('الاختصاص')}</dt><dd class="font-bold text-left">${doc ? specL(doc.spec) : '—'}</dd></div>
        <div class="flex justify-between gap-3"><dt class="text-slate-500">${tr('التاريخ')}</dt><dd class="font-bold text-left">${state.date ? fmtDate(state.date) : '—'}</dd></div>
        <div class="flex justify-between gap-3"><dt class="text-slate-500">${tr('الساعة')}</dt><dd class="font-bold" dir="ltr">${state.time || '—'}</dd></div>
        <div class="flex justify-between gap-3"><dt class="text-slate-500">${tr('النوع')}</dt><dd class="font-bold">${tr(state.type)}</dd></div>
      </dl>
    </div>
    <label class="flex items-start gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 cursor-pointer mt-5">
      <input type="checkbox" id="f-consent" ${state.consent ? 'checked' : ''} class="mt-0.5 w-4.5 h-4.5 accent-brand-700 shrink-0">
      <span class="text-xs leading-relaxed text-slate-600">${tr('أوافق على معالجة بياناتي (الاسم ورقم الهاتف) لغرض إدارة موعدي — التأكيد وإعادة الجدولة والتتبّع — طبقًا للقانون 18-07 المتعلق بحماية المعطيات الشخصية و')} <a href="#/privacy" class="font-bold text-brand-700 hover:underline">${tr('سياسة الخصوصية')}</a> ${tr('الخاصة بالمنصة.')}</span>
    </label>
    <button id="submit-booking" ${state.busy ? 'disabled' : ''} class="btn-shine mt-5 w-full bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 transition-colors">
      ${state.busy ? '<i data-lucide="loader-2" class="w-5 h-5 animate-spin"></i> ' + tr('جارٍ الحجز…') : '<i data-lucide="calendar-check" class="w-5 h-5"></i> ' + tr('تأكيد طلب الحجز')}
    </button>
    <p class="text-xs text-slate-500 mt-3 leading-relaxed">${ready ? tr('سيصلك رقم مرجعي بعد الإرسال، ويؤكد الاستقبال موعدك.') : tr('أكمل الخطوات لتفعيل الحجز.')}</p>`;
}

function render() {
  if (state.done) return renderDone();
  const s = STEPS[state.step - 1];
  const body = state.step === 1 ? stepDoctor() : state.step === 2 ? stepDate() : state.step === 3 ? stepTime() : stepDetails();
  root.innerHTML = `<div class="max-w-3xl mx-auto min-w-0 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-[0_14px_34px_-24px_rgba(15,118,110,0.35)]">
    ${stepsHeader()}
    ${summaryStrip()}
    ${state.error ? `<div class="mb-4 text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3 flex gap-2"><i data-lucide="alert-circle" class="w-4 h-4 mt-0.5 shrink-0"></i><span>${esc(state.error)}</span></div>` : ''}
    <div class="flex items-center justify-between gap-3 mb-4">
      <h3 class="font-extrabold flex items-center gap-2"><span class="w-7 h-7 rounded-full bg-brand-700 text-white flex items-center justify-center text-sm font-extrabold">${state.step}</span> ${tr(s.title)}</h3>
      ${state.step > 1 ? `<button type="button" data-back class="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-brand-700 border border-slate-200 hover:border-brand-500 rounded-lg px-3 py-1.5 transition-colors"><i data-lucide="${LANG === 'ar' ? 'arrow-right' : 'arrow-left'}" class="w-4 h-4"></i> ${tr('رجوع')}</button>` : ''}
    </div>
    ${body}
  </div>`;
  refreshIcons();
}

function renderDone() {
  const b = state.done;
  const doc = doctorById(b.doctor);
  root.innerHTML = `<div class="max-w-xl mx-auto bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 text-center">
    <div class="w-16 h-16 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-4"><i data-lucide="calendar-check" class="w-8 h-8"></i></div>
    <h3 class="text-2xl font-extrabold">${tr('تم استلام طلب حجزك')}</h3>
    <p class="text-slate-500 mt-1 text-sm">${tr('احتفظ برقم المرجع، فهو مطلوب لتتبّع موعدك.')}</p>
    <div class="my-5 bg-brand-50 border border-brand-200 rounded-2xl py-4">
      <div class="text-xs font-bold text-brand-700 mb-1">${tr('رقم المرجع')}</div>
      <div class="text-3xl font-extrabold tracking-widest text-brand-800" dir="ltr" id="done-ref">${esc(b.ref)}</div>
      <button id="copy-ref" class="mt-2 text-xs font-bold text-brand-700 inline-flex items-center gap-1 hover:underline"><i data-lucide="copy" class="w-3.5 h-3.5"></i> ${tr('نسخ الرقم')}</button>
    </div>
    <dl class="text-sm text-right space-y-2.5 border-t border-slate-100 pt-4">
      <div class="flex justify-between"><dt class="text-slate-500">${tr('المريض')}</dt><dd class="font-bold">${esc(b.name)}</dd></div>
      <div class="flex justify-between"><dt class="text-slate-500">${tr('الطبيب')}</dt><dd class="font-bold">${dName(doc)} — ${specL(doc.spec)}</dd></div>
      <div class="flex justify-between"><dt class="text-slate-500">${tr('الموعد')}</dt><dd class="font-bold">${fmtDate(b.date)} — <span dir="ltr">${b.time}</span></dd></div>
      <div class="flex justify-between"><dt class="text-slate-500">${tr('النوع')}</dt><dd class="font-bold">${tr(b.type)}</dd></div>
      <div class="flex justify-between items-center"><dt class="text-slate-500">${tr('الحالة')}</dt><dd>${badge(b.status)}</dd></div>
    </dl>
    <div id="done-qr-wrap" class="mt-5 flex flex-col items-center gap-2">
      <div id="done-qr" class="qr-box" style="width:148px;height:148px"></div>
      <p class="text-xs font-bold text-slate-500 flex items-center gap-1.5"><i data-lucide="qr-code" class="w-4 h-4 text-brand-700"></i> ${tr('أظهر هذا الرمز عند الاستقبال')}</p>
    </div>
    <p class="text-xs text-slate-500 mt-4 leading-relaxed">${tr('سيراجع الاستقبال طلبك ويؤكده. يُرجى الحضور قبل الموعد بعشر دقائق.')}</p>
    ${clinicWaNumber() ? `<button id="done-wa" class="mt-4 inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl px-5 py-3 transition-colors"><i data-lucide="message-circle" class="w-4 h-4"></i> ${tr('تواصل مع العيادة عبر واتساب')}</button>` : ''}
    <button id="new-booking" class="mt-5 bg-slate-900 hover:bg-slate-700 text-white font-bold rounded-xl px-6 py-3 transition-colors">${tr('حجز موعد جديد')}</button>
  </div>`;
  refreshIcons();
  fillQr(document.getElementById('done-qr'), b).then((ok) => {
    if (!ok) document.getElementById('done-qr-wrap')?.classList.add('hidden');
  });
  const doneWa = document.getElementById('done-wa');
  if (doneWa) doneWa.onclick = () => openWa(clinicWaNumber(), tr('السلام عليكم، عندي استفسار بخصوص موعدي (رقم المرجع: {ref})', { ref: b.ref }));
}

// يرسم رمز QR للحضور داخل الحاوية (بصمة من المرجع + الهاتف) — يعيد true عند نجاح الرسم
export async function fillQr(box, b) {
  if (!box || !b || !b.ref || !b.phone) return false;
  try {
    const check = await bookingCheck(b.ref, b.phone);
    const svg = qrSvg(qrPayload(b.ref, check), 4);
    if (svg && box.isConnected) { box.innerHTML = svg; return true; }
    return false;
  } catch (e) { return false; /* الرمز إضافة — غيابه لا يُعطّل شيئًا */ }
}

async function submit() {
  state.error = '';
  const missing = !state.doctor ? tr('اختر الطبيب أولًا') : !state.date ? tr('اختر يوم الموعد') : !state.time ? tr('اختر وقت الموعد')
    : state.name.trim().length < 3 ? tr('أدخل اسمك الكامل') : state.phone.replace(/\D/g, '').length < 9 ? tr('أدخل رقم هاتف صحيح') : '';
  if (missing) { state.error = missing; state.step = !state.doctor ? 1 : !state.date ? 2 : !state.time ? 3 : 4; render(); return; }
  if (!state.consent) { state.error = tr('يلزم موافقتك على معالجة بياناتك لغرض إدارة الموعد قبل تأكيد الحجز'); state.step = 4; render(); return; }
  state.busy = true; render();
  try {
    const r = await api('/book', { method: 'POST', body: { name: state.name, phone: state.phone, type: state.type, doctor: state.doctor, date: state.date, time: state.time } });
    state.done = r.booking;
    const u = currentUser();
    if (u && u.role === 'patient' && normPhone(u.phone) === normPhone(state.phone)) addMyRef(u.phone, r.booking.ref);
    toast(tr('تم حفظ حجزك بنجاح'), 'ok');
  } catch (e) {
    state.error = e.message;
    if (e.status === 409) { state.time = null; state.busy = false; state.step = 3; await loadTaken(); state.error = e.message; }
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
    out.innerHTML = `<p class="text-sm text-slate-500">${tr('جارٍ البحث…')}</p>`;
    try {
      const ref = document.getElementById('lk-ref').value.trim();
      const phone = document.getElementById('lk-phone').value.trim();
      const r = await api(`/lookup?ref=${encodeURIComponent(ref)}&phone=${encodeURIComponent(phone)}`);
      const b = r.booking; const doc = doctorById(b.doctor);
      out.innerHTML = `<div class="border border-slate-200 rounded-xl p-4 bg-slate-50 text-sm">
        <div class="flex items-center justify-between mb-3"><span class="font-extrabold" dir="ltr">${esc(b.ref)}</span>${badge(b.status)}</div>
        <div class="grid sm:grid-cols-2 gap-2">
          <div><span class="text-slate-500">${tr('المريض:')} </span><b>${esc(b.name)}</b></div>
          <div><span class="text-slate-500">${tr('الطبيب:')} </span><b>${dName(doc)}</b></div>
          <div><span class="text-slate-500">${tr('الموعد:')} </span><b>${fmtDate(b.date)} — <span dir="ltr">${b.time}</span></b></div>
          <div><span class="text-slate-500">${tr('النوع:')} </span><b>${tr(b.type)}</b></div>
        </div>
        ${r.position ? `<div class="mt-3 bg-violet-50 border border-violet-200 text-violet-700 rounded-lg px-3 py-2 font-bold">${tr('ترتيبك في طابور الانتظار: {position}', { position: r.position })}</div>` : ''}
        ${b.status === 'rejected' ? `<div class="mt-3 text-rose-700 font-semibold">${tr('تعذّر قبول هذا الموعد، يمكنك حجز وقت آخر.')}</div>` : ''}
        <div class="mt-3 flex flex-wrap gap-2">
          ${['pending', 'confirmed'].includes(b.status) && bookingInFuture(b) ? `<button id="lk-cancel" class="text-xs font-bold text-rose-600 hover:text-rose-700 border border-rose-200 hover:border-rose-400 bg-white rounded-lg px-3 py-2 transition-colors">${tr('إلغاء الحجز')}</button>` : ''}
          ${clinicWaNumber() ? `<button id="lk-wa" class="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg px-3 py-2 transition-colors"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i>${tr('تواصل مع العيادة عبر واتساب')}</button>` : ''}
        </div>
      </div>`;
      const waBtn = out.querySelector('#lk-wa');
      if (waBtn) waBtn.onclick = () => openWa(clinicWaNumber(), tr('السلام عليكم، عندي استفسار بخصوص موعدي (رقم المرجع: {ref})', { ref: b.ref }));
      const cancelBtn = out.querySelector('#lk-cancel');
      if (cancelBtn) cancelBtn.onclick = async () => {
        if (!confirm(tr('هل تريد إلغاء هذا الحجز؟ ستتحرّر الحصة لمرضى آخرين.'))) return;
        cancelBtn.disabled = true;
        try {
          await cancelOwnBooking(b.ref, b.phone);
          toast(tr('تم إلغاء الحجز'), 'ok');
          out.innerHTML = `<div class="border border-slate-200 rounded-xl p-4 bg-slate-50 text-sm flex items-center justify-between"><span class="font-extrabold" dir="ltr">${esc(b.ref)}</span>${badge('cancelled')}</div>`;
        } catch (e2) { toast(tr('تعذّر إلغاء الحجز'), 'err'); cancelBtn.disabled = false; }
      };
    } catch (err) {
      out.innerHTML = `<div class="text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">${esc(err.message)}</div>`;
    }
  });
}

// اختيار طبيب من بطاقته في قسم الأطباء: يفتح المعالج على الخطوة 2
export function preselectDoctor(id) {
  if (!DOCTORS.some((d) => d.id === id)) return;
  if (!root) { pendingDoctor = id; return; }
  Object.assign(state, { doctor: id, time: null, error: '', done: null, step: 2 });
  loadClosures();
  loadTaken();
  document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth' });
}

export function initBooking() {
  root = document.getElementById('booking-root');
  const u = currentUser();
  if (u && u.role === 'patient') { state.name = u.name; state.phone = u.phone; }
  if (pendingDoctor) { state.doctor = pendingDoctor; state.step = 2; pendingDoctor = null; loadClosures(); }
  root.addEventListener('click', async (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.doctor) { state.doctor = t.dataset.doctor; state.time = null; state.error = ''; state.step = 2; loadClosures(); await loadTaken(); }
    else if (t.dataset.date) { state.date = t.dataset.date; state.time = null; state.error = ''; state.step = 3; await loadTaken(); }
    else if (t.dataset.time) { state.time = t.dataset.time; state.error = ''; state.step = 4; render(); }
    else if (t.dataset.type) { state.type = t.dataset.type; render(); }
    else if (t.dataset.spec !== undefined) { state.spec = t.dataset.spec; render(); }
    else if (t.dataset.goto) { const n = Number(t.dataset.goto); if (canGo(n)) { state.step = n; state.error = ''; render(); } }
    else if (t.hasAttribute('data-back')) { state.step = Math.max(1, state.step - 1); state.error = ''; render(); }
    else if (t.id === 'submit-booking') submit();
    else if (t.id === 'new-booking') { Object.assign(state, { doctor: null, date: null, time: null, name: '', phone: '', type: 'عام', consent: false, taken: [], done: null, error: '', step: 1, spec: '', query: '' }); render(); }
    else if (t.id === 'copy-ref') { try { await navigator.clipboard.writeText(state.done.ref); toast(tr('تم نسخ رقم المرجع'), 'ok'); } catch (_) {} }
  });
  root.addEventListener('change', (e) => {
    if (e.target.id === 'f-consent') state.consent = e.target.checked;
  });
  root.addEventListener('input', (e) => {
    if (e.target.id === 'f-name') state.name = e.target.value;
    if (e.target.id === 'f-phone') state.phone = e.target.value;
    if (e.target.id === 'f-search') {
      state.query = e.target.value;
      const box = document.getElementById('wiz-docs');
      if (box) { box.innerHTML = docRowsHtml(); refreshIcons(); }
    }
  });
  render();
  initLookup();
}
