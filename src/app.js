// ============================================================ APP (UI + wiring)
var state = {
  currentView: 'landing',
  currentPanel: 'dashboard',
  calMonth: new Date(cwToday().getFullYear(), cwToday().getMonth(), 1),
  chatResponses: {
    "what is progesterone?": "Progesterone is a hormone produced primarily by the corpus luteum after ovulation. Its main job is preparing the uterine lining for possible implantation. If pregnancy doesn't occur, progesterone levels fall before the next period begins. Changes in progesterone during the luteal phase may contribute to premenstrual symptoms for some people.",
    "why might i have bloating?": "Bloating can occur at different points in the cycle for different reasons. During menstruation and the luteal phase, hormone changes may affect fluid retention and digestion. It's one of the most commonly reported premenstrual symptoms, though not everyone experiences it. If bloating is severe or persistent, it's worth discussing with a healthcare professional.",
    "when should i see a doctor?": "Consider speaking with a healthcare professional if you experience: periods lasting longer than 7 days; very heavy bleeding; severe pain that disrupts daily activities; bleeding between periods or after sex; cycles becoming significantly more irregular; or going ~90 days without a period with no known explanation. For dizziness or faintness with heavy bleeding, seek care promptly. This guidance is general — your situation is unique.",
    "what is pms?": "PMS (premenstrual syndrome) refers to physical and emotional symptoms that occur in the days before menstruation, typically easing when bleeding begins. Common symptoms include bloating, breast tenderness, mood changes, and fatigue. The severity varies enormously — many people experience mild or no PMS. PMDD is a more severe form that significantly disrupts daily life and benefits from professional assessment and treatment.",
    "default": "That's a good question. For detailed educational content about your cycle, the Hormones and Symptoms sections in the Education Center cover this topic. For personalised medical advice, I'd encourage you to speak with a healthcare professional — I'm only able to provide general educational information and can't assess your individual situation."
  }
};
function $id(id) { return document.getElementById(id); }
function escHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

// ============================================================ VIEW SWITCHING
function showView(viewId) {
  document.querySelectorAll('.view').forEach(function (v) { v.classList.remove('active'); });
  var target = $id('view-' + viewId);
  if (!target) return;
  target.classList.add('active');
  state.currentView = viewId;
  window.scrollTo(0, 0);
  var siteNav = $id('siteNav');
  if (viewId === 'app') {
    siteNav.hidden = true;
    $id('mobileMenu').hidden = true;
  } else {
    siteNav.hidden = false;
  }
  if (viewId === 'onboarding') prepareOnboarding();
}

function showPanel(panelId) {
  document.querySelectorAll('.page-panel').forEach(function (p) { p.classList.remove('active'); });
  var el = $id('panel-' + panelId);
  if (el) el.classList.add('active');
  document.querySelectorAll('.sidebar-item').forEach(function (i) { i.classList.remove('active'); });
  var navEl = $id('nav-' + panelId);
  if (navEl) navEl.classList.add('active');
  state.currentPanel = panelId;
  if (window.innerWidth <= 900) {
    $id('appSidebar').classList.remove('open');
    $id('sidebarOverlay').classList.remove('show');
  }
  if (panelId === 'checkin') prefillCheckin();
  if (panelId === 'calendar') renderCalendar();
  if (panelId === 'insights') renderInsights();
  if (panelId === 'settings') renderSettings();
  if (panelId === 'dashboard') renderDashboard();
  window.scrollTo(0, 0);
}

function firstName() {
  var n = (CW.name || '').trim();
  if (!n && CW.user && CW.user.email) n = CW.user.email.split('@')[0];
  return (n.split(' ')[0]) || 'there';
}
function initApp() {
  showView('app');
  state.calMonth = new Date(cwToday().getFullYear(), cwToday().getMonth(), 1);
  var guest = CW.mode === 'guest';
  var fn = guest ? 'Guest' : firstName();
  $id('userName').textContent = fn;
  $id('userAvatar').textContent = fn[0].toUpperCase();
  $id('userRole').textContent = guest ? 'Create a free account' : CW.mode === 'sample' ? 'Sample data' : (CW.user && CW.user.email) || 'My account';
  updateModeBanner();
  renderDashboard();
  renderCalendar();
  renderInsights();
  renderSettings();
  showPanel('dashboard');
  startReminders();
  // chat avatar initial
  document.querySelectorAll('.chat-avatar.user').forEach(function (a) { a.textContent = fn[0].toUpperCase(); });
}
function updateModeBanner() {
  var b = $id('modeBanner'); if (!b) return;
  var msg = '', cta = false;
  if (CW.mode === 'guest') { msg = 'You are browsing as a guest. Nothing you log is saved.'; cta = true; }
  else if (CW.mode === 'sample') { msg = 'You are exploring sample data. Nothing you do here is saved.'; cta = true; }
  else if (CW.mode === 'local') msg = 'Preview mode: the online database could not be reached, so your data is stored only in this browser.';
  b.innerHTML = '';
  b.appendChild(document.createTextNode(msg));
  if (cta) {
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'link-btn'; btn.textContent = 'Create a free account';
    btn.onclick = function () { signOutQuiet(); showView('signup'); };
    b.appendChild(document.createTextNode(' ')); b.appendChild(btn);
  }
  b.hidden = !msg;
  document.querySelectorAll('.setup-note').forEach(function (n) { n.hidden = !CW.setupNeeded; });
}

