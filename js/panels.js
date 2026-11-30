import { api, sb, DOCTORS, ALL_DOCTORS, loadDoctors, doctorById, algiersNow, fmtDate, esc, badge, refreshIcons, toast } from './util.js';
import { ROLES, registerUser, loginUser, currentUser, logoutUser, fetchUsers, deleteUser, validPhone, normPhone, myRefs, removeMyRef } from './auth.js';

const SETTINGS_KEY = 'echifa_settings';
export const clinicSettings = () => {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; }
};

// ================= الدخول / التسجيل =================
export function mountAuth(el, mode = 'login') {
  const u = currentUser();
  if (u) { location.hash = ROLES[u.role].home; return; }
  el.innerHTML = `
  <div class="max-w-md mx-auto bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 mt-6">
    <div class="w-14 h-14 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-4"><i data-lucide="heart-pulse" class="w-7 h-7"></i></div>
    <h2 class="text-xl font-extrabold text-center">عيادة الشفاء — سطيف</h2>
    <p class="text-sm text-slate-500 text-center mt-1">${mode === 'login' ? 'سجّل دخولك لمتابعة حجوزاتك ولوحتك' : 'أنشئ حسابك في دقيقة واحدة'}</p>
    <div class="grid grid-cols-2 gap-2 bg-slate-100 rounded-xl p-1 mt-6">
      <a href="#/auth" class="text-center font-bold text-sm rounded-lg py-2.5 ${mode === 'login' ? 'bg-white shadow-sm text-brand-800' : 'text-slate-500'}">دخول</a>
      <a href="#/register" class="text-center font-bold text-sm rounded-lg py-2.5 ${mode === 'register' ? 'bg-white shadow-sm text-brand-800' : 'text-slate-500'}">حساب جديد</a>
    </div>
    ${mode === 'login' ? `
    <form id="auth-f" class="space-y-3 mt-6">
      <label class="block"><span class="block text-sm font-bold mb-1.5">رقم الهاتف</span><input id="a-phone" class="field" dir="ltr" style="text-align:right" inputmode="tel" autocomplete="tel" placeholder="05 50 12 34 56"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">كلمة السر</span><input id="a-pass" type="password" class="field" autocomplete="current-password" placeholder="••••••••"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">نوع الحساب</span>
        <select id="a-login-role" class="field">${Object.entries(ROLES).filter(([k]) => k !== 'platform').map(([k, r]) => `<option value="${k}">${r.label}</option>`).join('')}</select></label>
      <div id="a-err" class="text-sm font-semibold text-rose-700 hidden"></div>
      <button class="w-full bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl py-3 transition-colors">دخول</button>
      <p class="text-xs text-slate-500 text-center leading-relaxed">طاقم العيادة (الاستقبال والأطباء) يدخل أيضًا من هنا وينتقل إلى لوحته مباشرة.</p>
    </form>` : `
    <form id="auth-f" class="space-y-3 mt-6">
      <label class="block"><span class="block text-sm font-bold mb-1.5">الاسم الكامل</span><input id="a-name" class="field" maxlength="60" autocomplete="name" placeholder="مثال: محمد بن علي"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">رقم الهاتف</span><input id="a-phone" class="field" dir="ltr" style="text-align:right" inputmode="tel" autocomplete="tel" placeholder="05 50 12 34 56"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">كلمة السر</span><input id="a-pass" type="password" class="field" autocomplete="new-password" placeholder="6 أحرف على الأقل"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">نوع الحساب</span>
        <select id="a-role" class="field">${Object.entries(ROLES).filter(([k]) => k !== 'platform').map(([k, r]) => `<option value="${k}">${r.label}</option>`).join('')}</select></label>
      <label id="a-doc-wrap" class="block hidden"><span class="block text-sm font-bold mb-1.5">أنت أي طبيب؟</span>
        <select id="a-doctor" class="field">${ALL_DOCTORS.map((d) => `<option value="${d.id}">${esc(d.name)} — ${esc(d.spec)}</option>`).join('')}</select></label>
      <div id="a-err" class="text-sm font-semibold text-rose-700 hidden"></div>
      <button class="w-full bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl py-3 transition-colors">إنشاء الحساب والدخول</button>
      <p class="text-xs text-slate-500 text-center leading-relaxed">اختر نوع حسابك الصحيح — كل نوع يفتح واجهته الخاصة به.<br>بإنشاء الحساب أنت توافق على <a href="#/terms" class="font-bold text-brand-700 hover:underline">شروط الاستخدام</a> و<a href="#/privacy" class="font-bold text-brand-700 hover:underline">سياسة الخصوصية</a>.</p>
    </form>`}
  </div>`;
  refreshIcons();
  const err = el.querySelector('#a-err');
  const fail = (m) => { err.textContent = m; err.classList.remove('hidden'); };
  const roleSel = el.querySelector('#a-role');
  if (roleSel) {
    const wrap = el.querySelector('#a-doc-wrap');
    const syncDoc = () => wrap.classList.toggle('hidden', roleSel.value !== 'doctor');
    roleSel.addEventListener('change', syncDoc);
    syncDoc();
  }
  el.querySelector('#auth-f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const phone = normPhone(el.querySelector('#a-phone').value);
    const pass = el.querySelector('#a-pass').value;
    if (!validPhone(phone)) return fail('رقم الهاتف غير صالح');
    try {
      if (mode === 'login') {
        const user = await loginUser(phone, pass, el.querySelector('#a-login-role').value);
        toast('مرحبًا ' + user.name, 'ok');
        location.hash = ROLES[user.role].home;
      } else {
        const name = el.querySelector('#a-name').value.trim();
        const role = el.querySelector('#a-role').value;
        const doctorId = role === 'doctor' ? el.querySelector('#a-doctor').value : null;
        if (name.length < 3) return fail('أدخل الاسم الكامل');
        if (pass.length < 6) return fail('كلمة السر: 6 أحرف على الأقل');
        await registerUser({ name, phone, password: pass, role, doctorId });
        await loginUser(phone, pass);
        toast('تم إنشاء حسابك، مرحبًا بك', 'ok');
        location.hash = ROLES[role].home;
      }
    } catch (ex) { fail(ex.message); }
  });
}

