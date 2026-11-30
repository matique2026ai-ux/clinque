import { api, sb, getToken, setToken, DOCTORS, doctorById, algiersNow, addDays, fmtDate, esc, badge, refreshIcons, toast, STATUS, slotTimes, fetchClosuresStaff, bookingCheck, waLink, openWa } from './util.js';
import { bookableDates } from './booking.js';
import { currentUser, logoutUser, logAudit, normPhone } from './auth.js';
import { LANG, tr, specL, docNameL, statusL } from './i18n.js';

const dName = (d) => (LANG !== 'ar' ? docNameL(d.name) : d.name);

let poll = null;
export function unmountStaff() { clearInterval(poll); poll = null; stopScan(); closeModal(); }

const modal = () => document.getElementById('modal');
const modalBody = () => document.getElementById('modal-body');
function openModal(html) { modalBody().innerHTML = html; modal().classList.remove('hidden'); modal().classList.add('flex'); refreshIcons(); }
function closeModal() { modal().classList.add('hidden'); modal().classList.remove('flex'); }
modal().addEventListener('click', (e) => { if (e.target === modal()) { stopScan(); closeModal(); } });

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
    <h2 class="text-xl font-extrabold">${tr(info.title)}</h2>
    <p class="text-sm text-slate-500 mt-2 leading-relaxed">${tr('هذه الواجهة خاصة بـ{who}. سجّل الدخول بحسابك (رقم الهاتف وكلمة السر) وستنتقل إليها مباشرة.', { who: tr(info.who) })}<br>${tr('حسابات الطاقم تُنشأ من إدارة المنصة فقط — إن لم يكن لديك حساب، راجع مدير مصحتك أو إدارة المنصة.')}</p>
    <div class="mt-6">
      <a href="#/auth" class="block bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl py-3 transition-colors">${tr('تسجيل الدخول')}</a>
    </div></div>`;
  refreshIcons();
}

function logoutBtn(role) {
  return `<button data-logout class="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-rose-600 border border-slate-200 rounded-lg px-3 py-2 bg-white"><i data-lucide="log-out" class="w-4 h-4"></i> ${tr('خروج')}</button>`;
}

function handleAuthFail(role, el, mount, e) {
  if (e.status === 401) { setToken(role, null); toast(tr('انتهت الجلسة، سجّل الدخول من جديد'), 'err'); mount(el); return true; }
  return false;
}

// ================= الاستقبال =================
let rec = { date: null, list: [], noshowCounts: {}, closedDoctors: new Set(), closedReasons: {} };

export function mountReception(el) {
  gate(el, 'reception', () => startReception(el));
}

function startReception(el) {
  rec.date = algiersNow().date;
  rec.list = [];
  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div><h1 class="text-2xl font-extrabold flex items-center gap-2"><i data-lucide="concierge-bell" class="w-6 h-6 text-brand-700"></i> ${tr('لوحة الاستقبال')}</h1>
      <p class="text-sm text-slate-500 mt-0.5" id="rc-date"></p></div>
      <div class="flex items-center gap-2">
        <button id="rc-prev" class="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center" aria-label="${tr('اليوم السابق')}"><i data-lucide="chevron-right" class="w-4 h-4"></i></button>
        <button id="rc-today" class="h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-bold">${tr('اليوم')}</button>
        <button id="rc-next" class="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center" aria-label="${tr('اليوم التالي')}"><i data-lucide="chevron-left" class="w-4 h-4"></i></button>
        <button id="rc-refresh" class="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center" aria-label="${tr('تحديث')}"><i data-lucide="refresh-cw" class="w-4 h-4"></i></button>
        <button id="rc-scan" class="h-10 px-4 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-sm font-bold inline-flex items-center gap-2"><i data-lucide="qr-code" class="w-4 h-4"></i> ${tr('مسح رمز QR')}</button>
        ${logoutBtn('reception')}
      </div>
    </div>
    <div id="rc-counters" class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6"></div>
    <div class="grid lg:grid-cols-[1fr_330px] gap-5 items-start">
      <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between"><h2 class="font-extrabold">${tr('حجوزات اليوم')}</h2><span id="rc-count" class="text-xs font-bold text-slate-500"></span></div>
        <div id="rc-list"></div>
      </section>
      <aside class="bg-white border border-slate-200 rounded-2xl overflow-hidden lg:sticky lg:top-24">
        <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="users" class="w-5 h-5 text-violet-600"></i> ${tr('طابور الانتظار')}</h2><p class="text-xs text-slate-500 mt-0.5">${tr('حسب ترتيب الوصول')}</p></div>
        <div id="rc-queue"></div>
      </aside>
    </div>
    <div id="rc-noshow"></div>`;
  const q = (s) => el.querySelector(s);
  q('#rc-prev').onclick = () => { rec.date = addDays(rec.date, -1); loadRec(el); };
  q('#rc-next').onclick = () => { rec.date = addDays(rec.date, 1); loadRec(el); };
  q('#rc-today').onclick = () => { rec.date = algiersNow().date; loadRec(el); };
  q('#rc-refresh').onclick = () => loadRec(el, true);
  q('#rc-scan').onclick = () => openScan(el);
  el.addEventListener('click', (e) => {
    const lo = e.target.closest('[data-logout]');
    if (lo) { logoutUser(); toast(tr('تم تسجيل الخروج'), 'ok'); location.hash = '#/'; return; }
    const wa = e.target.closest('[data-wa]');
    if (wa) { sendPatientWa(el, wa.dataset.wa, wa.dataset.waKind || 'status'); return; }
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
    try {
      const ns = await sb('bookings?status=eq.noshow&select=data');
      const counts = {};
      for (const row of ns || []) { const p = row.data && row.data.phone; if (p) counts[p] = (counts[p] || 0) + 1; }
      rec.noshowCounts = counts;
    } catch (e) { /* عدّاد التغيّب إضافة — غيابه لا يُعطّل القائمة */ }
    try {
      const cl = await fetchClosuresStaff({ date: rec.date });
      rec.closedDoctors = new Set((cl || []).map((c) => c.doctor_id));
      rec.closedReasons = {};
      for (const c of cl || []) if (c.reason) rec.closedReasons[c.doctor_id] = c.reason;
    } catch (e) { rec.closedDoctors = new Set(); rec.closedReasons = {}; }
    renderRec(el);
    if (manual) toast(tr('تم التحديث'), 'ok');
  } catch (e) {
    if (handleAuthFail('reception', el, mountReception, e)) return;
    if (!silent) toast(e.message, 'err');
  }
}

