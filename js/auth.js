// طبقة المستخدمين — واجهة أمامية (تصميم) فقط.
// الحسابات تُحفظ محليًا في متصفح الزائر ريثما يُربط الباك إند الخارجي الحقيقي لاحقًا.
// كلمات السر لا تُحفظ صريحة أبدًا: ملح + بصمة SHA-256.

const USERS_KEY = 'echifa_users';
const SESSION_KEY = 'echifa_session';

export const ROLES = {
  patient: { label: 'مريض', icon: 'user', home: '#/account' },
  reception: { label: 'الاستقبال', icon: 'concierge-bell', home: '#/reception' },
  doctor: { label: 'طبيب', icon: 'stethoscope', home: '#/doctor' },
  admin: { label: 'مدير العيادة', icon: 'shield-check', home: '#/admin' },
};

const load = () => { try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; } catch (e) { return []; } };
const save = (u) => localStorage.setItem(USERS_KEY, JSON.stringify(u));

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

export const allUsers = () => load();
export const findUser = (phone) => load().find((u) => u.phone === normPhone(phone)) || null;

export async function registerUser({ name, phone, password, role }) {
  phone = normPhone(phone);
  if (findUser(phone)) throw new Error('يوجد حساب بهذا الرقم، سجّل الدخول');
  const salt = crypto.randomUUID();
  const user = { name: name.trim(), phone, role, salt, hash: await sha(salt + password), createdAt: Date.now() };
  const users = load(); users.push(user); save(users);
  return user;
}

export async function loginUser(phone, password) {
  const user = findUser(phone);
  if (!user) throw new Error('لا يوجد حساب بهذا الرقم');
  if ((await sha(user.salt + password)) !== user.hash) throw new Error('كلمة السر غير صحيحة');
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ phone: user.phone, role: user.role, at: Date.now() }));
  return user;
}

export function currentUser() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    if (!s) return null;
    return findUser(s.phone);
  } catch (e) { return null; }
}

export function logoutUser() { sessionStorage.removeItem(SESSION_KEY); }

export function deleteUser(phone) { save(load().filter((u) => u.phone !== normPhone(phone))); }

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