// ================= لوحة المريض =================
export function mountAccount(el) {
  const u = currentUser();
  if (!u || u.role !== 'patient') { location.hash = '#/auth'; return; }
  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div><h1 class="text-2xl font-extrabold flex items-center gap-2"><i data-lucide="user" class="w-6 h-6 text-brand-700"></i> حسابي</h1>
      <p class="text-sm text-slate-500 mt-0.5">${esc(u.name)} — <span dir="ltr">${esc(u.phone)}</span></p></div>
      <button id="acc-logout" class="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-rose-600 border border-slate-200 rounded-lg px-3 py-2 bg-white"><i data-lucide="log-out" class="w-4 h-4"></i> خروج</button>
    </div>
    <div class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between"><h2 class="font-extrabold">حجوزاتي</h2>
      <a href="#/" data-scroll="booking" class="text-sm font-bold text-brand-700 hover:underline">حجز جديد</a></div>
      <div id="acc-list" class="p-5"><p class="text-sm text-slate-500">جارٍ التحميل…</p></div>
    </div>
    <p class="text-xs text-slate-500 mt-4 leading-relaxed">تظهر هنا الحجوزات التي تمّت من هذا الجهاز وأنت مسجّل. لإلغاء موعد نهائيًا اتصل بالعيادة أو مرّ على الاستقبال.</p>`;
  refreshIcons();
  el.querySelector('#acc-logout').onclick = () => { logoutUser(); toast('تم تسجيل الخروج', 'ok'); location.hash = '#/'; };
  loadMyBookings(el, u);
}

async function loadMyBookings(el, u) {
  const box = el.querySelector('#acc-list');
  if (!box) return;
  const refs = myRefs(u.phone);
  if (!refs.length) {
    box.innerHTML = `<div class="text-center text-slate-500 text-sm py-8"><i data-lucide="calendar-x" class="w-8 h-8 mx-auto mb-2 text-slate-300"></i>لا توجد حجوزات مرتبطة بحسابك بعد.<br><a href="#/" data-scroll="booking" class="text-brand-700 font-bold hover:underline">احجز موعدك الأول</a></div>`;
    refreshIcons(); return;
  }
  const rows = [];
  for (const ref of refs) {
    try {
      const r = await api(`/lookup?ref=${encodeURIComponent(ref)}&phone=${encodeURIComponent(u.phone)}`);
      const b = r.booking; const d = DOCTORS.find((x) => x.id === b.doctor) || DOCTORS[0];
      rows.push(`<li class="py-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <div class="w-16 shrink-0 text-lg font-extrabold text-brand-800" dir="ltr">${b.time}</div>
        <div class="flex-1 min-w-0"><div class="flex items-center gap-2 flex-wrap"><span class="font-bold">${d.name}</span>${badge(b.status)}</div>
        <div class="text-xs text-slate-500 mt-1">${fmtDate(b.date)} — ${d.spec} — ${b.type} — <span dir="ltr" class="font-semibold">${b.ref}</span></div></div>
        <button data-hide="${b.ref}" class="text-xs font-bold text-slate-500 hover:text-rose-600 border border-slate-200 rounded-lg px-3 py-2">إخفاء من قائمتي</button></li>`);
    } catch (e) { /* حجز لم يعد متاحًا بالتتبع */ }
  }
  box.innerHTML = rows.length ? `<ul class="divide-y divide-slate-100">${rows.join('')}</ul>`
    : `<div class="text-center text-slate-500 text-sm py-8">تعذّر عرض الحجوزات حاليًا، حاول لاحقًا.</div>`;
  box.querySelectorAll('[data-hide]').forEach((b) => (b.onclick = () => { removeMyRef(u.phone, b.dataset.hide); loadMyBookings(el, u); }));
  refreshIcons();
}

// ================= لوحة المدير =================
export function mountAdmin(el) {
  const u = currentUser();
  if (!u || u.role !== 'admin') { location.hash = '#/auth'; return; }
  el.innerHTML = `<div class="p-10 text-center text-slate-500 text-sm">جارٍ تحميل لوحة المدير…</div>`;
  loadAdmin(el, u);
}

async function loadAdmin(el, u) {
  let users = [];
  try { users = await fetchUsers(); } catch (e) { toast('تعذّر تحميل المستخدمين', 'err'); }
  let bk = [];
  try { bk = await sb('bookings?select=data,doctor,status,date,time&order=date.desc,time.desc&limit=400'); } catch (e) {}
  if (!el.isConnected) return;
  const today = algiersNow().date;
  const totalBk = bk.length;
  const todayBk = bk.filter((r) => r.date === today);
  const pendingAll = bk.filter((r) => r.status === 'pending').length;
  const confirmedToday = todayBk.filter((r) => ['confirmed', 'arrived', 'completed'].includes(r.status)).length;
  const byDoctor = ALL_DOCTORS.map((d) => ({ d, n: bk.filter((r) => r.doctor === d.id && r.status !== 'rejected').length })).sort((a, b) => b.n - a.n);
  const maxDoc = Math.max(1, ...byDoctor.map((x) => x.n));
  const STATUS_LBL = { pending: 'بانتظار التأكيد', confirmed: 'مؤكد', arrived: 'وصل', completed: 'مكتمل', waiting: 'قائمة الانتظار', rejected: 'مرفوض', cancelled: 'ملغي' };
  const statusCounts = Object.keys(STATUS_LBL).map((k) => ({ k, n: bk.filter((r) => r.status === k).length })).filter((x) => x.n > 0);
  const recent = bk.slice(0, 8);
  const byRole = (r) => users.filter((x) => x.role === r).length;
  const s = clinicSettings();
  const openH = s.open || '08:00', closeH = s.close || '17:00';
  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div><h1 class="text-2xl font-extrabold flex items-center gap-2"><i data-lucide="shield-check" class="w-6 h-6 text-brand-700"></i> لوحة مدير العيادة</h1>
      <p class="text-sm text-slate-500 mt-0.5">${esc(u.name)} — إدارة الأطباء والمستخدمين وإعدادات العيادة</p></div>
      <button id="adm-logout" class="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-rose-600 border border-slate-200 rounded-lg px-3 py-2 bg-white"><i data-lucide="log-out" class="w-4 h-4"></i> خروج</button>
    </div>
    <div class="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
      ${[['calendar-check', 'كل الحجوزات', totalBk, 'text-brand-700 bg-brand-50'], ['calendar-days', 'حجوزات اليوم', todayBk.length, 'text-sky-600 bg-sky-50'], ['hourglass', 'بانتظار التأكيد', pendingAll, 'text-rose-600 bg-rose-50'], ['badge-check', 'مؤكدة اليوم', confirmedToday, 'text-emerald-600 bg-emerald-50'], ['users', 'المستخدمون', users.length, 'text-amber-600 bg-amber-50'], ['stethoscope', 'الأطباء', ALL_DOCTORS.length, 'text-violet-600 bg-violet-50']].map(([icon, label, n, c]) => `
      <div class="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3"><span class="w-11 h-11 rounded-xl flex items-center justify-center ${c}"><i data-lucide="${icon}" class="w-5 h-5"></i></span>
      <div><div class="text-2xl font-extrabold leading-none">${n}</div><div class="text-xs font-semibold text-slate-500 mt-1">${label}</div></div></div>`).join('')}
    </div>
    <div class="flex gap-2 mb-5 flex-wrap">
      ${[['overview', 'layout-dashboard', 'نظرة عامة'], ['doctors', 'stethoscope', 'الأطباء'], ['users', 'users', 'المستخدمون']].map(([k, icon, label], i) => `
      <button data-atab="${k}" class="inline-flex items-center gap-2 font-bold text-sm rounded-xl px-4 py-2.5 border transition-colors ${i === 0 ? 'bg-brand-700 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200 hover:border-brand-600'}"><i data-lucide="${icon}" class="w-4 h-4"></i> ${label}</button>`).join('')}
    </div>
    <div id="atab-overview">
      <div class="grid lg:grid-cols-2 gap-5 items-start mb-5">
        <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="chart-column" class="w-5 h-5 text-brand-700"></i> الحجوزات حسب الطبيب</h2></div>
          <div class="p-5 space-y-3.5">${byDoctor.map(({ d, n }) => `
            <div><div class="flex items-center justify-between text-sm mb-1"><span class="font-bold">${esc(d.name)}</span><span class="text-slate-500 font-bold">${n} حجز</span></div>
            <div class="h-2.5 bg-slate-100 rounded-full overflow-hidden"><div class="h-full bg-brand-600 rounded-full" style="width:${Math.round((n / maxDoc) * 100)}%"></div></div></div>`).join('') || '<p class="text-sm text-slate-500">لا حجوزات بعد.</p>'}</div>
        </section>
        <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="pie-chart" class="w-5 h-5 text-brand-700"></i> حالة الحجوزات</h2></div>
          <div class="p-5 flex flex-wrap gap-2">${statusCounts.map(({ k, n }) => `<span class="inline-flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-full px-3.5 py-1.5 text-sm font-bold">${STATUS_LBL[k]} <span class="text-brand-700">${n}</span></span>`).join('') || '<p class="text-sm text-slate-500">لا حجوزات بعد.</p>'}</div>
          <div class="px-5 pb-5 text-xs text-slate-500 leading-relaxed">المرضى المسجلون: ${byRole('patient')} · طاقم الاستقبال: ${byRole('reception')} · حسابات الأطباء: ${byRole('doctor')}</div>
        </section>
      </div>
      <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="history" class="w-5 h-5 text-brand-700"></i> أحدث الحجوزات</h2></div>
        ${recent.length ? `<div class="overflow-x-auto"><table class="w-full text-sm min-w-[560px]"><thead><tr class="text-slate-500 text-xs border-b border-slate-100"><th class="text-right font-bold px-5 py-3">المريض</th><th class="text-right font-bold px-3 py-3">الطبيب</th><th class="text-right font-bold px-3 py-3">التاريخ</th><th class="text-right font-bold px-3 py-3">الوقت</th><th class="text-right font-bold px-5 py-3">الحالة</th></tr></thead>
        <tbody class="divide-y divide-slate-100">${recent.map((r) => `<tr><td class="px-5 py-3 font-bold">${esc(r.data.name || '')}</td><td class="px-3 py-3">${esc(doctorById(r.doctor).name)}</td><td class="px-3 py-3" dir="ltr" style="text-align:right">${fmtDate(r.date)}</td><td class="px-3 py-3 font-bold" dir="ltr" style="text-align:right">${r.time}</td><td class="px-5 py-3">${badge(r.status)}</td></tr>`).join('')}</tbody></table></div>`
        : '<div class="p-8 text-center text-slate-500 text-sm">لا توجد حجوزات بعد — ستظهر هنا فور وصول أول حجز.</div>'}
      </section>
    </div>
    <div id="atab-doctors" class="hidden">
      <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="stethoscope" class="w-5 h-5 text-brand-700"></i> الأطباء — إضافة وتعديل من هنا</h2></div>
        <ul class="divide-y divide-slate-100">${ALL_DOCTORS.map((d) => `<li class="px-5 py-3.5 flex items-center gap-3 ${d.active === false ? 'opacity-55' : ''}">
          <span class="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><i data-lucide="${d.icon}" class="w-5 h-5"></i></span>
          <div class="flex-1 min-w-0"><div class="font-bold text-sm">${esc(d.name)}</div><div class="text-xs text-slate-500">${esc(d.spec)}</div></div>
          <span class="text-xs font-bold text-slate-500" dir="ltr">${openH} – ${closeH}</span>
          ${d.active === false
            ? '<span class="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 text-slate-500 px-2.5 py-0.5 text-xs font-semibold">موقوف</span>'
            : '<span class="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 px-2.5 py-0.5 text-xs font-semibold">يعمل</span>'}
          <button data-toggle-doc="${d.id}" class="text-xs font-bold text-brand-700 hover:underline">${d.active === false ? 'تفعيل' : 'إيقاف'}</button>
          <button data-del-doc="${d.id}" class="text-xs font-bold text-rose-600 hover:underline">حذف</button></li>`).join('')}</ul>
        <div class="px-5 py-4 border-t border-slate-100">
          <div class="text-sm font-extrabold mb-2.5">إضافة طبيب جديد</div>
          <div class="grid sm:grid-cols-[1fr_1fr_auto] gap-2">
            <input id="adm-doc-name" class="field" maxlength="60" placeholder="اسم الطبيب — مثال: د. محمد أمين">
            <input id="adm-doc-spec" class="field" maxlength="60" placeholder="الاختصاص — مثال: طب العيون">
            <button id="adm-doc-add" class="bg-brand-700 hover:bg-brand-800 text-white text-sm font-bold rounded-xl px-5 py-3">إضافة</button>
          </div>
          <label class="block mt-2.5"><span class="block text-xs font-bold mb-1">أيقونة الاختصاص</span>
            <select id="adm-doc-icon" class="field">${['stethoscope', 'baby', 'heart-pulse', 'activity', 'scan-face', 'heart-handshake', 'eye', 'bone', 'brain', 'syringe', 'pill', 'thermometer'].map((i) => `<option value="${i}">${i}</option>`).join('')}</select></label>
        </div>
        <div class="px-5 py-4 border-t border-slate-100 grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
          <label class="block"><span class="block text-xs font-bold mb-1">الفتح</span><input id="adm-open" type="time" class="field" value="${openH}"></label>
          <label class="block"><span class="block text-xs font-bold mb-1">الإغلاق</span><input id="adm-close" type="time" class="field" value="${closeH}"></label>
          <button id="adm-save-hours" class="bg-brand-700 hover:bg-brand-800 text-white text-sm font-bold rounded-xl px-4 py-3">حفظ</button>
        </div>
        <p class="px-5 pb-4 text-xs text-slate-500">أيام العمل: السبت – الخميس، الجمعة مغلق. الطبيب الموقوف لا يظهر في الحجز، وحجوزاته السابقة تبقى محفوظة.</p>
      </section>
    </div>
    <div id="atab-users" class="hidden">
      <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="users" class="w-5 h-5 text-brand-700"></i> المستخدمون</h2></div>
        <div id="adm-users">${users.length ? `<ul class="divide-y divide-slate-100">${users.map((x) => `<li class="px-5 py-3 flex items-center gap-3">
          <span class="w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"><i data-lucide="${ROLES[x.role].icon}" class="w-4 h-4"></i></span>
          <div class="flex-1 min-w-0"><div class="font-bold text-sm truncate">${esc(x.name)}</div><div class="text-xs text-slate-500" dir="ltr">${esc(x.phone)}</div>${x.role === 'doctor' && x.doctorId ? `<div class="text-xs text-slate-500">${esc((ALL_DOCTORS.find((d) => d.id === x.doctorId) || {}).name || '')}</div>` : ''}</div>
          <span class="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 px-2.5 py-0.5 text-xs font-semibold">${ROLES[x.role].label}</span>
          ${x.phone === u.phone ? '' : `<button data-del="${esc(x.phone)}" class="text-xs font-bold text-rose-600 hover:underline">حذف</button>`}</li>`).join('')}</ul>`
        : '<div class="p-8 text-center text-slate-500 text-sm">لا يوجد مستخدمون بعد.</div>'}</div>
      </section>
    </div>`;
  refreshIcons();
  el.querySelectorAll('[data-atab]').forEach((b) => (b.onclick = () => {
    ['overview', 'doctors', 'users'].forEach((k) => el.querySelector('#atab-' + k).classList.toggle('hidden', k !== b.dataset.atab));
    el.querySelectorAll('[data-atab]').forEach((x) => {
      const on = x === b;
      x.className = `inline-flex items-center gap-2 font-bold text-sm rounded-xl px-4 py-2.5 border transition-colors ${on ? 'bg-brand-700 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200 hover:border-brand-600'}`;
    });
    refreshIcons();
  }));
  el.querySelector('#adm-logout').onclick = () => { logoutUser(); toast('تم تسجيل الخروج', 'ok'); location.hash = '#/'; };
  el.querySelector('#adm-save-hours').onclick = () => {
    const st = clinicSettings();
    st.open = el.querySelector('#adm-open').value || '08:00';
    st.close = el.querySelector('#adm-close').value || '17:00';
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(st));
    toast('تم حفظ أوقات العمل', 'ok'); mountAdmin(el);
  };
  el.querySelector('#adm-doc-add').onclick = async () => {
    const name = el.querySelector('#adm-doc-name').value.trim();
    const spec = el.querySelector('#adm-doc-spec').value.trim();
    const icon = el.querySelector('#adm-doc-icon').value;
    if (name.length < 3 || spec.length < 2) { toast('أدخل اسم الطبيب واختصاصه', 'err'); return; }
    try {
      const sort = ALL_DOCTORS.reduce((m, d) => Math.max(m, d.sort || 0), 0) + 1;
      await sb('doctors', { method: 'POST', body: { id: 'd' + Date.now().toString(36), name, spec, icon, active: true, sort } });
      await loadDoctors();
      toast('تمت إضافة الطبيب', 'ok'); mountAdmin(el);
    } catch (e) { toast('تعذّرت الإضافة', 'err'); }
  };
  el.querySelectorAll('[data-toggle-doc]').forEach((b) => (b.onclick = async () => {
    const d = ALL_DOCTORS.find((x) => x.id === b.dataset.toggleDoc);
    if (!d) return;
    try {
      await sb('doctors?id=eq.' + encodeURIComponent(d.id), { method: 'PATCH', body: { active: d.active === false } });
      await loadDoctors();
      toast(d.active === false ? 'تم تفعيل الطبيب' : 'تم إيقاف الطبيب', 'ok'); mountAdmin(el);
    } catch (e) { toast('تعذّر التعديل', 'err'); }
  }));
  el.querySelectorAll('[data-del-doc]').forEach((b) => (b.onclick = async () => {
    const d = ALL_DOCTORS.find((x) => x.id === b.dataset.delDoc);
    if (!d || !confirm(`حذف ${d.name} نهائيًا من القائمة؟`)) return;
    try {
      await sb('doctors?id=eq.' + encodeURIComponent(d.id), { method: 'DELETE' });
      await loadDoctors();
      toast('تم حذف الطبيب', 'ok'); mountAdmin(el);
    } catch (e) { toast('تعذّر الحذف', 'err'); }
  }));
  el.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => {
    if (!confirm('حذف هذا المستخدم نهائيًا؟')) return;
    try { await deleteUser(b.dataset.del); toast('تم حذف المستخدم', 'ok'); mountAdmin(el); }
    catch (e) { toast('تعذّر الحذف', 'err'); }
  }));
}

