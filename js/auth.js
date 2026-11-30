// طبقة المستخدمين — مربوطة بقاعدة بيانات Supabase الحقيقية (جدول app_users).
// الجلسة والملف الشخصي يُخزَّنان محليًا بعد الدخول لتبقى القراءة فورية.
// كلمات السر لا تُحفظ صريحة أبدًا: ملح + بصمة SHA-256.

import { sb, setToken } from './util.js';

const SESSION_KEY = 'echifa_session';
const ME_KEY = 'echifa_me';

export const ROLES = {
  patient: { label: 'مريض', icon: 'user', home: '#/account' },
  reception: { label: 'الاستقبال', icon: 'concierge-bell', home: '#/reception' },
  doctor: { label: 'طبيب', icon: 'stethoscope', home: '#/doctor' },
  admin: { label: 'مدير العيادة', icon: 'shield-check', home: '#/admin' },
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

export async function registerUser({ name, phone, password, role, doctorId }) {
  phone = normPhone(phone);
  if (role === 'platform') throw new Error('هذا النوع من الحسابات لا يُنشأ من هنا');
  if (await findUser(phone)) throw new Error('يوجد حساب بهذا الرقم، سجّل الدخول');
  const salt = crypto.randomUUID();
  const row = { name: name.trim(), phone, role, doctor_id: role === 'doctor' ? (doctorId || null) : null, salt, hash: await sha(salt + password), created_at: Date.now() };
  await sb('app_users', { method: 'POST', body: row });
  return pub(row);
}

export async function loginUser(phone, password, expectRole) {
  const user = await findUser(phone);
  if (!user) throw new Error('لا يوجد حساب بهذا الرقم');
  if ((await sha(user.salt + password)) !== user.hash) throw new Error('كلمة السر غير صحيحة');
  if (expectRole && user.role !== expectRole && user.role !== 'platform') {
    const names = { patient: 'مريض', reception: 'طاقم الاستقبال', doctor: 'طبيب', admin: 'مدير العيادة', platform: 'مدير المنصة' };
    throw new Error(`هذا الحساب مسجَّل كـ«${names[user.role] || user.role}» — اختر نوع حسابك الصحيح`);
  }
  const me = pub(user);
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ phone: me.phone, role: me.role, at: Date.now() }));
  localStorage.setItem(ME_KEY, JSON.stringify(me));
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

export function currentUser() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    if (!s) return null;
    const me = JSON.parse(localStorage.getItem(ME_KEY));
    return me && me.phone === s.phone ? me : null;
  } catch (e) { return null; }
}

export function logoutUser() {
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
