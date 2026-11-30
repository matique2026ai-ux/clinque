// ============================================================
// خدمة التوصيل بالدراجة النارية — تحاليل / دواء / مواد شبه طبية وعناية
// الطلب عام (بلا حساب)، التتبع برقم الطلب + الهاتف، ولوحة عامل التوصيل
// بحساب خاص (دور courier). الحالات: new ← accepted ← picked ← delivered
// (و cancelled). كل انتقال يُسجَّل في سجل العمليات.
// ============================================================

import { sb, esc, refreshIcons, toast, algiersNow, waLink, openWa, clinicWaNumber, settingsFee } from './util.js';
import { currentUser, logoutUser, normPhone, validPhone, logAudit } from './auth.js';
import { tr } from './i18n.js';

// ---------- الأنواع والحالات ----------
export const DELIVERY_TYPES = {
  lab: { label: 'تحاليل', icon: 'flask-conical' },
  pharmacy: { label: 'دواء', icon: 'pill' },
  para: { label: 'مواد شبه طبية وعناية', icon: 'sparkles' },
};
export const DELIVERY_STATUS = {
  new: { label: 'جديد', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  accepted: { label: 'مقبول', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  picked: { label: 'استُلم', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  delivered: { label: 'وُصّل', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  cancelled: { label: 'ملغي', cls: 'bg-slate-50 text-slate-500 border-slate-200' },
};
export const deliveryTypeL = (t) => tr((DELIVERY_TYPES[t] || DELIVERY_TYPES.lab).label);
export const deliveryStatusL = (st) => tr((DELIVERY_STATUS[st] || DELIVERY_STATUS.new).label);
export const dBadge = (st) => {
  const s = DELIVERY_STATUS[st] || DELIVERY_STATUS.new;
  return `<span class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${s.cls}">${tr(s.label)}</span>`;
};

// شارتا الدواء: الوصفة الجاهزة + بطاقة الشفاء (تظهران للمريض وعامل التوصيل)
export const rxBadges = (d) => {
  if (!d || d.type !== 'pharmacy') return '';
  const b = [];
  if (d.has_prescription) b.push(`<span class="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[11px] font-bold">${tr('وصفة ✓')}</span>`);
  if (d.chifa) b.push(`<span class="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 text-sky-700 px-2 py-0.5 text-[11px] font-bold">${tr('بطاقة الشفاء')}</span>`);
  return b.join(' ');
};

// رمز الطلب: DL- + 6 أحرف (نفس أبجدية أرقام الحجز المرجعية)
function newCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const a = new Uint8Array(6);
  crypto.getRandomValues(a);
  return 'DL-' + Array.from(a, (x) => alphabet[x % alphabet.length]).join('');
}

const fmtTs = (ms) => { try { return new Date(ms).toLocaleString(document.documentElement.lang || 'ar'); } catch (e) { return ''; } };
const algiersDateOf = (ms) => new Date(ms + 3600000).toISOString().slice(0, 10);

// ================= النموذج العام + التتبع =================
const F = { type: 'lab', name: '', phone: '', fromName: '', fromAddress: '', to: '', items: '', notes: '', hasRx: false, chifa: true, consent: false, busy: false, done: null, error: '' };
let rootEl = null;

const TYPE_FIELDS = {
  lab: { fromLabel: 'اسم المخبر', fromPh: 'مثال: مخبر النور', fromRequired: true, addrLabel: 'عنوان المخبر (اختياري)', itemsLabel: 'نوع التحاليل أو ملاحظة (اختياري)', itemsPh: '', itemsRequired: false },
  pharmacy: { fromLabel: 'اسم الصيدلية (اختياري)', fromPh: 'أي صيدلية قريبة', fromRequired: false, itemsLabel: 'قائمة الأدوية', itemsPh: 'دواء واحد في كل سطر', itemsRequired: true },
  para: { fromLabel: 'اسم الصيدلية أو المحل (اختياري)', fromPh: 'أي صيدلية أو محل قريب', fromRequired: false, itemsLabel: 'قائمة المواد', itemsPh: 'مادة واحدة في كل سطر', itemsRequired: true },
};

function renderForm() {
  if (!rootEl) return;
  if (F.done) return renderDone();
  const tf = TYPE_FIELDS[F.type];
  const fee = settingsFee();
  rootEl.innerHTML = `<div class="max-w-3xl mx-auto min-w-0 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-[0_14px_34px_-24px_rgba(15,118,110,0.35)]">
    <h3 class="font-extrabold flex items-center gap-2 mb-4"><i data-lucide="bike" class="w-5 h-5 text-brand-700"></i> ${tr('طلب توصيل جديد')}</h3>
    <div class="grid grid-cols-3 gap-2 mb-5">${Object.entries(DELIVERY_TYPES).map(([k, t]) => `
      <button type="button" data-dtype="${k}" class="rounded-xl border py-3 px-2 font-bold text-sm transition-colors flex flex-col items-center gap-1.5 ${F.type === k ? 'chip-on' : 'border-slate-200 bg-white hover:border-brand-500'}">
        <i data-lucide="${t.icon}" class="w-5 h-5 pointer-events-none"></i><span class="pointer-events-none leading-tight text-center">${tr(t.label)}</span></button>`).join('')}
    </div>
    ${F.error ? `<div class="mb-4 text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3 flex gap-2"><i data-lucide="alert-circle" class="w-4 h-4 mt-0.5 shrink-0"></i><span>${esc(F.error)}</span></div>` : ''}
    <div class="grid sm:grid-cols-2 gap-4">
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('اسم المريض')}</span><input id="dl-name" class="field" maxlength="60" autocomplete="name" value="${esc(F.name)}"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('رقم الهاتف')}</span><input id="dl-phone" class="field" dir="ltr" style="text-align:right" inputmode="tel" autocomplete="tel" placeholder="05 50 12 34 56" value="${esc(F.phone)}"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr(tf.fromLabel)}</span><input id="dl-from-name" class="field" maxlength="80" placeholder="${tr(tf.fromPh)}" value="${esc(F.fromName)}"></label>
      ${F.type === 'lab' ? `<label class="block"><span class="block text-sm font-bold mb-1.5">${tr('عنوان المخبر (اختياري)')}</span><input id="dl-from-address" class="field" maxlength="120" value="${esc(F.fromAddress)}"></label>` : ''}
      <label class="block ${F.type === 'lab' ? '' : 'sm:col-span-2'}"><span class="block text-sm font-bold mb-1.5">${tr(tf.itemsLabel)}</span><textarea id="dl-items" class="field" rows="3" maxlength="600" placeholder="${tr(tf.itemsPh)}">${esc(F.items)}</textarea></label>
      <label class="block sm:col-span-2"><span class="block text-sm font-bold mb-1.5">${tr('عنوان التوصيل')}</span><input id="dl-to" class="field" maxlength="160" placeholder="${tr('مثال: حي 200 مسكن، عمارة 5، باب 12')}" value="${esc(F.to)}"></label>
      <label class="block sm:col-span-2"><span class="block text-sm font-bold mb-1.5">${tr('ملاحظات (اختياري)')}</span><input id="dl-notes" class="field" maxlength="200" value="${esc(F.notes)}"></label>
    </div>
    ${F.type === 'pharmacy' ? `<div class="mt-4 space-y-3">
      <label class="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-3 cursor-pointer">
        <input type="checkbox" id="dl-has-rx" class="w-4 h-4 shrink-0 accent-[#0f766e]" ${F.hasRx ? 'checked' : ''}>
        <span class="text-sm font-bold">${tr('عندي وصفة طبية جاهزة')}</span>
      </label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('الدفع ببطاقة الشفاء؟')}</span>
        <select id="dl-chifa" class="field">
          <option value="yes" ${F.chifa ? 'selected' : ''}>${tr('نعم')}</option>
          <option value="no" ${F.chifa ? '' : 'selected'}>${tr('لا')}</option>
        </select></label>
      <p class="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 flex gap-2"><i data-lucide="info" class="w-4 h-4 shrink-0 mt-0.5"></i><span>${tr('كيفاش تخدم: عامل التوصيل يمرّ عليك أولًا ليأخذ الوصفة الأصلية وبطاقة الشفاء، يشتري الدواء، ويوصّله لك ويرجع لك البطاقة والوصل. الدفع عند الاستلام (وما لا تغطيه الشفاء إن وُجد).')}</span></p>
    </div>` : ''}
    ${fee ? `<p class="mt-4 text-sm font-bold text-brand-800 bg-brand-50 border border-brand-200 rounded-xl px-3 py-2.5 flex items-center gap-2"><i data-lucide="banknote" class="w-4 h-4"></i>${tr('رسوم التوصيل: {fee} دج — الدفع عند الاستلام', { fee })}</p>` : ''}
    <label class="flex items-start gap-2.5 mt-4 bg-slate-50 border border-slate-200 rounded-xl px-3 py-3 cursor-pointer">
      <input type="checkbox" id="dl-consent" class="mt-0.5 w-4.5 h-4.5 accent-brand-700 shrink-0" ${F.consent ? 'checked' : ''}>
      <span class="text-xs leading-relaxed text-slate-600">${tr('أوافق على معالجة بياناتي (الاسم ورقم الهاتف والعنوان وتفاصيل الطلب) لغرض تنفيذ التوصيل والاتصال بي فقط، طبقًا للقانون 18-07 المتعلق بحماية المعطيات الشخصية و')} <a href="#/privacy" class="font-bold text-brand-700 hover:underline">${tr('سياسة الخصوصية')}</a> ${tr('الخاصة بالمنصة.')}</span>
    </label>
    <button id="dl-submit" ${F.busy ? 'disabled' : ''} class="btn-shine mt-5 w-full bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 transition-colors">
      ${F.busy ? '<i data-lucide="loader-2" class="w-5 h-5 animate-spin"></i> ' + tr('جارٍ الإرسال…') : '<i data-lucide="send" class="w-5 h-5"></i> ' + tr('إرسال الطلب')}
    </button>
  </div>`;
  refreshIcons();
}

function renderDone() {
  const d = F.done;
  const t = DELIVERY_TYPES[d.type] || DELIVERY_TYPES.lab;
  rootEl.innerHTML = `<div class="max-w-xl mx-auto bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 text-center">
    <div class="w-16 h-16 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-4"><i data-lucide="package-check" class="w-8 h-8"></i></div>
    <h3 class="text-2xl font-extrabold">${tr('تم استلام طلبك')}</h3>
    <p class="text-slate-500 mt-1 text-sm">${tr('احتفظ برقم الطلب، فهو مطلوب لتتبّع التوصيل.')}</p>
    <div class="my-5 bg-brand-50 border border-brand-200 rounded-2xl py-4">
      <div class="text-xs font-bold text-brand-700 mb-1">${tr('رقم الطلب')}</div>
      <div class="text-3xl font-extrabold tracking-widest text-brand-800" dir="ltr">${esc(d.code)}</div>
    </div>
    <dl class="text-sm text-right space-y-2.5 border-t border-slate-100 pt-4">
      <div class="flex justify-between"><dt class="text-slate-500">${tr('النوع')}</dt><dd class="font-bold inline-flex items-center gap-1.5"><i data-lucide="${t.icon}" class="w-4 h-4 text-brand-700"></i>${deliveryTypeL(d.type)}</dd></div>
      <div class="flex justify-between"><dt class="text-slate-500">${tr('المريض')}</dt><dd class="font-bold">${esc(d.patient_name)}</dd></div>
      <div class="flex justify-between"><dt class="text-slate-500">${tr('عنوان التوصيل')}</dt><dd class="font-bold text-left">${esc(d.to_address)}</dd></div>
      ${d.fee ? `<div class="flex justify-between"><dt class="text-slate-500">${tr('رسوم التوصيل')}</dt><dd class="font-bold">${d.fee} ${tr('دج')}</dd></div>` : ''}
      <div class="flex justify-between items-center"><dt class="text-slate-500">${tr('الحالة')}</dt><dd>${dBadge(d.status)}</dd></div>
    </dl>
    <p class="text-xs text-slate-500 mt-4 leading-relaxed">${tr('سيتواصل معك فريقنا للتأكيد، ويخرج عامل التوصيل بعد قبول الطلب. الدفع عند الاستلام.')}</p>
    ${clinicWaNumber() ? `<button id="dl-done-wa" class="mt-4 inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl px-5 py-3 transition-colors"><i data-lucide="message-circle" class="w-4 h-4"></i> ${tr('تواصل مع العيادة عبر واتساب')}</button>` : ''}
    <button id="dl-new" class="mt-5 bg-slate-900 hover:bg-slate-700 text-white font-bold rounded-xl px-6 py-3 transition-colors">${tr('طلب توصيل جديد')}</button>
  </div>`;
  refreshIcons();
  const wa = document.getElementById('dl-done-wa');
  if (wa) wa.onclick = () => openWa(clinicWaNumber(), tr('السلام عليكم، عندي استفسار بخصوص طلب التوصيل (رقم الطلب: {code})', { code: d.code }));
}

async function submitDelivery() {
  const tf = TYPE_FIELDS[F.type];
  F.error = '';
  const name = F.name.trim().replace(/\s+/g, ' ');
  const phone = normPhone(F.phone);
  if (name.length < 3) F.error = tr('أدخل اسم المريض');
  else if (!validPhone(phone)) F.error = tr('أدخل رقم هاتف صحيح');
  else if (tf.fromRequired && F.fromName.trim().length < 2) F.error = tr('أدخل اسم المخبر');
  else if (tf.itemsRequired && !F.items.trim()) F.error = F.type === 'pharmacy' ? tr('اكتب قائمة الأدوية') : tr('اكتب قائمة المواد');
  else if (F.type === 'pharmacy' && !F.hasRx) F.error = tr('الأدوية الموصوفة لا تُشترى بلا وصفة — المواد بلا وصفة تجدها في قسم المواد شبه الطبية والعناية.');
  else if (F.to.trim().length < 5) F.error = tr('أدخل عنوان التوصيل');
  else if (!F.consent) F.error = tr('يلزم موافقتك على معالجة بياناتك لغرض تنفيذ التوصيل قبل الإرسال');
  if (F.error) { renderForm(); return; }
  F.busy = true; renderForm();
  const fee = settingsFee();
  const base = {
    type: F.type, patient_name: name, phone,
    from_name: F.fromName.trim() || null,
    from_address: F.type === 'lab' ? (F.fromAddress.trim() || null) : null,
    to_address: F.to.trim(),
    items: F.items.trim() || null,
    notes: F.notes.trim() || null,
    has_prescription: F.type === 'pharmacy' ? !!F.hasRx : false,
    chifa: F.type === 'pharmacy' ? !!F.chifa : false,
    status: 'new', fee: fee || null,
    created_at: Date.now(), updated_at: Date.now(),
  };
  try {
    let row = null;
    for (let i = 0; i < 5 && !row; i++) {
      try {
        const rows = await sb('deliveries', { method: 'POST', body: { ...base, code: newCode() } });
        row = rows && rows[0];
      } catch (e) {
        if (e.pgCode !== '23505' || i === 4) throw e;
      }
    }
    F.done = row;
    logAudit('delivery_new', 'delivery', row.code, 'type=' + row.type);
    toast(tr('تم استلام طلبك'), 'ok');
  } catch (e) {
    F.error = tr('تعذّر إرسال الطلب، أعد المحاولة');
  }
  F.busy = false;
  renderForm();
  if (F.done) document.getElementById('delivery')?.scrollIntoView({ behavior: 'smooth' });
}

// خط زمني لحالة الطلب (جديد ← قُبل ← استُلم/اشتُري ← وُصّل)
function timelineHtml(d) {
  if (d.status === 'cancelled') return `<div class="mt-3 text-sm font-semibold text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">${tr('أُلغي هذا الطلب.')}</div>`;
  const steps = [
    { k: 'new', l: 'جديد' },
    { k: 'accepted', l: 'تم القبول' },
    { k: 'picked', l: d.type === 'pharmacy' ? 'تم الشراء' : 'تم الاستلام' },
    { k: 'delivered', l: 'تم التوصيل' },
  ];
  const cur = { new: 0, accepted: 1, picked: 2, delivered: 3 }[d.status] ?? 0;
  return `<div class="flex items-start mt-4">${steps.map((s, i) => {
    const doneS = i < cur, curS = i === cur;
    const circle = doneS || (curS && d.status === 'delivered') ? 'bg-brand-700 border-brand-700 text-white' : curS ? 'bg-white border-brand-700 text-brand-700' : 'bg-slate-50 border-slate-200 text-slate-400';
    const bar = i === 0 ? '' : `<span class="flex-1 h-[3px] rounded-full mt-[15px] mx-1 ${i <= cur ? 'bg-brand-600' : 'bg-slate-200'}"></span>`;
    return `${bar}<div class="flex flex-col items-center gap-1.5 w-14 shrink-0">
      <span class="w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-extrabold ${circle}">${doneS || (curS && d.status === 'delivered') ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>' : i + 1}</span>
      <span class="text-[11px] font-bold ${curS ? 'text-brand-800' : doneS ? 'text-brand-700' : 'text-slate-400'}">${tr(s.l)}</span></div>`;
  }).join('')}</div>`;
}

function deliveryCardHtml(d, { withTimeline = false } = {}) {
  const t = DELIVERY_TYPES[d.type] || DELIVERY_TYPES.lab;
  const itemsLabel = d.type === 'pharmacy' ? 'الأدوية' : d.type === 'para' ? 'المواد' : 'التحاليل';
  return `<div class="border border-slate-200 rounded-xl p-4 bg-slate-50 text-sm">
    <div class="flex items-center justify-between gap-2 flex-wrap"><span class="font-extrabold inline-flex items-center gap-2 flex-wrap"><i data-lucide="${t.icon}" class="w-4 h-4 text-brand-700"></i>${deliveryTypeL(d.type)} — <span dir="ltr">${esc(d.code)}</span>${rxBadges(d)}</span>${dBadge(d.status)}</div>
    <div class="grid sm:grid-cols-2 gap-2 mt-3">
      <div><span class="text-slate-500">${tr('المريض:')} </span><b>${esc(d.patient_name)}</b></div>
      <div><span class="text-slate-500">${tr('الهاتف:')} </span><b dir="ltr">${esc(d.phone)}</b></div>
      ${d.from_name ? `<div><span class="text-slate-500">${tr('من:')} </span><b>${esc(d.from_name)}</b>${d.from_address ? ` — ${esc(d.from_address)}` : ''}</div>` : ''}
      <div><span class="text-slate-500">${tr('إلى:')} </span><b>${esc(d.to_address)}</b></div>
      ${d.items ? `<div class="sm:col-span-2"><span class="text-slate-500">${tr(itemsLabel + ':')} </span><b class="whitespace-pre-line">${esc(d.items)}</b></div>` : ''}
      ${d.fee ? `<div><span class="text-slate-500">${tr('رسوم التوصيل:')} </span><b>${d.fee} ${tr('دج')}</b></div>` : ''}
    </div>
    ${withTimeline ? timelineHtml(d) : ''}
  </div>`;
}

function initTracking() {
  const form = document.getElementById('dlk-form');
  const out = document.getElementById('dlk-result');
  if (!form || !out) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    out.innerHTML = `<p class="text-sm text-slate-500">${tr('جارٍ البحث…')}</p>`;
    try {
      const code = document.getElementById('dlk-code').value.trim().toUpperCase();
      const phone = normPhone(document.getElementById('dlk-phone').value);
      const rows = await sb('deliveries?code=eq.' + encodeURIComponent(code) + '&select=*');
      const d = rows && rows[0];
      if (!d || normPhone(d.phone) !== phone) throw new Error(tr('لم نجد طلبًا بهذه البيانات'));
      out.innerHTML = deliveryCardHtml(d, { withTimeline: true }) + (clinicWaNumber() ? `<button id="dlk-wa" class="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg px-3 py-2 transition-colors"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i>${tr('تواصل مع العيادة عبر واتساب')}</button>` : '');
      refreshIcons();
      const wa = out.querySelector('#dlk-wa');
      if (wa) wa.onclick = () => openWa(clinicWaNumber(), tr('السلام عليكم، عندي استفسار بخصوص طلب التوصيل (رقم الطلب: {code})', { code: d.code }));
    } catch (err) {
      out.innerHTML = `<div class="text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">${esc(err.message)}</div>`;
    }
  });
}

export function initDelivery() {
  rootEl = document.getElementById('delivery-root');
  if (!rootEl) return;
  const u = currentUser();
  if (u && u.role === 'patient') { F.name = u.name; F.phone = u.phone; }
  rootEl.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.dtype) { F.type = t.dataset.dtype; F.error = ''; renderForm(); }
    else if (t.id === 'dl-submit') submitDelivery();
    else if (t.id === 'dl-new') { Object.assign(F, { done: null, error: '', items: '', notes: '' }); renderForm(); }
  });
  rootEl.addEventListener('input', (e) => {
    const map = { 'dl-name': 'name', 'dl-phone': 'phone', 'dl-from-name': 'fromName', 'dl-from-address': 'fromAddress', 'dl-to': 'to', 'dl-items': 'items', 'dl-notes': 'notes' };
    if (map[e.target.id]) F[map[e.target.id]] = e.target.value;
  });
  rootEl.addEventListener('change', (e) => {
    if (e.target.id === 'dl-has-rx') F.hasRx = e.target.checked;
    else if (e.target.id === 'dl-chifa') F.chifa = e.target.value === 'yes';
    else if (e.target.id === 'dl-consent') F.consent = e.target.checked;
  });
  renderForm();
  initTracking();
}