// ============================================================ NAVIGATION HELPERS
// Go to the landing page and (optionally) scroll to a section once it is visible.
function goLanding(sectionId) {
  showView('landing');
  var mm = $id('mobileMenu'); if (mm) mm.hidden = true;
  var go = function () {
    var el = sectionId ? $id(sectionId) : null;
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  requestAnimationFrame(function () { requestAnimationFrame(go); });
}
// Open the app. Signed-in users go to their account; everyone else browses as a guest.
function openGuest(panel) {
  var mm = $id('mobileMenu'); if (mm) mm.hidden = true;
  if (!CW.mode) CW.startGuest();
  initApp();
  if (panel) showPanel(panel);
}
function openApp() {
  var mm = $id('mobileMenu'); if (mm) mm.hidden = true;
  if (CW.mode && CW.mode !== 'guest') { initApp(); return; }
  showView('login');
}
function userChipClick() {
  if (CW.mode === 'guest') { signOutQuiet(); showView('signup'); } else showPanel('settings');
}
function signOutQuiet() { try { CW.mode = null; CW.user = null; CW.settings = null; CW.periods = []; CW.logs = {}; CW.name = ''; stopReminders(); } catch (e) {} }

// Info dialogs (About / Privacy / Security)
var INFO = {
  about: { t: 'About CycleWise', b: '<p>CycleWise is a menstrual health education and cycle-tracking platform. It helps you log your cycle, understand what is happening in your body, and support the people around you.</p><p>CycleWise provides general health information and estimates based on what you log. It is <strong>not a medical device</strong> and does not diagnose, treat or give medical advice. Always speak to a qualified healthcare professional about medical concerns.</p>' },
  privacy: { t: 'Privacy summary', b: '<ul><li>What you log (period dates, daily check-ins and settings) is stored in your account and can be read only by you.</li><li>Your data is not sold, and CycleWise does not use advertising trackers.</li><li>Partner sharing is off by default and needs your explicit consent.</li><li>Daily reminders are created on your device. With discreet notifications on (the default) they never mention your cycle.</li><li>You can export everything or permanently delete your account and all data at any time in Settings.</li></ul>' },
  security: { t: 'Security', b: '<ul><li>Accounts use Supabase Authentication. Passwords are stored hashed and are never visible to us.</li><li>Every data table uses row-level security, so a signed-in user can only access their own rows.</li><li>All connections use HTTPS.</li><li>Deleting your account removes your profile, settings, period logs and daily logs.</li></ul>' }
};
var infoState = { last: null };
function openInfo(key) {
  var i = INFO[key]; if (!i) return;
  infoState.last = document.activeElement;
  $id('infoTitle').textContent = i.t; $id('infoBody').innerHTML = i.b;
  $id('infoDlg').hidden = false; $id('infoClose').focus();
}
function closeInfo() {
  $id('infoDlg').hidden = true;
  if (infoState.last && infoState.last.focus) { try { infoState.last.focus(); } catch (e) {} }
}
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $id('infoDlg') && !$id('infoDlg').hidden) closeInfo(); });

// ============================================================ MOBILE NAV
function toggleMobileMenu() { var m = $id('mobileMenu'); m.hidden = !m.hidden; }
function toggleSidebar() {
  $id('appSidebar').classList.toggle('open');
  $id('sidebarOverlay').classList.toggle('show');
}

// ============================================================ AUTH
function setMsg(id, text, kind) {
  var el = $id(id); if (!el) return;
  el.textContent = text || ''; el.hidden = !text;
  el.className = 'auth-msg ' + (kind || 'err');
}
function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) { btn.dataset.label = btn.textContent; btn.textContent = label || 'Please wait…'; btn.disabled = true; }
  else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
}
async function handleSignup() {
  var name = $id('su-name').value.trim(), email = $id('su-email').value.trim(), pass = $id('su-pass').value;
  var btn = $id('su-btn');
  setMsg('su-err', '');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setMsg('su-err', 'Please enter a valid email address.');
  if (pass.length < 8) return setMsg('su-err', 'Your password needs at least 8 characters.');
  setBusy(btn, true, 'Creating account…');
  try {
    var r = await CW.signUp(name, email, pass);
    if (!r.ok) setMsg('su-err', r.error);
    else if (r.next === 'confirm') setMsg('su-err', 'Account created. Check your email for a confirmation link, then log in.', 'ok');
    else { $id('su-pass').value = ''; showView('onboarding'); }
  } catch (e) {
    console.error(e); setMsg('su-err', 'Something went wrong creating your account. Please try again.');
  }
  setBusy(btn, false);
}
async function handleLogin() {
  var email = $id('li-email').value.trim(), pass = $id('li-pass').value;
  var btn = $id('li-btn');
  setMsg('li-err', '');
  if (!email || !pass) return setMsg('li-err', 'Enter your email and password.');
  setBusy(btn, true, 'Logging in…');
  try {
    var r = await CW.logIn(email, pass);
    if (!r.ok) setMsg('li-err', r.error);
    else { $id('li-pass').value = ''; r.next === 'app' ? initApp() : showView('onboarding'); }
  } catch (e) {
    console.error(e); setMsg('li-err', 'Something went wrong logging in. Please try again.');
  }
  setBusy(btn, false);
}
async function handleForgot() {
  var email = $id('li-email').value.trim();
  if (!email) return setMsg('li-err', 'Enter your email above first, then choose "Forgot password?".');
  var r = await CW.resetPassword(email);
  if (!r.ok) setMsg('li-err', r.error); else setMsg('li-err', 'If an account exists for that email, a reset link is on its way.', 'ok');
}
async function handleReset() {
  var p1 = $id('rs-pass').value, p2 = $id('rs-pass2').value;
  if (p1.length < 8) return setMsg('rs-err', 'Your new password needs at least 8 characters.');
  if (p1 !== p2) return setMsg('rs-err', 'The two passwords do not match.');
  var r = await CW.updatePassword(p1);
  if (!r.ok) return setMsg('rs-err', r.error);
  setMsg('rs-err', 'Password updated.', 'ok');
  if (await CW.restoreSession()) { CW.settings && CW.settings.onboarding_complete ? initApp() : showView('onboarding'); }
}
function startSampleMode() {
  CW.startSample();
  initApp();
  showToast('Exploring sample data — nothing is saved');
}
async function signOut() {
  stopReminders();
  await CW.logOut();
  showView('landing');
  showToast('Signed out');
}

