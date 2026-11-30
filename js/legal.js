import { sb, esc, refreshIcons, toast } from './util.js';
import { validPhone, normPhone } from './auth.js';

// صفحات قانونية ومنصة وطنية — مبنية على القانون الجزائري:
// القانون 18-07 (10 جوان 2018) لحماية المعطيات ذات الطابع الشخصي،
// القانون 18-11 (2 جويلية 2018) المتعلق بالصحة (المادة 24: السر الطبي)،
// المادة 301 من قانون العقوبات (إفشاء السر المهني).

const WILAYAS = ['أدرار', 'الشلف', 'الأغواط', 'أم البواقي', 'باتنة', 'بجاية', 'بسكرة', 'بشار', 'البليدة', 'البويرة', 'تمنراست', 'تبسة', 'تلمسان', 'تيارت', 'تيزي وزو', 'الجزائر', 'الجلفة', 'جيجل', 'سطيف', 'سعيدة', 'سكيكدة', 'سيدي بلعباس', 'عنابة', 'قالمة', 'قسنطينة', 'المدية', 'مستغانم', 'المسيلة', 'معسكر', 'ورقلة', 'وهران', 'البيض', 'إليزي', 'برج بوعريريج', 'بومرداس', 'الطارف', 'تندوف', 'تيسمسيلت', 'الوادي', 'خنشلة', 'سوق أهراس', 'تيبازة', 'ميلة', 'عين الدفلى', 'النعامة', 'عين تموشنت', 'غرداية', 'غليزان', 'تيميمون', 'برج باجي مختار', 'أولاد جلال', 'بني عباس', 'عين صالح', 'عين قزام', 'تقرت', 'جانت', 'المغير', 'المنيعة'];

function shell(el, icon, title, sub, body) {
  el.innerHTML = `<div class="max-w-3xl mx-auto">
    <div class="text-center mb-8">
      <div class="w-14 h-14 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-4"><i data-lucide="${icon}" class="w-7 h-7"></i></div>
      <h1 class="text-2xl sm:text-3xl font-extrabold">${title}</h1>
      <p class="text-sm text-slate-500 mt-2">${sub}</p>
    </div>
    <div class="bg-white border border-slate-200 rounded-3xl p-6 sm:p-9 space-y-7 leading-relaxed text-[15px]">${body}</div>
    <div class="text-center mt-6"><a href="#/" class="text-sm font-bold text-brand-700 hover:underline">العودة إلى الرئيسية</a></div>
  </div>`;
  refreshIcons();
  window.scrollTo({ top: 0 });
}

