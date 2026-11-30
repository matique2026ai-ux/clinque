import { createIcons, icons } from 'https://cdn.jsdelivr.net/npm/lucide@latest/+esm';
import { tr, LOCALE } from './i18n.js';

export const refreshIcons = () => createIcons({ icons });

export let DOCTORS = [
  { id: 'd1', name: 'د. أمينة بوزيد', spec: 'الطب العام', icon: 'stethoscope' },
  { id: 'd2', name: 'د. كريم بن عيسى', spec: 'طب الأطفال', icon: 'baby' },
  { id: 'd3', name: 'د. ليلى مرابط', spec: 'أمراض النساء والتوليد', icon: 'heart-handshake' },
  { id: 'd4', name: 'د. يوسف حداد', spec: 'أمراض القلب والشرايين', icon: 'heart-pulse' },
  { id: 'd5', name: 'د. سمير بلعيد', spec: 'الطب الباطني', icon: 'activity' },
  { id: 'd6', name: 'د. نور الهدى قاسمي', spec: 'الأمراض الجلدية', icon: 'scan-face' },
  { id: 'd7', name: 'د. محمد الأمين شريف', spec: 'السكري والغدد الصماء', icon: 'droplets' },
  { id: 'd8', name: 'د. سارة بن يوسف', spec: 'طب العيون', icon: 'eye' },
  { id: 'd9', name: 'د. عبد النور مقراني', spec: 'الأنف والأذن والحنجرة', icon: 'ear' },
  { id: 'd10', name: 'د. وليد حمادي', spec: 'جراحة العظام والمفاصل', icon: 'bone' },
  { id: 'd11', name: 'د. رانية بلقاسم', spec: 'طب الأسنان', icon: 'smile' },
  { id: 'd12', name: 'د. أيمن زروقي', spec: 'تقويم الأسنان', icon: 'sparkles' },
  { id: 'd13', name: 'د. هدى منصوري', spec: 'الأمراض العصبية', icon: 'brain' },
  { id: 'd14', name: 'د. طارق بوقرة', spec: 'الطب النفسي', icon: 'messages-square' },
  { id: 'd15', name: 'د. إسلام رحماني', spec: 'أمراض الكلى والمسالك البولية', icon: 'waves' },
  { id: 'd16', name: 'د. مريم سعدي', spec: 'أمراض الجهاز الهضمي', icon: 'salad' },
  { id: 'd17', name: 'د. نادية قادري', spec: 'أمراض الرئة والصدر', icon: 'wind' },
  { id: 'd18', name: 'د. فارس بوعلام', spec: 'الجراحة العامة', icon: 'scalpel' },
  { id: 'd19', name: 'د. خديجة عمراني', spec: 'الأشعة والتصوير الطبي', icon: 'scan' },
  { id: 'd20', name: 'د. سفيان مراد', spec: 'الروماتيزم وآلام المفاصل', icon: 'person-standing' },
  { id: 'd21', name: 'د. أسماء بلحاج', spec: 'الحساسية والمناعة', icon: 'shield-plus' },
  { id: 'd22', name: 'د. رياض طالب', spec: 'الطب الفيزيائي وإعادة التأهيل', icon: 'dumbbell' },
  { id: 'd23', name: 'د. ليندة حمدان', spec: 'طب الأسرة', icon: 'users' },
  { id: 'd24', name: 'د. عمر زيدان', spec: 'التخدير والإنعاش', icon: 'siren' },
];
export let ALL_DOCTORS = [...DOCTORS];
export const doctorById = (id) => ALL_DOCTORS.find((d) => d.id === id) || DOCTORS[0] || ALL_DOCTORS[0];

const pad = (n) => String(n).padStart(2, '0');

// ---------- إعدادات العيادة (تُقرأ من قاعدة البيانات — جدول clinic_settings) ----------
export let CLINIC_SETTINGS = { whatsapp: '', delivery_fee: 0, open_time: '08:00', close_time: '17:00' };

function applySettings(src) {
  if (!src) return;
  if (src.whatsapp != null) CLINIC_SETTINGS.whatsapp = String(src.whatsapp);
  if (src.delivery_fee != null && !Number.isNaN(Number(src.delivery_fee))) CLINIC_SETTINGS.delivery_fee = Number(src.delivery_fee);
  if (/^\d{2}:\d{2}$/.test(src.open_time || '')) CLINIC_SETTINGS.open_time = src.open_time;
  if (/^\d{2}:\d{2}$/.test(src.close_time || '')) CLINIC_SETTINGS.close_time = src.close_time;
}

