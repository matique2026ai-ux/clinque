import { createIcons, icons } from 'https://cdn.jsdelivr.net/npm/lucide@latest/+esm';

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
export const TIMES = [];
for (let m = 8 * 60; m <= 16 * 60 + 45; m += 15) TIMES.push(pad(Math.floor(m / 60)) + ':' + pad(m % 60));

export const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const MONTHS = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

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
  const d = parseDate(s);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const STATUS = {
  pending: { label: 'قيد الانتظار', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  confirmed: { label: 'مؤكد', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  arrived: { label: 'في الانتظار بالعيادة', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  completed: { label: 'مكتمل', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  rejected: { label: 'مرفوض', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};
export const badge = (st) => {
  const s = STATUS[st] || STATUS.pending;
  return `<span class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${s.cls}">${s.label}</span>`;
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
    throw new ApiError('تعذّر الاتصال بقاعدة البيانات، تحقق من الإنترنت', 0);
  }
  let data = null;
  try { data = await res.json(); } catch (e) {}
  if (!res.ok) {
    const err = new ApiError((data && data.message) || 'حدث خطأ غير متوقع', res.status, data && data.code);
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
  if (!DOCTORS.some((d) => d.id === doctor)) return 'الطبيب غير صالح';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return 'التاريخ غير صالح';
  if (!TIMES.includes(time)) return 'الوقت غير صالح';
  const now = algiersNow();
  if (date < now.date) return 'لا يمكن الحجز في تاريخ سابق';
  if (date > addDays(now.date, 60)) return 'الحجز متاح خلال 60 يومًا القادمة فقط';
  if (dow(date) === 5) return 'العيادة مغلقة يوم الجمعة';
  if (date === now.date && time <= now.time) return 'هذا الوقت قد مضى';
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
  if (!token) throw new ApiError('غير مصرّح', 401);
  const rows = await sb('sessions?token=eq.' + encodeURIComponent(token) + '&select=role,exp');
  const s = rows && rows[0];
  if (!s || s.exp < Date.now() || !roles.includes(s.role)) throw new ApiError('غير مصرّح', 401);
  return s;
}

async function sbNewSession(role) {
  const token = crypto.randomUUID() + crypto.randomUUID();
  await sb('sessions', { method: 'POST', body: { token, role, exp: Date.now() + 12 * 60 * 60 * 1000 } });
  return token;
}

const rowToBooking = (r) => r.data;

// قائمة الأطباء تُقرأ من قاعدة البيانات (تُدار من لوحة المدير)
export async function loadDoctors() {
  try {
    const rows = await sb('doctors?select=id,name,spec,icon,active,sort&order=sort.asc');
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
    const rows = await sb(`bookings?doctor=eq.${q.get('doctor')}&date=eq.${q.get('date')}&status=neq.rejected&select=time`);
    return { taken: rows.map((r) => r.time) };
  }

  if (pathname === '/book' && method === 'POST') {
    const name = String(body.name || '').trim().replace(/\s+/g, ' ');
    const phone = normPhoneSb(body.phone);
    if (name.length < 3 || name.length > 60) throw new ApiError('الرجاء إدخال الاسم الكامل (3 أحرف على الأقل)', 400);
    if (!/^0[567]\d{8}$/.test(phone) && !/^0\d{8}$/.test(phone)) throw new ApiError('رقم الهاتف غير صالح', 400);
    if (!BOOKING_TYPES.includes(body.type)) throw new ApiError('نوع الموعد غير صالح', 400);
    const bad = checkSlot(body.doctor, body.date, body.time);
    if (bad) throw new ApiError(bad, 400);
    const booking = { ref: newRef(), name, phone, type: body.type, doctor: body.doctor, date: body.date, time: body.time, status: 'pending', createdAt: Date.now() };
    try {
      await sb('bookings', { method: 'POST', body: { ref: booking.ref, doctor: booking.doctor, date: booking.date, time: booking.time, phone, status: 'pending', data: booking } });
    } catch (e) {
      if (e.pgCode === '23505') throw new ApiError('عذرًا، هذه الحصة محجوزة بالفعل. اختر وقتًا آخر.', 409, 'taken');
      throw e;
    }
    return { booking };
  }

  if (pathname === '/lookup') {
    const ref = String(q.get('ref') || '').trim().toUpperCase();
    const phone = normPhoneSb(q.get('phone'));
    const rows = await sb('bookings?ref=eq.' + encodeURIComponent(ref) + '&select=data');
    const b = rows && rows[0] && rows[0].data;
    if (!b || b.phone !== phone) throw new ApiError('لم نجد حجزًا بهذه البيانات', 404);
    let position = null;
    if (b.status === 'arrived') {
      const arr = await sb(`bookings?date=eq.${b.date}&status=eq.arrived&select=data`);
      position = 1 + arr.filter((r) => r.data.arrivedAt < b.arrivedAt).length;
    }
    return { booking: b, position };
  }

  if (pathname === '/staff/status') {
    const rows = await sb('staff_pins?select=role');
    const out = { reception: false, doctor: false };
    for (const r of rows) out[r.role] = true;
    return out;
  }

  if (pathname === '/staff/setup' && method === 'POST') {
    if (!['reception', 'doctor'].includes(body.role)) throw new ApiError('دور غير صالح', 400);
    if (!/^\d{4,8}$/.test(String(body.pin || ''))) throw new ApiError('الرمز يجب أن يكون من 4 إلى 8 أرقام', 400);
    const ex = await sb('staff_pins?role=eq.' + body.role + '&select=role');
    if (ex && ex.length) throw new ApiError('تم إنشاء الرمز مسبقًا', 409);
    const salt = crypto.randomUUID();
    await sb('staff_pins', { method: 'POST', body: { role: body.role, salt, hash: await sha256(salt + body.pin) } });
    return { token: await sbNewSession(body.role) };
  }

  if (pathname === '/staff/login' && method === 'POST') {
    if (!['reception', 'doctor'].includes(body.role)) throw new ApiError('دور غير صالح', 400);
    const rows = await sb('staff_pins?role=eq.' + body.role + '&select=salt,hash');
    const rec = rows && rows[0];
    if (!rec) throw new ApiError('لم يتم إنشاء رمز الدخول بعد', 404);
    if ((await sha256(rec.salt + String(body.pin || ''))) !== rec.hash) throw new ApiError('رمز الدخول غير صحيح', 401);
    return { token: await sbNewSession(body.role) };
  }

  if (pathname === '/staff/bookings') {
    await sbAuthed(token, ['reception']);
    const date = q.get('date');
    const rows = await sb(`bookings?date=eq.${date}&select=data&order=time.asc`);
    return { bookings: rows.map(rowToBooking) };
  }

  if (pathname === '/staff/doctor') {
    await sbAuthed(token, ['doctor', 'reception']);
    const rows = await sb(`bookings?date=eq.${q.get('date')}&doctor=eq.${q.get('doctor')}&status=in.(confirmed,arrived,completed)&select=data&order=time.asc`);
    return { bookings: rows.map((r) => { const b = r.data; return { ref: b.ref, name: b.name, type: b.type, doctor: b.doctor, date: b.date, time: b.time, status: b.status, arrivedAt: b.arrivedAt || null }; }) };
  }

  if (pathname === '/staff/action' && method === 'POST') {
    await sbAuthed(token, ['reception']);
    const ref = String(body.ref || '');
    const rows = await sb('bookings?ref=eq.' + encodeURIComponent(ref) + '&select=data');
    const cur = rows && rows[0] && rows[0].data;
    if (!cur) throw new ApiError('الحجز غير موجود', 404);
    const st = cur.status;
    const patch = async (extraCols = {}) => {
      await sb('bookings?ref=eq.' + encodeURIComponent(ref), { method: 'PATCH', body: { status: cur.status, data: cur, ...extraCols } });
    };
    if (body.action === 'confirm') {
      if (st !== 'pending') throw new ApiError('لا يمكن تأكيد هذا الحجز', 409);
      cur.status = 'confirmed'; cur.confirmedAt = Date.now(); await patch();
    } else if (body.action === 'reject') {
      if (st !== 'pending' && st !== 'confirmed') throw new ApiError('لا يمكن رفض هذا الحجز', 409);
      cur.status = 'rejected'; cur.rejectedAt = Date.now(); await patch();
    } else if (body.action === 'arrive') {
      if (st !== 'confirmed') throw new ApiError('يجب تأكيد الحجز أولًا', 409);
      cur.status = 'arrived'; cur.arrivedAt = Date.now(); await patch();
    } else if (body.action === 'complete') {
      if (st !== 'arrived') throw new ApiError('المريض لم يسجَّل وصوله بعد', 409);
      cur.status = 'completed'; cur.completedAt = Date.now(); await patch();
    } else if (body.action === 'reschedule') {
      if (st !== 'pending' && st !== 'confirmed') throw new ApiError('لا يمكن إعادة جدولة هذا الحجز', 409);
      const doctor = body.doctor || cur.doctor;
      const bad = checkSlot(doctor, body.date, body.time);
      if (bad) throw new ApiError(bad, 400);
      if (doctor === cur.doctor && body.date === cur.date && body.time === cur.time) throw new ApiError('اختر موعدًا مختلفًا', 400);
      cur.doctor = doctor; cur.date = body.date; cur.time = body.time; cur.rescheduledAt = Date.now();
      try { await patch({ doctor, date: body.date, time: body.time }); }
      catch (e) { if (e.pgCode === '23505') throw new ApiError('هذه الحصة محجوزة بالفعل', 409, 'taken'); throw e; }
    } else {
      throw new ApiError('إجراء غير معروف', 400);
    }
    return { booking: cur };
  }

  throw new ApiError('مسار غير معروف', 404);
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