// ============================================================ ONBOARDING
function prepareOnboarding() {
  var d = $id('ob-start'); if (d) d.max = cwFmt(cwToday());
  // reset to step 1
  document.querySelectorAll('.onboard-step').forEach(function (s) { s.classList.remove('active'); });
  $id('ob-step-1').classList.add('active');
  setMsg('ob-err', '');
}
function nextOBStep(currentStep) {
  if (currentStep === 1) {
    var v = $id('ob-start').value;
    if (v && v > cwFmt(cwToday())) { showToast('The start date can’t be in the future'); return; }
  }
  $id('ob-step-' + currentStep).classList.remove('active');
  var next = currentStep + 1;
  if (next <= 5) $id('ob-step-' + next).classList.add('active');
}
function selectRadio(label) {
  var group = label.querySelector('input').name;
  document.querySelectorAll('input[name="' + group + '"]').forEach(function (r) { r.closest('.radio-opt').classList.remove('selected'); });
  label.classList.add('selected');
  label.querySelector('input').checked = true;
}
var OB_PERIOD = { '1–2 days': 2, '3–4 days': 4, '5–6 days': 5, '7 days': 7, 'More than 7 days': 8 };
var OB_CYCLE = { '21–24 days': 23, '25–27 days': 26, '28–30 days': 28, '31–34 days': 32, '35+ days': 36 };
async function finishOnboarding() {
  var btn = $id('ob-finish');
  setMsg('ob-err', '');
  var reg = document.querySelector('input[name="regularity"]:checked');
  var ctx = document.querySelector('input[name="context"]:checked');
  var patch = {
    typical_period_days: OB_PERIOD[$id('ob-duration').value] || null,
    typical_cycle_days: OB_CYCLE[$id('ob-length').value] || null,
    regularity: reg ? reg.value : null,
    context: ctx ? ctx.value : null,
    onboarding_complete: true
  };
  var start = $id('ob-start').value;
  var wantsReminder = $id('ob-remind') && $id('ob-remind').checked;
  if (wantsReminder) { patch.reminder_enabled = true; patch.reminder_time = '20:00'; remAskPermission(); } // asked inside the click gesture
  setBusy(btn, true, 'Saving…');
  try {
    await CW.adapter.saveSettings(patch);
    if (start && start <= cwFmt(cwToday())) await CW.adapter.addPeriod(start, null);
    initApp();
  } catch (e) {
    console.error(e); setMsg('ob-err', 'We could not save that just now: ' + e.message);
  }
  setBusy(btn, false);
}

