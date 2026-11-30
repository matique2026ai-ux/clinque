import { createIcons, icons } from 'https://cdn.jsdelivr.net/npm/lucide@latest/+esm';

export const refreshIcons = () => createIcons({ icons });

export const DOCTORS = [
  { id: 'd1', name: 'د. أمينة بوزيد', spec: 'الطب العام', icon: 'stethoscope' },
  { id: 'd2', name: 'د. كريم بن عيسى', spec: 'طب الأطفال', icon: 'baby' },
  { id: 'd3', name: 'د. ليلى مرابط', spec: 'أمراض النساء والتوليد', icon: 'heart-handshake' },
  { id: 'd4', name: 'د. يوسف حداد', spec: 'أمراض القلب والشرايين', icon: 'heart-pulse' },
  { id: 'd5', name: 'د. سمير بلعيد', spec: 'الطب الباطني والسكري', icon: 'activity' },
  { id: 'd6', name: 'د. نور الهدى قاسمي', spec: 'الأمراض الجلدية', icon: 'scan-face' },
];
export const doctorById = (id) => DOCTORS.find((d) => d.id === id) || DOCTORS[0];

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

export async function api(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  let res;
  try {
    res = await fetch('/__workers/api' + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch (e) {
    throw new ApiError('تعذّر الاتصال بالخادم، تحقق من الإنترنت', 0);
  }
  let data = {};
  try { data = await res.json(); } catch (e) {}
  if (!res.ok) throw new ApiError(data.error || 'حدث خطأ غير متوقع', res.status, data.code);
  return data;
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