// رسالة واتساب للمريض — رابط wa.me جاهز، والإنسان يضغط «إرسال» بنفسه (لا إرسال آلي أبدًا)
function sendPatientWa(el, ref, kind) {
  const b = rec.list.find((x) => x.ref === ref);
  if (!b || !b.phone) return;
  const d = doctorById(b.doctor);
  const vars = { name: b.name, doctor: dName(d), date: fmtDate(b.date), time: b.time };
  let text;
  if (kind === 'remind') {
    const now = algiersNow();
    vars.when = b.date === now.date ? tr('اليوم') : tr('غدًا');
    text = tr('تذكير: السلام عليكم {name}، موعدك {when} مع {doctor} على {time}. — دقّة', vars);
  } else if (b.status === 'confirmed') {
    text = tr('السلام عليكم {name}، تم تأكيد موعدك مع {doctor} يوم {date} على {time}. — دقّة', vars);
  } else {
    text = tr('السلام عليكم {name}، طلب حجزك مع {doctor} يوم {date} على {time} قيد المراجعة، سنؤكده قريبًا. — دقّة', vars);
  }
  logAudit('whatsapp_open', 'booking', ref, kind);
  openWa(b.phone, text);
}

function renderRec(el) {
  const q = (s) => el.querySelector(s);
  if (!q('#rc-list')) return;
  const L = rec.list;
  const today = algiersNow().date;
  q('#rc-date').textContent = fmtDate(rec.date) + (rec.date === today ? ' — ' + tr('اليوم') : '');
  const cnt = (s) => L.filter((b) => b.status === s).length;
  const cards = [
    ['pending', 'hourglass', 'text-amber-600 bg-amber-50'],
    ['confirmed', 'check-circle-2', 'text-sky-600 bg-sky-50'],
    ['arrived', 'armchair', 'text-violet-600 bg-violet-50'],
    ['completed', 'badge-check', 'text-emerald-600 bg-emerald-50'],
  ];
  q('#rc-counters').innerHTML = cards.map(([s, icon, c]) => `<div class="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3">
    <span class="w-11 h-11 rounded-xl flex items-center justify-center ${c}"><i data-lucide="${icon}" class="w-5 h-5"></i></span>
    <div><div class="text-2xl font-extrabold leading-none">${cnt(s)}</div><div class="text-xs font-semibold text-slate-500 mt-1">${statusL(s)}</div></div></div>`).join('');

  q('#rc-count').textContent = tr('{n} حجز', { n: L.length });
  const now0 = algiersNow();
  const isPastSlot = (b) => rec.date < now0.date || (rec.date === now0.date && b.time <= now0.time);
  q('#rc-list').innerHTML = L.length ? `<ul class="divide-y divide-slate-100">${L.map((b) => {
    const d = doctorById(b.doctor);
    const btn = (act, label, icon, cls) => `<button data-act="${act}" data-ref="${esc(b.ref)}" class="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2 transition-colors ${cls}"><i data-lucide="${icon}" class="w-3.5 h-3.5 pointer-events-none"></i>${label}</button>`;
    const past = isPastSlot(b);
    let actions = '';
    if (b.status === 'pending') actions = btn('confirm', tr('تأكيد'), 'check', 'bg-brand-700 text-white hover:bg-brand-800') + btn('reschedule', tr('تأجيل'), 'calendar-clock', 'bg-slate-100 text-slate-700 hover:bg-slate-200') + btn('reject', tr('رفض'), 'x', 'bg-rose-50 text-rose-700 hover:bg-rose-100');
    else if (b.status === 'confirmed') actions = btn('arrive', tr('تسجيل الوصول'), 'log-in', 'bg-violet-600 text-white hover:bg-violet-700') + btn('reschedule', tr('تأجيل'), 'calendar-clock', 'bg-slate-100 text-slate-700 hover:bg-slate-200') + btn('reject', tr('رفض'), 'x', 'bg-rose-50 text-rose-700 hover:bg-rose-100') + (past ? btn('noshow', tr('لم يحضر'), 'user-x', 'bg-slate-100 text-slate-600 hover:bg-slate-200') : '');
    else if (b.status === 'arrived') actions = btn('complete', tr('إنهاء الزيارة'), 'check-check', 'bg-emerald-600 text-white hover:bg-emerald-700');
    if (['pending', 'confirmed'].includes(b.status) && b.phone) {
      actions += `<button data-wa="${esc(b.ref)}" data-wa-kind="status" class="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2 transition-colors bg-emerald-600 text-white hover:bg-emerald-700"><i data-lucide="message-circle" class="w-3.5 h-3.5 pointer-events-none"></i>${tr('واتساب')}</button>`;
      if (b.status === 'confirmed' && (rec.date === now0.date || rec.date === addDays(now0.date, 1))) {
        actions += `<button data-wa="${esc(b.ref)}" data-wa-kind="remind" class="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2 transition-colors bg-emerald-50 text-emerald-700 hover:bg-emerald-100"><i data-lucide="bell" class="w-3.5 h-3.5 pointer-events-none"></i>${tr('تذكير')}</button>`;
      }
    }
    const nsCount = rec.noshowCounts[b.phone] || 0;
    const tags = [
      b.status === 'pending' && past ? `<span class="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 text-slate-500 px-2.5 py-0.5 text-xs font-semibold">${tr('انتهى وقتها')}</span>` : '',
      nsCount > 0 && b.status !== 'noshow' ? `<span class="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 text-amber-700 px-2.5 py-0.5 text-xs font-semibold">${tr('سبق أن لم يحضر ×{n}', { n: nsCount })}</span>` : '',
      rec.closedDoctors.has(b.doctor) && !['cancelled', 'rejected', 'completed'].includes(b.status) ? `<span class="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 text-rose-700 px-2.5 py-0.5 text-xs font-semibold">${tr('يوم مغلق — يحتاج معالجة')}${rec.closedReasons[b.doctor] ? ' · ' + esc(rec.closedReasons[b.doctor]) : ''}</span>` : '',
    ].join('');
    return `<li class="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center gap-3 ${b.status === 'rejected' ? 'opacity-60' : ''}">
      <div class="w-16 shrink-0 text-lg font-extrabold text-brand-800" dir="ltr">${esc(b.time)}</div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap"><span class="font-bold">${esc(b.name)}</span>${badge(b.status)}${tags}</div>
        <div class="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-3 gap-y-0.5"><span>${esc(dName(d))} — ${esc(specL(d.spec))}</span><span>${esc(tr(b.type))}</span><span dir="ltr">${esc(b.phone)}</span><span dir="ltr" class="font-semibold">${esc(b.ref)}</span></div>
      </div>
      <div class="flex flex-wrap gap-1.5">${actions}</div></li>`;
  }).join('')}</ul>` : `<div class="p-10 text-center text-slate-500 text-sm"><i data-lucide="calendar-x" class="w-8 h-8 mx-auto mb-2 text-slate-300"></i>${tr('لا توجد حجوزات في هذا اليوم.')}</div>`;

  const nsBox = q('#rc-noshow');
  if (nsBox) {
    const items = rec.date === now0.date ? L.filter((b) => b.status === 'confirmed' && b.time <= now0.time) : [];
    nsBox.innerHTML = items.length ? `<section class="bg-white border border-slate-200 rounded-2xl overflow-hidden mt-5">
      <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="user-x" class="w-5 h-5 text-slate-500"></i> ${tr('انتهت ولم يحضروا')}</h2>
      <p class="text-xs text-slate-500 mt-0.5">${tr('مواعيد مؤكدة انقضى وقتها دون تسجيل وصول — أغلقها بـ«لم يحضر» لتنظيف اليوم.')}</p></div>
      <ul class="divide-y divide-slate-100">${items.map((b) => `<li class="px-5 py-3 flex items-center gap-3">
        <div class="w-14 shrink-0 font-extrabold text-brand-800" dir="ltr">${esc(b.time)}</div>
        <div class="flex-1 min-w-0"><div class="font-bold text-sm truncate">${esc(b.name)}</div><div class="text-xs text-slate-500">${esc(dName(doctorById(b.doctor)))} — <span dir="ltr">${esc(b.phone)}</span></div></div>
        <button data-act="noshow" data-ref="${esc(b.ref)}" class="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2 bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"><i data-lucide="user-x" class="w-3.5 h-3.5 pointer-events-none"></i>${tr('لم يحضر')}</button></li>`).join('')}</ul>
    </section>` : '';
  }

  const queue = L.filter((b) => b.status === 'arrived').sort((a, b) => a.arrivedAt - b.arrivedAt);
  q('#rc-queue').innerHTML = queue.length ? `<ol class="divide-y divide-slate-100">${queue.map((b, i) => `<li class="px-5 py-3 flex items-center gap-3">
    <span class="w-8 h-8 rounded-full flex items-center justify-center font-extrabold text-sm ${i === 0 ? 'bg-violet-600 text-white' : 'bg-violet-50 text-violet-700'}">${i + 1}</span>
    <div class="flex-1 min-w-0"><div class="font-bold text-sm truncate">${esc(b.name)}</div><div class="text-xs text-slate-500">${esc(dName(doctorById(b.doctor)))} — <span dir="ltr">${esc(b.time)}</span></div></div>
    ${i === 0 ? `<span class="text-[11px] font-bold text-violet-700">${tr('التالي')}</span>` : ''}</li>`).join('')}</ol>` : `<div class="p-8 text-center text-slate-500 text-sm">${tr('لا يوجد مرضى في الانتظار حاليًا.')}</div>`;
  refreshIcons();
}