// ============================================================ DASHBOARD
function greeting() {
  var h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
function statHTML(num, unit) {
  return escHtml(num) + (unit ? '<span style="font-size:1rem;color:var(--fg-3)"> ' + unit + '</span>' : '');
}
function phaseDescFor(key, c) {
  var base = {
    menstrual: 'Your period is likely underway. The uterine lining is being shed, and estrogen and progesterone are generally at their lowest.',
    follicular: 'Your period has likely ended. During this phase, estrogen generally begins to rise as a follicle develops in your ovaries. The uterine lining is rebuilding.',
    ovulation: 'You may be around the time an egg is released from an ovary. Estrogen has typically peaked and LH surges. Timing varies a lot between people and cycles.',
    luteal: 'After ovulation, progesterone generally rises to maintain the uterine lining. If there is no pregnancy, hormone levels fall before your next period.'
  }[key];
  if (c && c.overdue) base += ' You are past your estimated cycle length. If a new period has started, log it so estimates stay accurate.';
  return base;
}
function renderDashboard() {
  var fn = firstName();
  $id('dashGreeting').textContent = CW.mode === 'guest' ? 'Welcome to CycleWise' : greeting() + ', ' + fn;
  $id('dash-date').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  var c = cwCompute();
  var ringFill = $id('cycleRingFill');
  var circ = 414.69;
  var lens = cwCycleLengths(), recent = lens.slice(-6);
  var avgLen = recent.length ? Math.round(recent.reduce(function (a, b) { return a + b; }, 0) / recent.length) : null;
  var avgP = cwAvgPeriodLength();
  var typical = CW.settings && CW.settings.typical_cycle_days;

  // stats common
  $id('statCycle').innerHTML = avgLen ? statHTML(avgLen, 'days') : (typical ? statHTML(typical, 'days') : statHTML('—'));
  $id('statCycleSub').textContent = avgLen ? 'Based on ' + recent.length + ' cycle' + (recent.length > 1 ? 's' : '') : (typical ? 'Your typical (self-reported)' : 'Log 2 periods to see this');
  $id('statPeriod').innerHTML = avgP ? statHTML(avgP, 'days') : statHTML('—');
  var hasEnds = CW.periods.some(function (p) { return p.end_date; });
  $id('statPeriodSub').textContent = avgP ? (hasEnds ? 'Your average' : 'Your typical (self-reported)') : 'Add an end date when you log';

  if (!c) {
    ringFill.style.strokeDashoffset = circ;
    $id('cycleDayNum').textContent = '–';
    $id('phaseTitle').textContent = 'Let’s start your cycle';
    $id('phaseDesc').textContent = 'Log the first day of your most recent period and CycleWise will estimate your cycle day, phase and next period. Everything stays an estimate based only on what you log.';
    $id('cycleTags').innerHTML = '';
    $id('statUntil').innerHTML = statHTML('—');
    $id('statUntilSub').textContent = 'Needs a logged period';
    $id('statLogs').innerHTML = statHTML(String(Object.keys(CW.logs).length), 'days');
    $id('statLogsSub').textContent = 'Total check-ins';
    $id('phaseTimelineSub').textContent = '28-day example';
    setPhaseBar(null);
    $id('phasePtrL').style.flex = '0'; $id('phasePtrR').style.flex = '3';
    $id('phasePtrLabel').textContent = 'Log a period to see where you are';
  } else {
    var ph = cwPhaseFor(c.day, c.cycleLength, c.periodLength);
    var prog = Math.max(0.02, Math.min(1, c.day / c.cycleLength));
    ringFill.style.strokeDashoffset = c.stale ? circ : circ * (1 - prog);
    $id('cycleDayNum').textContent = c.stale ? '–' : String(c.day);
    $id('phaseTitle').textContent = c.stale ? 'Time to log a new period' : CWJ.PHASES[ph.key].name + ' (estimated)';
    $id('phaseDesc').textContent = c.stale ? 'Your last logged period was a long time ago, so a cycle day can’t be estimated. Log your most recent period to get back on track.' : phaseDescFor(ph.key, c);
    var tags = '';
    var lastP = CW.periods[CW.periods.length - 1];
    tags += '<span class="cycle-tag"><span class="cycle-tag-dot" style="background:var(--rose)"></span> ' +
      (lastP.end_date ? 'Last period: ' + cwNiceDate(cwParse(lastP.start_date)) + '–' + cwNiceDate(cwParse(lastP.end_date)) : 'Period started ' + cwNiceDate(cwParse(lastP.start_date))) + '</span>';
    if (!c.stale) {
      var lo = cwAddDays(c.nextStart, -c.window), hi = cwAddDays(c.nextStart, c.window);
      tags += '<span class="cycle-tag"><span class="cycle-tag-dot" style="background:var(--lavender)"></span> ' +
        (c.daysUntil >= 0 ? 'Next period ~' + cwNiceDate(lo) + ' – ' + cwNiceDate(hi) + ' (est.)' : 'Estimated start has passed (' + cwNiceDate(c.nextStart) + ')') + '</span>';
    }
    tags += '<span class="confidence-label"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg> ' + escHtml(c.confidence) + '</span>';
    $id('cycleTags').innerHTML = tags;
    // stats
    if (c.stale) { $id('statUntil').innerHTML = statHTML('—'); $id('statUntilSub').textContent = 'Log a new period'; }
    else if (c.daysUntil > 0) { $id('statUntil').innerHTML = statHTML(String(c.daysUntil), c.daysUntil === 1 ? 'day' : 'days'); $id('statUntilSub').textContent = 'Around ' + cwNiceDate(c.nextStart); }
    else if (c.daysUntil === 0) { $id('statUntil').innerHTML = statHTML('Today'); $id('statUntilSub').textContent = 'Estimated start'; }
    else { $id('statUntil').innerHTML = statHTML('—'); $id('statUntilSub').textContent = 'Estimated date passed'; }
    var n = cwLogsThisCycle(c);
    $id('statLogs').innerHTML = statHTML(String(n), n === 1 ? 'day' : 'days');
    $id('statLogsSub').textContent = n ? 'This cycle' : 'None yet this cycle';
    // phase bar
    $id('phaseTimelineSub').textContent = c.cycleLength + '-day estimate';
    setPhaseBar(c, ph);
    var left = c.stale ? 0 : Math.min(3, Math.max(0.05, c.day / c.cycleLength * 3));
    $id('phasePtrL').style.flex = String(left); $id('phasePtrR').style.flex = String(Math.max(0, 3 - left));
    $id('phasePtrLabel').textContent = c.stale ? 'Last period was a while ago' : 'Day ' + c.day + ' (you are here)';
  }
  // check-in card + badge
  var todayStr = cwFmt(cwToday());
  var logged = !!CW.logs[todayStr];
  $id('checkinCardText').textContent = logged ? 'You’ve logged today. Tap to review or update it.' : 'You haven’t logged today yet. It takes less than a minute.';
  $id('checkinCardBtn').querySelector('span').textContent = logged ? ' Update today’s log' : ' Check in now';
  var badge = document.querySelector('#nav-checkin .badge');
  if (badge) badge.hidden = logged;
  remPromptUpdate();
  renderReminderBanner();
  if (typeof jdRefresh === 'function') jdRefresh();
}
function setPhaseBar(c, ph) {
  var bar = $id('phaseBar');
  if (!c) { bar.style.gridTemplateColumns = '5fr 9fr 3fr 11fr'; return; }
  var pl = c.periodLength, ov = ph.ov;
  var m = pl, f = Math.max(1, ov - 2 - pl), o = 3, l = Math.max(1, c.cycleLength - (m + f + o));
  bar.style.gridTemplateColumns = m + 'fr ' + f + 'fr ' + o + 'fr ' + l + 'fr';
}

// ============================================================ CALENDAR
function calSets() {
  var period = {}, predicted = {};
  var today = cwToday();
  CW.periods.forEach(function (p, idx) {
    var sp = cwPeriodSpan(p);
    var end = sp.end;
    if (idx === CW.periods.length - 1 && sp.estimated && end > today) end = today; // ongoing period: don't mark future days as logged
    for (var d = sp.start; d <= end; d = cwAddDays(d, 1)) period[cwFmt(d)] = true;
  });
  var c = cwCompute();
  if (c && !c.stale) {
    for (var k = 0; k < 2; k++) {
      var s = cwAddDays(c.nextStart, k * c.cycleLength);
      for (var i = 0; i < c.periodLength; i++) {
        var d2 = cwAddDays(s, i);
        if (d2 > today) predicted[cwFmt(d2)] = true;
      }
    }
  }
  return { period: period, predicted: predicted };
}
function renderCalendar() {
  var grid = $id('calGrid'); if (!grid) return;
  var month = state.calMonth, year = month.getFullYear(), mon = month.getMonth();
  $id('calMonthTitle').textContent = month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  var dows = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var html = dows.map(function (d) { return '<div class="cal-dow">' + d + '</div>'; }).join('');
  var startDow = new Date(year, mon, 1).getDay();
  var offset = startDow === 0 ? 6 : startDow - 1;
  var daysInMonth = new Date(year, mon + 1, 0).getDate();
  var todayStr = cwFmt(cwToday());
  var sets = calSets();
  for (var i = 0; i < offset; i++) html += '<div class="cal-day other-month"></div>';
  for (var d2 = 1; d2 <= daysInMonth; d2++) {
    var ds = year + '-' + cwPad(mon + 1) + '-' + cwPad(d2);
    var cls = 'cal-day', label = d2 + ' ' + month.toLocaleDateString('en-GB', { month: 'long' });
    if (ds === todayStr) { cls += ' today'; label += ', today'; }
    else if (sets.period[ds]) { cls += ' period'; label += ', period logged'; }
    else if (sets.predicted[ds]) { cls += ' predicted'; label += ', predicted period (estimate)'; }
    if (CW.logs[ds] && ds !== todayStr) { cls += ' has-log'; label += ', has a log'; }
    html += '<div class="' + cls + '" data-date="' + ds + '" role="button" tabindex="0" aria-label="' + label + '">' + d2 + '</div>';
  }
  grid.innerHTML = html;
}
function changeCalMonth(dir) {
  var m = state.calMonth;
  state.calMonth = new Date(m.getFullYear(), m.getMonth() + dir, 1);
  renderCalendar();
}
function calDayActivate(ds) {
  var today = cwFmt(cwToday());
  var p = CW.periods.filter(function (x) {
    var sp = cwPeriodSpan(x); return ds >= cwFmt(sp.start) && ds <= cwFmt(sp.end);
  })[0];
  if (p) return openPeriodDialog({ period: p });
  if (ds > today) {
    var sets = calSets();
    showToast(sets.predicted[ds] ? 'Predicted period day (estimate only)' : 'That date is in the future');
    return;
  }
  openPeriodDialog({ date: ds });
}
(function () {
  var g = document.getElementById('calGrid'); if (!g) return;
  g.addEventListener('click', function (e) { var c = e.target.closest('.cal-day[data-date]'); if (c) calDayActivate(c.getAttribute('data-date')); });
  g.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var c = e.target.closest('.cal-day[data-date]'); if (c) { e.preventDefault(); calDayActivate(c.getAttribute('data-date')); }
  });
})();

