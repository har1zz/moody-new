// ============================================================ CARE: reminder tones, gentle streak, bloom flower, kind replies
var CARE_STYLES = {
  sweet:      { name: 'Sweet',      emoji: '🌸', blurb: 'Soft and affectionate' },
  funny:      { name: 'Funny',      emoji: '😄', blurb: 'A little playful' },
  calm:       { name: 'Calm',       emoji: '🍃', blurb: 'Quiet and gentle' },
  motivating: { name: 'Motivating', emoji: '💪', blurb: 'Encouraging and upbeat' }
};
// Generic lines only: they are safe to show on a lock screen (nothing about periods or cycles).
var CARE_DAILY = {
  sweet: [
    'Hey {n} 🌸 how are you feeling today? Tell me, I’m listening.',
    'You take care of everyone else. Take 30 seconds for yourself, {n}? 💜',
    'Thinking of you, {n}. How’s your day been so far? 🤍',
    'A tiny check-in, just for you. I’m here whenever you’re ready 🌷',
    'Hi {n} ✨ your little flower is waiting for today’s petal.'
  ],
  funny: [
    '{n}, your check-in is lonely and has started talking to itself 😅',
    'Plot twist: today’s check-in takes 30 seconds. Zero homework. 📝✨',
    'Hey {n}, the app misses you. It won’t say it. It’ll just stare. 👀',
    'Breaking news: you deserve a check-in and a snack. In either order 🍫',
    'Psst {n}, your flower says it’s feeling a bit thirsty 🌱💧'
  ],
  calm: [
    'A quiet moment for you, {n}. How are you today? 🍃',
    'Whenever you’re ready: a gentle check-in, nothing more.',
    'Take a breath, {n}. Then tell me how you’re feeling 🤍',
    'No rush. Your check-in is here when you want it.',
    'A soft reminder to notice how you feel today 🌿'
  ],
  motivating: [
    'You showed up before, {n}. Let’s keep it going: today’s check-in? 💪',
    'One minute of self-care beats zero. Check in, {n}! ✨',
    'Small habits grow big things, {n}. Add today’s petal 🌷',
    'You’ve got this, {n}. Quick check-in, big win 🏆',
    'Future you will love today’s notes. Let’s log them, {n} 🌟'
  ]
};
var CARE_STREAK = {
  sweet: '{n}, you’ve checked in {c} days in a row. Proud of you 💜',
  funny: '{c} days in a row, {n}! Look at you being consistent 😎🔥',
  calm: '{c} days of showing up for yourself. That’s lovely 🍃',
  motivating: '{c}-day run, {n}! Keep the momentum going 🔥'
};
var CARE_BACK = {
  sweet: 'No pressure today, {n}. Whenever you’re ready, I’m here 🤍',
  funny: 'Welcome back whenever you like, {n}. No judgement, just snacks 🍪',
  calm: 'No rush, {n}. Your check-in is waiting, gently.',
  motivating: 'A fresh start is always available, {n}. One tap and you’re back 💫'
};
// Shown only when "Discreet notifications" is turned OFF (the person chose more specific reminders).
var CARE_PHASE = {
  menstrual:  'Be extra kind to yourself today, {n}. How are you feeling? 🤍',
  follicular: 'Many people feel energy building around now, {n}. How’s your mood today? ✨',
  ovulation:  'Mid-cycle days can feel different for everyone, {n}. How are you today? 🌼',
  luteal:     'Winding-down days can feel heavier for some people, {n}. Check in with yourself? 🍵'
};

function careName() { return (CW.mode === 'guest' || !CW.mode) ? '' : firstName(); }
function careFill(t, vars) {
  vars = vars || {}; var n = careName();
  t = t.replace('{c}', String(vars.c == null ? '' : vars.c));
  if (n) return t.replace('{n}', n);
  return t.replace(', {n}', '').replace(' {n}', '').replace('{n}, ', '').replace('{n}', '');
}
function careStyle() { var s = CW.settings && CW.settings.reminder_style; return CARE_STYLES[s] ? s : 'sweet'; }
function careDayIndex() { return Math.floor(cwToday().getTime() / 86400000); }