async function doAction(el, act, ref) {
  const b = rec.list.find((x) => x.ref === ref);
  if (!b) return;
  if (act === 'reschedule') return openReschedule(el, b);
  if (act === 'reject' && !confirm(tr('رفض حجز {name}؟ ستُحرَّر الحصة.', { name: b.name }))) return;
  try {
    await api('/staff/action', { method: 'POST', token: getToken('reception'), body: { action: act, ref } });
    logAudit(act, 'booking', ref, '');
    toast(tr({ confirm: 'تم تأكيد الحجز', reject: 'تم رفض الحجز', arrive: 'سُجّل وصول المريض', complete: 'اكتملت الزيارة', noshow: 'تم تسجيل عدم الحضور' }[act]), 'ok');
    await loadRec(el);
  } catch (e) {
    if (handleAuthFail('reception', el, mountReception, e)) return;
    toast(e.message, 'err'); loadRec(el, false, true);
  }
}

function openReschedule(el, b) {
  const st = { doctor: b.doctor, date: b.date, time: null, taken: [], busy: false, closed: new Set() };
  const dates = bookableDates(21);
  if (!dates.includes(st.date) && st.date >= algiersNow().date) dates.unshift(st.date);
  async function load() {
    try { st.taken = (await api(`/slots?doctor=${st.doctor}&date=${st.date}`)).taken; } catch (e) { st.taken = []; }
    try { const cl = await fetchClosuresStaff({ doctorId: st.doctor }); st.closed = new Set((cl || []).map((c) => c.date)); } catch (e) { st.closed = new Set(); }
    draw();
  }
  function draw() {
    const now = algiersNow();
    const dayClosed = st.closed.has(st.date);
    openModal(`<div class="p-5 sm:p-6">
      <div class="flex items-center justify-between mb-4"><h3 class="font-extrabold text-lg">${tr('إعادة جدولة الموعد')}</h3><button data-x class="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center" aria-label="${tr('إغلاق')}"><i data-lucide="x" class="w-5 h-5"></i></button></div>
      <p class="text-sm text-slate-500 mb-4">${esc(b.name)} — ${tr('الموعد الحالي:')} ${fmtDate(b.date)} <span dir="ltr">${esc(b.time)}</span></p>
      <label class="block mb-3"><span class="block text-sm font-bold mb-1.5">${tr('الطبيب')}</span><select id="rs-doc" class="field">${DOCTORS.map((d) => `<option value="${esc(d.id)}" ${d.id === st.doctor ? 'selected' : ''}>${esc(dName(d))} — ${esc(specL(d.spec))}</option>`).join('')}</select></label>
      <label class="block mb-3"><span class="block text-sm font-bold mb-1.5">${tr('اليوم')}</span><select id="rs-date" class="field">${dates.map((d) => { const closed = st.closed.has(d); return `<option value="${d}" ${d === st.date ? 'selected' : ''} ${closed ? 'disabled' : ''}>${fmtDate(d)}${closed ? ' — ' + tr('متوقف') : ''}</option>`; }).join('')}</select></label>
      <div class="text-sm font-bold mb-1.5">${tr('الوقت')}</div>
      ${dayClosed ? `<p class="text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">${tr('الطبيب متوقف في هذا اليوم')}</p>` : `<div class="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-52 overflow-y-auto p-0.5" dir="ltr">${slotTimes().map((t) => {
        const off = st.taken.includes(t) || (st.date === now.date && t <= now.time) || (t === b.time && st.date === b.date && st.doctor === b.doctor);
        return `<button data-t="${t}" ${off ? 'disabled' : ''} class="slot rounded-lg border py-2 text-sm font-bold ${st.time === t ? 'chip-on' : 'border-slate-200 bg-white hover:border-brand-500'}">${t}</button>`;
      }).join('')}</div>`}
      <button id="rs-save" ${st.time && !st.busy ? '' : 'disabled'} class="mt-5 w-full bg-brand-700 hover:bg-brand-800 disabled:opacity-50 text-white font-bold rounded-xl py-3">${tr('حفظ الموعد الجديد')}</button>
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
        logAudit('reschedule', 'booking', b.ref, st.date + ' ' + st.time);
        closeModal(); toast(tr('تمت إعادة جدولة الموعد'), 'ok'); loadRec(el);
      } catch (e) {
        st.busy = false;
        if (handleAuthFail('reception', el, mountReception, e)) { closeModal(); return; }
        toast(e.message, 'err'); if (e.status === 409) { st.time = null; load(); } else draw();
      }
    };
  }
  load();
}

// ================= مسح رمز QR للحضور =================
let scanStream = null, scanTimer = null;
function stopScan() {
  if (scanTimer) { clearInterval(scanTimer); scanTimer = null; }
  if (scanStream) { try { scanStream.getTracks().forEach((t) => t.stop()); } catch (e) {} scanStream = null; }
}
const scanErr = (m) => `<div class="text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">${esc(m)}</div>`;

function openScan(el) {
  mountElRef = el;
  stopScan();
  openModal(`<div class="p-5 sm:p-6">
    <div class="flex items-center justify-between mb-4"><h3 class="font-extrabold text-lg flex items-center gap-2"><i data-lucide="qr-code" class="w-5 h-5 text-brand-700"></i> ${tr('رمز QR للحضور')}</h3><button data-x class="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center" aria-label="${tr('إغلاق')}"><i data-lucide="x" class="w-5 h-5"></i></button></div>
    <div class="rounded-2xl overflow-hidden bg-slate-900 aspect-[4/3] flex items-center justify-center relative">
      <video id="scan-video" class="absolute inset-0 w-full h-full object-cover hidden" playsinline muted></video>
      <p id="scan-msg" class="text-sm text-slate-300 font-semibold px-6 text-center relative">${tr('وجّه الكاميرا نحو رمز المريض')}</p>
    </div>
    <div id="scan-result" class="mt-4"></div>
    <div class="mt-4 border-t border-slate-100 pt-4">
      <div class="text-sm font-bold mb-2">${tr('أو أدخل رقم المرجع يدويًا')}</div>
      <div class="flex gap-2"><input id="scan-ref" class="field flex-1" dir="ltr" style="text-align:right" placeholder="CE-XXXXXX" autocomplete="off">
      <button id="scan-go" class="bg-slate-900 hover:bg-slate-700 text-white text-sm font-bold rounded-xl px-5">${tr('بحث')}</button></div>
      <label class="block mt-3"><span class="block text-sm font-bold mb-1.5">${tr('رقم هاتف المريض')}</span><input id="scan-phone" class="field" dir="ltr" style="text-align:right" inputmode="tel" placeholder="05 50 12 34 56" autocomplete="off"></label>
    </div>
  </div>`);
  const mb = modalBody();
  mb.querySelector('[data-x]').onclick = () => { stopScan(); closeModal(); };
  mb.querySelector('#scan-go').onclick = () => handleScanRef(el, mb.querySelector('#scan-ref').value.trim().toUpperCase(), null, mb.querySelector('#scan-phone').value);
  startScanCamera();
}

async function startScanCamera() {
  const mb = modalBody();
  const video = mb.querySelector('#scan-video');
  const msg = mb.querySelector('#scan-msg');
  if (!('BarcodeDetector' in window)) { if (msg) msg.textContent = tr('المسح غير مدعوم في هذا المتصفح — استعمل الإدخال اليدوي'); return; }
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
  } catch (e) { if (msg) msg.textContent = tr('تعذّرت الكاميرا — استعمل الإدخال اليدوي'); return; }
  if (!video || !video.isConnected) { stopScan(); return; }
  video.srcObject = scanStream;
  video.classList.remove('hidden');
  if (msg) msg.classList.add('hidden');
  try { await video.play(); } catch (e) {}
  let detector;
  try { detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { if (msg) { msg.classList.remove('hidden'); msg.textContent = tr('المسح غير مدعوم في هذا المتصفح — استعمل الإدخال اليدوي'); } stopScan(); return; }
  scanTimer = setInterval(async () => {
    if (!video.isConnected || video.readyState < 2) return;
    try {
      const codes = await detector.detect(video);
      if (codes && codes.length) { const raw = codes[0].rawValue; stopScan(); handleScanRef(mountElRef, raw, 'qr'); }
    } catch (e) { /* إطار غير جاهز بعد */ }
  }, 350);
}

let mountElRef = null;

async function handleScanRef(el, raw, via, manualPhone) {
  const mb = modalBody();
  const box = mb.querySelector('#scan-result');
  if (!box) return;
  let ref = String(raw || '').trim(), check = null;
  if (via === 'qr') {
    const m = /^DAQqa1\|([^|]+)\|([0-9a-fA-F]{10})$/.exec(ref);
    if (!m) { box.innerHTML = scanErr(tr('رمز غير صالح')); return; }
    ref = m[1]; check = m[2].toLowerCase();
  }
  if (!ref) { box.innerHTML = scanErr(tr('رمز غير صالح')); return; }
  box.innerHTML = `<p class="text-sm text-slate-500">${tr('جارٍ البحث…')}</p>`;
  let b = null;
  try {
    const rows = await sb('bookings?ref=eq.' + encodeURIComponent(ref) + '&select=data');
    b = rows && rows[0] && rows[0].data;
  } catch (e) {}
  if (!b) { box.innerHTML = scanErr(tr('لم نجد حجزًا بهذا المرجع')); return; }
  if (check) {
    const expect = await bookingCheck(b.ref, b.phone);
    if (expect !== check) { box.innerHTML = scanErr(tr('رمز غير صالح')); return; }
  } else {
    // الإدخال اليدوي: التحقق من بصمة الحجز برقم هاتف المريض — تمامًا كمسار QR
    const entered = normPhone(manualPhone || '');
    if (!entered) { box.innerHTML = scanErr(tr('أدخل رقم هاتف المريض للتحقق')); return; }
    const given = await bookingCheck(ref, entered);
    const expect = await bookingCheck(b.ref, b.phone);
    if (given !== expect) { box.innerHTML = scanErr(tr('رقم الهاتف لا يطابق هذا الحجز')); return; }
  }
  const d = doctorById(b.doctor);
  box.innerHTML = `<div class="border border-slate-200 rounded-2xl p-4 bg-slate-50">
    <div class="flex items-center justify-between gap-2 flex-wrap"><span class="font-extrabold">${esc(b.name)}</span>${badge(b.status)}</div>
    <div class="text-xs text-slate-500 mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5"><span>${esc(dName(d))} — ${esc(specL(d.spec))}</span><span>${fmtDate(b.date)}</span><span dir="ltr" class="font-bold">${esc(b.time)}</span><span dir="ltr" class="font-semibold">${esc(b.ref)}</span></div>
    ${b.status === 'confirmed' ? `<button id="scan-arrive" class="mt-3 w-full bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl py-3 transition-colors">${tr('تسجيل الحضور')}</button>` : ''}
  </div>`;
  refreshIcons();
  const arr = mb.querySelector('#scan-arrive');
  if (arr) arr.onclick = async () => {
    arr.disabled = true;
    try {
      await api('/staff/action', { method: 'POST', token: getToken('reception'), body: { action: 'arrive', ref: b.ref } });
      logAudit('checkin', 'booking', b.ref, via === 'qr' ? 'qr' : 'manual');
      toast(tr('تم تسجيل الحضور'), 'ok');
      stopScan(); closeModal(); loadRec(el);
    } catch (e) {
      if (handleAuthFail('reception', el, mountReception, e)) { stopScan(); closeModal(); return; }
      toast(e.message, 'err'); arr.disabled = false;
    }
  };
}

// ================= الطبيب =================
let dr = { doctor: 'd1', date: null, list: [], profile: null };

export function mountDoctor(el) {
  gate(el, 'doctor', () => startDoctor(el));
}

function startDoctor(el) {
  const u = currentUser();
  dr.date = algiersNow().date;
  if (!u || !u.doctorId) {
    el.innerHTML = `<div class="max-w-md mx-auto bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 text-center mt-6">
      <div class="w-14 h-14 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-4"><i data-lucide="stethoscope" class="w-7 h-7"></i></div>
      <h2 class="text-xl font-extrabold">${tr('حسابك غير مربوط بطبيب')}</h2>
      <p class="text-sm text-slate-500 mt-2 leading-relaxed">${tr('حسابك غير مربوط بسجلّ طبيب في المنصة. حسابات الأطباء تُنشأ وتُربط بسجلّ الطبيب من إدارة المنصة فقط — راجع مدير مصحتك أو إدارة المنصة لربط حسابك.')}</p></div>`;
    refreshIcons();
    return;
  }
  dr.doctor = u.doctorId;
  const me = doctorById(dr.doctor);
  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div><h1 class="text-2xl font-extrabold flex items-center gap-2"><i data-lucide="stethoscope" class="w-6 h-6 text-brand-700"></i> ${tr('عرض الطبيب')}</h1>
      <p class="text-sm text-slate-500 mt-0.5" id="dr-date"></p></div>
      <div class="flex items-center gap-2">
        <button id="dr-prev" class="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center" aria-label="${tr('اليوم السابق')}"><i data-lucide="chevron-right" class="w-4 h-4"></i></button>
        <button id="dr-today" class="h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-bold">${tr('اليوم')}</button>
        <button id="dr-next" class="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center" aria-label="${tr('اليوم التالي')}"><i data-lucide="chevron-left" class="w-4 h-4"></i></button>
        ${logoutBtn('doctor')}
      </div>
    </div>
    <div class="flex items-center gap-3 mb-5 flex-wrap">
      <span class="inline-flex items-center gap-2 text-sm font-bold bg-brand-50 text-brand-800 border border-brand-200 rounded-full px-4 py-2"><i data-lucide="${esc(me.icon)}" class="w-4 h-4"></i> ${esc(dName(me))} — ${esc(specL(me.spec))}</span>
      <span class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 bg-slate-100 rounded-full px-3 py-1.5"><i data-lucide="eye" class="w-3.5 h-3.5"></i> ${tr('للقراءة فقط — مرضاك المؤكَّدون')}</span>
    </div>
    <div id="dr-profile" class="mb-5"></div>
    <div id="dr-local" class="mb-5"></div>
    <div id="dr-list" class="space-y-3"></div>`;
  const q = (s) => el.querySelector(s);
  q('#dr-prev').onclick = () => { dr.date = addDays(dr.date, -1); loadDr(el); };
  q('#dr-next').onclick = () => { dr.date = addDays(dr.date, 1); loadDr(el); };
  q('#dr-today').onclick = () => { dr.date = algiersNow().date; loadDr(el); };
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-logout]')) { logoutUser(); toast(tr('تم تسجيل الخروج'), 'ok'); location.hash = '#/'; return; }
    const pf = e.target.closest('[data-pfile]');
    if (pf) openPatientLocal(el, pf.dataset.pfile);
  });
  renderLocalShell(el);
  loadDrProfile(el, u);
  loadDr(el);
  poll = setInterval(() => loadDr(el, true), 15000);
}