// ---------- period dialog ----------
var pdState = { period: null, lastFocus: null };
function openPeriodDialog(o) {
  o = o || {};
  pdState.period = o.period || null; pdState.lastFocus = document.activeElement;
  var today = cwFmt(cwToday());
  $id('pdTitle').textContent = o.period ? 'Edit logged period' : 'Log a period';
  $id('pdSub').textContent = o.period ? 'Change the dates or remove this period.' : 'Enter the first day of bleeding. Add the last day too if the period has ended.';
  $id('pd-start').value = o.period ? o.period.start_date : (o.date || today);
  $id('pd-end').value = o.period && o.period.end_date ? o.period.end_date : '';
  $id('pd-start').max = today; $id('pd-end').max = today;
  $id('pdDelete').hidden = !o.period;
  setMsg('pd-err', '');
  $id('periodDlg').hidden = false;
  $id('pd-start').focus();
}
function closePeriodDialog() {
  $id('periodDlg').hidden = true;
  if (pdState.lastFocus && pdState.lastFocus.focus) { try { pdState.lastFocus.focus(); } catch (e) {} }
}
async function savePeriod() {
  var s = $id('pd-start').value, e = $id('pd-end').value, today = cwFmt(cwToday());
  if (!s) return setMsg('pd-err', 'Please choose the first day of the period.');
  if (s > today) return setMsg('pd-err', 'The start date can’t be in the future.');
  if (e && e < s) return setMsg('pd-err', 'The end date can’t be before the start date.');
  if (e && e > today) return setMsg('pd-err', 'The end date can’t be in the future.');
  var editing = pdState.period;
  var clash = CW.periods.filter(function (p) {
    if (editing && p.id === editing.id) return false;
    if (p.start_date === s) return true;
    var sp = cwPeriodSpan(p);
    var ns = cwParse(s), ne = e ? cwParse(e) : ns;
    return ns <= sp.end && ne >= sp.start;
  })[0];
  if (clash) return setMsg('pd-err', 'This overlaps a period you’ve already logged (starting ' + cwNiceDate(cwParse(clash.start_date), true) + ').');
  var btn = $id('pdSave'); setBusy(btn, true, 'Saving…');
  try {
    if (editing) await CW.adapter.updatePeriod(editing.id, s, e || null);
    else await CW.adapter.addPeriod(s, e || null);
    closePeriodDialog();
    renderDashboard(); renderCalendar(); renderInsights();
    showToast('Period saved');
  } catch (err) {
    console.error(err); setMsg('pd-err', 'Could not save: ' + err.message);
  }
  setBusy(btn, false);
}
async function deletePeriodNow() {
  if (!pdState.period) return;
  var btn = $id('pdDelete'); setBusy(btn, true, 'Removing…');
  try {
    await CW.adapter.deletePeriod(pdState.period.id);
    closePeriodDialog(); renderDashboard(); renderCalendar(); renderInsights(); showToast('Period removed');
  } catch (err) { console.error(err); setMsg('pd-err', 'Could not remove: ' + err.message); }
  setBusy(btn, false);
}
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && $id('periodDlg') && !$id('periodDlg').hidden) closePeriodDialog();
});

// ============================================================ LANDING PHASES
function selectPhaseCard(card) {
  document.querySelectorAll('#landingPhases .phase-card').forEach(function (c) { c.classList.remove('active'); });
  card.classList.add('active');
}

// ============================================================ EDUCATION
function selectEduSection(section, btn) {
  document.querySelectorAll('.edu-section').forEach(function (s) { s.hidden = true; });
  var el = $id('edu-' + section);
  if (el) el.hidden = false;
  document.querySelectorAll('#eduSubnav .subnav-btn').forEach(function (b) { b.classList.remove('active'); });
  btn.classList.add('active');
}
function selectPhaseTab(phase, btn) {
  document.querySelectorAll('.phase-edu-content').forEach(function (p) { p.classList.remove('active'); });
  $id('edu-' + phase).classList.add('active');
  document.querySelectorAll('#phaseTabs .phase-tab').forEach(function (b) { b.classList.remove('active'); });
  btn.classList.add('active');
}

// ============================================================ SELF-CARE
function selectSelfcareTab(tab, btn) {
  document.querySelectorAll('.selfcare-content').forEach(function (c) { c.classList.remove('active'); });
  $id('sc-' + tab).classList.add('active');
  document.querySelectorAll('#selfcareTabs .selfcare-tab-btn').forEach(function (b) { b.classList.remove('active'); });
  btn.classList.add('active');
}

