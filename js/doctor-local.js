// ============================================================
// doctor-local.js — ملفات المرضى المحلية للطبيب
// قانون معماري صارم: المحتوى الطبي (التشخيصات، ملاحظات الزيارات،
// الوصفات) يعيش فقط في IndexedDB على جهاز الطبيب نفسه، ولا يُرسل
// أبدًا إلى أي خادم. هذا الملف لا يحتوي أي استدعاء شبكي إطلاقًا.
// التشفير: كل السجلات مشفرة عند السكون (AES-GCM) بمفتاح مشتق من
// كلمة سر محلية يختارها الطبيب (PBKDF2/SHA-256). المفتاح يبقى في
// ذاكرة الوحدة فقط ولا يُحفظ أبدًا — المنصة لا تملك المفتاح.
// ============================================================
import { esc, toast, refreshIcons } from './util.js';
import { tr, LOCALE } from './i18n.js';

const DB_NAME = 'daqqa_doctor_local';
const VERIFY_TEXT = 'daqqa-ok';
const PBKDF2_ITERATIONS = 200000;

// ---------- أدوية شائعة (أسماء علمية فقط) لقائمة الاقتراحات ----------
const MEDS = ['Paracétamol', 'Amoxicilline', 'Ibuprofène', 'Amoxicilline/Acide clavulanique', 'Azithromycine', 'Cetirizine', 'Oméprazole', 'Metformine', 'Amlodipine', 'Atorvastatine', 'Salbutamol', 'Prednisolone', 'Diclofénac', 'Paracétamol/Codéine', 'Ciprofloxacine', 'Métronidazole', 'Fluconazole', 'Loratadine', 'Ranitidine', 'Esoméprazole', 'Losartan', 'Bisoprolol', 'Furosémide', 'Spironolactone', 'Insuline', 'Vitamine D', 'Fer', 'Acide folique', 'Magnésium', 'Zinc', 'Probiotiques', 'Sérum physiologique', 'Bétadine', 'Pommade ophtalmique', 'Collyre', 'Sirop antitussif', 'Chlorhexidine', 'Hydrocortisone crème', 'Kétoconazole crème'];
const FREQS = ['مرة في اليوم', 'مرتين في اليوم', '3 مرات في اليوم', '4 مرات في اليوم', 'عند الحاجة', 'قبل النوم', 'صباحًا', 'مساءً'];
const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

// ---------- غلاف وعود بسيط حول IndexedDB ----------
let _db = null;
function openDb() {
  if (_db) return Promise.resolve(_db);
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('indexedDB unavailable'));
    let req;
    try { req = indexedDB.open(DB_NAME, 1); } catch (e) { return reject(e); }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('patients')) db.createObjectStore('patients', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('visits')) db.createObjectStore('visits', { autoIncrement: true }).createIndex('patientKey', 'patientKey', { unique: false });
      if (!db.objectStoreNames.contains('prescriptions')) db.createObjectStore('prescriptions', { autoIncrement: true }).createIndex('patientKey', 'patientKey', { unique: false });
    };
    req.onsuccess = () => { _db = req.result; resolve(_db); };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('indexedDB blocked'));
  });
}
function reqDone(req) {
  return new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
}
async function getAll(store) {
  const db = await openDb();
  return (await reqDone(db.transaction(store, 'readonly').objectStore(store).getAll())) || [];
}
async function getOne(store, key) {
  const db = await openDb();
  return reqDone(db.transaction(store, 'readonly').objectStore(store).get(key));
}
async function putOne(store, val) {
  const db = await openDb();
  return reqDone(db.transaction(store, 'readwrite').objectStore(store).put(val));
}
async function putWithKey(store, val, key) {
  const db = await openDb();
  return reqDone(db.transaction(store, 'readwrite').objectStore(store).put(val, key));
}
async function addOne(store, val) {
  const db = await openDb();
  return reqDone(db.transaction(store, 'readwrite').objectStore(store).add(val));
}
async function getByIndex(store, idx, key) {
  const db = await openDb();
  return (await reqDone(db.transaction(store, 'readonly').objectStore(store).index(idx).getAll(key))) || [];
}
async function getAllEntries(store) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const out = [];
    const req = db.transaction(store, 'readonly').objectStore(store).openCursor();
    req.onsuccess = () => { const c = req.result; if (!c) return resolve(out); out.push({ k: c.primaryKey, v: c.value }); c.continue(); };
    req.onerror = () => reject(req.error);
  });
}

// ---------- أدوات Base64 ----------
function bufToB64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(s);
}
function b64ToBytes(b64) {
  const s = atob(String(b64 || ''));
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return bytes;
}

// ---------- التشفير (WebCrypto: PBKDF2 + AES-GCM) ----------
async function deriveKeyFromPass(pass, saltBytes) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBytes, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}
async function encryptText(key, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text));
  const out = new Uint8Array(iv.length + ct.byteLength);
  out.set(iv, 0);
  out.set(new Uint8Array(ct), iv.length);
  return bufToB64(out.buffer);
}
async function decryptText(key, b64) {
  const raw = b64ToBytes(b64);
  const iv = raw.subarray(0, 12);
  const ct = raw.subarray(12);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new TextDecoder().decode(pt);
}

// ---------- أدوات عرض ----------
const fmtTs = (ts) => new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ts));
function ageOf(birthYear) {
  const y = parseInt(birthYear, 10);
  if (!y) return null;
  const a = new Date().getFullYear() - y;
  return a >= 0 && a < 130 ? a : null;
}