// ملف الطبيب المهني — قراءة فقط، يراه الطبيب نفسه كاملًا (بما فيه رقم التسجيل في العمادة)
async function loadDrProfile(el, u) {
  const box = el.querySelector('#dr-profile');
  if (!box || !u.doctorId) return;
  let d = null;
  try { const rows = await sb('doctors?id=eq.' + encodeURIComponent(u.doctorId) + '&select=*'); d = rows && rows[0]; } catch (e) {}
  if (d) dr.profile = d;
  if (!box.isConnected || !d) return;
  const has = !!(d.ordre_number || d.diploma || d.specialty_cert || d.practice_wilaya || d.practice_address || d.pro_phone || d.bio);
  const row = (label, val, ltr) => val ? `<div class="flex justify-between gap-3 py-1.5 border-b border-slate-50 last:border-0"><dt class="text-slate-500 shrink-0">${tr(label)}</dt><dd class="font-bold text-left" ${ltr ? 'dir="ltr"' : ''}>${esc(val)}</dd></div>` : '';
  box.innerHTML = `<section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
    <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
      <h2 class="font-extrabold flex items-center gap-2"><i data-lucide="id-card" class="w-5 h-5 text-brand-700"></i> ${tr('ملفي المهني')}</h2>
      ${d.verified
        ? `<span class="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 px-2.5 py-0.5 text-xs font-semibold"><i data-lucide="badge-check" class="w-3.5 h-3.5"></i>${tr('موثّق')}</span>`
        : `<span class="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 text-slate-500 px-2.5 py-0.5 text-xs font-semibold">${tr('غير موثّق')}</span>`}
    </div>
    <div class="px-5 py-3 text-sm">
      ${has ? `<dl>${row('رقم التسجيل في عمادة الأطباء', d.ordre_number, true)}${row('قسم العمادة', d.ordre_section)}${row('الشهادة / الدبلوم', d.diploma)}${row('شهادة الاختصاص', d.specialty_cert)}${row('ولاية الممارسة', d.practice_wilaya)}${row('عنوان الممارسة', d.practice_address)}${row('الهاتف المهني / واتساب', d.pro_phone, true)}${row('سنوات الخبرة', d.experience_years != null && d.experience_years !== '' ? String(d.experience_years) : '')}</dl>
      ${d.bio ? `<p class="text-slate-600 leading-relaxed mt-2">${esc(d.bio)}</p>` : ''}`
      : `<p class="text-slate-500">${tr('لم تُدخل إدارة المنصة ملفك المهني بعد.')}</p>`}
      <p class="text-[11px] text-slate-400 mt-3 flex items-center gap-1"><i data-lucide="lock" class="w-3.5 h-3.5"></i> ${tr('بيانات الترخيص لا تُعدَّل إلا من إدارة المنصة')}</p>
    </div>
  </section>`;
  refreshIcons();
}