// ================= طلبات المريض في «حسابي» =================
export async function loadMyDeliveries(el, u) {
  const box = el.querySelector('#acc-deliveries');
  if (!box) return;
  let rows = [];
  try { rows = await sb('deliveries?phone=eq.' + encodeURIComponent(u.phone) + '&select=*&order=created_at.desc&limit=50'); } catch (e) {}
  if (!box.isConnected) return;
  if (!rows || !rows.length) {
    box.innerHTML = `<div class="text-center text-slate-500 text-sm py-6"><i data-lucide="bike" class="w-8 h-8 mx-auto mb-2 text-slate-300"></i>${tr('لا توجد طلبات توصيل بعد.')}</div>`;
    refreshIcons(); return;
  }
  box.innerHTML = `<ul class="divide-y divide-slate-100">${rows.map((d) => {
    const t = DELIVERY_TYPES[d.type] || DELIVERY_TYPES.lab;
    return `<li class="py-4 flex flex-col sm:flex-row sm:items-center gap-3">
      <span class="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><i data-lucide="${t.icon}" class="w-5 h-5"></i></span>
      <div class="flex-1 min-w-0"><div class="flex items-center gap-2 flex-wrap"><span class="font-bold">${deliveryTypeL(d.type)}</span>${dBadge(d.status)}<span class="text-xs font-bold text-slate-500" dir="ltr">${esc(d.code)}</span>${rxBadges(d)}</div>
      <div class="text-xs text-slate-500 mt-1">${esc(d.to_address)}${d.fee ? ` — ${tr('رسوم التوصيل:')} ${d.fee} ${tr('دج')}` : ''} — <span dir="ltr">${fmtTs(d.created_at)}</span></div></div>
      ${d.status === 'new' ? `<button data-dcancel="${esc(d.code)}" class="shrink-0 text-xs font-bold text-rose-600 hover:text-rose-700 border border-rose-200 hover:border-rose-400 rounded-lg px-3 py-2">${tr('إلغاء الطلب')}</button>` : ''}
    </li>`;
  }).join('')}</ul>`;
  box.querySelectorAll('[data-dcancel]').forEach((btn) => (btn.onclick = async () => {
    if (!confirm(tr('هل تريد إلغاء طلب التوصيل هذا؟'))) return;
    btn.disabled = true;
    try {
      const rows = await sb('deliveries?code=eq.' + encodeURIComponent(btn.dataset.dcancel) + '&status=eq.new', { method: 'PATCH', body: { status: 'cancelled', updated_at: Date.now() } });
      if (!rows || !rows.length) { toast(tr('تغيّرت الحالة، حدّث القائمة'), 'err'); loadMyDeliveries(el, u); return; }
      logAudit('delivery_cancelled', 'delivery', btn.dataset.dcancel, 'by=patient');
      toast(tr('تم إلغاء الطلب'), 'ok');
      loadMyDeliveries(el, u);
    } catch (e) { toast(tr('تعذّر إلغاء الطلب'), 'err'); btn.disabled = false; }
  }));
  refreshIcons();
}