function buildSlots(open, close) {
  const [oh, om] = String(open || '08:00').split(':').map(Number);
  const [ch, cm] = String(close || '17:00').split(':').map(Number);
  const out = [];
  for (let m = oh * 60 + (om || 0); m <= ch * 60 + (cm || 0) - 15; m += 15) out.push(pad(Math.floor(m / 60)) + ':' + pad(m % 60));
  return out.length ? out : buildSlots('08:00', '17:00');
}

// شبكة الحصص تُبنى من أوقات عمل العيادة الحالية (افتراضيًا 08:00–17:00 ← 08:00..16:45)
export function slotTimes() {
  return buildSlots(CLINIC_SETTINGS.open_time, CLINIC_SETTINGS.close_time);
}

// @deprecated — شبكة ثابتة (08:00..16:45) للتوافق مع الملفات غير المُرحَّلة بعد؛ استعمل slotTimes()
export const TIMES = buildSlots('08:00', '17:00');

// توقيت الجزائر (UTC+1)
export function algiersNow() {
  const d = new Date(Date.now() + 3600000);
  return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) };
}
export const parseDate = (s) => new Date(s + 'T12:00:00Z');
export const dow = (s) => parseDate(s).getUTCDay();
export function addDays(s, n) {
  const d = parseDate(s);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function fmtDate(s) {
  return new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(parseDate(s));
}

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const STATUS = {
  pending: { label: 'قيد الانتظار', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  confirmed: { label: 'مؤكد', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  arrived: { label: 'في الانتظار بالعيادة', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  completed: { label: 'مكتمل', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  rejected: { label: 'مرفوض', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  noshow: { label: 'لم يحضر', cls: 'bg-slate-100 text-slate-600 border-slate-300' },
  cancelled: { label: 'ألغاه المريض', cls: 'bg-slate-50 text-slate-500 border-slate-200' },
};
export const badge = (st) => {
  const s = STATUS[st] || STATUS.pending;
  return `<span class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${s.cls}">${tr(s.label)}</span>`;
};

export class ApiError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code; }
}

// ---------- Supabase: قاعدة البيانات الحقيقية (خارج Puter) ----------
const SB_URL = 'https://pxezefrbylgakibsygxk.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB4ZXplZnJieWxnYWtpYnN5Z3hrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwMTAzMjgsImV4cCI6MjExMTU4NjMyOH0.Vaz_pJP43nCFVnWnjfE5bMCutdlzTxVrjTU1OLiLYrw';

export async function sb(path, { method = 'GET', body } = {}) {
  const headers = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY };
  if (body) { headers['Content-Type'] = 'application/json'; headers.Prefer = 'return=representation'; }
  let res;
  try {
    res = await fetch(SB_URL + '/rest/v1/' + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch (e) {
    throw new ApiError(tr('تعذّر الاتصال بقاعدة البيانات، تحقق من الإنترنت'), 0);
  }
  let data = null;
  try { data = await res.json(); } catch (e) {}
  if (!res.ok) {
    const err = new ApiError((data && data.message) || tr('حدث خطأ غير متوقع'), res.status, data && data.code);
    err.pgCode = data && data.code;
    throw err;
  }
  return data;
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

const BOOKING_TYPES = ['عام', 'متابعة'];

function checkSlot(doctor, date, time) {
  if (!DOCTORS.some((d) => d.id === doctor)) return tr('الطبيب غير صالح');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return tr('التاريخ غير صالح');
  if (!slotTimes().includes(time)) return tr('الوقت غير صالح');
  const now = algiersNow();
  if (date < now.date) return tr('لا يمكن الحجز في تاريخ سابق');
  if (date > addDays(now.date, 60)) return tr('الحجز متاح خلال 60 يومًا القادمة فقط');
  if (dow(date) === 5) return tr('العيادة مغلقة يوم الجمعة');
  if (date === now.date && time <= now.time) return tr('هذا الوقت قد مضى');
  return null;
}

function newRef() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const a = new Uint8Array(6);
  crypto.getRandomValues(a);
  return 'CE-' + Array.from(a, (x) => alphabet[x % alphabet.length]).join('');
}

function normPhoneSb(p) {
  let d = String(p || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+213')) d = '0' + d.slice(4);
  else if (d.startsWith('00213')) d = '0' + d.slice(5);
  return d;
}

async function sbAuthed(token, roles) {
  if (!token) throw new ApiError(tr('غير مصرّح'), 401);
  const rows = await sb('sessions?token=eq.' + encodeURIComponent(token) + '&select=role,exp');
  const s = rows && rows[0];
  if (!s || s.exp < Date.now() || !roles.includes(s.role)) throw new ApiError(tr('غير مصرّح'), 401);
  return s;
}

const rowToBooking = (r) => r.data;

// هل الطبيب متوقف (يوم إغلاق استثنائي) في هذا التاريخ؟
export async function isClosedDay(doctor, date) {
  try {
    const rows = await sb('closures?doctor_id=eq.' + encodeURIComponent(doctor) + '&date=eq.' + encodeURIComponent(date) + '&select=id');
    return !!(rows && rows.length);
  } catch (e) { return false; }
}

// قائمة الأطباء تُقرأ من قاعدة البيانات (تُدار من لوحة المدير)
export async function loadDoctors() {
  try {
    const rows = await sb('doctors?select=id,name,spec,icon,active,practice_wilaya,experience_years&order=sort.asc');
    if (rows && rows.length) {
      ALL_DOCTORS = rows;
      DOCTORS = rows.filter((d) => d.active !== false);
    }
  } catch (e) { /* تبقى القائمة الافتراضية عند تعذر الاتصال */ }
  return DOCTORS;
}

// نفس واجهة api() القديمة، تُترجم الآن إلى Supabase
export async function api(path, { method = 'GET', body, token } = {}) {
  const [pathname, qs] = path.split('?');
  const q = new URLSearchParams(qs || '');

  if (pathname === '/slots') {
    const rows = await sb(`bookings?doctor=eq.${encodeURIComponent(q.get('doctor') || '')}&date=eq.${encodeURIComponent(q.get('date') || '')}&status=not.in.(rejected,cancelled)&select=time`);
    return { taken: rows.map((r) => r.time) };
  }

  if (pathname === '/book' && method === 'POST') {
    const name = String(body.name || '').trim().replace(/\s+/g, ' ');
    const phone = normPhoneSb(body.phone);
    if (name.length < 3 || name.length > 60) throw new ApiError(tr('الرجاء إدخال الاسم الكامل (3 أحرف على الأقل)'), 400);
    if (!/^0[567]\d{8}$/.test(phone) && !/^0\d{8}$/.test(phone)) throw new ApiError(tr('رقم الهاتف غير صالح'), 400);
    if (!BOOKING_TYPES.includes(body.type)) throw new ApiError(tr('نوع الموعد غير صالح'), 400);
    const bad = checkSlot(body.doctor, body.date, body.time);
    if (bad) throw new ApiError(bad, 400);
    if (await isClosedDay(body.doctor, body.date)) throw new ApiError(tr('الطبيب متوقف في هذا اليوم'), 400, 'doctor-closed');
    const booking = { ref: newRef(), name, phone, type: body.type, doctor: body.doctor, date: body.date, time: body.time, status: 'pending', createdAt: Date.now() };
    try {
      await sb('bookings', { method: 'POST', body: { ref: booking.ref, doctor: booking.doctor, date: booking.date, time: booking.time, phone, status: 'pending', data: booking } });
    } catch (e) {
      if (e.pgCode === '23505') throw new ApiError(tr('عذرًا، هذه الحصة محجوزة بالفعل. اختر وقتًا آخر.'), 409, 'taken');
      throw e;
    }
    return { booking };
  }

  if (pathname === '/lookup') {
    const ref = String(q.get('ref') || '').trim().toUpperCase();
    const phone = normPhoneSb(q.get('phone'));
    const rows = await sb('bookings?ref=eq.' + encodeURIComponent(ref) + '&select=data');
    const b = rows && rows[0] && rows[0].data;
    if (!b || b.phone !== phone) throw new ApiError(tr('لم نجد حجزًا بهذه البيانات'), 404);
    return { booking: b };
  }

  if (pathname === '/staff/bookings') {
    await sbAuthed(token, ['reception']);
    const date = q.get('date');
    const rows = await sb(`bookings?date=eq.${encodeURIComponent(date || '')}&select=data&order=time.asc`);
    return { bookings: rows.map(rowToBooking) };
  }

  if (pathname === '/staff/doctor') {
    await sbAuthed(token, ['doctor', 'reception']);
    const rows = await sb(`bookings?date=eq.${encodeURIComponent(q.get('date') || '')}&doctor=eq.${encodeURIComponent(q.get('doctor') || '')}&status=in.(confirmed,arrived,completed)&select=data&order=time.asc`);
    return { bookings: rows.map((r) => { const b = r.data; return { ref: b.ref, name: b.name, type: b.type, doctor: b.doctor, date: b.date, time: b.time, status: b.status, arrivedAt: b.arrivedAt || null }; }) };
  }

  if (pathname === '/staff/action' && method === 'POST') {
    await sbAuthed(token, ['reception']);
    const ref = String(body.ref || '');
    const rows = await sb('bookings?ref=eq.' + encodeURIComponent(ref) + '&select=data');
    const cur = rows && rows[0] && rows[0].data;
    if (!cur) throw new ApiError(tr('الحجز غير موجود'), 404);
    const st = cur.status;
    const patch = async (extraCols = {}) => {
      await sb('bookings?ref=eq.' + encodeURIComponent(ref), { method: 'PATCH', body: { status: cur.status, data: cur, ...extraCols } });
    };
    if (body.action === 'confirm') {
      if (st !== 'pending') throw new ApiError(tr('لا يمكن تأكيد هذا الحجز'), 409);
      cur.status = 'confirmed'; cur.confirmedAt = Date.now(); await patch();
    } else if (body.action === 'reject') {
      if (st !== 'pending' && st !== 'confirmed') throw new ApiError(tr('لا يمكن رفض هذا الحجز'), 409);
      cur.status = 'rejected'; cur.rejectedAt = Date.now(); await patch();
    } else if (body.action === 'arrive') {
      if (st !== 'confirmed') throw new ApiError(tr('يجب تأكيد الحجز أولًا'), 409);
      cur.status = 'arrived'; cur.arrivedAt = Date.now(); await patch();
    } else if (body.action === 'complete') {
      if (st !== 'arrived') throw new ApiError(tr('المريض لم يسجَّل وصوله بعد'), 409);
      cur.status = 'completed'; cur.completedAt = Date.now(); await patch();
    } else if (body.action === 'noshow') {
      if (st !== 'confirmed') throw new ApiError(tr('لا يمكن تسجيل عدم الحضور لهذا الحجز'), 409);
      cur.status = 'noshow'; cur.noshowAt = Date.now(); await patch();
    } else if (body.action === 'reschedule') {
      if (st !== 'pending' && st !== 'confirmed') throw new ApiError(tr('لا يمكن إعادة جدولة هذا الحجز'), 409);
      const doctor = body.doctor || cur.doctor;
      const bad = checkSlot(doctor, body.date, body.time);
      if (bad) throw new ApiError(bad, 400);
      if (await isClosedDay(doctor, body.date)) throw new ApiError(tr('الطبيب متوقف في هذا اليوم'), 400, 'doctor-closed');
      if (doctor === cur.doctor && body.date === cur.date && body.time === cur.time) throw new ApiError(tr('اختر موعدًا مختلفًا'), 400);
      cur.doctor = doctor; cur.date = body.date; cur.time = body.time; cur.rescheduledAt = Date.now();
      try { await patch({ doctor, date: body.date, time: body.time }); }
      catch (e) { if (e.pgCode === '23505') throw new ApiError(tr('هذه الحصة محجوزة بالفعل'), 409, 'taken'); throw e; }
    } else {
      throw new ApiError(tr('إجراء غير معروف'), 400);
    }
    return { booking: cur };
  }

  throw new ApiError(tr('مسار غير معروف'), 404);
}

// ---------- رمز QR لتسجيل الحضور ----------
// بصمة التحقق من الحجز: أول 10 أحرف سداسية من SHA-256(ref|phone|daqqa)
export async function bookingCheck(ref, phone) {
  return (await sha256(String(ref) + '|' + String(phone) + '|daqqa')).slice(0, 10);
}
export const qrPayload = (ref, check) => 'DAQqa1|' + ref + '|' + check;
// رسم الرمز كـ SVG عبر مكتبة qrcode.js المحلية (window.qrcode) — يعيد '' عند غياب المكتبة
export function qrSvg(payload, cellSize = 4) {
  try {
    if (typeof window === 'undefined' || typeof window.qrcode !== 'function') return '';
    const qr = window.qrcode(0, 'M');
    qr.addData(payload);
    qr.make();
    return qr.createSvgTag({ cellSize, margin: cellSize * 2, scalable: true });
  } catch (e) { return ''; }
}

// ---------- واتساب: روابط wa.me بلمسة إنسان فقط (لا إرسال آلي أبدًا) ----------
// تطبيع رقم جزائري إلى الصيغة الدولية بلا «+»: 0XXXXXXXXX ← 213XXXXXXXXX
export function waLink(phone, text) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('00213')) d = d.slice(2);
  if (d.startsWith('213')) { /* جاهز */ }
  else if (d.startsWith('0')) d = '213' + d.slice(1);
  else if (d) d = '213' + d;
  if (!d) return '';
  return 'https://wa.me/' + d + (text ? '?text=' + encodeURIComponent(text) : '');
}
export function openWa(phone, text) {
  const url = waLink(phone, text);
  if (url) window.open(url, '_blank', 'noopener');
}
// ---------- إعدادات العيادة من قاعدة البيانات (صف واحد id=1 في clinic_settings) ----------
const SETTINGS_CACHE_KEY = 'daqqa_settings_cache';
// تُحمَّل عند إقلاع التطبيق؛ عند تعذّر الاتصال تُستعمل آخر نسخة مخزّنة محليًا ثم الافتراضات. لا ترمي أبدًا.
export async function loadClinicSettings() {
  try {
    const rows = await sb('clinic_settings?id=eq.1&select=*');
    const row = rows && rows[0];
    if (!row) throw new Error('no settings row');
    applySettings(row);
    try { localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(CLINIC_SETTINGS)); } catch (e) {}
  } catch (e) {
    try {
      const cached = JSON.parse(localStorage.getItem(SETTINGS_CACHE_KEY));
      if (cached) applySettings(cached);
    } catch (e2) { /* تبقى الافتراضات */ }
  }
  return CLINIC_SETTINGS;
}
// رقم واتساب العيادة من إعدادات قاعدة البيانات (يُدخله مدير المصحة؛ فارغ = لا زر واتساب للمرضى)
export function clinicWaNumber() {
  return String(CLINIC_SETTINGS.whatsapp || '').replace(/\D/g, '');
}
// رسم خدمة التوصيل الافتراضي (دج) من الإعدادات
export function settingsFee() {
  return CLINIC_SETTINGS.delivery_fee || 0;
}
// أوقات عمل العيادة من الإعدادات
export function clinicHours() {
  return { open: CLINIC_SETTINGS.open_time, close: CLINIC_SETTINGS.close_time };
}

// ---------- أيام توقف الأطباء (إغلاقات استثنائية) ----------
// النسخة العمومية: الطبيب والتاريخ فقط — سبب التوقف داخلي ولا يصل إلى الزوار أبدًا
export async function fetchClosures({ doctorId, date } = {}) {
  let path = 'closures?select=doctor_id,date&order=date.asc';
  if (doctorId) path += '&doctor_id=eq.' + encodeURIComponent(doctorId);
  if (date) path += '&date=eq.' + encodeURIComponent(date);
  const rows = await sb(path);
  return rows || [];
}
// نسخة الطاقم: تتضمن سبب التوقف (للاستقبال والمدير فقط)
export async function fetchClosuresStaff({ doctorId, date } = {}) {
  let path = 'closures?select=id,doctor_id,date,reason,created_at&order=date.asc';
  if (doctorId) path += '&doctor_id=eq.' + encodeURIComponent(doctorId);
  if (date) path += '&date=eq.' + encodeURIComponent(date);
  const rows = await sb(path);
  return rows || [];
}

export const tokenKey = (role) => 'echifa_token_' + role;
export const getToken = (role) => sessionStorage.getItem(tokenKey(role));
export const setToken = (role, t) => (t ? sessionStorage.setItem(tokenKey(role), t) : sessionStorage.removeItem(tokenKey(role)));

export function toast(msg, type = 'info') {
  const wrap = document.getElementById('toasts');
  const el = document.createElement('div');
  const colors = { info: 'bg-slate-800', ok: 'bg-teal-700', err: 'bg-rose-600' };
  el.className = `${colors[type] || colors.info} text-white text-sm font-semibold rounded-xl px-4 py-3 flex items-center gap-2 transition-all duration-300 opacity-0 translate-y-2`;
  const icon = type === 'ok' ? 'check-circle-2' : type === 'err' ? 'alert-circle' : 'info';
  el.innerHTML = `<i data-lucide="${icon}" class="w-4 h-4 shrink-0"></i><span>${esc(msg)}</span>`;
  wrap.appendChild(el);
  refreshIcons();
  requestAnimationFrame(() => el.classList.remove('opacity-0', 'translate-y-2'));
  setTimeout(() => { el.classList.add('opacity-0'); setTimeout(() => el.remove(), 300); }, 3800);
}
