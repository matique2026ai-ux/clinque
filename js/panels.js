import { api, sb, DOCTORS, ALL_DOCTORS, loadDoctors, doctorById, algiersNow, fmtDate, esc, badge, refreshIcons, toast, fetchClosuresStaff, clinicWaNumber, loadClinicSettings, openWa } from './util.js';
import { ROLES, registerUser, createStaffAccount, loginUser, currentUser, logoutUser, fetchUsers, deleteUser, validPhone, normPhone, myRefs, removeMyRef, logAudit } from './auth.js';
import { fillQr, cancelOwnBooking, bookingInFuture } from './booking.js';
import { loadMyDeliveries } from './delivery.js';
import { LANG, tr, specL, docNameL } from './i18n.js';

const dName = (d) => (LANG !== 'ar' ? docNameL(d.name) : d.name);

// ================= الدخول / التسجيل =================
export function mountAuth(el, mode = 'login') {
  const u = currentUser();
  if (u) { location.hash = ROLES[u.role].home; return; }
  el.innerHTML = `
  <div class="auth-scene max-w-md mx-auto mt-6">
    <div class="auth-blob auth-blob-a"></div>
    <div class="auth-blob auth-blob-b"></div>
    <span class="auth-p text-gold-500" style="inset-inline-start:-30px; bottom:110px; animation-delay:2.8s; animation-duration:11s; --rise:-300px"><i data-lucide="heart" class="w-3.5 h-3.5"></i></span>
    <span class="auth-p text-gold-600" style="inset-inline-end:-22px; bottom:40px; animation-delay:1.6s; animation-duration:10.5s; --rise:-320px"><i data-lucide="heart" class="w-4 h-4"></i></span>
    <div class="auth-card bg-white border border-slate-200 rounded-3xl p-6 sm:p-8">
    <svg class="auth-ecg" viewBox="0 0 600 36" preserveAspectRatio="none" aria-hidden="true"><path id="ecgAuthPath" d="M0,22 C40,22 55,16 85,16 C115,16 130,22 170,22 C210,22 225,17 255,17 C285,17 300,22 340,22 C380,22 395,16 425,16 C455,16 470,22 510,22 C550,22 570,22 600,22" fill="none" stroke="rgba(13,148,136,.16)" stroke-width="1.5" vector-effect="non-scaling-stroke"></path><path class="ecg-draw-slow" d="M0,22 C40,22 55,16 85,16 C115,16 130,22 170,22 C210,22 225,17 255,17 C285,17 300,22 340,22 C380,22 395,16 425,16 C455,16 470,22 510,22 C550,22 570,22 600,22" pathLength="100" fill="none" stroke="#0d9488" stroke-width="1.6" stroke-linecap="round" vector-effect="non-scaling-stroke"></path><g class="ecg-dot"><circle r="4.5" fill="rgba(201,162,39,.35)"></circle><circle r="2.2" fill="#c9a227"></circle><animateMotion dur="13s" repeatCount="indefinite" begin="-2.34s"><mpath href="#ecgAuthPath"></mpath></animateMotion></g></svg>
    <div class="w-14 h-14 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-4 heartbeat"><i data-lucide="heart-pulse" class="w-7 h-7"></i></div>
    <h2 class="text-xl font-extrabold text-center">${tr('دقّة — سطيف')}</h2>
    <p class="text-sm text-slate-500 text-center mt-1">${mode === 'login' ? tr('سجّل دخولك لمتابعة حجوزاتك ولوحتك') : tr('أنشئ حسابك في دقيقة واحدة')}</p>
    <div class="grid grid-cols-2 gap-2 bg-slate-100 rounded-xl p-1 mt-6">
      <a href="#/auth" class="text-center font-bold text-sm rounded-lg py-2.5 ${mode === 'login' ? 'bg-white shadow-sm text-brand-800' : 'text-slate-500'}">${tr('دخول')}</a>
      <a href="#/register" class="text-center font-bold text-sm rounded-lg py-2.5 ${mode === 'register' ? 'bg-white shadow-sm text-brand-800' : 'text-slate-500'}">${tr('حساب جديد')}</a>
    </div>
    ${mode === 'login' ? `
    <form id="auth-f" class="space-y-3 mt-6">
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('رقم الهاتف')}</span><input id="a-phone" class="field" dir="ltr" style="text-align:right" inputmode="tel" autocomplete="tel" placeholder="05 50 12 34 56"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('كلمة السر')}</span><input id="a-pass" type="password" class="field" autocomplete="current-password" placeholder="••••••••"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('نوع الحساب')}</span>
        <select id="a-login-role" class="field">${Object.entries(ROLES).filter(([k]) => k !== 'platform').map(([k, r]) => `<option value="${k}">${tr(r.label)}</option>`).join('')}</select></label>
      <div id="a-err" class="text-sm font-semibold text-rose-700 hidden"></div>
      <button class="w-full bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl py-3 transition-colors">${tr('دخول')}</button>
      <p class="text-xs text-slate-500 text-center leading-relaxed">${tr('طاقم العيادة (الاستقبال والأطباء) يدخل أيضًا من هنا وينتقل إلى لوحته مباشرة.')}</p>
    </form>` : `
    <form id="auth-f" class="space-y-3 mt-6">
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('الاسم الكامل')}</span><input id="a-name" class="field" maxlength="60" autocomplete="name" placeholder="${tr('مثال: محمد بن علي')}"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('رقم الهاتف')}</span><input id="a-phone" class="field" dir="ltr" style="text-align:right" inputmode="tel" autocomplete="tel" placeholder="05 50 12 34 56"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('كلمة السر')}</span><input id="a-pass" type="password" class="field" autocomplete="new-password" placeholder="${tr('6 أحرف على الأقل')}"></label>
      <div id="a-err" class="text-sm font-semibold text-rose-700 hidden"></div>
      <button class="w-full bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl py-3 transition-colors">${tr('إنشاء الحساب والدخول')}</button>
      <p class="text-xs text-slate-500 text-center leading-relaxed">${tr('التسجيل هنا للمرضى فقط — حسابات الطاقم والمديرين تُنشأ من إدارة المنصة.')}<br>${tr('بإنشاء الحساب أنت توافق على')} <a href="#/terms" class="font-bold text-brand-700 hover:underline">${tr('شروط الاستخدام')}</a> ${tr('و')}<a href="#/privacy" class="font-bold text-brand-700 hover:underline">${tr('سياسة الخصوصية')}</a>.</p>
    </form>`}
    </div>
  </div>`;
  refreshIcons();
  const err = el.querySelector('#a-err');
  const fail = (m) => { err.textContent = m; err.classList.remove('hidden'); };
  el.querySelector('#auth-f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const phone = normPhone(el.querySelector('#a-phone').value);
    const pass = el.querySelector('#a-pass').value;
    if (!validPhone(phone)) return fail(tr('رقم الهاتف غير صالح'));
    try {
      if (mode === 'login') {
        const user = await loginUser(phone, pass, el.querySelector('#a-login-role').value);
        toast(tr('مرحبًا {name}', { name: user.name }), 'ok');
        location.hash = ROLES[user.role].home;
      } else {
        const name = el.querySelector('#a-name').value.trim();
        if (name.length < 3) return fail(tr('أدخل الاسم الكامل'));
        if (pass.length < 6) return fail(tr('كلمة السر: 6 أحرف على الأقل'));
        await registerUser({ name, phone, password: pass });
        await loginUser(phone, pass);
        toast(tr('تم إنشاء حسابك، مرحبًا بك'), 'ok');
        location.hash = ROLES.patient.home;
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
      <div><h1 class="text-2xl font-extrabold flex items-center gap-2"><i data-lucide="user" class="w-6 h-6 text-brand-700"></i> ${tr('حسابي')}</h1>
      <p class="text-sm text-slate-500 mt-0.5">${esc(u.name)} — <span dir="ltr">${esc(u.phone)}</span></p></div>
      <button id="acc-logout" class="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-rose-600 border border-slate-200 rounded-lg px-3 py-2 bg-white"><i data-lucide="log-out" class="w-4 h-4"></i> ${tr('خروج')}</button>
    </div>
    <div class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between"><h2 class="font-extrabold">${tr('حجوزاتي')}</h2>
      <a href="#/" data-scroll="booking" class="text-sm font-bold text-brand-700 hover:underline">${tr('حجز جديد')}</a></div>
      <div id="acc-list" class="p-5"><p class="text-sm text-slate-500">${tr('جارٍ التحميل…')}</p></div>
    </div>
    <div class="bg-white border border-slate-200 rounded-2xl overflow-hidden mt-5">
      <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="bike" class="w-5 h-5 text-brand-700"></i> ${tr('طلبات التوصيل')}</h2>
      <a href="#/" data-scroll="delivery" class="text-sm font-bold text-brand-700 hover:underline">${tr('طلب جديد')}</a></div>
      <div id="acc-deliveries" class="px-5"><p class="text-sm text-slate-500 py-5">${tr('جارٍ التحميل…')}</p></div>
    </div>
    <p class="text-xs text-slate-500 mt-4 leading-relaxed">${tr('تظهر هنا الحجوزات التي تمّت من هذا الجهاز وأنت مسجّل. لإلغاء موعد نهائيًا اتصل بالعيادة أو مرّ على الاستقبال.')}</p>`;
  refreshIcons();
  el.querySelector('#acc-logout').onclick = () => { logoutUser(); toast(tr('تم تسجيل الخروج'), 'ok'); location.hash = '#/'; };
  loadMyBookings(el, u);
  loadMyDeliveries(el, u);
}

async function loadMyBookings(el, u) {
  const box = el.querySelector('#acc-list');
  if (!box) return;
  const refs = myRefs(u.phone);
  if (!refs.length) {
    box.innerHTML = `<div class="text-center text-slate-500 text-sm py-8"><i data-lucide="calendar-x" class="w-8 h-8 mx-auto mb-2 text-slate-300"></i>${tr('لا توجد حجوزات مرتبطة بحسابك بعد.')}<br><a href="#/" data-scroll="booking" class="text-brand-700 font-bold hover:underline">${tr('احجز موعدك الأول')}</a></div>`;
    refreshIcons(); return;
  }
  const rows = [];
  const found = [];
  const waNum = clinicWaNumber();
  for (const ref of refs) {
    try {
      const r = await api(`/lookup?ref=${encodeURIComponent(ref)}&phone=${encodeURIComponent(u.phone)}`);
      const b = r.booking; const d = DOCTORS.find((x) => x.id === b.doctor) || DOCTORS[0];
      found.push(b);
      const canCancel = ['pending', 'confirmed'].includes(b.status) && bookingInFuture(b);
      rows.push(`<li class="py-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <div class="w-16 shrink-0 text-lg font-extrabold text-brand-800" dir="ltr">${b.time}</div>
        <div class="flex-1 min-w-0"><div class="flex items-center gap-2 flex-wrap"><span class="font-bold">${dName(d)}</span>${badge(b.status)}</div>
        <div class="text-xs text-slate-500 mt-1">${fmtDate(b.date)} — ${specL(d.spec)} — ${tr(b.type)} — <span dir="ltr" class="font-semibold">${b.ref}</span></div>
        <div class="text-[11px] text-slate-400 mt-1 flex items-center gap-1"><i data-lucide="qr-code" class="w-3.5 h-3.5"></i> ${tr('أظهر هذا الرمز عند الاستقبال')}</div></div>
        <div class="qr-box shrink-0" data-qr="${b.ref}" style="width:72px;height:72px"></div>
        <div class="flex sm:flex-col gap-1.5 shrink-0">
          ${canCancel ? `<button data-cancel="${b.ref}" class="text-xs font-bold text-rose-600 hover:text-rose-700 border border-rose-200 hover:border-rose-400 rounded-lg px-3 py-2">${tr('إلغاء الحجز')}</button>` : ''}
          ${waNum ? `<button data-wa-clinic="${b.ref}" class="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg px-3 py-2 transition-colors"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i>${tr('تواصل مع العيادة عبر واتساب')}</button>` : ''}
          <button data-hide="${b.ref}" class="text-xs font-bold text-slate-500 hover:text-rose-600 border border-slate-200 rounded-lg px-3 py-2">${tr('إخفاء من قائمتي')}</button>
        </div></li>`);
    } catch (e) { /* حجز لم يعد متاحًا بالتتبع */ }
  }
  box.innerHTML = rows.length ? `<ul class="divide-y divide-slate-100">${rows.join('')}</ul>`
    : `<div class="text-center text-slate-500 text-sm py-8">${tr('تعذّر عرض الحجوزات حاليًا، حاول لاحقًا.')}</div>`;
  box.querySelectorAll('[data-hide]').forEach((b) => (b.onclick = () => { removeMyRef(u.phone, b.dataset.hide); loadMyBookings(el, u); }));
  box.querySelectorAll('[data-cancel]').forEach((btn) => (btn.onclick = async () => {
    if (!confirm(tr('هل تريد إلغاء هذا الحجز؟ ستتحرّر الحصة لمرضى آخرين.'))) return;
    btn.disabled = true;
    try { await cancelOwnBooking(btn.dataset.cancel, u.phone); toast(tr('تم إلغاء الحجز'), 'ok'); loadMyBookings(el, u); }
    catch (e) { toast(tr('تعذّر إلغاء الحجز'), 'err'); btn.disabled = false; }
  }));
  box.querySelectorAll('[data-qr]').forEach((boxEl) => {
    const b = found.find((x) => x.ref === boxEl.dataset.qr);
    if (b) fillQr(boxEl, b);
  });
  box.querySelectorAll('[data-wa-clinic]').forEach((btn) => (btn.onclick = () => {
    openWa(waNum, tr('السلام عليكم، عندي استفسار بخصوص موعدي (رقم المرجع: {ref})', { ref: btn.dataset.waClinic }));
  }));
  refreshIcons();
}

// ================= لوحة المدير =================
export function mountAdmin(el) {
  const u = currentUser();
  if (!u || u.role !== 'admin') { location.hash = '#/auth'; return; }
  el.innerHTML = `<div class="p-10 text-center text-slate-500 text-sm">${tr('جارٍ تحميل لوحة المدير…')}</div>`;
  loadAdmin(el, u);
}

async function loadAdmin(el, u) {
  let users = [];
  try { users = await fetchUsers(); } catch (e) { toast(tr('تعذّر تحميل المستخدمين'), 'err'); }
  let bk = [];
  try { bk = await sb('bookings?select=data,doctor,status,date,time&order=date.desc,time.desc&limit=400'); } catch (e) {}
  let totalBk = bk.length;
  try { const cnt = await sb('bookings?select=count'); if (cnt && cnt[0] && typeof cnt[0].count === 'number') totalBk = cnt[0].count; } catch (e) { /* يبقى عدّ القائمة */ }
  let closures = [];
  try { closures = await fetchClosuresStaff({}); } catch (e) {}
  // تبويب أطباء المدير يحتاج الحقول الكاملة (موثّق/هاتف مهني) — جلب خاص بالطاقم، لا loadDoctors العمومية
  let admDoctors = [];
  try { admDoctors = await sb('doctors?select=*&order=sort.asc'); } catch (e) {}
  if (!admDoctors || !admDoctors.length) admDoctors = ALL_DOCTORS;
  const settings = await loadClinicSettings();
  if (!el.isConnected) return;
  const today = algiersNow().date;
  const todayBk = bk.filter((r) => r.date === today);
  const pendingAll = bk.filter((r) => r.status === 'pending').length;
  const confirmedToday = todayBk.filter((r) => ['confirmed', 'arrived', 'completed'].includes(r.status)).length;
  const byDoctor = ALL_DOCTORS.map((d) => ({ d, n: bk.filter((r) => r.doctor === d.id && r.status !== 'rejected').length })).sort((a, b) => b.n - a.n);
  const maxDoc = Math.max(1, ...byDoctor.map((x) => x.n));
  const STATUS_LBL = { pending: 'بانتظار التأكيد', confirmed: 'مؤكد', arrived: 'وصل', completed: 'مكتمل', waiting: 'قائمة الانتظار', rejected: 'مرفوض', cancelled: 'ألغاه المريض', noshow: 'لم يحضر' };
  const statusCounts = Object.keys(STATUS_LBL).map((k) => ({ k, n: bk.filter((r) => r.status === k).length })).filter((x) => x.n > 0);
  const recent = bk.slice(0, 8);
  const byRole = (r) => users.filter((x) => x.role === r).length;
  const s = settings;
  const openH = s.open_time || '08:00', closeH = s.close_time || '17:00';
  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div><h1 class="text-2xl font-extrabold flex items-center gap-2"><i data-lucide="shield-check" class="w-6 h-6 text-brand-700"></i> ${tr('لوحة مدير المصحة')}</h1>
      <p class="text-sm text-slate-500 mt-0.5">${esc(u.name)} — ${tr('إدارة الأطباء والمستخدمين وإعدادات العيادة')}</p></div>
      <button id="adm-logout" class="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-rose-600 border border-slate-200 rounded-lg px-3 py-2 bg-white"><i data-lucide="log-out" class="w-4 h-4"></i> ${tr('خروج')}</button>
    </div>
    <div class="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
      ${[['calendar-check', tr('كل الحجوزات'), totalBk, 'text-brand-700 bg-brand-50'], ['calendar-days', tr('حجوزات اليوم'), todayBk.length, 'text-sky-600 bg-sky-50'], ['hourglass', tr('بانتظار التأكيد'), pendingAll, 'text-rose-600 bg-rose-50'], ['badge-check', tr('مؤكدة اليوم'), confirmedToday, 'text-emerald-600 bg-emerald-50'], ['users', tr('المستخدمون'), users.length, 'text-amber-600 bg-amber-50'], ['stethoscope', tr('الأطباء'), ALL_DOCTORS.length, 'text-violet-600 bg-violet-50']].map(([icon, label, n, c]) => `
      <div class="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3"><span class="w-11 h-11 rounded-xl flex items-center justify-center ${c}"><i data-lucide="${icon}" class="w-5 h-5"></i></span>
      <div><div class="text-2xl font-extrabold leading-none">${n}</div><div class="text-xs font-semibold text-slate-500 mt-1">${label}</div></div></div>`).join('')}
    </div>
    <div class="flex gap-2 mb-5 flex-wrap">
      ${[['overview', 'layout-dashboard', tr('نظرة عامة')], ['doctors', 'stethoscope', tr('الأطباء')], ['users', 'users', tr('المستخدمون')]].map(([k, icon, label], i) => `
      <button data-atab="${k}" class="inline-flex items-center gap-2 font-bold text-sm rounded-xl px-4 py-2.5 border transition-colors ${i === 0 ? 'bg-brand-700 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200 hover:border-brand-600'}"><i data-lucide="${icon}" class="w-4 h-4"></i> ${label}</button>`).join('')}
    </div>
    <div id="atab-overview">
      <div class="grid lg:grid-cols-2 gap-5 items-start mb-5">
        <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="chart-column" class="w-5 h-5 text-brand-700"></i> ${tr('الحجوزات حسب الطبيب')}</h2></div>
          <div class="p-5 space-y-3.5">${byDoctor.map(({ d, n }) => `
            <div><div class="flex items-center justify-between text-sm mb-1"><span class="font-bold">${esc(dName(d))}</span><span class="text-slate-500 font-bold">${tr('{n} حجز', { n })}</span></div>
            <div class="h-2.5 bg-slate-100 rounded-full overflow-hidden"><div class="h-full bg-brand-600 rounded-full" style="width:${Math.round((n / maxDoc) * 100)}%"></div></div></div>`).join('') || `<p class="text-sm text-slate-500">${tr('لا حجوزات بعد.')}</p>`}</div>
        </section>
        <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="pie-chart" class="w-5 h-5 text-brand-700"></i> ${tr('حالة الحجوزات')}</h2></div>
          <div class="p-5 flex flex-wrap gap-2">${statusCounts.map(({ k, n }) => `<span class="inline-flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-full px-3.5 py-1.5 text-sm font-bold">${tr(STATUS_LBL[k])} <span class="text-brand-700">${n}</span></span>`).join('') || `<p class="text-sm text-slate-500">${tr('لا حجوزات بعد.')}</p>`}</div>
          <div class="px-5 pb-5 text-xs text-slate-500 leading-relaxed">${tr('المرضى المسجلون: {p} · طاقم الاستقبال: {r} · حسابات الأطباء: {d}', { p: byRole('patient'), r: byRole('reception'), d: byRole('doctor') })}</div>
        </section>
      </div>
      <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="history" class="w-5 h-5 text-brand-700"></i> ${tr('أحدث الحجوزات')}</h2></div>
        ${recent.length ? `<div class="overflow-x-auto"><table class="w-full text-sm min-w-[560px]"><thead><tr class="text-slate-500 text-xs border-b border-slate-100"><th class="text-right font-bold px-5 py-3">${tr('المريض')}</th><th class="text-right font-bold px-3 py-3">${tr('الطبيب')}</th><th class="text-right font-bold px-3 py-3">${tr('التاريخ')}</th><th class="text-right font-bold px-3 py-3">${tr('الوقت')}</th><th class="text-right font-bold px-5 py-3">${tr('الحالة')}</th></tr></thead>
        <tbody class="divide-y divide-slate-100">${recent.map((r) => `<tr><td class="px-5 py-3 font-bold">${esc(r.data.name || '')}</td><td class="px-3 py-3">${esc(dName(doctorById(r.doctor)))}</td><td class="px-3 py-3" dir="ltr" style="text-align:right">${fmtDate(r.date)}</td><td class="px-3 py-3 font-bold" dir="ltr" style="text-align:right">${r.time}</td><td class="px-5 py-3">${badge(r.status)}</td></tr>`).join('')}</tbody></table></div>`
        : `<div class="p-8 text-center text-slate-500 text-sm">${tr('لا توجد حجوزات بعد — ستظهر هنا فور وصول أول حجز.')}</div>`}
      </section>
    </div>
    <div id="atab-doctors" class="hidden">
      <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="stethoscope" class="w-5 h-5 text-brand-700"></i> ${tr('الأطباء — إضافة وتعديل من هنا')}</h2></div>
        <ul class="divide-y divide-slate-100">${admDoctors.map((d) => `<li class="px-5 py-3.5 flex items-center gap-3 ${d.active === false ? 'opacity-55' : ''}">
          <span class="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><i data-lucide="${d.icon}" class="w-5 h-5"></i></span>
          <div class="flex-1 min-w-0"><div class="font-bold text-sm">${esc(dName(d))}</div><div class="text-xs text-slate-500">${esc(specL(d.spec))}</div></div>
          ${d.verified
            ? `<span class="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 px-2.5 py-0.5 text-xs font-semibold"><i data-lucide="badge-check" class="w-3.5 h-3.5"></i>${tr('موثّق')}</span>`
            : `<span class="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 text-slate-500 px-2.5 py-0.5 text-xs font-semibold">${tr('غير موثّق')}</span>`}
          <span class="text-xs font-bold text-slate-500" dir="ltr">${openH} – ${closeH}</span>
          ${d.active === false
            ? `<span class="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 text-slate-500 px-2.5 py-0.5 text-xs font-semibold">${tr('موقوف')}</span>`
            : `<span class="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 px-2.5 py-0.5 text-xs font-semibold">${tr('يعمل')}</span>`}
          <button data-toggle-doc="${d.id}" class="text-xs font-bold text-brand-700 hover:underline">${d.active === false ? tr('تفعيل') : tr('إيقاف')}</button>
          <button data-del-doc="${d.id}" class="text-xs font-bold text-rose-600 hover:underline">${tr('حذف')}</button>
          ${d.pro_phone ? `<button data-wa-doc="${d.id}" class="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i>${tr('واتساب')}</button>` : ''}</li>`).join('')}</ul>
        <div class="px-5 py-4 border-t border-slate-100">
          <div class="text-sm font-extrabold mb-2.5">${tr('إضافة طبيب جديد')}</div>
          <div class="grid sm:grid-cols-[1fr_1fr_auto] gap-2">
            <input id="adm-doc-name" class="field" maxlength="60" placeholder="${tr('اسم الطبيب — مثال: د. محمد أمين')}">
            <input id="adm-doc-spec" class="field" maxlength="60" placeholder="${tr('الاختصاص — مثال: طب العيون')}">
            <button id="adm-doc-add" class="bg-brand-700 hover:bg-brand-800 text-white text-sm font-bold rounded-xl px-5 py-3">${tr('إضافة')}</button>
          </div>
          <label class="block mt-2.5"><span class="block text-xs font-bold mb-1">${tr('أيقونة الاختصاص')}</span>
            <select id="adm-doc-icon" class="field">${['stethoscope', 'baby', 'heart-pulse', 'activity', 'scan-face', 'heart-handshake', 'eye', 'bone', 'brain', 'syringe', 'pill', 'thermometer'].map((i) => `<option value="${i}">${i}</option>`).join('')}</select></label>
        </div>
        <div class="px-5 py-4 border-t border-slate-100 grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
          <label class="block"><span class="block text-xs font-bold mb-1">${tr('الفتح')}</span><input id="adm-open" type="time" class="field" value="${openH}"></label>
          <label class="block"><span class="block text-xs font-bold mb-1">${tr('الإغلاق')}</span><input id="adm-close" type="time" class="field" value="${closeH}"></label>
          <button id="adm-save-hours" class="bg-brand-700 hover:bg-brand-800 text-white text-sm font-bold rounded-xl px-4 py-3">${tr('حفظ')}</button>
        </div>
        <div class="px-5 pb-4 grid sm:grid-cols-[1fr_1fr] gap-2 items-end">
          <label class="block"><span class="block text-xs font-bold mb-1">${tr('رقم واتساب العيادة')}</span><input id="adm-wa" class="field" dir="ltr" style="text-align:right" inputmode="tel" placeholder="05 50 12 34 56" value="${esc(s.whatsapp || '')}"></label>
          <p class="text-xs text-slate-500 leading-relaxed pb-2">${tr('يظهر به زر «تواصل مع العيادة عبر واتساب» للمرضى في صفحات الحجز — يُحفظ مع زر «حفظ» أعلاه.')}</p>
        </div>
        <div class="px-5 pb-4 grid sm:grid-cols-[1fr_1fr] gap-2 items-end">
          <label class="block"><span class="block text-xs font-bold mb-1">${tr('رسوم خدمة التوصيل (دج)')}</span><input id="adm-dfee" type="number" min="0" step="10" class="field" dir="ltr" style="text-align:right" placeholder="200" value="${s.delivery_fee ? s.delivery_fee : ''}"></label>
          <p class="text-xs text-slate-500 leading-relaxed pb-2">${tr('تظهر في نموذج طلب التوصيل للمرضى — الدفع عند الاستلام، ويمكن لعامل التوصيل تعديلها لكل طلب.')}</p>
        </div>
        <p class="px-5 pb-4 text-xs text-slate-500">${tr('أيام العمل: السبت – الخميس، الجمعة مغلق. الطبيب الموقوف لا يظهر في الحجز، وحجوزاته السابقة تبقى محفوظة.')}</p>
      </section>
      <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden mt-5">
        <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="calendar-off" class="w-5 h-5 text-brand-700"></i> ${tr('أيام التوقف الاستثنائية')}</h2>
        <p class="text-xs text-slate-500 mt-0.5">${tr('يوم مغلق لا يقبل حجوزات جديدة؛ الحجوزات الموجودة فيه تبقى ظاهرة للاستقبال مع تنبيه ليعالجها.')}</p></div>
        <div class="px-5 py-4 grid sm:grid-cols-[1fr_auto_1fr_auto] gap-2 items-end">
          <label class="block"><span class="block text-xs font-bold mb-1">${tr('الطبيب')}</span>
            <select id="adm-cl-doc" class="field">${ALL_DOCTORS.map((d) => `<option value="${d.id}">${esc(dName(d))} — ${esc(specL(d.spec))}</option>`).join('')}</select></label>
          <label class="block"><span class="block text-xs font-bold mb-1">${tr('التاريخ')}</span><input id="adm-cl-date" type="date" class="field" value="${today}"></label>
          <label class="block"><span class="block text-xs font-bold mb-1">${tr('سبب التوقف (اختياري)')}</span><input id="adm-cl-reason" class="field" maxlength="120"></label>
          <button id="adm-cl-add" class="bg-brand-700 hover:bg-brand-800 text-white text-sm font-bold rounded-xl px-5 py-3">${tr('إضافة يوم توقف')}</button>
        </div>
        ${(() => { const up = closures.filter((c) => c.date >= today); return up.length ? `<ul class="divide-y divide-slate-100 border-t border-slate-100">${up.map((c) => `<li class="px-5 py-3 flex items-center gap-3">
          <span class="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0"><i data-lucide="calendar-off" class="w-4 h-4"></i></span>
          <div class="flex-1 min-w-0"><div class="font-bold text-sm">${esc(dName(doctorById(c.doctor_id)))}</div><div class="text-xs text-slate-500">${fmtDate(c.date)}${c.reason ? ' — ' + esc(c.reason) : ''}</div></div>
          <button data-del-closure="${c.id}" data-cl-doc="${esc(c.doctor_id)}" data-cl-date="${esc(c.date)}" class="text-xs font-bold text-rose-600 hover:underline">${tr('حذف')}</button></li>`).join('')}</ul>`
        : `<div class="px-5 pb-5 text-sm text-slate-500">${tr('لا توجد أيام توقف قادمة.')}</div>`; })()}
      </section>
    </div>
    <div id="atab-users" class="hidden">
      <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="users" class="w-5 h-5 text-brand-700"></i> ${tr('المستخدمون')}</h2></div>
        <div id="adm-users">${users.length ? `<ul class="divide-y divide-slate-100">${users.map((x) => { const xRole = ROLES[x.role] || { label: x.role, icon: 'user' }; return `<li class="px-5 py-3 flex items-center gap-3">
          <span class="w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"><i data-lucide="${xRole.icon}" class="w-4 h-4"></i></span>
          <div class="flex-1 min-w-0"><div class="font-bold text-sm truncate">${esc(x.name)}</div><div class="text-xs text-slate-500" dir="ltr">${esc(x.phone)}</div>${x.role === 'doctor' && x.doctorId ? `<div class="text-xs text-slate-500">${esc(dName(ALL_DOCTORS.find((d) => d.id === x.doctorId) || { name: '' }))}</div>` : ''}</div>
          <span class="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 px-2.5 py-0.5 text-xs font-semibold">${tr(xRole.label)}</span>
          ${x.phone === u.phone ? '' : `<button data-del="${esc(x.phone)}" class="text-xs font-bold text-rose-600 hover:underline">${tr('حذف')}</button>`}</li>`; }).join('')}</ul>`
        : `<div class="p-8 text-center text-slate-500 text-sm">${tr('لا يوجد مستخدمون بعد.')}</div>`}</div>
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
  el.querySelector('#adm-logout').onclick = () => { logoutUser(); toast(tr('تم تسجيل الخروج'), 'ok'); location.hash = '#/'; };
  el.querySelector('#adm-save-hours').onclick = async () => {
    const open_time = el.querySelector('#adm-open').value || '08:00';
    const close_time = el.querySelector('#adm-close').value || '17:00';
    const waIn = el.querySelector('#adm-wa');
    const whatsapp = waIn ? waIn.value.trim() : '';
    const dfIn = el.querySelector('#adm-dfee');
    let delivery_fee = 0;
    if (dfIn) { const v = parseInt(dfIn.value, 10); if (Number.isFinite(v) && v >= 0) delivery_fee = v; }
    try {
      await sb('clinic_settings?id=eq.1', { method: 'PATCH', body: { whatsapp, delivery_fee, open_time, close_time, updated_at: Date.now() } });
      await loadClinicSettings();
      logAudit('settings_update', 'clinic_settings', '1', 'open=' + open_time + ' close=' + close_time + ' fee=' + delivery_fee + (whatsapp ? ' wa=set' : ' wa=empty'));
      toast(tr('تم حفظ أوقات العمل'), 'ok'); mountAdmin(el);
    } catch (e) { toast(tr('تعذّر حفظ الإعدادات'), 'err'); }
  };
  el.querySelectorAll('[data-wa-doc]').forEach((b) => (b.onclick = () => {
    const d = admDoctors.find((x) => x.id === b.dataset.waDoc);
    if (d && d.pro_phone) openWa(d.pro_phone, tr('السلام عليكم {name} — إدارة منصة دقّة', { name: dName(d) }));
  }));
  el.querySelector('#adm-doc-add').onclick = async () => {
    const name = el.querySelector('#adm-doc-name').value.trim();
    const spec = el.querySelector('#adm-doc-spec').value.trim();
    const icon = el.querySelector('#adm-doc-icon').value;
    if (name.length < 3 || spec.length < 2) { toast(tr('أدخل اسم الطبيب واختصاصه'), 'err'); return; }
    try {
      const sort = admDoctors.reduce((m, d) => Math.max(m, d.sort || 0), 0) + 1;
      const newId = 'd' + Date.now().toString(36);
      await sb('doctors', { method: 'POST', body: { id: newId, name, spec, icon, active: true, sort } });
      logAudit('doctor_add', 'doctor', newId, name + ' — ' + spec);
      await loadDoctors();
      toast(tr('تمت إضافة الطبيب'), 'ok'); mountAdmin(el);
    } catch (e) { toast(tr('تعذّرت الإضافة'), 'err'); }
  };
  el.querySelectorAll('[data-toggle-doc]').forEach((b) => (b.onclick = async () => {
    const d = admDoctors.find((x) => x.id === b.dataset.toggleDoc) || ALL_DOCTORS.find((x) => x.id === b.dataset.toggleDoc);
    if (!d) return;
    try {
      await sb('doctors?id=eq.' + encodeURIComponent(d.id), { method: 'PATCH', body: { active: d.active === false } });
      logAudit(d.active === false ? 'doctor_activate' : 'doctor_deactivate', 'doctor', d.id, d.name);
      await loadDoctors();
      toast(tr(d.active === false ? 'تم تفعيل الطبيب' : 'تم إيقاف الطبيب'), 'ok'); mountAdmin(el);
    } catch (e) { toast(tr('تعذّر التعديل'), 'err'); }
  }));
  el.querySelectorAll('[data-del-doc]').forEach((b) => (b.onclick = async () => {
    const d = admDoctors.find((x) => x.id === b.dataset.delDoc) || ALL_DOCTORS.find((x) => x.id === b.dataset.delDoc);
    if (!d || !confirm(tr('حذف {name} نهائيًا من القائمة؟', { name: dName(d) }))) return;
    try {
      await sb('doctors?id=eq.' + encodeURIComponent(d.id), { method: 'DELETE' });
      logAudit('doctor_delete', 'doctor', d.id, d.name);
      await loadDoctors();
      toast(tr('تم حذف الطبيب'), 'ok'); mountAdmin(el);
    } catch (e) { toast(tr('تعذّر الحذف'), 'err'); }
  }));
  const clAdd = el.querySelector('#adm-cl-add');
  if (clAdd) clAdd.onclick = async () => {
    const doctorId = el.querySelector('#adm-cl-doc').value;
    const date = el.querySelector('#adm-cl-date').value;
    const reason = el.querySelector('#adm-cl-reason').value.trim();
    if (!doctorId || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { toast(tr('اختر الطبيب والتاريخ'), 'err'); return; }
    try {
      await sb('closures', { method: 'POST', body: { doctor_id: doctorId, date, reason: reason || null, created_at: Date.now() } });
      logAudit('closure_add', 'closure', doctorId + '|' + date, reason || '');
      toast(tr('تمت إضافة يوم التوقف'), 'ok'); mountAdmin(el);
    } catch (e) { toast(tr('تعذّرت الإضافة'), 'err'); }
  };
  el.querySelectorAll('[data-del-closure]').forEach((b) => (b.onclick = async () => {
    if (!confirm(tr('حذف يوم التوقف هذا؟'))) return;
    try {
      await sb('closures?id=eq.' + encodeURIComponent(b.dataset.delClosure), { method: 'DELETE' });
      logAudit('closure_remove', 'closure', b.dataset.clDoc + '|' + b.dataset.clDate, '');
      toast(tr('تم حذف يوم التوقف'), 'ok'); mountAdmin(el);
    } catch (e) { toast(tr('تعذّر الحذف'), 'err'); }
  }));
  el.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => {
    if (!confirm(tr('حذف هذا المستخدم نهائيًا؟'))) return;
    try { await deleteUser(b.dataset.del); logAudit('user_delete', 'user', b.dataset.del, ''); toast(tr('تم حذف المستخدم'), 'ok'); mountAdmin(el); }
    catch (e) { toast(tr('تعذّر الحذف'), 'err'); }
  }));
}

// ================= لوحة مالك المنصة (مخفية — لا تظهر في أي قائمة) =================
export function mountOwner(el) {
  const u = currentUser();
  if (!u || u.role !== 'platform') { location.hash = '#/auth'; return; }
  el.innerHTML = `<div class="p-10 text-center text-slate-500 text-sm">${tr('جارٍ تحميل لوحة المنصة…')}</div>`;
  loadOwner(el, u);
}

const AUDIT_ACTIONS = { create_account: 'إنشاء حساب (من الإدارة)', pro_file_save: 'حفظ ملف مهني', doctor_add: 'إضافة طبيب', doctor_activate: 'تفعيل طبيب', doctor_deactivate: 'إيقاف طبيب', doctor_delete: 'حذف طبيب', user_delete: 'حذف مستخدم', lead_accept: 'قبول طلب انضمام', lead_reject: 'رفض طلب انضمام', settings_update: 'تحديث إعدادات العيادة', delivery_fee: 'تعديل رسوم توصيل', confirm: 'تأكيد حجز', reject: 'رفض حجز', arrive: 'تسجيل وصول', complete: 'إنهاء زيارة', reschedule: 'إعادة جدولة', checkin: 'تسجيل حضور (QR)', cancel: 'إلغاء حجز', noshow: 'عدم حضور', closure_add: 'إضافة يوم توقف', closure_remove: 'حذف يوم توقف', whatsapp_open: 'فتح واتساب', delivery_new: 'طلب توصيل جديد', delivery_accepted: 'قبول طلب توصيل', delivery_picked: 'استلام طلب توصيل', delivery_delivered: 'إتمام طلب توصيل', delivery_cancelled: 'إلغاء طلب توصيل' };

async function loadOwner(el, u) {
  let leads = [], users = [], bkCount = 0;
  try { leads = await sb('clinic_leads?select=*&order=created_at.desc'); } catch (e) {}
  try { users = await fetchUsers(); } catch (e) {}
  try { const cnt = await sb('bookings?select=count'); if (cnt && cnt[0] && typeof cnt[0].count === 'number') bkCount = cnt[0].count; else throw new Error('no aggregate'); }
  catch (e) { try { const bk = await sb('bookings?select=ref'); bkCount = bk.length; } catch (e2) {} }
  let proDoctors = [], auditRows = [];
  try { proDoctors = await sb('doctors?select=*&order=sort.asc'); } catch (e) {}
  try { auditRows = await sb('audit_log?select=*&order=ts.desc&limit=100'); } catch (e) {}
  let dlRows = [], dlTotal = null;
  try { dlRows = await sb('deliveries?select=id,status,created_at'); } catch (e) {}
  try { const dcnt = await sb('deliveries?select=count'); if (dcnt && dcnt[0] && typeof dcnt[0].count === 'number') dlTotal = dcnt[0].count; } catch (e) { /* يبقى عدّ القائمة */ }
  const dlStartToday = Date.parse(algiersNow().date + 'T00:00:00+01:00');
  const dlToday = dlRows.filter((d) => (d.created_at || 0) >= dlStartToday).length;
  const dlDelivered = dlRows.filter((d) => d.status === 'delivered').length;
  if (!el.isConnected) return;
  const newLeads = leads.filter((l) => (l.status || 'new') === 'new').length;
  const LEAD_ST = { new: ['جديد', 'border-amber-200 bg-amber-50 text-amber-700'], accepted: ['مقبول', 'border-emerald-200 bg-emerald-50 text-emerald-700'], rejected: ['مرفوض', 'border-slate-200 bg-slate-50 text-slate-500'] };
  const dstr = (ms) => { try { return new Date(ms).toLocaleDateString(document.documentElement.lang || 'ar'); } catch (e) { return ''; } };
  el.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div><h1 class="text-2xl font-extrabold flex items-center gap-2"><i data-lucide="crown" class="w-6 h-6 text-brand-700"></i> ${tr('لوحة مالك المنصة')}</h1>
      <p class="text-sm text-slate-500 mt-0.5">${esc(u.name)} — ${tr('هذه اللوحة لا تظهر لأي زائر؛ تصلها بدخولك العادي فقط')}</p></div>
      <button id="own-logout" class="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-rose-600 border border-slate-200 rounded-lg px-3 py-2 bg-white"><i data-lucide="log-out" class="w-4 h-4"></i> ${tr('خروج')}</button>
    </div>
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
      ${[['inbox', tr('طلبات انضمام جديدة'), newLeads, 'text-amber-600 bg-amber-50'], ['building-2', tr('كل طلبات العيادات'), leads.length, 'text-brand-700 bg-brand-50'], ['users', tr('كل المستخدمين'), users.length, 'text-sky-600 bg-sky-50'], ['calendar-check', tr('كل الحجوزات'), bkCount, 'text-emerald-600 bg-emerald-50']].map(([icon, label, n, c]) => `
      <div class="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3"><span class="w-11 h-11 rounded-xl flex items-center justify-center ${c}"><i data-lucide="${icon}" class="w-5 h-5"></i></span>
      <div><div class="text-2xl font-extrabold leading-none">${n}</div><div class="text-xs font-semibold text-slate-500 mt-1">${label}</div></div></div>`).join('')}
    </div>
    <div class="grid grid-cols-3 gap-3 mb-6">
      ${[['bike', tr('طلبات التوصيل'), dlTotal !== null ? dlTotal : dlRows.length, 'text-brand-700 bg-brand-50'], ['package', tr('توصيلات اليوم'), dlToday, 'text-sky-600 bg-sky-50'], ['package-check', tr('تم توصيلها'), dlDelivered, 'text-emerald-600 bg-emerald-50']].map(([icon, label, n, c]) => `
      <div class="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3"><span class="w-11 h-11 rounded-xl flex items-center justify-center ${c}"><i data-lucide="${icon}" class="w-5 h-5"></i></span>
      <div><div class="text-2xl font-extrabold leading-none">${n}</div><div class="text-xs font-semibold text-slate-500 mt-1">${label}</div></div></div>`).join('')}
    </div>
    <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden mb-5">
      <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="building-2" class="w-5 h-5 text-brand-700"></i> ${tr('طلبات انضمام العيادات')}</h2></div>
      ${leads.length ? `<ul class="divide-y divide-slate-100">${leads.map((l) => { const _lst = LEAD_ST[l.status || 'new'] || LEAD_ST.new; const st = [tr(_lst[0]), _lst[1]]; return `<li class="px-5 py-3.5 flex items-center gap-3 flex-wrap">
        <span class="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><i data-lucide="building-2" class="w-5 h-5"></i></span>
        <div class="flex-1 min-w-[180px]"><div class="font-bold text-sm">${esc(l.clinic)} — ${esc(l.wilaya)}</div><div class="text-xs text-slate-500">${esc(l.contact)} · <span dir="ltr">${esc(l.phone)}</span> · ${dstr(l.created_at)}</div></div>
        <span class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${st[1]}">${st[0]}</span>
        ${(l.status || 'new') === 'new' ? `<button data-lead-ok="${l.id}" class="text-xs font-bold text-emerald-700 hover:underline">${tr('قبول')}</button><button data-lead-no="${l.id}" class="text-xs font-bold text-rose-600 hover:underline">${tr('رفض')}</button>` : ''}</li>`; }).join('')}</ul>`
      : `<div class="p-8 text-center text-slate-500 text-sm">${tr('لا توجد طلبات بعد — تصل من صفحة «للعيادات — انضم إلى المنصة».')}</div>`}
    </section>
    <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden mb-5">
      <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="user-plus" class="w-5 h-5 text-brand-700"></i> ${tr('إضافة حساب')}</h2></div>
      <form id="own-add-user" class="p-5 space-y-3">
        <div class="grid sm:grid-cols-2 gap-3">
          <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('الاسم الكامل')}</span><input id="ou-name" class="field" maxlength="60" autocomplete="off"></label>
          <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('رقم الهاتف')}</span><input id="ou-phone" class="field" dir="ltr" style="text-align:right" inputmode="tel" placeholder="05 50 12 34 56"></label>
          <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('كلمة السر')}</span><input id="ou-pass" type="password" class="field" placeholder="${tr('6 أحرف على الأقل')}"></label>
          <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('نوع الحساب')}</span>
            <select id="ou-role" class="field">${['admin', 'reception', 'doctor', 'courier'].map((k) => `<option value="${k}">${tr(ROLES[k].label)}</option>`).join('')}</select></label>
        </div>
        <label id="ou-doc-wrap" class="block hidden"><span class="block text-sm font-bold mb-1.5">${tr('أنت أي طبيب؟')}</span>
          <select id="ou-doctor" class="field">${ALL_DOCTORS.map((d) => `<option value="${d.id}">${esc(dName(d))} — ${esc(specL(d.spec))}</option>`).join('')}</select></label>
        <div id="ou-err" class="text-sm font-semibold text-rose-700 hidden"></div>
        <button class="bg-brand-700 hover:bg-brand-800 text-white text-sm font-bold rounded-xl px-5 py-3">${tr('إنشاء الحساب')}</button>
        <p class="text-xs text-slate-500 leading-relaxed">${tr('حسابات الطاقم والمديرين تُنشأ من هنا فقط — التسجيل العام للمرضى فقط')}</p>
      </form>
    </section>
    <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden mb-5">
      <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="users" class="w-5 h-5 text-brand-700"></i> ${tr('مستخدمو المنصة حسب النوع')}</h2></div>
      <div class="p-5 flex flex-wrap gap-2">${Object.entries(ROLES).map(([k, r]) => `<span class="inline-flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-full px-3.5 py-1.5 text-sm font-bold">${tr(r.label)} <span class="text-brand-700">${users.filter((x) => x.role === k).length}</span></span>`).join('')}</div>
    </section>
    <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden mb-5">
      <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="id-card" class="w-5 h-5 text-brand-700"></i> ${tr('الملفات المهنية للأطباء')}</h2>
      <p class="text-xs text-slate-500 mt-0.5">${tr('بيانات الترخيص سرية: تظهر هنا وللطبيب نفسه فقط، ولا تظهر للزوار أبدًا.')}</p></div>
      ${proDoctors.length ? `<ul class="divide-y divide-slate-100">${proDoctors.map((d) => `<li class="px-5 py-3.5">
        <div class="flex items-center gap-3 flex-wrap">
          <span class="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><i data-lucide="${esc(d.icon || 'stethoscope')}" class="w-5 h-5"></i></span>
          <div class="flex-1 min-w-[160px]"><div class="font-bold text-sm">${esc(dName(d))}</div><div class="text-xs text-slate-500">${esc(specL(d.spec))}</div></div>
          ${d.verified
            ? `<span class="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 px-2.5 py-0.5 text-xs font-semibold"><i data-lucide="badge-check" class="w-3.5 h-3.5"></i>${tr('موثّق')}</span>`
            : `<span class="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 text-slate-500 px-2.5 py-0.5 text-xs font-semibold">${tr('غير موثّق')}</span>`}
          <button data-pf-toggle="${d.id}" class="text-xs font-bold text-brand-700 hover:underline">${tr('تعديل الملف')}</button>
        </div>
        <form data-pf-form="${d.id}" class="hidden mt-4 bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
          <div class="grid sm:grid-cols-2 gap-3">
            <label class="block"><span class="block text-xs font-bold mb-1">${tr('رقم التسجيل في عمادة الأطباء')}</span><input data-pf="ordre_number" class="field" dir="ltr" style="text-align:right" value="${esc(d.ordre_number || '')}"></label>
            <label class="block"><span class="block text-xs font-bold mb-1">${tr('قسم العمادة')}</span><input data-pf="ordre_section" class="field" value="${esc(d.ordre_section || '')}"></label>
            <label class="block"><span class="block text-xs font-bold mb-1">${tr('الشهادة / الدبلوم')}</span><input data-pf="diploma" class="field" value="${esc(d.diploma || '')}"></label>
            <label class="block"><span class="block text-xs font-bold mb-1">${tr('شهادة الاختصاص')}</span><input data-pf="specialty_cert" class="field" value="${esc(d.specialty_cert || '')}"></label>
            <label class="block"><span class="block text-xs font-bold mb-1">${tr('ولاية الممارسة')}</span><input data-pf="practice_wilaya" class="field" value="${esc(d.practice_wilaya || '')}"></label>
            <label class="block"><span class="block text-xs font-bold mb-1">${tr('عنوان الممارسة')}</span><input data-pf="practice_address" class="field" value="${esc(d.practice_address || '')}"></label>
            <label class="block"><span class="block text-xs font-bold mb-1">${tr('الهاتف المهني / واتساب')}</span><input data-pf="pro_phone" class="field" dir="ltr" style="text-align:right" inputmode="tel" value="${esc(d.pro_phone || '')}"></label>
            <label class="block"><span class="block text-xs font-bold mb-1">${tr('سنوات الخبرة')}</span><input data-pf="experience_years" type="number" min="0" max="60" class="field" value="${d.experience_years ?? ''}"></label>
          </div>
          <label class="block"><span class="block text-xs font-bold mb-1">${tr('نبذة مهنية')}</span><textarea data-pf="bio" class="field" rows="2" maxlength="400">${esc(d.bio || '')}</textarea></label>
          <label class="flex items-center gap-2 text-sm font-bold cursor-pointer"><input data-pf="verified" type="checkbox" class="w-4 h-4 accent-emerald-600" ${d.verified ? 'checked' : ''}> ${tr('موثّق')} — ${tr('شاهدت شهادة التسجيل في العمادة')}${d.verified_at ? ` <span class="text-xs text-slate-500 font-semibold">(${dstr(d.verified_at)})</span>` : ''}</label>
          <button class="bg-brand-700 hover:bg-brand-800 text-white text-sm font-bold rounded-xl px-5 py-2.5">${tr('حفظ الملف المهني')}</button>
        </form>
      </li>`).join('')}</ul>`
      : `<div class="p-8 text-center text-slate-500 text-sm">${tr('لا يوجد أطباء بعد.')}</div>`}
    </section>
    <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div class="px-5 py-4 border-b border-slate-100"><h2 class="font-extrabold flex items-center gap-2"><i data-lucide="scroll-text" class="w-5 h-5 text-brand-700"></i> ${tr('سجل العمليات')}</h2>
      <p class="text-xs text-slate-500 mt-0.5">${tr('آخر 100 عملية — للقراءة فقط، لا يُعدَّل ولا يُحذف منه شيء.')}</p></div>
      ${auditRows.length ? `<div class="overflow-x-auto"><table class="w-full text-sm min-w-[640px]"><thead><tr class="text-slate-500 text-xs border-b border-slate-100"><th class="text-right font-bold px-5 py-3">${tr('الوقت')}</th><th class="text-right font-bold px-3 py-3">${tr('الدور')}</th><th class="text-right font-bold px-3 py-3">${tr('العملية')}</th><th class="text-right font-bold px-3 py-3">${tr('العنصر')}</th><th class="text-right font-bold px-5 py-3">${tr('التفاصيل')}</th></tr></thead>
      <tbody class="divide-y divide-slate-100">${auditRows.map((a) => `<tr><td class="px-5 py-2.5 text-xs text-slate-500 whitespace-nowrap" dir="ltr" style="text-align:right">${new Date(a.ts).toLocaleString(document.documentElement.lang || 'ar')}</td><td class="px-3 py-2.5 font-bold text-xs">${a.actor_role ? tr((ROLES[a.actor_role] || {}).label || a.actor_role) : tr('زائر')}</td><td class="px-3 py-2.5 text-xs font-bold">${tr(AUDIT_ACTIONS[a.action] || a.action)}</td><td class="px-3 py-2.5 text-xs" dir="ltr" style="text-align:right">${esc(a.entity || '')}${a.entity_id ? ' · ' + esc(a.entity_id) : ''}</td><td class="px-5 py-2.5 text-xs text-slate-500">${esc(a.details || '')}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="p-8 text-center text-slate-500 text-sm">${tr('لا توجد عمليات مسجلة بعد.')}</div>`}
    </section>`;
  refreshIcons();
  el.querySelector('#own-logout').onclick = () => { logoutUser(); toast(tr('تم تسجيل الخروج'), 'ok'); location.hash = '#/'; };
  const ouRole = el.querySelector('#ou-role');
  const ouDocWrap = el.querySelector('#ou-doc-wrap');
  if (ouRole && ouDocWrap) {
    const syncOuDoc = () => ouDocWrap.classList.toggle('hidden', ouRole.value !== 'doctor');
    ouRole.addEventListener('change', syncOuDoc);
    syncOuDoc();
  }
  const ouForm = el.querySelector('#own-add-user');
  if (ouForm) ouForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ouErr = el.querySelector('#ou-err');
    const ouFail = (m) => { ouErr.textContent = m; ouErr.classList.remove('hidden'); };
    const name = el.querySelector('#ou-name').value.trim();
    const phone = normPhone(el.querySelector('#ou-phone').value);
    const pass = el.querySelector('#ou-pass').value;
    const role = ouRole.value;
    const doctorId = role === 'doctor' ? el.querySelector('#ou-doctor').value : null;
    if (name.length < 3) return ouFail(tr('أدخل الاسم الكامل'));
    if (!validPhone(phone)) return ouFail(tr('رقم الهاتف غير صالح'));
    if (pass.length < 6) return ouFail(tr('كلمة السر: 6 أحرف على الأقل'));
    try {
      await createStaffAccount({ name, phone, password: pass, role, doctorId });
      toast(tr('تم إنشاء الحساب'), 'ok');
      mountOwner(el);
    } catch (ex) { ouFail(ex.message); }
  });
  const setLead = async (id, status) => {
    try { await sb('clinic_leads?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body: { status } }); logAudit(status === 'accepted' ? 'lead_accept' : 'lead_reject', 'clinic_lead', id, ''); toast(tr(status === 'accepted' ? 'تم قبول الطلب' : 'تم رفض الطلب'), 'ok'); mountOwner(el); }
    catch (e) { toast(tr('تعذّر التحديث'), 'err'); }
  };
  el.querySelectorAll('[data-lead-ok]').forEach((b) => (b.onclick = () => setLead(b.dataset.leadOk, 'accepted')));
  el.querySelectorAll('[data-lead-no]').forEach((b) => (b.onclick = () => setLead(b.dataset.leadNo, 'rejected')));
  el.querySelectorAll('[data-pf-toggle]').forEach((b) => (b.onclick = () => {
    const f = el.querySelector(`[data-pf-form="${b.dataset.pfToggle}"]`);
    if (f) f.classList.toggle('hidden');
  }));
  el.querySelectorAll('[data-pf-form]').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = f.dataset.pfForm;
    const get = (k) => f.querySelector(`[data-pf="${k}"]`);
    const txt = (k) => { const v = get(k).value.trim(); return v || null; };
    const wasVerified = !!proDoctors.find((d) => d.id === id)?.verified;
    const verified = get('verified').checked;
    const expRaw = get('experience_years').value;
    const patch = {
      ordre_number: txt('ordre_number'),
      ordre_section: txt('ordre_section'),
      diploma: txt('diploma'),
      specialty_cert: txt('specialty_cert'),
      practice_wilaya: txt('practice_wilaya'),
      practice_address: txt('practice_address'),
      pro_phone: txt('pro_phone'),
      bio: txt('bio'),
      experience_years: expRaw === '' ? null : Math.max(0, parseInt(expRaw, 10) || 0),
      verified,
      verified_at: verified ? (wasVerified ? (proDoctors.find((d) => d.id === id)?.verified_at || Date.now()) : Date.now()) : null,
    };
    try {
      await sb('doctors?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body: patch });
      logAudit('pro_file_save', 'doctor', id, 'verified=' + verified);
      await loadDoctors();
      toast(tr('تم حفظ الملف المهني'), 'ok'); mountOwner(el);
    } catch (ex) { toast(tr('تعذّر حفظ الملف المهني'), 'err'); }
  }));
}