// ============================================================
// وحدة واجهة ملفات المرضى المحلية — تُنشأ عند الطلب فقط (تحميل كسول)
// ctx: { doctorId, getProfile(), fallbackName, fallbackSpec }
// ============================================================
export function createDoctorLocal(container, ctx) {
  const doctorId = String(ctx.doctorId || '');
  const prefix = doctorId + ':';
  const pkey = (phone) => prefix + String(phone || '').trim();
  const state = { dbReady: false, unavailable: false, hasKey: false, unlocked: false, mode: 'list', search: '', patients: [], lastVisit: {}, current: null, visits: [], prescriptions: [], showNew: false, editing: false, showVisit: false, showRx: false, pendingPatient: null };

  // مفتاح التشفير — في ذاكرة الوحدة فقط، لا يُحفظ في أي مكان
  let _key = null;

  // ---------- سجل المفتاح المحلي (ملح + رمز تحقق فقط، بلا المفتاح نفسه) ----------
  const keyStorageId = 'daqqa_local_key_' + doctorId;
  function readKeyRecord() {
    try { const raw = localStorage.getItem(keyStorageId); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function writeKeyRecord(rec) {
    try { localStorage.setItem(keyStorageId, JSON.stringify(rec)); } catch (e) {}
  }

  // ---------- تشفير/فك تشفير أجساد السجلات ----------
  // التخزين: المرضى { key, doctorId, _enc } — الزيارات/الوصفات { patientKey, _enc }
  // المفاتيح والفهارس تبقى نصًا صريحًا لتعمل عمليات البحث، والجسم وحده مشفر.
  async function encPatient(p) {
    return { key: p.key, doctorId: p.doctorId, _enc: await encryptText(_key, JSON.stringify(p)) };
  }
  async function encChild(rec) {
    return { patientKey: rec.patientKey, _enc: await encryptText(_key, JSON.stringify(rec)) };
  }
  async function decRecord(rec) {
    if (!rec) return rec;
    if (rec._enc) return JSON.parse(await decryptText(_key, rec._enc));
    return rec; // سجل صريح قديم (قبل تفعيل التشفير) — يُقرأ كما هو
  }
  async function decSafe(rec) {
    try { return await decRecord(rec); } catch (e) { return null; }
  }

  // ---------- الإقلاع وكلمة السر المحلية ----------
  async function init() {
    if (state.unavailable || state.dbReady) { if (state.dbReady) render(); return; }
    try {
      if (typeof indexedDB === 'undefined' || !window.crypto || !crypto.subtle) throw new Error('unavailable');
      await openDb();
      state.dbReady = true;
      state.hasKey = !!readKeyRecord();
    } catch (e) { state.unavailable = true; }
    render();
  }

  async function afterUnlock() {
    state.unlocked = true;
    await migratePlaintext();
    await refreshPatients();
    render();
    if (state.pendingPatient) {
      const pp = state.pendingPatient;
      state.pendingPatient = null;
      await openPatient(pp.phone, pp.name);
    }
  }

  async function setupKey(pass) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKeyFromPass(pass, salt);
    const verify = await encryptText(key, VERIFY_TEXT);
    writeKeyRecord({ salt: bufToB64(salt.buffer), verify });
    state.hasKey = true;
    _key = key;
    await afterUnlock();
    toast(tr('تم تفعيل تشفير ملفاتك'), 'ok');
  }

  async function tryUnlock(pass) {
    const rec = readKeyRecord();
    if (!rec || !rec.salt || !rec.verify) return false;
    try {
      const key = await deriveKeyFromPass(pass, b64ToBytes(rec.salt));
      const ok = await decryptText(key, rec.verify);
      if (ok !== VERIFY_TEXT) return false;
      _key = key;
    } catch (e) { return false; }
    await afterUnlock();
    return true;
  }

  function lockNow() {
    _key = null;
    state.unlocked = false;
    state.current = null;
    state.mode = 'list';
    state.patients = [];
    state.visits = [];
    state.prescriptions = [];
    state.lastVisit = {};
    state.pendingPatient = null;
    state.showNew = false; state.editing = false; state.showVisit = false; state.showRx = false;
    render();
  }

  // ترحيل أي سجلات صريحة قديمة لهذا الطبيب إلى التشفير (تُستدعى بعد كل فتح)
  async function migratePlaintext() {
    if (!_key) return;
    const pats = await getAll('patients');
    for (const p of pats) {
      if (p && p.doctorId === doctorId && !p._enc) await putOne('patients', await encPatient(p));
    }
    for (const store of ['visits', 'prescriptions']) {
      const entries = await getAllEntries(store);
      for (const { k, v } of entries) {
        if (v && !v._enc && String(v.patientKey || '').startsWith(prefix)) {
          await putWithKey(store, await encChild(v), k);
        }
      }
    }
  }

  async function refreshPatients() {
    const all = await getAll('patients');
    const mine = [];
    for (const rec of all) {
      if (!rec || rec.doctorId !== doctorId) continue;
      const p = await decSafe(rec);
      if (p) mine.push(p);
    }
    state.patients = mine.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    const visits = await getAll('visits');
    const last = {};
    for (const rec of visits) {
      if (!rec || !String(rec.patientKey || '').startsWith(prefix)) continue;
      const v = await decSafe(rec);
      if (v) last[v.patientKey] = Math.max(last[v.patientKey] || 0, v.ts || 0);
    }
    state.lastVisit = last;
  }

  async function loadFileData() {
    if (!state.current) return;
    const vs = [];
    for (const rec of await getByIndex('visits', 'patientKey', state.current.key)) { const v = await decSafe(rec); if (v) vs.push(v); }
    state.visits = vs.sort((a, b) => b.ts - a.ts);
    const rs = [];
    for (const rec of await getByIndex('prescriptions', 'patientKey', state.current.key)) { const r = await decSafe(rec); if (r) rs.push(r); }
    state.prescriptions = rs.sort((a, b) => b.ts - a.ts);
  }

  async function openPatient(phone, name) {
    await init();
    if (!state.dbReady || state.unavailable) return;
    if (!state.unlocked) { state.pendingPatient = { phone, name }; render(); return; }
    const key = pkey(phone);
    let p = await decSafe(await getOne('patients', key));
    if (!p) {
      p = { key, doctorId, phone: String(phone || '').trim(), name: name || '', birthYear: '', bloodType: '', allergies: '', chronic: '', notes: '', createdAt: Date.now() };
      await putOne('patients', await encPatient(p));
      await refreshPatients();
    }
    state.current = p;
    state.mode = 'file';
    state.editing = false; state.showVisit = false; state.showRx = false;
    await loadFileData();
    render();
  }

  // ---------- النسخ الاحتياطي ----------
  async function doExport() {
    try {
      const patients = (await getAll('patients')).filter((p) => p && p.doctorId === doctorId);
      const keys = new Set(patients.map((p) => p.key));
      const visits = (await getAll('visits')).filter((v) => v && keys.has(v.patientKey));
      const prescriptions = (await getAll('prescriptions')).filter((r) => r && keys.has(r.patientKey));
      // النسخة تحمل السجلات كما هي مخزنة: مشفرة، ولا تُقرأ إلا بكلمة السر المحلية نفسها
      const payload = { app: 'daqqa-doctor-local', version: 2, encrypted: true, doctorId, exportedAt: Date.now(), patients, visits, prescriptions };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'daqqa-patients-' + doctorId + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast(tr('تم تصدير النسخة الاحتياطية'), 'ok');
    } catch (e) { toast(tr('تعذّر تصدير النسخة الاحتياطية'), 'err'); }
  }

  async function deleteDoctorData() {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const t = db.transaction(['patients', 'visits', 'prescriptions'], 'readwrite');
      const ps = t.objectStore('patients'), vs = t.objectStore('visits'), rs = t.objectStore('prescriptions');
      const pReq = ps.getAll();
      pReq.onsuccess = () => { for (const p of pReq.result || []) if (p && p.doctorId === doctorId) ps.delete(p.key); };
      const clearStore = (store) => {
        const cReq = store.openCursor();
        cReq.onsuccess = () => {
          const cur = cReq.result;
          if (!cur) return;
          const v = cur.value;
          if (v && String(v.patientKey || '').startsWith(prefix)) cur.delete();
          cur.continue();
        };
      };
      clearStore(vs);
      clearStore(rs);
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }

  async function doImport(file) {
    try {
      const data = JSON.parse(await file.text());
      if (!data || !Array.isArray(data.patients)) throw new Error('bad file');
      // الاستيراد يستبدل ملفات هذا الطبيب الحالية بالكامل — تأكيد صريح قبل أي حذف
      if (!window.confirm(tr('استيراد هذه النسخة سيستبدل جميع ملفاتك المحلية الحالية على هذا الجهاز نهائيًا. هل تريد المتابعة؟'))) return;
      const encBackup = data.encrypted === true;
      // تجهيز الصفوف قبل اللمس: النسخة الصريحة القديمة تُشفَّر فورًا بالمفتاح الحالي
      const newPatients = [], newVisits = [], newPrescriptions = [];
      for (const p of data.patients) {
        if (!p || !p.key || !String(p.key).startsWith(prefix)) continue;
        if (encBackup) { if (p._enc) newPatients.push({ key: p.key, doctorId, _enc: p._enc }); }
        else newPatients.push(await encPatient({ ...p, doctorId }));
      }
      for (const v of data.visits || []) {
        if (!v || !String(v.patientKey || '').startsWith(prefix)) continue;
        if (encBackup) { if (v._enc) newVisits.push({ patientKey: v.patientKey, _enc: v._enc }); }
        else newVisits.push(await encChild({ patientKey: v.patientKey, ts: v.ts, reason: v.reason, diagnosis: v.diagnosis, notes: v.notes }));
      }
      for (const r of data.prescriptions || []) {
        if (!r || !String(r.patientKey || '').startsWith(prefix)) continue;
        if (encBackup) { if (r._enc) newPrescriptions.push({ patientKey: r.patientKey, _enc: r._enc }); }
        else newPrescriptions.push(await encChild({ patientKey: r.patientKey, ts: r.ts, items: r.items || [], advice: r.advice }));
      }
      await deleteDoctorData();
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const t = db.transaction(['patients', 'visits', 'prescriptions'], 'readwrite');
        const ps = t.objectStore('patients'), vs = t.objectStore('visits'), rs = t.objectStore('prescriptions');
        for (const p of newPatients) ps.put(p);
        for (const v of newVisits) vs.add(v);
        for (const r of newPrescriptions) rs.add(r);
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      });
      state.current = null;
      state.mode = 'list';
      await refreshPatients();
      if (encBackup && newPatients.length && !state.patients.length) {
        toast(tr('تم الاستيراد، لكن تعذّرت قراءة النسخة — كلمة السر المحلية مختلفة عن كلمة سر هذه النسخة.'), 'err');
      } else {
        toast(tr('تم استيراد النسخة الاحتياطية'), 'ok');
      }
      render();
    } catch (e) { toast(tr('تعذّر استيراد هذا الملف'), 'err'); }
  }

  // ---------- طباعة الوصفة ----------
  function printPrescription(rx) {
    const p = state.current;
    if (!p || !rx) return;
    const prof = (ctx.getProfile && ctx.getProfile()) || {};
    const docName = prof.name || ctx.fallbackName || '';
    const spec = ctx.fallbackSpec || prof.spec || '';
    const age = ageOf(p.birthYear);
    let area = document.getElementById('print-area');
    if (!area) { area = document.createElement('div'); area.id = 'print-area'; document.body.appendChild(area); }
    area.innerHTML = `<div class="rx-sheet" dir="${document.documentElement.dir || 'rtl'}">
      <div class="rx-head">
        <div class="rx-brand">دقّة</div>
        <div class="rx-doc">${esc(docName)}</div>
        ${spec ? `<div class="rx-spec">${esc(spec)}</div>` : ''}
        ${prof.practice_address ? `<div class="rx-meta">${esc(prof.practice_address)}</div>` : ''}
        ${prof.pro_phone ? `<div class="rx-meta"><span dir="ltr">${esc(prof.pro_phone)}</span></div>` : ''}
        ${prof.ordre_number ? `<div class="rx-meta">${tr('رقم التسجيل في عمادة الأطباء')}: <span dir="ltr">${esc(prof.ordre_number)}</span></div>` : ''}
      </div>
      <div class="rx-line"></div>
      <div class="rx-patient">
        <span>${tr('المريض')}: <b>${esc(p.name)}</b></span>
        ${age != null ? `<span>${tr('العمر')}: ${tr('{age} سنة', { age })}</span>` : ''}
        <span>${tr('التاريخ')}: ${fmtTs(rx.ts)}</span>
      </div>
      <div class="rx-title">الوصفة / Ordonnance</div>
      <div class="rx-items" dir="ltr">${(rx.items || []).map((it, i) => {
        const tail = [it.freq, it.duration, it.qty].filter(Boolean).map((x) => esc(x)).join(' — ');
        return `<div class="rx-item"><span class="rx-num">${i + 1}.</span> <b>${esc(it.med)}${it.dose ? ' ' + esc(it.dose) : ''}</b>${tail ? ` <span class="rx-tail">— ${tail}</span>` : ''}${it.note ? ` <span class="rx-note">(${esc(it.note)})</span>` : ''}</div>`;
      }).join('')}</div>
      ${rx.advice ? `<div class="rx-advice"><b>${tr('نصائح')}:</b> ${esc(rx.advice)}</div>` : ''}
      <div class="rx-sign"><span>${tr('الإمضاء والختم')}</span></div>
    </div>`;
    window.print();
  }

  // ---------- قوالب العرض ----------
  function toolbarHtml() {
    return `<div class="flex flex-wrap items-center gap-2 mb-4">
      <button data-act="export" class="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2 bg-slate-900 text-white hover:bg-slate-700 transition-colors"><i data-lucide="download" class="w-3.5 h-3.5 pointer-events-none"></i>${tr('نسخة احتياطية (تصدير)')}</button>
      <label for="dl-import-file" class="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2 bg-white border border-slate-200 text-slate-700 hover:border-brand-500 cursor-pointer transition-colors"><i data-lucide="upload" class="w-3.5 h-3.5 pointer-events-none"></i>${tr('استيراد')}</label>
      <input type="file" id="dl-import-file" accept="application/json,.json" class="hidden">
      <span class="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700"><i data-lucide="shield-check" class="w-3.5 h-3.5"></i>${tr('محلي — على هذا الجهاز فقط')}</span>
      <span class="w-full text-[11px] font-semibold text-slate-500">${tr('النسخة الاحتياطية مشفرة ولا تُقرأ إلا بكلمة سرك المحلية نفسها.')}</span>
    </div>`;
  }

  // ملاحظة التشفير + زر القفل — أعلى واجهة الوحدة بعد الفتح
  function encNoteHtml() {
    return `<div class="flex flex-wrap items-center gap-2 mb-4">
      <p class="flex-1 min-w-[220px] text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200 rounded-xl px-3 py-2 flex items-start gap-1.5"><i data-lucide="key-round" class="w-3.5 h-3.5 mt-0.5 shrink-0"></i><span>${tr('ملفاتك مشفرة على هذا الجهاز بكلمة سرك المحلية — المنصة لا تملك المفتاح؛ إن نسيتها لا يمكن استرجاع الملفات.')}</span></p>
      <button data-act="lock" class="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2 bg-white border border-slate-200 text-slate-700 hover:border-rose-400 hover:text-rose-600 transition-colors shrink-0"><i data-lucide="lock" class="w-3.5 h-3.5 pointer-events-none"></i>${tr('قفل الملفات')}</button>
    </div>`;
  }

  function setupHtml() {
    return `<div class="border border-slate-200 rounded-2xl p-5 bg-white max-w-md">
      <div class="flex items-center gap-2 mb-2"><span class="w-10 h-10 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center shrink-0"><i data-lucide="key-round" class="w-5 h-5"></i></span><h3 class="font-extrabold">${tr('حماية ملفاتك بكلمة سر محلية')}</h3></div>
      <p class="text-sm text-slate-600 leading-relaxed">${tr('ملفات مرضاك ستُشفَّر على هذا الجهاز بكلمة سر محلية تختارها أنت.')}</p>
      <p class="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mt-3">${tr('ملفاتك مشفرة على هذا الجهاز بكلمة سرك المحلية — المنصة لا تملك المفتاح؛ إن نسيتها لا يمكن استرجاع الملفات.')}</p>
      <form id="dl-setup-form" class="mt-4 space-y-3">
        <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('كلمة السر المحلية')}</span><input id="dl-pass1" type="password" class="field" autocomplete="new-password"></label>
        <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('تأكيد كلمة السر المحلية')}</span><input id="dl-pass2" type="password" class="field" autocomplete="new-password"></label>
        <div id="dl-pass-err" class="text-sm font-semibold text-rose-700 hidden"></div>
        <button type="submit" class="w-full bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl py-3 transition-colors">${tr('إنشاء كلمة السر وتفعيل التشفير')}</button>
      </form>
    </div>`;
  }

  function unlockHtml() {
    return `<div class="border border-slate-200 rounded-2xl p-5 bg-white max-w-md">
      <div class="flex items-center gap-2 mb-2"><span class="w-10 h-10 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"><i data-lucide="lock" class="w-5 h-5"></i></span><h3 class="font-extrabold">${tr('ملفاتك مقفلة')}</h3></div>
      <p class="text-sm text-slate-600 leading-relaxed">${tr('أدخل كلمة سرك المحلية لفتح ملفات مرضاك على هذا الجهاز.')}</p>
      <form id="dl-unlock-form" class="mt-4 space-y-3">
        <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('كلمة السر المحلية')}</span><input id="dl-pass" type="password" class="field" autocomplete="current-password"></label>
        <div id="dl-pass-err" class="text-sm font-semibold text-rose-700 hidden"></div>
        <button type="submit" class="w-full bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl py-3 transition-colors">${tr('فتح ملفاتي')}</button>
      </form>
    </div>`;
  }

  function patientFormHtml(idp, p) {
    const v = (k) => (p && p[k] != null ? esc(p[k]) : '');
    return `<div class="grid sm:grid-cols-2 gap-3">
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('الاسم الكامل')}</span><input id="${idp}-name" class="field" value="${v('name')}" autocomplete="off"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('رقم الهاتف')}</span>${p
        ? `<input class="field bg-slate-50" value="${v('phone')}" dir="ltr" style="text-align:right" disabled>`
        : `<input id="${idp}-phone" class="field" value="" dir="ltr" style="text-align:right" autocomplete="off" placeholder="05xxxxxxxx">`}</label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('سنة الميلاد')}</span><input id="${idp}-birth" type="number" min="1920" max="2100" class="field" value="${v('birthYear')}" dir="ltr" style="text-align:right" placeholder="1990"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('فصيلة الدم')}</span><select id="${idp}-blood" class="field"><option value="">${tr('غير معروف')}</option>${BLOOD_TYPES.map((b) => `<option value="${b}" ${p && p.bloodType === b ? 'selected' : ''}>${b}</option>`).join('')}</select></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('الحساسية')}</span><input id="${idp}-allergies" class="field" value="${v('allergies')}"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('الأمراض المزمنة')}</span><input id="${idp}-chronic" class="field" value="${v('chronic')}"></label>
      <label class="block sm:col-span-2"><span class="block text-sm font-bold mb-1.5">${tr('ملاحظات عامة')}</span><textarea id="${idp}-notes" class="field" rows="2">${v('notes')}</textarea></label>
    </div>`;
  }

  function readPatientForm(idp, base) {
    const g = (id) => { const el = container.querySelector('#' + id); return el ? el.value.trim() : ''; };
    return {
      ...base,
      name: g(idp + '-name'),
      birthYear: g(idp + '-birth'),
      bloodType: g(idp + '-blood'),
      allergies: g(idp + '-allergies'),
      chronic: g(idp + '-chronic'),
      notes: g(idp + '-notes'),
    };
  }

  function rowsHtml() {
    const q = state.search.trim().toLowerCase();
    const list = state.patients.filter((p) => !q || String(p.name).toLowerCase().includes(q) || String(p.phone).includes(q));
    if (!state.patients.length) return `<div class="p-6 text-center text-slate-500 text-sm">${tr('لا يوجد مرضى محفوظون بعد.')}</div>`;
    if (!list.length) return `<div class="p-6 text-center text-slate-500 text-sm">${tr('لا نتائج مطابقة لبحثك.')}</div>`;
    return `<ul class="divide-y divide-slate-100">${list.map((p) => `<li>
      <button data-act="open" data-phone="${esc(p.phone)}" class="w-full text-start px-4 py-3 flex items-center gap-3 hover:bg-slate-50 transition-colors">
        <span class="w-10 h-10 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><i data-lucide="user" class="w-5 h-5 pointer-events-none"></i></span>
        <span class="flex-1 min-w-0"><span class="block font-bold truncate">${esc(p.name)}</span><span class="block text-xs text-slate-500" dir="ltr" style="text-align:end">${esc(p.phone)}</span></span>
        ${state.lastVisit[p.key] ? `<span class="text-[11px] font-semibold text-slate-400 shrink-0">${tr('آخر زيارة')}: ${fmtTs(state.lastVisit[p.key])}</span>` : ''}
      </button></li>`).join('')}</ul>`;
  }

  function listHtml() {
    return `<div class="flex flex-wrap items-center gap-2 mb-3">
        <div class="relative flex-1 min-w-[200px]"><input id="dl-search" class="field pe-10" placeholder="${tr('البحث بالاسم أو رقم الهاتف')}" value="${esc(state.search)}" autocomplete="off"><i data-lucide="search" class="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 end-3 pointer-events-none"></i></div>
        <button data-act="new" class="inline-flex items-center gap-1.5 bg-brand-700 hover:bg-brand-800 text-white text-sm font-bold rounded-xl px-4 py-2.5 transition-colors"><i data-lucide="user-plus" class="w-4 h-4 pointer-events-none"></i>${tr('مريض جديد')}</button>
      </div>
      ${state.showNew ? `<div class="border border-brand-200 bg-brand-50/40 rounded-2xl p-4 mb-3">${patientFormHtml('dlp', null)}
        <button data-act="save-new" class="mt-3 w-full bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl py-3 transition-colors">${tr('حفظ المريض')}</button></div>` : ''}
      <div id="dl-rows" class="border border-slate-200 rounded-2xl overflow-hidden bg-white">${rowsHtml()}</div>`;
  }

  function rxRowHtml() {
    return `<div class="rx-row border border-slate-200 rounded-xl p-3 space-y-2 bg-slate-50/60">
      <div class="flex gap-2">
        <label class="block flex-1"><span class="block text-[11px] font-bold text-slate-500 mb-1">${tr('اسم الدواء')}</span><input class="field rx-med" list="dl-meds" autocomplete="off"></label>
        <button data-act="rx-del" class="self-end w-10 h-[46px] rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center shrink-0" aria-label="${tr('حذف')}"><i data-lucide="trash-2" class="w-4 h-4 pointer-events-none"></i></button>
      </div>
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <label class="block"><span class="block text-[11px] font-bold text-slate-500 mb-1">${tr('الجرعة')}</span><input class="field rx-dose" autocomplete="off" placeholder="${tr('مثال: 500 ملغ')}"></label>
        <label class="block"><span class="block text-[11px] font-bold text-slate-500 mb-1">${tr('عدد المرات')}</span><select class="field rx-freq">${FREQS.map((f) => `<option value="${esc(f)}">${tr(f)}</option>`).join('')}</select></label>
        <label class="block"><span class="block text-[11px] font-bold text-slate-500 mb-1">${tr('المدة')}</span><input class="field rx-dur" autocomplete="off" placeholder="${tr('مثال: 5 أيام')}"></label>
        <label class="block"><span class="block text-[11px] font-bold text-slate-500 mb-1">${tr('الكمية')}</span><input class="field rx-qty" autocomplete="off" placeholder="${tr('مثال: علبة واحدة')}"></label>
      </div>
      <label class="block"><span class="block text-[11px] font-bold text-slate-500 mb-1">${tr('ملاحظة (اختياري)')}</span><input class="field rx-note" autocomplete="off" placeholder="${tr('مثال: بعد الأكل')}"></label>
    </div>`;
  }

  function fileHtml() {
    const p = state.current;
    const age = ageOf(p.birthYear);
    return `<button data-act="back" class="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-brand-700 mb-3"><i data-lucide="arrow-right" class="w-4 h-4 pointer-events-none"></i>${tr('العودة إلى القائمة')}</button>
    <div class="border border-slate-200 rounded-2xl p-4 sm:p-5 bg-white">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div class="text-lg font-extrabold flex items-center gap-2 flex-wrap">${esc(p.name)}
            ${p.bloodType ? `<span class="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 px-2.5 py-0.5 text-xs font-bold"><i data-lucide="droplet" class="w-3.5 h-3.5"></i>${esc(p.bloodType)}</span>` : ''}
            ${age != null ? `<span class="text-xs font-bold text-slate-500">${tr('العمر')}: ${tr('{age} سنة', { age })}</span>` : ''}
          </div>
          <div class="text-sm text-slate-500 mt-0.5" dir="ltr" style="text-align:end">${esc(p.phone)}</div>
        </div>
        <button data-act="edit" class="inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2 bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"><i data-lucide="pencil" class="w-3.5 h-3.5 pointer-events-none"></i>${tr('تعديل بيانات المريض')}</button>
      </div>
      ${p.allergies ? `<div class="mt-3 text-sm font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 flex items-start gap-2"><i data-lucide="alert-triangle" class="w-4 h-4 shrink-0 mt-0.5"></i><span><b>${tr('الحساسية')}:</b> ${esc(p.allergies)}</span></div>` : ''}
      ${p.chronic ? `<div class="mt-2 text-sm font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2"><b>${tr('الأمراض المزمنة')}:</b> ${esc(p.chronic)}</div>` : ''}
      ${p.notes ? `<p class="mt-2 text-sm text-slate-600 leading-relaxed">${esc(p.notes)}</p>` : ''}
      ${state.editing ? `<div class="mt-4 border-t border-slate-100 pt-4">${patientFormHtml('dle', p)}
        <button data-act="save-edit" class="mt-3 w-full bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl py-3 transition-colors">${tr('حفظ التعديلات')}</button></div>` : ''}
    </div>

    <div class="flex flex-wrap gap-2 mt-4">
      <button data-act="visit-new" class="inline-flex items-center gap-1.5 bg-brand-700 hover:bg-brand-800 text-white text-sm font-bold rounded-xl px-4 py-2.5 transition-colors"><i data-lucide="clipboard-plus" class="w-4 h-4 pointer-events-none"></i>${tr('زيارة جديدة')}</button>
      <button data-act="rx-new" class="inline-flex items-center gap-1.5 bg-gold-500 hover:bg-gold-600 text-white text-sm font-bold rounded-xl px-4 py-2.5 transition-colors"><i data-lucide="pill" class="w-4 h-4 pointer-events-none"></i>${tr('وصفة جديدة')}</button>
    </div>

    ${state.showVisit ? `<div class="border border-brand-200 bg-brand-50/40 rounded-2xl p-4 mt-3 space-y-3">
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('سبب الزيارة')}</span><input id="dlv-reason" class="field" autocomplete="off"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('التشخيص')}</span><input id="dlv-diagnosis" class="field" autocomplete="off"></label>
      <label class="block"><span class="block text-sm font-bold mb-1.5">${tr('ملاحظات الزيارة')}</span><textarea id="dlv-notes" class="field" rows="3"></textarea></label>
      <button data-act="save-visit" class="w-full bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl py-3 transition-colors">${tr('حفظ الزيارة')}</button>
    </div>` : ''}

    ${state.showRx ? `<div class="border border-gold-400/60 bg-gold-300/10 rounded-2xl p-4 mt-3">
      <datalist id="dl-meds">${MEDS.map((m) => `<option value="${esc(m)}"></option>`).join('')}</datalist>
      <div id="rx-rows" class="space-y-2">${rxRowHtml()}</div>
      <button data-act="rx-add" class="mt-2 inline-flex items-center gap-1.5 text-sm font-bold rounded-lg px-3 py-2 bg-white border border-slate-200 hover:border-brand-500 transition-colors"><i data-lucide="plus" class="w-4 h-4 pointer-events-none"></i>${tr('إضافة دواء')}</button>
      <label class="block mt-3"><span class="block text-sm font-bold mb-1.5">${tr('نصائح للمريض')}</span><textarea id="dlrx-advice" class="field" rows="2"></textarea></label>
      <button data-act="save-rx" class="mt-3 w-full bg-gold-500 hover:bg-gold-600 text-white font-bold rounded-xl py-3 transition-colors">${tr('حفظ الوصفة')}</button>
    </div>` : ''}

    <h3 class="font-extrabold mt-6 mb-2 flex items-center gap-2"><i data-lucide="history" class="w-5 h-5 text-brand-700"></i> ${tr('سجل الزيارات')}</h3>
    ${state.visits.length ? `<div class="space-y-2">${state.visits.map((v) => `<div class="border border-slate-200 rounded-2xl p-4 bg-white">
      <div class="text-xs font-bold text-slate-400">${fmtTs(v.ts)}</div>
      ${v.reason ? `<div class="font-bold mt-1">${esc(v.reason)}</div>` : ''}
      ${v.diagnosis ? `<div class="text-sm mt-1"><span class="font-bold text-slate-500">${tr('التشخيص')}:</span> ${esc(v.diagnosis)}</div>` : ''}
      ${v.notes ? `<p class="text-sm text-slate-600 leading-relaxed mt-1">${esc(v.notes)}</p>` : ''}
    </div>`).join('')}</div>` : `<p class="text-sm text-slate-500">${tr('لا توجد زيارات مسجلة بعد.')}</p>`}

    <h3 class="font-extrabold mt-6 mb-2 flex items-center gap-2"><i data-lucide="pill" class="w-5 h-5 text-gold-600"></i> ${tr('الوصفات الطبية')}</h3>
    ${state.prescriptions.length ? `<div class="space-y-2">${state.prescriptions.map((r, i) => `<div class="border border-slate-200 rounded-2xl p-4 bg-white flex items-start gap-3">
      <div class="flex-1 min-w-0">
        <div class="text-xs font-bold text-slate-400">${fmtTs(r.ts)}</div>
        <div class="text-sm mt-1 space-y-0.5">${(r.items || []).map((it) => `<div><b>${esc(it.med)}${it.dose ? ' ' + esc(it.dose) : ''}</b>${[it.freq, it.duration, it.qty].filter(Boolean).length ? ` — ${[it.freq, it.duration, it.qty].filter(Boolean).map((x) => esc(x)).join(' — ')}` : ''}</div>`).join('')}</div>
        ${r.advice ? `<p class="text-xs text-slate-500 mt-1">${esc(r.advice)}</p>` : ''}
      </div>
      <button data-act="print-rx" data-i="${i}" class="shrink-0 inline-flex items-center gap-1.5 text-xs font-bold rounded-lg px-3 py-2 bg-slate-900 text-white hover:bg-slate-700 transition-colors"><i data-lucide="printer" class="w-3.5 h-3.5 pointer-events-none"></i>${tr('طباعة الوصفة')}</button>
    </div>`).join('')}</div>` : `<p class="text-sm text-slate-500">${tr('لا توجد وصفات بعد.')}</p>`}`;
  }

  function render() {
    if (state.unavailable) {
      container.innerHTML = `<div class="text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">${tr('التخزين المحلي غير متاح في هذا المتصفح.')}</div>`;
      return;
    }
    if (!state.dbReady) { container.innerHTML = `<p class="text-sm text-slate-500">${tr('جارٍ التحميل…')}</p>`; return; }
    if (!state.unlocked) {
      container.innerHTML = noticeHtml() + (state.hasKey ? unlockHtml() : setupHtml());
      refreshIcons();
      return;
    }
    container.innerHTML = noticeHtml() + encNoteHtml() + toolbarHtml() + (state.mode === 'file' && state.current ? fileHtml() : listHtml());
    refreshIcons();
  }

  // تنبيه المسؤولية الدائم — أعلى واجهة الوحدة دائمًا
  function noticeHtml() {
    return `<p class="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mb-4 flex items-start gap-1.5"><i data-lucide="lock" class="w-3.5 h-3.5 mt-0.5 shrink-0"></i><span>${tr('هذه الملفات على جهازك وتحت مسؤوليتك وحدك — المنصة لا تطّلع عليها ولا تحتفظ بنسخة منها.')}</span></p>`;
  }

  // ---------- الأحداث ----------
  function showPassError(msg) {
    const err = container.querySelector('#dl-pass-err');
    if (err) { err.textContent = msg; err.classList.remove('hidden'); }
  }
  container.addEventListener('submit', async (e) => {
    if (e.target.id === 'dl-setup-form') {
      e.preventDefault();
      const p1 = (container.querySelector('#dl-pass1') || {}).value || '';
      const p2 = (container.querySelector('#dl-pass2') || {}).value || '';
      if (p1.length < 6) return showPassError(tr('كلمة السر قصيرة — 6 أحرف على الأقل'));
      if (p1 !== p2) return showPassError(tr('كلمتا السر غير متطابقتين'));
      try { await setupKey(p1); } catch (err) { toast(tr('حدث خطأ غير متوقع'), 'err'); }
      return;
    }
    if (e.target.id === 'dl-unlock-form') {
      e.preventDefault();
      const p = (container.querySelector('#dl-pass') || {}).value || '';
      let ok = false;
      try { ok = await tryUnlock(p); } catch (err) { ok = false; }
      if (!ok) showPassError(tr('كلمة السر غير صحيحة — ملفاتك ما زالت مقفلة، أعد المحاولة.'));
      return;
    }
  });
  container.addEventListener('input', (e) => {
    if (e.target.id === 'dl-search') {
      state.search = e.target.value;
      const rows = container.querySelector('#dl-rows');
      if (rows) rows.innerHTML = rowsHtml();
      refreshIcons();
    }
  });
  container.addEventListener('change', (e) => {
    if (e.target.id === 'dl-import-file') {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (f) doImport(f);
    }
  });
  container.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    try {
      if (act === 'lock') return lockNow();
      if (act === 'export') return doExport();
      if (act === 'new') { state.showNew = !state.showNew; return render(); }
      if (act === 'open') {
        const p = state.patients.find((x) => x.phone === t.dataset.phone);
        if (p) return openPatient(p.phone, p.name);
        return;
      }
      if (act === 'back') { state.mode = 'list'; state.current = null; await refreshPatients(); return render(); }
      if (act === 'save-new') {
        const g = (id) => { const el = container.querySelector('#' + id); return el ? el.value.trim() : ''; };
        const name = g('dlp-name'), phone = g('dlp-phone');
        if (!name || !phone) return toast(tr('أدخل اسم المريض ورقم هاتفه'), 'err');
        const p = { key: pkey(phone), doctorId, phone, name, birthYear: g('dlp-birth'), bloodType: g('dlp-blood'), allergies: g('dlp-allergies'), chronic: g('dlp-chronic'), notes: g('dlp-notes'), createdAt: Date.now() };
        await putOne('patients', await encPatient(p));
        state.showNew = false;
        await refreshPatients();
        toast(tr('تم حفظ بيانات المريض'), 'ok');
        return openPatient(phone, name);
      }
      if (act === 'edit') { state.editing = !state.editing; return render(); }
      if (act === 'save-edit') {
        const p = readPatientForm('dle', state.current);
        if (!p.name) return toast(tr('أدخل اسم المريض ورقم هاتفه'), 'err');
        await putOne('patients', await encPatient(p));
        state.current = p;
        state.editing = false;
        await refreshPatients();
        toast(tr('تم حفظ بيانات المريض'), 'ok');
        return render();
      }
      if (act === 'visit-new') { state.showVisit = !state.showVisit; return render(); }
      if (act === 'save-visit') {
        const g = (id) => { const el = container.querySelector('#' + id); return el ? el.value.trim() : ''; };
        await addOne('visits', await encChild({ patientKey: state.current.key, ts: Date.now(), reason: g('dlv-reason'), diagnosis: g('dlv-diagnosis'), notes: g('dlv-notes') }));
        state.showVisit = false;
        await loadFileData();
        toast(tr('تم حفظ الزيارة'), 'ok');
        return render();
      }
      if (act === 'rx-new') { state.showRx = !state.showRx; return render(); }
      if (act === 'rx-add') {
        const wrap = container.querySelector('#rx-rows');
        if (wrap) { wrap.insertAdjacentHTML('beforeend', rxRowHtml()); refreshIcons(); }
        return;
      }
      if (act === 'rx-del') { const row = t.closest('.rx-row'); if (row) row.remove(); return; }
      if (act === 'save-rx') {
        const items = [...container.querySelectorAll('.rx-row')].map((r) => ({
          med: r.querySelector('.rx-med').value.trim(),
          dose: r.querySelector('.rx-dose').value.trim(),
          freq: r.querySelector('.rx-freq').value,
          duration: r.querySelector('.rx-dur').value.trim(),
          qty: r.querySelector('.rx-qty').value.trim(),
          note: r.querySelector('.rx-note').value.trim(),
        })).filter((i) => i.med);
        if (!items.length) return toast(tr('أضف دواءً واحدًا على الأقل مع اسمه'), 'err');
        const adviceEl = container.querySelector('#dlrx-advice');
        const rx = { patientKey: state.current.key, ts: Date.now(), items, advice: adviceEl ? adviceEl.value.trim() : '' };
        await addOne('prescriptions', await encChild(rx));
        state.showRx = false;
        await loadFileData();
        toast(tr('تم حفظ الوصفة'), 'ok');
        render();
        printPrescription(rx);
        return;
      }
      if (act === 'print-rx') {
        const rx = state.prescriptions[parseInt(t.dataset.i, 10)];
        if (rx) printPrescription(rx);
        return;
      }
    } catch (err) { toast(tr('حدث خطأ غير متوقع'), 'err'); }
  });

  init();
  return { container, openPatient };
}
