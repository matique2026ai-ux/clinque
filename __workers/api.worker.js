// عيادة الشفاء — سطيف : واجهة الحجز (Puter dynamic worker)
// الحجوزات محفوظة في مخزن Puter الخاص بالموقع، وكل حصة (طبيب + يوم + ساعة) تُقفل بعدّاد ذرّي لمنع الحجز المزدوج.

const DOCTOR_IDS = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'];
const TYPES = ['عام', 'متابعة'];
const ROLES = ['reception', 'doctor'];
const SESSION_MS = 12 * 60 * 60 * 1000;

const pad = (n) => String(n).padStart(2, '0');
const TIMES = [];
for (let m = 8 * 60; m <= 16 * 60 + 45; m += 15) TIMES.push(pad(Math.floor(m / 60)) + ':' + pad(m % 60));

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

const kv = () => (typeof me !== 'undefined' ? me : globalThis.me).puter.kv;

const val = (v) => {
  if (typeof v === 'string') {
    try { return JSON.parse(v); } catch (e) { return v; }
  }
  return v;
};

// توقيت الجزائر ثابت (UTC+1 بدون توقيت صيفي)
function algiersNow() {
  const d = new Date(Date.now() + 3600000);
  return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) };
}
function dayOfWeek(date) { return new Date(date + 'T12:00:00Z').getUTCDay(); }
function isRealDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(date + 'T12:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === date;
}
function addDays(date, n) {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function checkSlot(doctor, date, time) {
  if (!DOCTOR_IDS.includes(doctor)) return 'الطبيب غير صالح';
  if (!isRealDate(date)) return 'التاريخ غير صالح';
  if (!TIMES.includes(time)) return 'الوقت غير صالح';
  const now = algiersNow();
  if (date < now.date) return 'لا يمكن الحجز في تاريخ سابق';
  if (date > addDays(now.date, 60)) return 'الحجز متاح خلال 60 يومًا القادمة فقط';
  if (dayOfWeek(date) === 5) return 'العيادة مغلقة يوم الجمعة';
  if (date === now.date && time <= now.time) return 'هذا الوقت قد مضى';
  return null;
}

function normPhone(p) {
  let d = String(p || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+213')) d = '0' + d.slice(4);
  else if (d.startsWith('00213')) d = '0' + d.slice(5);
  return d;
}
const validPhone = (d) => /^0[567]\d{8}$/.test(d) || /^0\d{8}$/.test(d);

const lockKey = (doctor, date, time) => `lock:${doctor}:${date}:${time}`;

async function allBookings() {
  let items = (await kv().list('booking:*', true)) || [];
  if (!Array.isArray(items)) items = items.items || [];
  const out = [];
  for (const it of items) {
    let v;
    if (typeof it === 'string') v = val(await kv().get(it));
    else v = val(it.value !== undefined ? it.value : it);
    if (v && v.ref) out.push(v);
  }
  return out;
}

const isLive = (b) => b.status !== 'rejected';

async function acquire(doctor, date, time) {
  const key = lockKey(doctor, date, time);
  let n;
  try {
    n = await kv().incr(key, 1);
  } catch (e) {
    const cur = await kv().get(key);
    if (cur) n = 2;
    else { await kv().set(key, 1); n = 1; }
  }
  // أول من يرفع العدّاد إلى 1 يفوز بالحصة، وغيره يُرفض
  return n === 1;
}
async function release(doctor, date, time) {
  try { await kv().del(lockKey(doctor, date, time)); } catch (e) {}
}

function newRef() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const a = new Uint8Array(6);
  crypto.getRandomValues(a);
  return 'CE-' + Array.from(a, (x) => alphabet[x % alphabet.length]).join('');
}

async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function authed(request, roles) {
  const h = request.headers.get('Authorization') || '';
  const t = h.replace(/^Bearer\s+/i, '').trim();
  if (!t) return null;
  const s = val(await kv().get('session:' + t));
  if (!s || typeof s !== 'object' || s.exp < Date.now() || !roles.includes(s.role)) return null;
  return s;
}

async function body(request) {
  try { return (await request.json()) || {}; } catch (e) { return {}; }
}

// ---------- الحصص المحجوزة (عامة، بدون بيانات شخصية) ----------
router.get('/slots', async ({ request }) => {
  const u = new URL(request.url);
  const doctor = u.searchParams.get('doctor');
  const date = u.searchParams.get('date');
  if (!DOCTOR_IDS.includes(doctor) || !isRealDate(date)) return json({ error: 'بيانات غير صالحة' }, 400);
  const taken = (await allBookings())
    .filter((b) => isLive(b) && b.doctor === doctor && b.date === date)
    .map((b) => b.time);
  return json({ taken });
});

// ---------- حجز موعد ----------
router.post('/book', async ({ request }) => {
  const b = await body(request);
  const name = String(b.name || '').trim().replace(/\s+/g, ' ');
  const phone = normPhone(b.phone);
  if (name.length < 3 || name.length > 60) return json({ error: 'الرجاء إدخال الاسم الكامل (3 أحرف على الأقل)' }, 400);
  if (!validPhone(phone)) return json({ error: 'رقم الهاتف غير صالح' }, 400);
  if (!TYPES.includes(b.type)) return json({ error: 'نوع الموعد غير صالح' }, 400);
  const bad = checkSlot(b.doctor, b.date, b.time);
  if (bad) return json({ error: bad }, 400);

  if (!(await acquire(b.doctor, b.date, b.time))) {
    return json({ error: 'عذرًا، هذه الحصة محجوزة بالفعل. اختر وقتًا آخر.', code: 'taken' }, 409);
  }
  const booking = {
    ref: newRef(), name, phone, type: b.type,
    doctor: b.doctor, date: b.date, time: b.time,
    status: 'pending', createdAt: Date.now(),
  };
  try {
    await kv().set('booking:' + booking.ref, booking);
  } catch (e) {
    await release(b.doctor, b.date, b.time);
    return json({ error: 'تعذّر حفظ الحجز، حاول مرة أخرى' }, 500);
  }
  return json({ booking });
});

// ---------- تتبّع حجز ----------
router.get('/lookup', async ({ request }) => {
  const u = new URL(request.url);
  const ref = String(u.searchParams.get('ref') || '').trim().toUpperCase();
  const phone = normPhone(u.searchParams.get('phone'));
  if (!/^CE-[A-Z0-9]{6}$/.test(ref)) return json({ error: 'رقم المرجع غير صالح' }, 400);
  const b = val(await kv().get('booking:' + ref));
  if (!b || !b.ref || b.phone !== phone) return json({ error: 'لم نجد حجزًا بهذه البيانات' }, 404);
  let position = null;
  if (b.status === 'arrived') {
    const all = await allBookings();
    position = 1 + all.filter((x) => x.status === 'arrived' && x.date === b.date && x.arrivedAt < b.arrivedAt).length;
  }
  return json({ booking: b, position });
});

// ---------- دخول الموظفين ----------
router.get('/staff/status', async () => {
  const out = {};
  for (const r of ROLES) out[r] = !!(await kv().get('pin:' + r));
  return json(out);
});

router.post('/staff/setup', async ({ request }) => {
  const b = await body(request);
  if (!ROLES.includes(b.role)) return json({ error: 'دور غير صالح' }, 400);
  if (!/^\d{4,8}$/.test(String(b.pin || ''))) return json({ error: 'الرمز يجب أن يكون من 4 إلى 8 أرقام' }, 400);
  if (await kv().get('pin:' + b.role)) return json({ error: 'تم إنشاء الرمز مسبقًا' }, 409);
  const salt = crypto.randomUUID();
  await kv().set('pin:' + b.role, { salt, hash: await sha(salt + b.pin) });
  const token = crypto.randomUUID() + crypto.randomUUID();
  await kv().set('session:' + token, { role: b.role, exp: Date.now() + SESSION_MS });
  return json({ token });
});

router.post('/staff/login', async ({ request }) => {
  const b = await body(request);
  if (!ROLES.includes(b.role)) return json({ error: 'دور غير صالح' }, 400);
  const rec = val(await kv().get('pin:' + b.role));
  if (!rec) return json({ error: 'لم يتم إنشاء رمز الدخول بعد' }, 404);
  const failKey = 'fail:' + b.role;
  let f = val(await kv().get(failKey)) || { count: 0, since: Date.now() };
  if (Date.now() - f.since > 10 * 60 * 1000) f = { count: 0, since: Date.now() };
  if (f.count >= 8) return json({ error: 'محاولات كثيرة، حاول بعد بضع دقائق' }, 429);
  if ((await sha(rec.salt + String(b.pin || ''))) !== rec.hash) {
    f.count += 1;
    await kv().set(failKey, f);
    return json({ error: 'رمز الدخول غير صحيح' }, 401);
  }
  await kv().set(failKey, { count: 0, since: Date.now() });
  const token = crypto.randomUUID() + crypto.randomUUID();
  await kv().set('session:' + token, { role: b.role, exp: Date.now() + SESSION_MS });
  return json({ token });
});

// ---------- الاستقبال ----------
router.get('/staff/bookings', async ({ request }) => {
  if (!(await authed(request, ['reception']))) return json({ error: 'غير مصرّح' }, 401);
  const date = new URL(request.url).searchParams.get('date');
  if (!isRealDate(date)) return json({ error: 'تاريخ غير صالح' }, 400);
  const list = (await allBookings()).filter((b) => b.date === date).sort((a, b) => a.time.localeCompare(b.time));
  return json({ bookings: list });
});

router.post('/staff/action', async ({ request }) => {
  if (!(await authed(request, ['reception']))) return json({ error: 'غير مصرّح' }, 401);
  const b = await body(request);
  const ref = String(b.ref || '');
  const cur = val(await kv().get('booking:' + ref));
  if (!cur || !cur.ref) return json({ error: 'الحجز غير موجود' }, 404);
  const st = cur.status;

  if (b.action === 'confirm') {
    if (st !== 'pending') return json({ error: 'لا يمكن تأكيد هذا الحجز' }, 409);
    cur.status = 'confirmed'; cur.confirmedAt = Date.now();
  } else if (b.action === 'reject') {
    if (st !== 'pending' && st !== 'confirmed') return json({ error: 'لا يمكن رفض هذا الحجز' }, 409);
    cur.status = 'rejected'; cur.rejectedAt = Date.now();
    await release(cur.doctor, cur.date, cur.time);
  } else if (b.action === 'arrive') {
    if (st !== 'confirmed') return json({ error: 'يجب تأكيد الحجز أولًا' }, 409);
    cur.status = 'arrived'; cur.arrivedAt = Date.now();
  } else if (b.action === 'complete') {
    if (st !== 'arrived') return json({ error: 'المريض لم يسجَّل وصوله بعد' }, 409);
    cur.status = 'completed'; cur.completedAt = Date.now();
  } else if (b.action === 'reschedule') {
    if (st !== 'pending' && st !== 'confirmed') return json({ error: 'لا يمكن إعادة جدولة هذا الحجز' }, 409);
    const doctor = b.doctor || cur.doctor;
    const bad = checkSlot(doctor, b.date, b.time);
    if (bad) return json({ error: bad }, 400);
    if (doctor === cur.doctor && b.date === cur.date && b.time === cur.time) return json({ error: 'اختر موعدًا مختلفًا' }, 400);
    if (!(await acquire(doctor, b.date, b.time))) return json({ error: 'هذه الحصة محجوزة بالفعل', code: 'taken' }, 409);
    const old = { doctor: cur.doctor, date: cur.date, time: cur.time };
    cur.doctor = doctor; cur.date = b.date; cur.time = b.time;
    cur.rescheduledAt = Date.now();
    try { await kv().set('booking:' + cur.ref, cur); }
    catch (e) { await release(doctor, b.date, b.time); return json({ error: 'تعذّر الحفظ' }, 500); }
    await release(old.doctor, old.date, old.time);
    return json({ booking: cur });
  } else {
    return json({ error: 'إجراء غير معروف' }, 400);
  }
  await kv().set('booking:' + cur.ref, cur);
  return json({ booking: cur });
});

// ---------- الطبيب (قراءة فقط، المؤكَّدون فقط) ----------
router.get('/staff/doctor', async ({ request }) => {
  if (!(await authed(request, ['doctor', 'reception']))) return json({ error: 'غير مصرّح' }, 401);
  const u = new URL(request.url);
  const date = u.searchParams.get('date');
  const doctor = u.searchParams.get('doctor');
  if (!isRealDate(date) || !DOCTOR_IDS.includes(doctor)) return json({ error: 'بيانات غير صالحة' }, 400);
  const list = (await allBookings())
    .filter((b) => b.date === date && b.doctor === doctor && ['confirmed', 'arrived', 'completed'].includes(b.status))
    .sort((a, b) => a.time.localeCompare(b.time))
    .map((b) => ({ ref: b.ref, name: b.name, type: b.type, doctor: b.doctor, date: b.date, time: b.time, status: b.status, arrivedAt: b.arrivedAt || null }));
  return json({ bookings: list });
});