// ================= ملفات المرضى المحلية (IndexedDB — على جهاز الطبيب فقط) =================
// تُحمَّل وحدة doctor-local.js كسولًا عند أول فتح للقسم أو أول نقرة على «الملف الطبي»
let dlInstance = null, dlModulePromise = null;

function renderLocalShell(el) {
  const box = el.querySelector('#dr-local');
  if (!box) return;
  box.innerHTML = `<section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
    <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
      <h2 class="font-extrabold flex items-center gap-2"><i data-lucide="folder-lock" class="w-5 h-5 text-brand-700"></i> ${tr('ملفات مرضاي المحلية')}</h2>
      <span class="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 text-teal-700 px-2.5 py-0.5 text-xs font-semibold"><i data-lucide="hard-drive" class="w-3.5 h-3.5"></i>${tr('محلي — على هذا الجهاز فقط')}</span>
    </div>
    <div class="px-5 py-4">
      <p class="text-sm text-slate-500 leading-relaxed">${tr('تبقى الملفات الطبية لمرضاك على هذا الجهاز فقط — لا تُرفع إلى المنصة ولا إلى أي خادم.')}</p>
      <p class="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mt-3 flex items-start gap-1.5"><i data-lucide="lock" class="w-3.5 h-3.5 mt-0.5 shrink-0"></i><span>${tr('هذه الملفات على جهازك وتحت مسؤوليتك وحدك — المنصة لا تطّلع عليها ولا تحتفظ بنسخة منها.')}</span></p>
      <button id="dl-open" class="mt-3 inline-flex items-center gap-2 bg-brand-700 hover:bg-brand-800 text-white text-sm font-bold rounded-xl px-5 py-2.5 transition-colors"><i data-lucide="folder-open" class="w-4 h-4"></i>${tr('فتح ملفاتي المحلية')}</button>
      <div id="dl-body" class="mt-4"></div>
    </div>
  </section>`;
  box.querySelector('#dl-open').onclick = () => ensureLocalModule(el);
  refreshIcons();
}