// ============================================================ CHECK-IN
function toggleMood(btn) { btn.classList.toggle('selected'); }
function toggleSymptom(btn) {
  var none = btn.textContent.trim() === 'None today';
  btn.classList.toggle('selected');
  if (btn.classList.contains('selected')) {
    document.querySelectorAll('#symptomTags .symptom-tag').forEach(function (b) {
      var isNone = b.textContent.trim() === 'None today';
      if (b !== btn && (none || isNone)) b.classList.remove('selected');
    });
  }
}
function selectEnergy(btn) {
  document.querySelectorAll('#energyScale .energy-btn').forEach(function (b) { b.classList.remove('selected'); });
  btn.classList.add('selected');
}
function selectFlow(btn) {
  document.querySelectorAll('#flowRow .flow-btn').forEach(function (b) { b.classList.remove('selected'); });
  btn.classList.add('selected');
}
function moodLabel(b) { var em = b.querySelector('.emoji'); return b.textContent.replace(em ? em.textContent : '', '').trim(); }
function flowLabel(b) { return b.textContent.replace(/[^A-Za-z]/g, '').toLowerCase(); }
function prefillCheckin() {
  var log = CW.logs[cwFmt(cwToday())] || {};
  var moods = log.moods || [], syms = log.symptoms || [];
  document.querySelectorAll('#moodGrid .mood-btn').forEach(function (b) { b.classList.toggle('selected', moods.indexOf(moodLabel(b)) !== -1); });
  document.querySelectorAll('#symptomTags .symptom-tag').forEach(function (b) { b.classList.toggle('selected', syms.indexOf(b.textContent.trim()) !== -1); });
  document.querySelectorAll('#energyScale .energy-btn').forEach(function (b, i) { b.classList.toggle('selected', log.energy === i + 1); });
  document.querySelectorAll('#flowRow .flow-btn').forEach(function (b) { b.classList.toggle('selected', !!log.flow && flowLabel(b) === log.flow); });
  $id('ci-notes').value = log.notes || '';
}
async function saveCheckin() {
  var moods = Array.prototype.map.call(document.querySelectorAll('#moodGrid .mood-btn.selected'), moodLabel);
  var syms = Array.prototype.map.call(document.querySelectorAll('#symptomTags .symptom-tag.selected'), function (b) { return b.textContent.trim(); });
  var eBtns = Array.prototype.slice.call(document.querySelectorAll('#energyScale .energy-btn'));
  var eSel = eBtns.filter(function (b) { return b.classList.contains('selected'); })[0];
  var energy = eSel ? eBtns.indexOf(eSel) + 1 : null;
  var fSel = document.querySelector('#flowRow .flow-btn.selected');
  var flow = fSel ? flowLabel(fSel) : null;
  var notes = $id('ci-notes').value.trim().slice(0, 2000);
  if (!moods.length && !syms.length && !energy && !flow && !notes) { showToast('Pick at least one thing to log'); return; }
  var btn = $id('ci-save'); setBusy(btn, true, 'Saving…');
  try {
    await CW.adapter.saveLog(cwFmt(cwToday()), { moods: moods, symptoms: syms, energy: energy, flow: flow, notes: notes || null });
    showToast('Today’s log saved');
    renderDashboard(); renderInsights();
    setTimeout(function () { showPanel('dashboard'); }, 700);
  } catch (e) { console.error(e); showToast('Could not save: ' + e.message); }
  setBusy(btn, false);
}

// ============================================================ INSIGHTS (computed from the user's own data)
function renderInsights() {
  var box = $id('insightCards'); if (!box) return;
  var cards = [];
  var lens = cwCycleLengths().slice(-6);
  var logDates = Object.keys(CW.logs);
  if (lens.length >= 2) {
    var mn = Math.min.apply(null, lens), mx = Math.max.apply(null, lens);
    cards.push({ icon: '📊', bg: 'sage', title: lens.length + ' logged cycles: ' + lens.join(', ') + ' days',
      text: (mx - mn <= 7 ? 'These are relatively consistent (range ' + mn + '–' + mx + ' days). As you log more cycles, estimates get steadier.' :
        'Your cycle length varied between ' + mn + ' and ' + mx + ' days. Some variation is common, and CycleWise widens its estimate window when cycles vary. If your cycles often fall far outside roughly 21–35 days or change a lot, it’s worth mentioning to a healthcare professional.') });
  }
  var counts = {}, withSym = 0;
  logDates.forEach(function (d) {
    var s = (CW.logs[d].symptoms || []).filter(function (x) { return x !== 'None today'; });
    if (s.length) withSym++;
    s.forEach(function (x) { counts[x] = (counts[x] || 0) + 1; });
  });
  var top = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 3);
  if (top.length && logDates.length >= 3) {
    cards.push({ icon: '🌡️', bg: 'rose', title: 'Symptoms you log most',
      text: top.map(function (k) { return escHtml(k) + ' (' + counts[k] + ' day' + (counts[k] > 1 ? 's' : '') + ')'; }).join(', ') + ', across ' + logDates.length + ' days with entries. This is a pattern in what you recorded, not a diagnosis. Bring it up with a healthcare provider if it worries you.', raw: true });
  }
  // energy: period days vs other days
  var inP = [], outP = [], sets = calSets();
  logDates.forEach(function (d) {
    var e = CW.logs[d].energy; if (!e) return;
    (sets.period[d] ? inP : outP).push(e);
  });
  function avg(a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }
  if (inP.length >= 2 && outP.length >= 2) {
    cards.push({ icon: '⚡', bg: 'terra', title: 'Energy on period days vs other days',
      text: 'Your average logged energy was ' + avg(inP).toFixed(1) + ' / 5 on ' + inP.length + ' period days and ' + avg(outP).toFixed(1) + ' / 5 on ' + outP.length + ' other days. Many people notice differences, though experiences vary and may change next cycle.' });
  }
  cards.push({ icon: '⚠️', bg: 'rose', title: 'Build a fuller picture', warn: true,
    text: 'You have ' + CW.periods.length + ' period' + (CW.periods.length === 1 ? '' : 's') + ' and ' + logDates.length + ' daily log' + (logDates.length === 1 ? '' : 's') + ' so far. Patterns become clearer across 3–6 logged cycles. Even a few entries per cycle help.' });
  if (!CW.periods.length && !logDates.length) {
    box.innerHTML = '<div class="empty-card"><strong>No insights yet</strong>Log a period and a few daily check-ins and CycleWise will show patterns from your own data here. It never guesses or diagnoses.</div>';
    return;
  }
  box.innerHTML = cards.map(function (c) {
    return '<div class="insight-card"' + (c.warn ? ' style="border-color:var(--rose-soft)"' : '') + '><div class="insight-icon" style="background:var(--' + c.bg + '-bg)">' + c.icon + '</div><div class="insight-text"><h4>' + escHtml(c.title) + '</h4><p>' + (c.raw ? c.text : escHtml(c.text)) + '</p></div></div>';
  }).join('');
}