// ================= لوحة عامل التوصيل =================
let crList = [];

export function mountCourier(el) {
  const u = currentUser();
  if (!u || u.role !== 'courier') { location.hash = '#/auth'; return; }
  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div><h1 class="text-2xl font-extrabold flex items-center gap-2"><i data-lucide="bike" class="w-6 h-6 text-brand-700"></i> ${tr('لوحة عامل التوصيل')}</h1>
      <p class="text-sm text-slate-500 mt-0.5">${esc(u.name)} — ${tr('خدمة التوصيل بالدراجة النارية')}</p></div>
      <div class="flex items-center gap-2">
        <button id="cr-refresh" class="h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-bold inline-flex items-center gap-2"><i data-lucide="refresh-cw" class="w-4 h-4"></i> ${tr('تحديث')}</button>
        <button id="cr-logout" class="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-rose-600 border border-slate-200 rounded-lg px-3 py-2 bg-white"><i data-lucide="log-out" class="w-4 h-4"></i> ${tr('خروج')}</button>
      </div>
    </div>
    <div id="cr-counters" class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6"></div>
    <div id="cr-groups"><p class="text-sm text-slate-500">${tr('جارٍ التحميل…')}</p></div>`;
  refreshIcons();
  el.querySelector('#cr-logout').onclick = () => { logoutUser(); toast(tr('تم تسجيل الخروج'), 'ok'); location.hash = '#/'; };
  el.querySelector('#cr-refresh').onclick = () => loadCourier(el, true);
  el.addEventListener('click', (e) => {
    const adv = e.target.closest('[data-cadv]');
    if (adv) { transition(el, adv.dataset.code, adv.dataset.cadv); return; }
    const can = e.target.closest('[data-ccancel]');
    if (can) { cancelByCourier(el, can.dataset.ccancel); return; }
    const fee = e.target.closest('[data-cfee]');
    if (fee) { saveFee(el, fee.dataset.cfee); return; }
    const wa = e.target.closest('[data-cwa]');
    if (wa) {
      const d = crList.find((x) => x.code === wa.dataset.cwa);
      if (d) { logAudit('whatsapp_open', 'delivery', d.code, 'courier'); openWa(d.phone, tr('السلام عليكم {name}، أنا عامل التوصيل من دقّة، بخصوص طلب التوصيل {code}.', { name: d.patient_name, code: d.code })); }
    }
  });
  loadCourier(el);
}

async function loadCourier(el, manual) {
  try {
    crList = await sb('deliveries?select=*&order=created_at.desc&limit=300') || [];
    renderCourier(el);
    if (manual) toast(tr('تم التحديث'), 'ok');
  } catch (e) { toast(e.message, 'err'); }
}

function courierCard(d) {
  const t = DELIVERY_TYPES[d.type] || DELIVERY_TYPES.lab;
  const itemsLabel = d.type === 'pharmacy' ? 'الأدوية' : d.type === 'para' ? 'المواد' : 'التحاليل';
  const advBtn = (status, label, cls) => `<button data-cadv="${status}" data-code="${esc(d.code)}" class="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3.5 py-2.5 transition-colors ${cls}">${label}</button>`;
  let actions = '';
  if (d.status === 'new') actions = advBtn('accepted', tr('قبول'), 'bg-brand-700 text-white hover:bg-brand-800');
  else if (d.status === 'accepted') actions = advBtn('picked', d.type === 'pharmacy' ? tr('اشتريت') : tr('استلمت'), 'bg-violet-600 text-white hover:bg-violet-700');
  else if (d.status === 'picked') actions = advBtn('delivered', tr('تم التوصيل'), 'bg-emerald-600 text-white hover:bg-emerald-700');
  if (['new', 'accepted', 'picked'].includes(d.status)) actions += `<button data-ccancel="${esc(d.code)}" class="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2.5 bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors">${tr('إلغاء')}</button>`;
  return `<li class="p-4 sm:px-5">
    <div class="flex items-center gap-2 flex-wrap">
      <span class="w-9 h-9 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><i data-lucide="${t.icon}" class="w-5 h-5"></i></span>
      <span class="font-extrabold text-sm">${deliveryTypeL(d.type)}</span>
      <span class="text-xs font-bold text-slate-500" dir="ltr">${esc(d.code)}</span>
      ${dBadge(d.status)}
      ${rxBadges(d)}
      <span class="text-[11px] text-slate-400 ms-auto" dir="ltr">${fmtTs(d.created_at)}</span>
    </div>
    <div class="mt-2.5 text-sm space-y-1.5">
      <div class="flex items-center gap-2 flex-wrap"><b>${esc(d.patient_name)}</b>
        <a href="tel:${esc(d.phone)}" class="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline" dir="ltr"><i data-lucide="phone" class="w-3.5 h-3.5"></i>${esc(d.phone)}</a>
        <button data-cwa="${esc(d.code)}" class="inline-flex items-center gap-1 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg px-2.5 py-1.5 transition-colors"><i data-lucide="message-circle" class="w-3.5 h-3.5 pointer-events-none"></i>${tr('واتساب')}</button>
      </div>
      ${d.type === 'pharmacy' ? `<div class="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2 flex gap-1.5"><i data-lucide="info" class="w-3.5 h-3.5 shrink-0 mt-px"></i><span>${tr('اجمع الوصفة وبطاقة الشفاء من عند المريض أولًا، وأرجع البطاقة مع الدواء والوصل.')}</span></div>` : ''}
      ${d.from_name ? `<div class="text-slate-600"><span class="text-slate-400 font-bold">${tr('من:')} </span>${esc(d.from_name)}${d.from_address ? ' — ' + esc(d.from_address) : ''}</div>` : ''}
      <div class="text-slate-600"><span class="text-slate-400 font-bold">${tr('إلى:')} </span>${esc(d.to_address)}</div>
      ${d.items ? `<div class="text-slate-600"><span class="text-slate-400 font-bold">${tr(itemsLabel + ':')} </span><span class="whitespace-pre-line">${esc(d.items)}</span></div>` : ''}
      ${d.notes ? `<div class="text-slate-600"><span class="text-slate-400 font-bold">${tr('ملاحظات:')} </span>${esc(d.notes)}</div>` : ''}
    </div>
    <div class="mt-3 flex flex-wrap items-end gap-2">
      <label class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500">${tr('الرسوم (دج)')}
        <input type="number" min="0" step="10" data-fee-input="${esc(d.code)}" class="field !w-24 !py-1.5 !px-2 text-sm" dir="ltr" value="${d.fee ?? ''}"></label>
      <button data-cfee="${esc(d.code)}" class="text-xs font-bold rounded-lg px-3 py-2 bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors">${tr('حفظ')}</button>
      <span class="flex-1"></span>
      ${actions}
    </div>
  </li>`;
}

function renderCourier(el) {
  const counters = el.querySelector('#cr-counters');
  const groups = el.querySelector('#cr-groups');
  if (!counters || !groups) return;
  const today = algiersNow().date;
  const cnt = (s) => crList.filter((d) => d.status === s).length;
  const deliveredToday = crList.filter((d) => d.status === 'delivered' && algiersDateOf(d.updated_at || d.created_at) === today).length;
  const cards = [
    ['new', 'inbox', 'text-amber-600 bg-amber-50', cnt('new')],
    ['accepted', 'check-circle-2', 'text-sky-600 bg-sky-50', cnt('accepted')],
    ['picked', 'bike', 'text-violet-600 bg-violet-50', cnt('picked')],
    ['delivered', 'badge-check', 'text-emerald-600 bg-emerald-50', deliveredToday],
  ];
  counters.innerHTML = cards.map(([s, icon, c, n]) => `<div class="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3">
    <span class="w-11 h-11 rounded-xl flex items-center justify-center ${c}"><i data-lucide="${icon}" class="w-5 h-5"></i></span>
    <div><div class="text-2xl font-extrabold leading-none">${n}</div><div class="text-xs font-semibold text-slate-500 mt-1">${s === 'delivered' ? tr('وُصّلت اليوم') : deliveryStatusL(s)}</div></div></div>`).join('');
  const defs = [
    { title: 'جديدة', rows: crList.filter((d) => d.status === 'new') },
    { title: 'مقبولة', rows: crList.filter((d) => d.status === 'accepted') },
    { title: 'عندي', rows: crList.filter((d) => d.status === 'picked') },
    { title: 'وُصّلت اليوم', rows: crList.filter((d) => d.status === 'delivered' && algiersDateOf(d.updated_at || d.created_at) === today) },
    { title: 'ملغية', rows: crList.filter((d) => d.status === 'cancelled').slice(0, 20) },
  ];
  groups.innerHTML = defs.map((g) => `<section class="bg-white border border-slate-200 rounded-2xl overflow-hidden mb-5">
    <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between"><h2 class="font-extrabold">${tr(g.title)}</h2><span class="text-xs font-bold text-slate-500">${g.rows.length}</span></div>
    ${g.rows.length ? `<ul class="divide-y divide-slate-100">${g.rows.map(courierCard).join('')}</ul>` : `<div class="p-6 text-center text-slate-500 text-sm">${tr('لا توجد طلبات في هذه القائمة.')}</div>`}
  </section>`).join('');
  refreshIcons();
}

// التسلسل الإلزامي للحالات — أي انتقال خارج هذا الترتيب مرفوض
const NEXT_STATUS = { new: 'accepted', accepted: 'picked', picked: 'delivered' };

async function transition(el, code, status) {
  const d = crList.find((x) => x.code === code);
  if (!d || NEXT_STATUS[d.status] !== status) { toast(tr('تغيّرت الحالة، حدّث القائمة'), 'err'); loadCourier(el); return; }
  try {
    const rows = await sb('deliveries?code=eq.' + encodeURIComponent(code) + '&status=eq.' + encodeURIComponent(d.status), { method: 'PATCH', body: { status, updated_at: Date.now() } });
    if (!rows || !rows.length) { toast(tr('تغيّرت الحالة، حدّث القائمة'), 'err'); loadCourier(el); return; }
    logAudit('delivery_' + status, 'delivery', code, '');
    toast(tr({ accepted: 'تم قبول الطلب', picked: 'تم الاستلام', delivered: 'تم إتمام التوصيل' }[status] || 'تم التحديث'), 'ok');
    loadCourier(el);
  } catch (e) { toast(e.message, 'err'); }
}

async function cancelByCourier(el, code) {
  const d = crList.find((x) => x.code === code);
  if (!d || !['new', 'accepted', 'picked'].includes(d.status)) { toast(tr('تغيّرت الحالة، حدّث القائمة'), 'err'); loadCourier(el); return; }
  if (!confirm(tr('إلغاء طلب التوصيل هذا؟'))) return;
  try {
    const rows = await sb('deliveries?code=eq.' + encodeURIComponent(code) + '&status=eq.' + encodeURIComponent(d.status), { method: 'PATCH', body: { status: 'cancelled', updated_at: Date.now() } });
    if (!rows || !rows.length) { toast(tr('تغيّرت الحالة، حدّث القائمة'), 'err'); loadCourier(el); return; }
    logAudit('delivery_cancelled', 'delivery', code, 'by=courier');
    toast(tr('تم إلغاء الطلب'), 'ok');
    loadCourier(el);
  } catch (e) { toast(e.message, 'err'); }
}

async function saveFee(el, code) {
  const input = el.querySelector(`[data-fee-input="${CSS.escape(code)}"]`);
  if (!input) return;
  const v = parseInt(input.value, 10);
  const fee = Number.isFinite(v) && v >= 0 ? v : null;
  try {
    await sb('deliveries?code=eq.' + encodeURIComponent(code), { method: 'PATCH', body: { fee, updated_at: Date.now() } });
    const d = crList.find((x) => x.code === code);
    if (d) d.fee = fee;
    logAudit('delivery_fee', 'delivery', code, 'fee=' + (fee === null ? '' : fee));
    toast(tr('تم حفظ الرسوم'), 'ok');
  } catch (e) { toast(tr('تعذّر حفظ الرسوم'), 'err'); }
}