// إقرار مسؤولية الملفات المحلية — يُعرض مرة واحدة لكل طبيب قبل أول فتح للوحدة
const ackKey = () => 'daqqa_local_ack_' + dr.doctor;
function localAcked() {
  try { return localStorage.getItem(ackKey()) === '1'; } catch (e) { return false; }
}
function renderLocalAck(el, patient) {
  const body = el.querySelector('#dl-body');
  if (!body) return;
  body.innerHTML = `<div class="border border-amber-200 bg-amber-50 rounded-2xl p-5">
    <h3 class="font-extrabold flex items-center gap-2 text-amber-800"><i data-lucide="shield-alert" class="w-5 h-5"></i> ${tr('قبل أن تبدأ')}</h3>
    <p class="text-sm text-amber-800/90 leading-relaxed mt-2">${tr('ملفات متابعة مرضاك تُحفظ على هذا الجهاز فقط وتحت مسؤوليتك وحدك: المنصة لا تطّلع عليها ولا تحتفظ بنسخة منها ولا تتحمّل أي مسؤولية عن فقدانها أو سرقتها من جهازك. احرص على تصدير نسخ احتياطية بانتظام وحفظها في مكان آمن.')}</p>
    <button id="dl-ack-btn" class="mt-4 inline-flex items-center gap-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold rounded-xl px-5 py-2.5 transition-colors"><i data-lucide="check" class="w-4 h-4"></i>${tr('أفهم وأوافق')}</button>
  </div>`;
  refreshIcons();
  body.querySelector('#dl-ack-btn').onclick = () => {
    try { localStorage.setItem(ackKey(), '1'); } catch (e) {}
    body.innerHTML = '';
    ensureLocalModule(el, patient);
  };
}