// ============================================================ SETTINGS
function renderSettings() {
  if (!CW.settings) return;
  $id('setName').value = CW.name || '';
  $id('setEmail').textContent = CW.mode === 'cloud' ? (CW.user.email || '') : (CW.mode === 'sample' ? 'Sample data (not saved)' : 'Preview mode (this browser only)');
  $id('setPeriod').value = CW.settings.typical_period_days || '';
  $id('setCycle').value = CW.settings.typical_cycle_days || '';
  setToggle('togPartner', !!CW.settings.partner_sharing);
  setToggle('togDiscreet', CW.settings.discreet_notifications !== false);
  $id('delConfirm').hidden = true; $id('delStart').hidden = false;
  $id('signOutBtn').textContent = CW.mode === 'guest' ? '← Exit guest mode' : '← Sign out';
  renderReminderSettings();
  var conn = $id('setConn');
  if (CW.mode === 'cloud') conn.textContent = CW.setupNeeded ? 'Connected to Supabase — database tables still need to be created.' : 'Connected to Supabase. Your data is saved to your account.';
  else if (CW.mode === 'sample') conn.textContent = 'Sample mode: nothing is saved.';
  else conn.textContent = 'Offline preview: data is stored only in this browser.';
}
function setToggle(id, on) { var b = $id(id); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'On' : 'Off'; }
async function toggleSetting(id, key) {
  var b = $id(id), next = b.getAttribute('aria-pressed') !== 'true';
  setToggle(id, next);
  try {
    var patch = {}; patch[key] = next; await CW.adapter.saveSettings(patch);
    showToast('Setting updated');
  } catch (e) { setToggle(id, !next); showToast('Could not save: ' + e.message); }
}
async function saveName() {
  var n = $id('setName').value.trim().slice(0, 60);
  try { await CW.adapter.saveName(n); initApp(); showPanel('settings'); showToast('Name saved'); } catch (e) { showToast('Could not save: ' + e.message); }
}
async function saveCycleBasics() {
  var p = parseInt($id('setPeriod').value, 10), c = parseInt($id('setCycle').value, 10);
  if ($id('setPeriod').value && !(p >= 1 && p <= 14)) return showToast('Period length should be 1–14 days');
  if ($id('setCycle').value && !(c >= 15 && c <= 90)) return showToast('Cycle length should be 15–90 days');
  try {
    await CW.adapter.saveSettings({ typical_period_days: p || null, typical_cycle_days: c || null });
    renderDashboard(); showToast('Cycle basics saved');
  } catch (e) { showToast('Could not save: ' + e.message); }
}
function exportData() {
  var data = {
    exported_at: new Date().toISOString(), app: 'CycleWise',
    profile: { name: CW.name, email: CW.user ? CW.user.email : null },
    settings: CW.settings, period_logs: CW.periods,
    daily_logs: Object.keys(CW.logs).sort().map(function (k) { return CW.logs[k]; })
  };
  try {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'cyclewise-export-' + cwFmt(cwToday()) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    showToast('Export started');
  } catch (e) { showToast('Export isn’t available in this view'); }
}
async function deleteAccountNow() {
  var btn = $id('delYes'); setBusy(btn, true, 'Deleting…');
  try {
    if (CW.mode === 'cloud' && !CW.setupNeeded) await CW.adapter.deleteAccount();
    else if (CW.mode === 'local') await CW.adapter.deleteAccount();
    await CW.logOut();
    showView('landing'); showToast('Your account and data have been deleted');
  } catch (e) { console.error(e); showToast('Could not delete: ' + e.message); }
  setBusy(btn, false);
}

// ============================================================ AI GUIDE
var aiReplying = false;
function aiPhaseAnswer() {
  var c = cwCompute();
  if (!c || c.stale) return 'I don’t have enough logged data to estimate your phase yet. Log the first day of your most recent period on the calendar and I can give you an estimate. It would only ever be an estimate, not a clinical measurement.';
  var ph = cwPhaseFor(c.day, c.cycleLength, c.periodLength);
  return 'Based on your logged data, you’re estimated to be on cycle day ' + c.day + ', in the ' + CWJ.PHASES[ph.key].name.toLowerCase() + '. ' + phaseDescFor(ph.key, c) + ' This is an estimate based on your cycle history, not a clinical measurement.';
}
function sendChatMsg() {
  if (aiReplying) return;
  var input = $id('chatInput');
  var text = input.value.trim();
  if (!text) return;
  input.value = '';
  addChatMsg(text, 'user');
  $id('suggestedQs').style.display = 'none';
  aiReplying = true;
  setTimeout(function () {
    var key = text.toLowerCase().replace(/[?!.,]/g, '').trim();
    var resp = key === 'what phase am i in' ? aiPhaseAnswer() : (state.chatResponses[key + '?'] || state.chatResponses[key] || state.chatResponses['default']);
    addChatMsg(resp, 'ai');
    aiReplying = false;
  }, 900);
}
function sendSuggestedQ(btn) { $id('chatInput').value = btn.textContent; sendChatMsg(); }
function addChatMsg(text, role) {
  var history = $id('chatHistory');
  var div = document.createElement('div');
  div.className = 'chat-msg ' + role;
  var av = document.createElement('div'); av.className = 'chat-avatar ' + role; av.textContent = role === 'ai' ? 'CG' : firstName()[0].toUpperCase();
  var bub = document.createElement('div'); bub.className = 'chat-bubble ' + role; bub.textContent = text;
  div.appendChild(av); div.appendChild(bub);
  history.appendChild(div);
  history.scrollTop = history.scrollHeight;
}

// ============================================================ PARTNER QUIZ
function quizAnswer(btn, type) {
  var parent = btn.closest('.quiz-q');
  parent.querySelectorAll('button').forEach(function (b) { b.disabled = true; b.style.cursor = 'default'; });
  if (type === 'correct') {
    btn.style.borderColor = 'var(--sage)'; btn.style.background = 'var(--sage-bg)'; btn.style.color = 'var(--sage)';
    showToast('Correct! ✓');
  } else {
    btn.style.borderColor = 'var(--rose)'; btn.style.background = 'var(--rose-bg)'; btn.style.color = 'var(--rose)';
    showToast('Not quite — see the explanation below');
  }
}

// ============================================================ TOAST
var toastTimer = 0;
function showToast(msg) {
  var t = $id('toastEl');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2800);
}

function showLandingPartner() {
  var el = $id('partner-landing');
  if (el) el.scrollIntoView({ behavior: 'smooth' });
}