// ---- streak: a single missed day never breaks it
function cwStreak() {
  var dates = Object.keys(CW.logs || {}).sort();
  var out = { total: dates.length, current: 0, best: 0, alive: false, loggedToday: false, lastGap: null };
  if (!dates.length) return out;
  var today = cwFmt(cwToday());
  out.loggedToday = dates.indexOf(today) !== -1;
  var run = 1, best = 1, runs = [];
  for (var i = 1; i < dates.length; i++) {
    var gap = cwDiff(cwParse(dates[i - 1]), cwParse(dates[i]));
    if (gap <= 2) run++; else { runs.push(run); run = 1; }
    if (run > best) best = run;
  }
  runs.push(run);
  out.best = Math.max(best, 1);
  var sinceLast = cwDiff(cwParse(dates[dates.length - 1]), cwToday());
  out.lastGap = sinceLast;
  out.alive = sinceLast <= 2;
  out.current = out.alive ? run : 0;
  return out;
}
// petals = distinct check-in days in the last 7 days (today included)
function careBloomCount() {
  var n = 0, t = cwToday();
  for (var i = 0; i < 7; i++) { if (CW.logs[cwFmt(cwAddDays(t, -i))]) n++; }
  return n;
}
function careWeekDots() {
  var t = cwToday(), out = [];
  for (var i = 6; i >= 0; i--) { var d = cwAddDays(t, -i); var l = CW.logs[cwFmt(d)]; out.push({ date: d, logged: !!l, today: i === 0 }); }
  return out;
}

// ---- reminder text (same message for the banner, the system notification and the test button)
function careReminder(offset) {
  var st = careStyle(), s = cwStreak(), idx = careDayIndex() + (offset || 0);
  var discreet = !CW.settings || CW.settings.discreet_notifications !== false;
  var body;
  if (s.total > 0 && s.lastGap >= 3 && idx % 2 === 0) body = CARE_BACK[st];
  else if (s.alive && s.current >= 3 && idx % 2 === 0) body = CARE_STREAK[st];
  else if (!discreet && idx % 2 === 1) {
    var c = cwCompute(), key = null;
    if (c && !c.stale) { try { key = cwPhaseFor(c.day, c.cycleLength, c.periodLength).key; } catch (e) { key = null; } }
    body = (key && CARE_PHASE[key]) ? CARE_PHASE[key] : CARE_DAILY[st][idx % CARE_DAILY[st].length];
  } else body = CARE_DAILY[st][((idx % 5) + 5) % 5];
  return { title: 'CycleWise ' + CARE_STYLES[st].emoji, body: careFill(body, { c: s.current }) };
}

// ---- bloom flower (SVG, 7 petals)
function careFlowerSVG(n, opts) {
  opts = opts || {};
  var size = opts.size || 120, h = '';
  var cols = ['#F2A0B8', '#E58AB0', '#D77BBE', '#C58BD6', '#AE95E6', '#9AA2EE', '#E9B0C9'];
  h += '<svg class="flower' + (n >= 7 ? ' full' : '') + '" width="' + size + '" height="' + size + '" viewBox="0 0 100 100" role="img" aria-label="' + n + ' of 7 petals grown">';
  h += '<defs><radialGradient id="fc' + (opts.uid || 'a') + '"><stop offset="0" stop-color="#FFE9A8"/><stop offset="1" stop-color="#F0B84A"/></radialGradient></defs>';
  for (var i = 0; i < 7; i++) {
    var on = i < n, isNew = opts.animate && i === n - 1;
    h += '<g transform="rotate(' + (i * 360 / 7) + ' 50 50)"><ellipse class="petal-f' + (on ? ' on' : '') + (isNew ? ' new' : '') + '" cx="50" cy="27" rx="10.5" ry="19"' +
      (on ? ' fill="' + cols[i] + '"' : ' fill="none" stroke="currentColor" stroke-opacity=".28" stroke-dasharray="2.5 3" stroke-width="1.4"') + '/></g>';
  }
  h += '<circle cx="50" cy="50" r="' + (n > 0 ? 9 : 6) + '" fill="url(#fc' + (opts.uid || 'a') + ')"/></svg>';
  return h;
}

// ---- dashboard card
function renderCare() {
  var box = $id('careCard'); if (!box) return;
  var n = careBloomCount(), s = cwStreak();
  $id('careBloom').innerHTML = careFlowerSVG(n, { size: 104, uid: 'd' });
  var title, sub;
  if (n >= 7) { title = 'Full bloom! 🌸'; sub = 'You checked in all 7 days. Be proud of that, ' + (careName() || 'you') + '.'; }
  else if (n === 0) { title = 'Your little flower is waiting'; sub = 'Each check-in grows a petal. Plant the first one today 🌱'; }
  else { title = n + ' of 7 petals'; sub = (7 - n) + ' more check-in' + (7 - n === 1 ? '' : 's') + ' this week and it’s in full bloom.'; }
  $id('careTitle').textContent = title; $id('careSub').textContent = sub;
  var line;
  if (!s.total) line = 'Missing a day never breaks your streak. It simply waits for you.';
  else if (s.alive && s.current >= 2) line = '🔥 ' + s.current + ' days of showing up for yourself' + (s.best > s.current ? ' · best run ' + s.best : '');
  else if (s.alive) line = '💜 Great start. Come back tomorrow to keep it growing.';
  else line = '🤍 Welcome back. ' + s.total + ' check-ins so far' + (s.best > 1 ? ' · best run ' + s.best + ' days' : '') + '. Pick up whenever you like.';
  $id('careStreak').textContent = line;
  $id('careDots').innerHTML = careWeekDots().map(function (d) {
    var lab = d.date.toLocaleDateString('en-GB', { weekday: 'short' });
    return '<span class="cdot' + (d.logged ? ' on' : '') + (d.today ? ' today' : '') + '" title="' + lab + (d.logged ? ': checked in' : '') + '"><i>' + lab.charAt(0) + '</i></span>';
  }).join('');
}