// ================= لوحة مالك المنصة (مخفية — لا تظهر في أي قائمة) =================
export function mountOwner(el) {
  const u = currentUser();
  if (!u || u.role !== 'platform') { location.hash = '#/auth'; return; }
  el.innerHTML = `<div class="p-10 text-center text-slate-500 text-sm">جارٍ تحميل لوحة المنصة…</div>`;
  loadOwner(el, u);
}

async function loadOwner(el, u) {
  let leads = [], users = [], bkCount = 0;
  try { leads = await sb('clinic_leads?select=*&order=created_at.desc'); } catch (e) {}
  try { users = await fetchUsers(); } catch (e) {}
  try { const bk = await sb('bookings?select=ref'); bkCount = bk.length; } catch (e) {}
  if (!el.isConnected) return;
  const newLeads = leads.filter((l) => (l.status || 'new') === 'new').length;
  const LEAD_ST = { new: ['جديد', 'border-amber-200 bg-amber-50 text-amber-700'], accepted: ['مقبول', 'border-emerald-200 bg-emerald-50 text-emerald-700'], rejected: ['مرفوض', 'border-slate-200 bg-slate-50 text-slate-500'] };
  const dstr = (ms) => { try { return new Date(ms).toLocaleDateString('en-GB'); } catch (e) { return ''; } };
  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div><h1 class="text-2xl font-extrabold flex items-center gap-2"><i data-lucide="crown" class="w-6 h-6 text-brand-700"></i> لوحة مالك المنصة</h1>
      <p class="text-sm text-slate-500 mt-0.5">${esc(u.name)} — هذه اللوحة لا تظهر لأي زائر؛ تصلها بدخولك العادي فقط</p></div>
      <button id="own-logout" class="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-rose-600 border border-slate-200 rounded-lg px-3 py-2 bg-white"><i data-lucide="log-out" class="w-4 h-4"></i> خروج</button>
    </div>
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
      ${[['inbox', 'طلبات انضمام جديدة', newLeads, 'text-amber-600 bg-amber-50'], ['building-2', 'كل طلبات العيادات', leads.length, 'text-brand-700 bg-brand-50'], ['users', 'كل المستخدمين', users.length, 'text-sky-600 bg-sky-50'], ['calendar-check', 'كل الحجوزات', bkCount, 'text-emerald-600 bg-emerald-50']].map(([icon, label, n, c]) => `
      <div class="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3"><span class="w-11 h-11 rounded-xl flex items-center justify-center ${c}"><i data-lucide="${icon}" class="w-5 h-5"></i></span>
      <div><div class="text-2xl font-extrabold leading-none">${n}</div><div class="text-xs font-semibold text-slate-500 mt-1">${label}</div></div></div>`).join('')}
    </div>
    <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden mb-5">
      <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="building-2" class="w-5 h-5 text-brand-700"></i> طلبات انضمام العيادات</h2></div>
      ${leads.length ? `<ul class="divide-y divide-slate-100">${leads.map((l) => { const st = LEAD_ST[l.status || 'new'] || LEAD_ST.new; return `<li class="px-5 py-3.5 flex items-center gap-3 flex-wrap">
        <span class="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><i data-lucide="building-2" class="w-5 h-5"></i></span>
        <div class="flex-1 min-w-[180px]"><div class="font-bold text-sm">${esc(l.clinic)} — ${esc(l.wilaya)}</div><div class="text-xs text-slate-500">${esc(l.contact)} · <span dir="ltr">${esc(l.phone)}</span> · ${dstr(l.created_at)}</div></div>
        <span class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${st[1]}">${st[0]}</span>
        ${(l.status || 'new') === 'new' ? `<button data-lead-ok="${l.id}" class="text-xs font-bold text-emerald-700 hover:underline">قبول</button><button data-lead-no="${l.id}" class="text-xs font-bold text-rose-600 hover:underline">رفض</button>` : ''}</li>`; }).join('')}</ul>`
      : '<div class="p-8 text-center text-slate-500 text-sm">لا توجد طلبات بعد — تصل من صفحة «للعيادات — انضم إلى المنصة».</div>'}
    </section>
    <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="users" class="w-5 h-5 text-brand-700"></i> مستخدمو المنصة حسب النوع</h2></div>
      <div class="p-5 flex flex-wrap gap-2">${Object.entries(ROLES).map(([k, r]) => `<span class="inline-flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-full px-3.5 py-1.5 text-sm font-bold">${r.label} <span class="text-brand-700">${users.filter((x) => x.role === k).length}</span></span>`).join('')}</div>
    </section>`;
  refreshIcons();
  el.querySelector('#own-logout').onclick = () => { logoutUser(); toast('تم تسجيل الخروج', 'ok'); location.hash = '#/'; };
  const setLead = async (id, status) => {
    try { await sb('clinic_leads?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body: { status } }); toast(status === 'accepted' ? 'تم قبول الطلب' : 'تم رفض الطلب', 'ok'); mountOwner(el); }
    catch (e) { toast('تعذّر التحديث', 'err'); }
  };
  el.querySelectorAll('[data-lead-ok]').forEach((b) => (b.onclick = () => setLead(b.dataset.leadOk, 'accepted')));
  el.querySelectorAll('[data-lead-no]').forEach((b) => (b.onclick = () => setLead(b.dataset.leadNo, 'rejected')));
}