// ============================================================ DAILY REMINDERS
// Reminders are created on this device while CycleWise is open (including a background tab):
// an in-app banner always, plus a system notification when the browser permits it.
var REM = { timer: 0, snoozeUntil: 0, firedDate: '' };
function remSupported() { return typeof Notification !== 'undefined'; }
function remPerm() { return remSupported() ? Notification.permission : 'unsupported'; }
function remAvailable() { return !!CW.settings && (CW.mode === 'cloud' || CW.mode === 'local'); }
function remTimeParts() {
  var t = (CW.settings && CW.settings.reminder_time) || '20:00', a = t.split(':');
  return { h: parseInt(a[0], 10) || 0, m: parseInt(a[1], 10) || 0 };
}
function remLoggedToday() { return !!CW.logs[cwFmt(cwToday())]; }
function remDue() {
  if (!remAvailable() || !CW.settings.reminder_enabled || remLoggedToday()) return false;
  var n = new Date(), t = remTimeParts();
  return n.getHours() * 60 + n.getMinutes() >= t.h * 60 + t.m;
}
function remMessage() {
  if (!CW.settings || CW.settings.discreet_notifications !== false) {
    return { title: 'CycleWise', body: 'Your daily check-in is ready. It only takes a minute.' };
  }
  var c = cwCompute(), inPeriod = c && !c.stale && c.day <= c.periodLength;
  return {
    title: 'CycleWise check-in',
    body: inPeriod ? 'You haven’t filled in today’s check-in yet. How’s your period going today?' : 'You haven’t filled in today’s check-in yet. How are you feeling today?'
  };
}
function remAskPermission() {
  if (!remSupported()) return Promise.resolve('unsupported');
  if (Notification.permission !== 'default') return Promise.resolve(Notification.permission);
  try { var r = Notification.requestPermission(); return r && r.then ? r : Promise.resolve(r); } catch (e) { return Promise.resolve('denied'); }
}
function remShowSystem(m) {
  if (remPerm() !== 'granted') return false;
  try {
    var n = new Notification(m.title, { body: m.body, tag: 'cyclewise-daily' });
    n.onclick = function () { try { window.focus(); } catch (e) {} if (CW.mode) { initApp(); showPanel('checkin'); } n.close(); };
    return true;
  } catch (e) { return false; }
}
function renderReminderBanner() {
  var b = $id('remBanner'); if (!b) return;
  var show = remDue() && Date.now() >= REM.snoozeUntil && state.currentView === 'app';
  if (show) $id('remBody').textContent = remMessage().body;
  b.hidden = !show;
  document.title = (remDue() ? '● ' : '') + 'CycleWise';
}
function remTick() {
  if (!remAvailable()) return;
  renderReminderBanner();
  if (!remDue() || Date.now() < REM.snoozeUntil) return;
  var today = cwFmt(cwToday()), last = null;
  try { last = localStorage.getItem('cw_rem_last'); } catch (e) {}
  if (REM.firedDate === today || last === today) return;
  REM.firedDate = today;
  try { localStorage.setItem('cw_rem_last', today); } catch (e) {}
  var m = remMessage();
  if (!remShowSystem(m)) showToast(m.body);
}
function startReminders() {
  stopReminders();
  REM.timer = setInterval(remTick, 30000);
  remTick();
}
function stopReminders() {
  clearInterval(REM.timer); REM.timer = 0;
  var b = $id('remBanner'); if (b) b.hidden = true;
  document.title = 'CycleWise';
}
document.addEventListener('visibilitychange', function () { if (!document.hidden && REM.timer) remTick(); });
function remGo() { showPanel('checkin'); }
function remSnooze() {
  REM.snoozeUntil = Date.now() + 60 * 60 * 1000;
  $id('remBanner').hidden = true; showToast('We’ll remind you again in an hour');
}
function remPromptUpdate() {
  var p = $id('remPrompt'); if (!p) return;
  var dismissed = false; try { dismissed = localStorage.getItem('cw_rem_prompt_off') === '1'; } catch (e) {}
  p.hidden = !(remAvailable() && !CW.settings.reminder_enabled && !dismissed);
}
function remPromptDismiss() {
  try { localStorage.setItem('cw_rem_prompt_off', '1'); } catch (e) {}
  $id('remPrompt').hidden = true;
}
async function remEnable(on) {
  var perm = 'granted';
  if (on) perm = await remAskPermission();
  try {
    await CW.adapter.saveSettings({ reminder_enabled: on });
    renderSettings(); remPromptUpdate(); remTick();
    if (on) showToast(perm === 'granted' ? 'Daily reminders are on' : 'Reminders on. You’ll see them inside CycleWise');
    else showToast('Daily reminders are off');
  } catch (e) { showToast('Could not save: ' + e.message); }
}
function toggleReminders() { remEnable(!(CW.settings && CW.settings.reminder_enabled)); }
async function saveReminderTime() {
  var v = $id('remTime').value;
  if (!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(v)) return showToast('Please choose a valid time');
  try { await CW.adapter.saveSettings({ reminder_time: v }); remTick(); showToast('Reminder time saved'); }
  catch (e) { showToast('Could not save: ' + e.message); }
}
async function enableDeviceNotifs() {
  var p = await remAskPermission();
  renderReminderSettings();
  showToast(p === 'granted' ? 'Device notifications enabled' : 'Notifications are blocked in your browser settings');
}
function testReminder() {
  var m = remMessage();
  if (!remShowSystem(m)) showToast(m.body);
}
function renderReminderSettings() {
  var on = !!(CW.settings && CW.settings.reminder_enabled), ok = remAvailable();
  var t = $id('togRem'); t.setAttribute('aria-pressed', String(on)); t.textContent = on ? 'On' : 'Off'; t.disabled = !ok;
  $id('remTime').value = (CW.settings && CW.settings.reminder_time) || '20:00'; $id('remTime').disabled = !ok;
  var perm = remPerm(), st = $id('remStatus');
  var msg;
  if (!ok) msg = 'Create an account to turn on reminders.';
  else if (perm === 'granted') msg = 'Device notifications are on. Reminders appear while CycleWise is open in your browser, including in a background tab.';
  else if (perm === 'denied') msg = 'Notifications are blocked for this site in your browser settings, so you’ll see the reminder inside CycleWise instead.';
  else if (perm === 'unsupported') msg = 'This browser doesn’t support system notifications, so you’ll see the reminder inside CycleWise instead.';
  else msg = 'Reminders show inside CycleWise. Allow device notifications to also get a system notification.';
  st.textContent = msg;
  $id('remPermBtn').hidden = !(ok && perm === 'default');
  $id('remTest').disabled = !ok;
}

// ============================================================ BOOT
(async function boot() {
  try {
    await CW.connect();
    var restored = await CW.restoreSession();
    if (restored) {
      if (CW.settings && !CW.settings.onboarding_complete) showView('onboarding'); else initApp();
    }
  } catch (e) { console.error('boot failed', e); }
})();