const sec = (t, b) => `<section><h2 class="font-extrabold text-lg mb-2">${t}</h2><div class="text-slate-600 space-y-2">${b}</div></section>`;
const p = (t) => `<p>${t}</p>`;
const ul = (items) => `<ul class="list-disc pr-5 space-y-1.5">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

export function mountPrivacy(el) {
  shell(el, 'shield-check', 'سياسة الخصوصية', 'آخر تحديث: 30 نوفمبر 2026 — تخضع هذه المنصة للقانون الجزائري', `
    ${sec('إطارنا القانوني', p('تُعالج هذه المنصة المعطيات ذات الطابع الشخصي طبقًا لأحكام <b>القانون رقم 18-07 المؤرخ في 10 جوان 2018</b> المتعلق بحماية الأشخاص الطبيعيين في مجال معالجة المعطيات ذات الطابع الشخصي (المعدَّل والمتمَّم بالقانون 25-11 لسنة 2025)، وبما يراعي <b>القانون رقم 18-11 المؤرخ في 2 جويلية 2018</b> المتعلق بالصحة، ولا سيما مادته 24 التي تكرّس حق كل شخص في احترام حياته الخاصة وسرّ معلوماته الطبية.'))}
    ${sec('المعطيات التي نجمعها', ul(['الاسم الكامل ورقم الهاتف عند الحجز أو إنشاء الحساب.', 'بيانات الموعد: الطبيب، التاريخ، الوقت، ونوع الفحص (عام/متابعة).', 'لا تجمع المنصة أي تشخيص أو محتوى طبي: الحجز عندنا بيانات تنظيمية فقط، والملف الطبي يبقى عند العيادة وحدها.']))}
    ${sec('لماذا نعالجها', p('تُستعمل المعطيات حصرًا لتنظيم المواعيد: تأكيد الحجز أو إعادة جدولته من طرف استقبال العيادة، وتمكين الطبيب من رؤية مرضاه المؤكَّدين، وتمكينك من تتبّع حجزك. لا تُستعمل لأي غرض تسويقي، ولا تُباع ولا تُتنازل عنها لأي طرف ثالث.'))}
    ${sec('السر الطبي والمهني', p('كل ما يطّلع عليه طاقم العيادة عبر المنصة يخضع للسر المهني المنصوص عليه في المادة 24 من قانون الصحة والمادة 37 من مدونة أخلاقيات الطب، ويُعدّ إفشاؤه جريمة طبقًا للمادة 301 من قانون العقوبات. الطبيب لا يرى إلا مرضاه، والاستقبال لا يطّلع إلا على ما تقتضيه إدارة المواعيد.'))}
    ${sec('الموافقة والحفظ', p('بإنشاء حساب أو إتمام حجز، أنت توافق صراحة على هذه المعالجة (المادة 7 من القانون 18-07)، ويمكنك سحب موافقتك في أي وقت. تُحفظ البيانات في قواعد مؤمّنة بكلمات سر مشفّرة، ولا تُحفظ أطول مما تقتضيه خدمة المواعيد.'))}
    ${sec('حقوقك', ul(['حق الإعلام المسبق بهوية المسؤول عن المعالجة وأغراضها (المادة 32).', 'حق الاطلاع على بياناتك والحصول على نسخة منها (المادة 34).', 'حق التصحيح والاعتراض وطلب الحذف عبر التواصل مع إدارة العيادة.', 'حق تقديم شكوى لدى السلطة الوطنية لحماية المعطيات ذات الطابع الشخصي.']))}
    ${sec('التخزين المحلي', p('يستعمل متصفحك تخزينًا محليًا محدودًا (حالة الدخول، تفضيل الموسيقى) لا يغادر جهازك، ويمكنك مسحه في أي وقت من إعدادات المتصفح.'))}
  `);
}

export function mountTerms(el) {
  shell(el, 'file-text', 'شروط الاستخدام', 'باستعمالك المنصة أنت توافق على هذه الشروط — القانون الجزائري هو المرجع', `
    ${sec('طبيعة الخدمة', p('المنصة أداة لحجز مواعيد العيادات وتنظيمها. الحجز عبر المنصة طلب موعد، ولا يصير نهائيًا إلا بتأكيد استقبال العيادة. المنصة لا تقدّم أي استشارة أو تشخيص طبي.'))}
    ${sec('الحسابات والأدوار', ul(['كل مستخدم مسؤول عن سرية كلمة سره وعن كل نشاط يتم بحسابه.', 'المريض يدير حجوزاته؛ الاستقبال يؤكد وينظم؛ الطبيب يطّلع على مرضاه المؤكَّدين فقط؛ المدير يدير أطباء عيادته ومستخدميها.', 'يُمنع انتحال صفة الغير أو إنشاء حساب ببيانات غير صحيحة.']))}
    ${sec('التزامات السرية', p('يلتزم كل مهني صحة يستعمل المنصة بالسر الطبي والمهني طبقًا للمادة 24 من القانون 18-11 المتعلق بالصحة والمادة 301 من قانون العقوبات، وبأحكام القانون 18-07 في معالجة المعطيات الشخصية للمرضى.'))}
    ${sec('الإلغاء والتعديل', p('يمكن للمريض إلغاء حجزه قبل الموعد، وللعيادة إعادة جدولة المواعيد عند الضرورة مع إشعار المعني. في حالات الاستعجال الطبي، توجّه مباشرة إلى مصلحة الاستعجالات ولا تنتظر المواعيد.'))}
    ${sec('حدود المسؤولية', p('تبذل المنصة جهدها لضمان استمرارية الخدمة ودقة المواعيد، ولا تتحمل مسؤولية أعطال خارجة عن إرادتها أو قرارات تنظيمية تتخذها العيادة. تبقى العلاقة الطبية بين المريض والعيادة خاضعة لقانون الصحة الجزائري.'))}
    ${sec('تعديل الشروط', p('قد تُحدَّث هذه الشروط عند تطوّر الخدمة أو النصوص القانونية، ويُعلن عن كل تحديث في هذه الصفحة مع تاريخه.'))}
  `);
}

export function mountJoin(el) {
  el.innerHTML = `<div class="max-w-3xl mx-auto">
    <div class="text-center mb-8">
      <div class="w-14 h-14 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-4"><i data-lucide="building-2" class="w-7 h-7"></i></div>
      <h1 class="text-2xl sm:text-3xl font-extrabold">انضم إلى المنصة — للعيادات</h1>
      <p class="text-sm text-slate-500 mt-2 leading-relaxed">منصة جزائرية واحدة لحجز المواعيد، مفتوحة للعيادات في <b>كل ولايات الوطن</b>.<br>صفحة خاصة بعيادتك، أطباؤك، استقبالك، وحجوزات مرضاك — بتجربة مجانية أولى.</p>
    </div>
    <div class="grid sm:grid-cols-3 gap-3 mb-6">
      ${[['calendar-check', 'حجز بلا فوضى', 'مواعيد منظمة بلا حجوزات مزدوجة'], ['users', 'أدوار واضحة', 'مريض، استقبال، طبيب، مدير — لكلٍّ واجهته'], ['shield-check', 'خصوصية محمية', 'طبقًا للقانونين 18-07 و18-11']].map(([i, t, d]) => `
      <div class="bg-white border border-slate-200 rounded-2xl p-4 text-center"><span class="w-11 h-11 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-2"><i data-lucide="${i}" class="w-5 h-5"></i></span><div class="font-extrabold text-sm">${t}</div><div class="text-xs text-slate-500 mt-1 leading-relaxed">${d}</div></div>`).join('')}
    </div>
    <form id="join-f" class="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-3">
      <h2 class="font-extrabold text-lg">طلب انضمام عيادة</h2>
      <label class="block"><span class="block text-sm font-bold mb-1.5">اسم العيادة</span><input id="j-clinic" class="field" maxlength="80" placeholder="مثال: عيادة النور"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">الولاية</span>
        <select id="j-wilaya" class="field">${WILAYAS.map((w, i) => `<option value="${w}">${String(i + 1).padStart(2, '0')} — ${w}</option>`).join('')}</select></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">اسم المسؤول</span><input id="j-contact" class="field" maxlength="60" placeholder="الاسم الكامل"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">رقم الهاتف</span><input id="j-phone" class="field" dir="ltr" style="text-align:right" inputmode="tel" placeholder="05 50 12 34 56"></label>
      <div id="j-err" class="text-sm font-semibold text-rose-700 hidden"></div>
      <div id="j-ok" class="text-sm font-semibold text-emerald-700 hidden"></div>
      <button class="w-full bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl py-3 transition-colors">أرسل طلب الانضمام</button>
      <p class="text-xs text-slate-500 text-center">بإرسالك الطلب أنت توافق على <a href="#/privacy" class="font-bold text-brand-700 hover:underline">سياسة الخصوصية</a> الخاصة بالمنصة.</p>
    </form>
  </div>`;
  refreshIcons();
  window.scrollTo({ top: 0 });
  const err = el.querySelector('#j-err'), ok = el.querySelector('#j-ok');
  el.querySelector('#join-f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const clinic = el.querySelector('#j-clinic').value.trim();
    const contact = el.querySelector('#j-contact').value.trim();
    const phone = normPhone(el.querySelector('#j-phone').value);
    err.classList.add('hidden'); ok.classList.add('hidden');
    if (clinic.length < 3 || contact.length < 3 || !validPhone(phone)) { err.textContent = 'تحقق من الحقول: اسم العيادة والمسؤول ورقم هاتف صحيح'; err.classList.remove('hidden'); return; }
    try {
      await sb('clinic_leads', { method: 'POST', body: { id: 'L' + Date.now().toString(36), clinic, wilaya: el.querySelector('#j-wilaya').value, contact, phone, created_at: Date.now() } });
      ok.textContent = 'وصلنا طلبك، شكرًا. سنتصل بك لتفعيل عيادتك في المنصة.';
      ok.classList.remove('hidden');
      e.target.reset();
      toast('تم إرسال طلب الانضمام', 'ok');
    } catch (ex) { err.textContent = 'تعذّر الإرسال، أعد المحاولة'; err.classList.remove('hidden'); }
  });
}