// ---- kind reply after a check-in
function careReply(log) {
  var moods = log.moods || [], syms = log.symptoms || [], e = log.energy || 0, nm = careName();
  var has = function (a) { return moods.some(function (m) { return a.indexOf(m) !== -1; }); };
  var r;
  if (has(['Sad', 'Anxious', 'Stressed', 'Irritable', 'Sensitive'])) {
    r = { t: 'Thank you for telling me 💜', x: 'Whatever you’re feeling is allowed to be here. You don’t have to fix it today. You showed up for yourself, and that matters.', tipE: '🫖', tip: 'Tonight: something warm to drink, a slower pace, and one thing off your to-do list.' };
  } else if (e && e <= 2 || syms.indexOf('Fatigue') !== -1) {
    r = { t: 'That’s okay. Tonight, rest 🌙', x: 'Low-energy days are real days too. Your body is allowed to slow down.', tipE: '🍵', tip: 'A cosy idea: an early night, a warm drink and a no-guilt evening.' };
  } else if (syms.indexOf('Cramps') !== -1 || syms.indexOf('Headache') !== -1 || syms.indexOf('Back pain') !== -1) {
    r = { t: 'Sorry you’re hurting 🤍', x: 'Thank you for logging it. Be gentle with yourself today. If pain is severe, unusual or getting in the way of life, a healthcare professional can help.', tipE: '🔥', tip: 'Many people find a warm heat pack and light stretching soothing.' };
  } else if (has(['Happy', 'Calm', 'Motivated'])) {
    r = { t: 'Love that for you ✨', x: 'Good days deserve to be noticed. Enjoy it, and thank you for sharing it with me.', tipE: '🎶', tip: 'Tip: put on a song you love and let the good mood stretch a little longer.' };
  } else {
    r = { t: 'Logged with care 🌷', x: 'Thank you for checking in' + (nm ? ', ' + nm : '') + '. Every entry helps you understand yourself a little better.', tipE: '💧', tip: 'A small thing for later: a glass of water and a few deep breaths.' };
  }
  return r;
}
var careState = { saved: null };
function showCareDialog(log) {
  var r = careReply(log), n = careBloomCount(), s = cwStreak();
  $id('careDlgFlower').innerHTML = careFlowerSVG(n, { size: 132, animate: true, uid: 'r' });
  $id('careDlgTitle').textContent = r.t; $id('careDlgText').textContent = r.x;
  $id('careDlgTip').textContent = r.tipE + ' ' + r.tip;
  var line = n >= 7 ? 'Your flower is in full bloom 🌸' : n + ' of 7 petals this week' + (s.current >= 2 ? ' · 🔥 ' + s.current + ' days in a row' : '');
  $id('careDlgStreak').textContent = line;
  $id('careDlg').hidden = false; $id('careDlgClose').focus();
}
function closeCare() {
  var d = $id('careDlg'); if (!d || d.hidden) return;
  d.hidden = true; showPanel('dashboard');
}
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $id('careDlg') && !$id('careDlg').hidden) closeCare(); });

// ---- reminder style picker (Settings)
function renderStylePicker() {
  var box = $id('remStyles'); if (!box) return;
  var cur = careStyle(), ok = remAvailable();
  box.innerHTML = Object.keys(CARE_STYLES).map(function (k) {
    var v = CARE_STYLES[k];
    return '<button type="button" class="style-chip" role="radio" aria-checked="' + (k === cur) + '" data-style="' + k + '"' + (ok ? '' : ' disabled') + ' onclick="setReminderStyle(\'' + k + '\')"><span>' + v.emoji + '</span><b>' + v.name + '</b><small>' + v.blurb + '</small></button>';
  }).join('');
  $id('remPreview').textContent = 'Preview: “' + careFill(CARE_DAILY[cur][careDayIndex() % 5], { c: 0 }) + '”';
}
async function setReminderStyle(k) {
  if (!CARE_STYLES[k]) return;
  try { await CW.adapter.saveSettings({ reminder_style: k }); renderStylePicker(); showToast(CARE_STYLES[k].name + ' reminders selected'); }
  catch (e) { showToast('Could not save: ' + e.message); }
}
