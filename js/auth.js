// طبقة المستخدمين — مربوطة بقاعدة بيانات Supabase الحقيقية (جدول app_users).
// الجلسة والملف الشخصي يُخزَّنان محليًا بعد الدخول لتبقى القراءة فورية.
// كلمات السر لا تُحفظ صريحة أبدًا: ملح + بصمة SHA-256.

import { sb, getToken, setToken } from './util.js';
import { tr } from './i18n.js';

const SESSION_KEY = 'echifa_session';
const ME_KEY = 'echifa_me';

export const ROLES = {
  patient: { label: 'مريض', icon: 'user', home: '#/account' },
  reception: { label: 'الاستقبال', icon: 'concierge-bell', home: '#/reception' },
  doctor: { label: 'طبيب', icon: 'stethoscope', home: '#/doctor' },
  courier: { label: 'عامل التوصيل', icon: 'bike', home: '#/courier' },
  admin: { label: 'مدير المصحة', icon: 'shield-check', home: '#/admin' },
  platform: { label: 'مدير المنصة', icon: 'crown', home: '#/owner' },
};

export function normPhone(p) {
  let d = String(p || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+213')) d = '0' + d.slice(4);
  else if (d.startsWith('00213')) d = '0' + d.slice(5);
  return d;
}
export const validPhone = (d) => /^0[567]\d{8}$/.test(d) || /^0\d{8}$/.test(d);

async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

const pub = (u) => ({ name: u.name, phone: u.phone, role: u.role, doctorId: u.doctor_id || null, createdAt: u.created_at });

export async function fetchUsers() {
  const rows = await sb('app_users?select=name,phone,role,doctor_id,created_at&order=created_at.asc');
  return rows.map(pub);
}

export async function findUser(phone) {
  const rows = await sb('app_users?phone=eq.' + encodeURIComponent(normPhone(phone)) + '&select=name,phone,role,doctor_id,salt,hash,created_at');
  return (rows && rows[0]) || null;
}

async function createUser({ name, phone, password, role, doctorId }) {
  phone = normPhone(phone);
  if (await findUser(phone)) throw new Error(tr('يوجد حساب بهذا الرقم، سجّل الدخول'));
  const salt = crypto.randomUUID();
  const row = { name: name.trim(), phone, role, doctor_id: role === 'doctor' ? (doctorId || null) : null, salt, hash: await sha(salt + password), created_at: Date.now() };
  await sb('app_users', { method: 'POST', body: row });
  return pub(row);
}

// التسجيل العام من الموقع: للمرضى فقط — الدور مفروض هنا ولا يأتي من النموذج أبدًا.
// (لا تُنشئ هذه الدالة أي جلسة؛ الدخول يتم عبر loginUser منفصلًا.)
export async function registerUser({ name, phone, password }) {
  return createUser({ name, phone, password, role: 'patient', doctorId: null });
}

// إنشاء حسابات الطاقم والمديرين (مدير مصحة / استقبال / طبيب) — تُستدعى فقط من لوحة مالك المنصة.
// لا تلمس جلسة المنشئ إطلاقًا: تُدخل الصف فقط ولا تسجّل دخول أحد.
export async function createStaffAccount({ name, phone, password, role, doctorId }) {
  if (!['admin', 'reception', 'doctor', 'courier'].includes(role)) throw new Error(tr('هذا النوع من الحسابات لا يُنشأ من هنا'));
  const created = await createUser({ name, phone, password, role, doctorId });
  logAudit('create_account', 'user', created.phone, 'role=' + role + (doctorId ? ' doctor=' + doctorId : ''));
  return created;
}

export async function loginUser(phone, password, expectRole) {
  const user = await findUser(phone);
  if (!user) throw new Error(tr('لا يوجد حساب بهذا الرقم'));
  if ((await sha(user.salt + password)) !== user.hash) throw new Error(tr('كلمة السر غير صحيحة'));
  if (expectRole && user.role !== expectRole && user.role !== 'platform') {
    const names = { patient: 'مريض', reception: 'طاقم الاستقبال', doctor: 'طبيب', courier: 'عامل توصيل', admin: 'مدير المصحة', platform: 'مدير المنصة' };
    throw new Error(tr('هذا الحساب مسجَّل كـ«{role}» — اختر نوع حسابك الصحيح', { role: tr(names[user.role] || user.role) }));
  }
  const me = pub(user);
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ phone: me.phone, role: me.role, at: Date.now() }));
  localStorage.setItem(ME_KEY, JSON.stringify(me));
  // دخول المريض يمسح أي رموز عمل قديمة للطاقم حتى لا تختلط جلسة مريض برموز طاقم سابقة
  if (me.role === 'patient') { setToken('reception', null); setToken('doctor', null); }
  // الطاقم (الاستقبال/الطبيب) يحصل على جلسة عمل لواجهته الخاصة
  if (me.role === 'reception' || me.role === 'doctor') {
    try {
      const token = crypto.randomUUID() + crypto.randomUUID();
      await sb('sessions', { method: 'POST', body: { token, role: me.role, exp: Date.now() + 12 * 60 * 60 * 1000 } });
      setToken(me.role, token);
    } catch (e) { /* تُنشأ عند فتح الواجهة إن لزم */ }
  }
  return me;
}

// ---------- سجل العمليات (تدقيق) ----------
// كتابة فقط من الواجهة (لا تعديل ولا حذف لأي إدخال) — ولا تُعطّل أبدًا عمل المستدعي.
export function logAudit(action, entity, entityId, details) {
  try {
    const u = currentUser();
    sb('audit_log', {
      method: 'POST',
      body: {
        ts: Date.now(),
        actor_phone: u ? u.phone : null,
        actor_role: u ? u.role : null,
        action: String(action || ''),
        entity: String(entity || ''),
        entity_id: entityId != null ? String(entityId) : null,
        details: details != null ? String(details) : null,
      },
    }).catch(() => {});
  } catch (e) { /* السجل لا يُعطّل العمل أبدًا */ }
}

export function currentUser() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    if (!s) return null;
    const me = JSON.parse(localStorage.getItem(ME_KEY));
    return me && me.phone === s.phone ? me : null;
  } catch (e) { return null; }
}

export function logoutUser() {
  // إبطال جلسات العمل على الخادم أولًا (حذف صفوف sessions الخاصة بالرموز المخزّنة) — دون انتظار ودون تعطيل الخروج
  try {
    for (const role of ['reception', 'doctor']) {
      const t = getToken(role);
      if (t) sb('sessions?token=eq.' + encodeURIComponent(t), { method: 'DELETE' }).catch(() => {});
    }
  } catch (e) { /* الخروج لا يتعطّل أبدًا */ }
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(ME_KEY);
  setToken('reception', null);
  setToken('doctor', null);
}

export async function deleteUser(phone) {
  await sb('app_users?phone=eq.' + encodeURIComponent(normPhone(phone)), { method: 'DELETE' });
}

// مراجع حجوزات المريض (تُربط بحسابه عند الحجز وهو مسجّل)
const refsKey = (phone) => 'echifa_myrefs_' + phone;
export const myRefs = (phone) => { try { return JSON.parse(localStorage.getItem(refsKey(phone))) || []; } catch (e) { return []; } };
export function addMyRef(phone, ref) {
  const refs = myRefs(phone);
  if (!refs.includes(ref)) { refs.unshift(ref); localStorage.setItem(refsKey(phone), JSON.stringify(refs)); }
}
export function removeMyRef(phone, ref) {
  localStorage.setItem(refsKey(phone), JSON.stringify(myRefs(phone).filter((r) => r !== ref)));
}
