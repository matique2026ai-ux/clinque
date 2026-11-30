// موسيقى هادئة مولَّدة برمجيًا (Web Audio) — تبدأ بعد أول نقرة من الزائر
let ctx, master, filter, timer, playing = false, volume = 0.4, started = false, userPaused = false;

const N = (n) => 440 * Math.pow(2, (n - 69) / 12);
// تتابع أوتار هادئ: Cmaj7 → Am7 → Fmaj7 → G6
const CHORDS = [
  [48, 55, 59, 64, 67],
  [45, 52, 60, 64, 67],
  [41, 48, 57, 64, 65],
  [43, 50, 59, 64, 69],
];
const BELLS = [72, 74, 76, 79, 81, 84];
let step = 0;

function build() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0;
  filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1400;
  // صدى بسيط
  const delay = ctx.createDelay(1.5);
  delay.delayTime.value = 0.45;
  const fb = ctx.createGain();
  fb.gain.value = 0.38;
  const wet = ctx.createGain();
  wet.gain.value = 0.45;
  filter.connect(master);
  filter.connect(delay);
  delay.connect(fb); fb.connect(delay);
  delay.connect(wet); wet.connect(master);
  master.connect(ctx.destination);
  return true;
}

function voice(freq, t, dur, peak, type = 'sine') {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = (Math.random() - 0.5) * 10;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + dur * 0.35);
  g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g); g.connect(filter);
  o.start(t); o.stop(t + dur + 0.1);
}

function playChord() {
  if (!playing) return;
  const t = ctx.currentTime + 0.05;
  const chord = CHORDS[step % CHORDS.length];
  chord.forEach((n, i) => voice(N(n), t, 9, i === 0 ? 0.16 : 0.09, i < 2 ? 'triangle' : 'sine'));
  // نغمات جرس خفيفة
  const count = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < count; i++) {
    const bt = t + 1.2 + Math.random() * 6;
    voice(N(BELLS[Math.floor(Math.random() * BELLS.length)]), bt, 3.2, 0.05, 'sine');
  }
  step++;
  timer = setTimeout(playChord, 8000);
}

function ramp() {
  if (!master) return;
  const target = playing ? Math.pow(volume, 1.6) * 0.9 : 0;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(target, ctx.currentTime, 0.4);
}

export async function play() {
  if (!ctx && !build()) return;
  try { await ctx.resume(); } catch (e) {}
  if (playing) return;
  playing = true; started = true; userPaused = false;
  clearTimeout(timer);
  playChord();
  ramp();
  sync();
}
export function pause() {
  playing = false;
  clearTimeout(timer);
  ramp();
  sync();
}

let ui = {};
function sync() {
  if (!ui.btn) return;
  ui.btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
  ui.btn.classList.toggle('bg-teal-700', playing);
  ui.btn.classList.toggle('text-white', playing);
  ui.btn.classList.toggle('bg-white', !playing);
  ui.btn.classList.toggle('text-slate-700', !playing);
  ui.eq.classList.toggle('hidden', !playing);
  ui.icon.classList.toggle('hidden', playing);
}

export function initMusic() {
  ui = {
    btn: document.getElementById('music-btn'),
    icon: document.getElementById('music-icon'),
    eq: document.getElementById('music-eq'),
    volBtn: document.getElementById('music-vol-btn'),
    panel: document.getElementById('music-panel'),
    slider: document.getElementById('music-volume'),
    val: document.getElementById('music-volume-val'),
  };
  ui.btn.addEventListener('click', () => {
    if (playing) { userPaused = true; pause(); } else play();
  });
  ui.volBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    ui.panel.classList.toggle('hidden');
  });
  document.addEventListener('click', (e) => {
    if (!ui.panel.contains(e.target) && e.target !== ui.volBtn) ui.panel.classList.add('hidden');
  });
  ui.slider.addEventListener('input', () => {
    volume = ui.slider.value / 100;
    ui.val.textContent = ui.slider.value + '%';
    ramp();
  });
  // تبدأ الموسيقى تلقائيًا مع أول نقرة للزائر (ما لم تكن النقرة على أزرار الموسيقى نفسها)
  const first = (e) => {
    document.removeEventListener('pointerdown', first, true);
    if (e.target.closest && e.target.closest('#music-box')) return;
    if (!started && !userPaused) play();
  };
  document.addEventListener('pointerdown', first, true);
  sync();
}