async function ensureLocalModule(el, patient) {
  const body = el.querySelector('#dl-body');
  if (!body) return null;
  if (dlInstance && dlInstance.container === body) {
    if (patient) await dlInstance.openPatient(patient.phone, patient.name);
    return dlInstance;
  }
  if (!localAcked()) { renderLocalAck(el, patient); return null; }
  if (!dlModulePromise) {
    dlModulePromise = import('./doctor-local.js').catch((e) => { dlModulePromise = null; throw e; });
  }
  try {
    const m = await dlModulePromise;
    dlInstance = m.createDoctorLocal(body, {
      doctorId: dr.doctor,
      getProfile: () => dr.profile,
      fallbackName: dName(doctorById(dr.doctor)),
      fallbackSpec: specL(doctorById(dr.doctor).spec),
    });
    const openBtn = el.querySelector('#dl-open');
    if (openBtn) openBtn.classList.add('hidden');
    if (patient) await dlInstance.openPatient(patient.phone, patient.name);
    return dlInstance;
  } catch (e) {
    toast(tr('تعذّر فتح التخزين المحلي'), 'err');
    return null;
  }
}

async function openPatientLocal(el, ref) {
  const b = dr.list.find((x) => x.ref === ref);
  if (!b) return;
  let phone = '', name = b.name;
  try {
    const rows = await sb('bookings?ref=eq.' + encodeURIComponent(ref) + '&select=data');
    const d = rows && rows[0] && rows[0].data;
    if (d) { phone = d.phone || ''; name = d.name || name; }
  } catch (e) { /* بلا هاتف لا يمكن فتح الملف المحلي */ }
  if (!phone) { toast(tr('رقم هاتف المريض غير متاح'), 'err'); return; }
  const box = el.querySelector('#dr-local');
  if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  await ensureLocalModule(el, { phone, name });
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
  el.querySelector('#dr-date').textContent = fmtDate(dr.date) + (dr.date === algiersNow().date ? ' — ' + tr('اليوم') : '');
  const L = dr.list;
  const waiting = L.filter((b) => b.status === 'arrived').sort((a, b) => a.arrivedAt - b.arrivedAt);
  const rank = (b) => waiting.indexOf(b) + 1;
  box.innerHTML = L.length ? `<div class="text-sm font-semibold text-slate-500 mb-1">${tr('{n} مريض مؤكَّد — {w} في قاعة الانتظار', { n: L.length, w: waiting.length })}</div>` + L.map((b) => `
    <div class="bg-white border rounded-2xl p-4 flex items-center gap-4 ${b.status === 'arrived' ? 'border-violet-300' : 'border-slate-200'} ${b.status === 'completed' ? 'opacity-60' : ''}">
      <div class="w-16 text-xl font-extrabold text-brand-800" dir="ltr">${esc(b.time)}</div>
      <div class="flex-1 min-w-0"><div class="font-bold">${esc(b.name)}</div><div class="text-xs text-slate-500 mt-0.5">${tr('موعد {type}', { type: esc(tr(b.type)) })}</div></div>
      <button data-pfile="${esc(b.ref)}" class="shrink-0 inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2 bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100 transition-colors"><i data-lucide="folder-open" class="w-3.5 h-3.5 pointer-events-none"></i>${tr('الملف الطبي')}</button>
      <div class="text-left">${b.status === 'arrived' ? `<span class="inline-flex items-center rounded-full border border-violet-200 bg-violet-50 text-violet-700 px-3 py-1 text-xs font-bold">${tr('في العيادة — الدور {rank}', { rank: rank(b) })}</span>` : b.status === 'completed' ? badge('completed') : b.status === 'pending' ? badge('pending') + ((dr.date < algiersNow().date || (dr.date === algiersNow().date && b.time <= algiersNow().time)) ? ` <span class="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 text-slate-500 px-2.5 py-0.5 text-xs font-semibold">${tr('انتهى وقتها')}</span>` : '') : badge('confirmed')}</div>
    </div>`).join('') : `<div class="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-sm"><i data-lucide="calendar-check" class="w-9 h-9 mx-auto mb-2 text-slate-300"></i>${tr('لا يوجد مرضى مؤكَّدون لهذا الطبيب في هذا اليوم.')}</div>`;
  refreshIcons();
}
