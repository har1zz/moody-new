// ============================================================ DATA LAYER
// Supabase (auth + database) with graceful fallbacks:
//   cloud  = signed-in Supabase user, data saved in Postgres (RLS protected)
//   local  = backend unreachable -> account lives only in this browser
//   sample = "Explore with sample data" -> in-memory, never saved
var CW_CFG = {
  url: 'https://mhpzqgqruntfpoclriox.supabase.co',
  // Public anon key — safe in the browser; access is enforced by Row Level Security.
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1ocHpxZ3FydW50ZnBvY2xyaW94Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUwMjIyNjgsImV4cCI6MjExMDU5ODI2OH0.ZNqmBdOoIcffN5nxX_68RzHSLRtYAZErT-rgT6Ys-P4'
};
var CW_LS_KEY = 'cyclewise_local_v1';

var CW = {
  sb: null,            // supabase client
  backend: 'unknown',  // 'cloud' | 'offline'
  mode: null,          // 'cloud' | 'local' | 'sample'
  user: null,          // { id, email }
  name: '',
  settings: null,
  periods: [],         // [{id,start_date,end_date}] sorted ascending
  logs: {},            // 'YYYY-MM-DD' -> log
  setupNeeded: false,  // tables missing in Supabase
  adapter: null
};

// ---------- date helpers (all local-time, date-only) ----------
function cwPad(n) { return (n < 10 ? '0' : '') + n; }
function cwFmt(d) { return d.getFullYear() + '-' + cwPad(d.getMonth() + 1) + '-' + cwPad(d.getDate()); }
function cwParse(s) { var a = String(s).slice(0, 10).split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
function cwToday() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
function cwAddDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
function cwDiff(a, b) { return Math.round((b - a) / 86400000); } // days from a to b
function cwNiceDate(d, withYear) {
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: withYear ? 'numeric' : undefined });
}
function cwMedian(arr) {
  if (!arr.length) return null;
  var s = arr.slice().sort(function (a, b) { return a - b; });
  var m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function cwWithTimeout(p, ms) {
  return new Promise(function (resolve, reject) {
    var t = setTimeout(function () { reject(new Error('timeout')); }, ms);
    p.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
  });
}
function cwSortPeriods() {
  CW.periods.sort(function (a, b) { return a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : 0; });
}
function cwIsMissingTable(err) {
  if (!err) return false;
  var m = ((err.message || '') + ' ' + (err.details || '') + ' ' + (err.hint || '')).toLowerCase();
  return err.code === '42P01' || err.code === 'PGRST205' || err.code === 'PGRST202' ||
    m.indexOf('does not exist') !== -1 || m.indexOf('schema cache') !== -1;
}
function cwUid() { return 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

// ---------- backend connection ----------
CW.connect = async function () {
  try {
    if (!window.supabase || !window.supabase.createClient) throw new Error('sdk');
    // Reachability probe (also catches offline / blocked networks)
    var r = await cwWithTimeout(fetch(CW_CFG.url + '/auth/v1/health', { headers: { apikey: CW_CFG.key } }), 5000);
    if (!r.ok && r.status !== 401) throw new Error('unreachable');
    CW.sb = window.supabase.createClient(CW_CFG.url, CW_CFG.key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    CW.backend = 'cloud';
    CW.sb.auth.onAuthStateChange(function (event) {
      if (event === 'PASSWORD_RECOVERY') showView('reset');
    });
  } catch (e) {
    CW.sb = null;
    CW.backend = 'offline';
  }
  cwUpdateBackendNotes();
  return CW.backend;
};

function cwUpdateBackendNotes() {
  var offline = CW.backend === 'offline';
  document.querySelectorAll('.backend-note').forEach(function (el) { el.hidden = !offline; });
}

// ---------- local / sample adapter ----------
function cwMemoryAdapter(persist) {
  function save() {
    if (!persist) return;
    try {
      localStorage.setItem(CW_LS_KEY, JSON.stringify({
        name: CW.name, settings: CW.settings, periods: CW.periods, logs: CW.logs
      }));
    } catch (e) { /* storage may be unavailable */ }
  }
  return {
    persist: persist,
    async loadAll() { return; },
    async saveSettings(patch) { Object.assign(CW.settings, patch); save(); },
    async saveName(n) { CW.name = n; save(); },
    async addPeriod(start, end) {
      var ex = CW.periods.filter(function (p) { return p.start_date === start; })[0];
      if (ex) { ex.end_date = end || null; } else { CW.periods.push({ id: cwUid(), start_date: start, end_date: end || null }); }
      cwSortPeriods(); save();
    },
    async updatePeriod(id, start, end) {
      var p = CW.periods.filter(function (x) { return x.id === id; })[0];
      if (p) { p.start_date = start; p.end_date = end || null; }
      cwSortPeriods(); save();
    },
    async deletePeriod(id) {
      CW.periods = CW.periods.filter(function (p) { return p.id !== id; }); save();
    },
    async saveLog(date, log) { CW.logs[date] = Object.assign({ log_date: date }, log); save(); },
    async deleteAccount() { try { localStorage.removeItem(CW_LS_KEY); } catch (e) {} }
  };
}

// ---------- cloud adapter ----------
function cwCloudAdapter() {
  function fail(err, what) {
    if (cwIsMissingTable(err)) {
      CW.setupNeeded = true;
      cwShowSetupBanner();
      // Keep the session usable in memory so nothing crashes
      CW.adapter = cwMemoryAdapter(false);
      return;
    }
    console.error(what, err);
    throw new Error((err && err.message) || ('Could not ' + what));
  }
  return {
    persist: true,
    async loadAll() {
      var uid = CW.user.id, sb = CW.sb;
      var res = await Promise.all([
        sb.from('cycle_settings').select('*').eq('user_id', uid).maybeSingle(),
        sb.from('period_logs').select('id,start_date,end_date').eq('user_id', uid).order('start_date', { ascending: true }),
        sb.from('daily_logs').select('*').eq('user_id', uid).order('log_date', { ascending: false }).limit(500),
        sb.from('profiles').select('display_name').eq('id', uid).maybeSingle()
      ]);
      var bad = res.filter(function (r) { return r.error; })[0];
      if (bad) { fail(bad.error, 'load your data'); if (CW.setupNeeded) return; }
      var s = res[0].data;
      if (!s) {
        var ins = await sb.from('cycle_settings').upsert({ user_id: uid }, { onConflict: 'user_id' }).select().maybeSingle();
        s = ins.data || { user_id: uid };
      }
      CW.settings = s;
      CW.periods = res[1].data || [];
      CW.logs = {};
      (res[2].data || []).forEach(function (l) { CW.logs[l.log_date] = l; });
      var prof = res[3].data;
      if (prof && prof.display_name) CW.name = prof.display_name;
    },
    async saveSettings(patch) {
      var row = Object.assign({ user_id: CW.user.id }, patch);
      var r = await CW.sb.from('cycle_settings').upsert(row, { onConflict: 'user_id' });
      if (r.error) { fail(r.error, 'save settings'); if (CW.setupNeeded) { Object.assign(CW.settings, patch); return; } }
      Object.assign(CW.settings, patch);
    },
    async saveName(n) {
      var r = await CW.sb.from('profiles').upsert({ id: CW.user.id, display_name: n }, { onConflict: 'id' });
      if (r.error) { fail(r.error, 'save your name'); }
      CW.name = n;
    },
    async addPeriod(start, end) {
      var r = await CW.sb.from('period_logs')
        .upsert({ user_id: CW.user.id, start_date: start, end_date: end || null }, { onConflict: 'user_id,start_date' })
        .select('id,start_date,end_date').single();
      if (r.error) { fail(r.error, 'save the period'); if (CW.setupNeeded) return CW.adapter.addPeriod(start, end); }
      var ex = CW.periods.filter(function (p) { return p.start_date === start; })[0];
      if (ex) { ex.end_date = r.data.end_date; ex.id = r.data.id; } else CW.periods.push(r.data);
      cwSortPeriods();
    },
    async updatePeriod(id, start, end) {
      var r = await CW.sb.from('period_logs').update({ start_date: start, end_date: end || null })
        .eq('id', id).select('id,start_date,end_date').single();
      if (r.error) { fail(r.error, 'update the period'); if (CW.setupNeeded) return CW.adapter.updatePeriod(id, start, end); }
      var p = CW.periods.filter(function (x) { return x.id === id; })[0];
      if (p) { p.start_date = r.data.start_date; p.end_date = r.data.end_date; }
      cwSortPeriods();
    },
    async deletePeriod(id) {
      var r = await CW.sb.from('period_logs').delete().eq('id', id);
      if (r.error) { fail(r.error, 'delete the period'); if (CW.setupNeeded) return CW.adapter.deletePeriod(id); }
      CW.periods = CW.periods.filter(function (p) { return p.id !== id; });
    },
    async saveLog(date, log) {
      var row = Object.assign({ user_id: CW.user.id, log_date: date }, log);
      var r = await CW.sb.from('daily_logs').upsert(row, { onConflict: 'user_id,log_date' }).select().single();
      if (r.error) { fail(r.error, 'save your log'); if (CW.setupNeeded) return CW.adapter.saveLog(date, log); }
      CW.logs[date] = r.data;
    },
    async deleteAccount() {
      var r = await CW.sb.rpc('delete_my_account');
      if (r.error) throw new Error(r.error.message || 'Could not delete the account');
    }
  };
}

function cwShowSetupBanner() {
  document.querySelectorAll('.setup-note').forEach(function (el) { el.hidden = false; });
}

// ---------- session / auth ----------
function cwBlankSettings() {
  return {
    typical_period_days: null, typical_cycle_days: null, regularity: null, context: null,
    partner_sharing: false, discreet_notifications: true, onboarding_complete: false,
    reminder_enabled: false, reminder_time: '20:00', reminder_style: 'sweet'
  };
}

CW.enter = async function (mode, user) {
  CW.mode = mode; CW.user = user || null; CW.setupNeeded = false;
  document.querySelectorAll('.setup-note').forEach(function (el) { el.hidden = true; });
  if (mode === 'cloud') {
    CW.adapter = cwCloudAdapter();
    CW.settings = cwBlankSettings(); CW.periods = []; CW.logs = {};
    await CW.adapter.loadAll();
  }
};

CW.restoreSession = async function () {
  if (CW.backend === 'cloud') {
    try {
      var r = await CW.sb.auth.getSession();
      var s = r.data && r.data.session;
      if (s) {
        var u = s.user;
        CW.name = (u.user_metadata && u.user_metadata.display_name) || '';
        await CW.enter('cloud', { id: u.id, email: u.email });
        return true;
      }
    } catch (e) { console.warn('session restore failed', e); }
    return false;
  }
  // offline: restore the local demo account if present
  try {
    var raw = localStorage.getItem(CW_LS_KEY);
    if (raw && sessionStorage.getItem('cw_local_active') === '1') {
      var d = JSON.parse(raw);
      CW.mode = 'local'; CW.adapter = cwMemoryAdapter(true);
      CW.name = d.name || ''; CW.settings = Object.assign(cwBlankSettings(), d.settings || {});
      CW.periods = d.periods || []; CW.logs = d.logs || {};
      CW.user = { id: 'local', email: '' };
      return true;
    }
  } catch (e) { /* ignore */ }
  return false;
};

function cwEnterLocal(name, fresh) {
  var existing = null;
  try { existing = JSON.parse(localStorage.getItem(CW_LS_KEY) || 'null'); } catch (e) {}
  CW.mode = 'local'; CW.adapter = cwMemoryAdapter(true); CW.user = { id: 'local', email: '' };
  if (existing && !fresh) {
    CW.name = existing.name || name || ''; CW.settings = Object.assign(cwBlankSettings(), existing.settings || {});
    CW.periods = existing.periods || []; CW.logs = existing.logs || {};
  } else {
    CW.name = name || ''; CW.settings = cwBlankSettings(); CW.periods = []; CW.logs = {};
    CW.adapter.saveSettings({});
  }
  try { sessionStorage.setItem('cw_local_active', '1'); } catch (e) {}
}

CW.signUp = async function (name, email, password) {
  if (CW.backend !== 'cloud') {
    cwEnterLocal(name, true);
    return { ok: true, next: 'onboarding' };
  }
  var r = await CW.sb.auth.signUp({
    email: email, password: password,
    options: { data: { display_name: name }, emailRedirectTo: location.href.split('#')[0] }
  });
  if (r.error) return { ok: false, error: r.error.message };
  if (!r.data.session) {
    // Supabase returns a fake user with no identities when the email already exists
    if (r.data.user && r.data.user.identities && r.data.user.identities.length === 0) {
      return { ok: false, error: 'An account with this email already exists. Try logging in instead.' };
    }
    return { ok: true, next: 'confirm' };
  }
  CW.name = name;
  await CW.enter('cloud', { id: r.data.user.id, email: r.data.user.email });
  if (name && !CW.setupNeeded) { try { await CW.adapter.saveName(name); } catch (e) { /* non-fatal */ } }
  return { ok: true, next: 'onboarding' };
};

CW.logIn = async function (email, password) {
  if (CW.backend !== 'cloud') {
    var has = false;
    try { has = !!localStorage.getItem(CW_LS_KEY); } catch (e) {}
    if (!has) return { ok: false, error: 'Preview mode: no account exists in this browser yet. Create one, or explore with sample data.' };
    cwEnterLocal('', false);
    return { ok: true, next: CW.settings.onboarding_complete ? 'app' : 'onboarding' };
  }
  var r = await CW.sb.auth.signInWithPassword({ email: email, password: password });
  if (r.error) {
    var msg = r.error.message || 'Could not log in';
    if (/invalid login/i.test(msg)) msg = 'Incorrect email or password.';
    if (/not confirmed/i.test(msg)) msg = 'Please confirm your email first — check your inbox.';
    return { ok: false, error: msg };
  }
  var u = r.data.user;
  CW.name = (u.user_metadata && u.user_metadata.display_name) || '';
  await CW.enter('cloud', { id: u.id, email: u.email });
  return { ok: true, next: CW.settings && CW.settings.onboarding_complete ? 'app' : 'onboarding' };
};

CW.logOut = async function () {
  try { if (CW.mode === 'cloud' && CW.sb) await CW.sb.auth.signOut(); } catch (e) { console.warn(e); }
  try { sessionStorage.removeItem('cw_local_active'); } catch (e) {}
  CW.mode = null; CW.user = null; CW.settings = null; CW.periods = []; CW.logs = {}; CW.name = '';
};

CW.resetPassword = async function (email) {
  if (CW.backend !== 'cloud') return { ok: false, error: 'Password reset needs the online backend.' };
  var r = await CW.sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] });
  if (r.error) return { ok: false, error: r.error.message };
  return { ok: true };
};
CW.updatePassword = async function (pw) {
  var r = await CW.sb.auth.updateUser({ password: pw });
  if (r.error) return { ok: false, error: r.error.message };
  return { ok: true };
};

CW.startGuest = function () {
  // Browsing without an account: empty, in-memory, nothing saved.
  CW.mode = 'guest'; CW.adapter = cwMemoryAdapter(false); CW.user = null; CW.name = '';
  CW.settings = Object.assign(cwBlankSettings(), { onboarding_complete: true });
  CW.periods = []; CW.logs = {}; CW.setupNeeded = false;
};

CW.startSample = function () {
  // In-memory sample data, generated relative to today. Never saved.
  var t = cwToday();
  var lens = [29, 28, 28, 27, 29];
  var offset = 8; // today = cycle day 9
  var start = cwAddDays(t, -offset);
  var periods = [{ id: cwUid(), start_date: cwFmt(start), end_date: cwFmt(cwAddDays(start, 4)) }];
  var cur = start;
  for (var i = lens.length - 1; i >= 0; i--) {
    cur = cwAddDays(cur, -lens[lens.length - 1 - i]);
    periods.unshift({ id: cwUid(), start_date: cwFmt(cur), end_date: cwFmt(cwAddDays(cur, 4 + (i % 2))) });
  }
  CW.mode = 'sample'; CW.adapter = cwMemoryAdapter(false); CW.user = { id: 'sample', email: '' };
  CW.name = 'Sample'; CW.periods = periods; cwSortPeriods();
  CW.settings = Object.assign(cwBlankSettings(), { typical_period_days: 5, typical_cycle_days: 28, regularity: 'somewhat', onboarding_complete: true });
  CW.logs = {};
  var moods = [['Calm'], ['Happy', 'Calm'], ['Sensitive'], ['Neutral'], ['Motivated']];
  for (var k = 0; k < 6; k++) {
    var d = cwFmt(cwAddDays(start, k));
    CW.logs[d] = { log_date: d, moods: moods[k % moods.length], symptoms: k < 3 ? ['Cramps', 'Fatigue'] : (k === 4 ? ['Bloating'] : []), energy: k < 3 ? 2 : 3 + (k % 2), flow: k < 5 ? ['medium', 'heavy', 'medium', 'light', 'light'][k] : null, notes: '' };
  }
};

// ---------- cycle maths ----------
// Cycle lengths between consecutive logged period starts (ignores gaps that are
// almost certainly missed logs, i.e. outside 15–120 days).
function cwCycleLengths() {
  var out = [];
  for (var i = 1; i < CW.periods.length; i++) {
    var len = cwDiff(cwParse(CW.periods[i - 1].start_date), cwParse(CW.periods[i].start_date));
    if (len >= 15 && len <= 120) out.push(len);
  }
  return out;
}
function cwAvgPeriodLength() {
  var ls = CW.periods.filter(function (p) { return p.end_date; }).map(function (p) {
    return cwDiff(cwParse(p.start_date), cwParse(p.end_date)) + 1;
  }).filter(function (n) { return n >= 1 && n <= 14; });
  if (ls.length) return Math.round(ls.reduce(function (a, b) { return a + b; }, 0) / ls.length);
  return (CW.settings && CW.settings.typical_period_days) || null;
}
function cwPeriodSpan(p) {
  var s = cwParse(p.start_date);
  var e = p.end_date ? cwParse(p.end_date) : cwAddDays(s, (cwAvgPeriodLength() || 5) - 1);
  return { start: s, end: e, estimated: !p.end_date };
}

// Returns null when there is no logged period yet.
function cwCompute() {
  if (!CW.periods.length) return null;
  var today = cwToday();
  var last = CW.periods[CW.periods.length - 1];
  var lastStart = cwParse(last.start_date);
  var lens = cwCycleLengths();
  var recent = lens.slice(-6);
  var typical = CW.settings && CW.settings.typical_cycle_days;
  var cl, basis;
  if (recent.length >= 1) { cl = Math.round(cwMedian(recent)); basis = 'logged'; }
  else if (typical) { cl = typical; basis = 'typical'; }
  else { cl = 28; basis = 'general'; }
  var pl = cwAvgPeriodLength() || 5;
  var day = cwDiff(lastStart, today) + 1;
  var spread = recent.length >= 2 ? Math.max.apply(null, recent) - Math.min.apply(null, recent) : null;
  var conf;
  if (recent.length < 2) conf = 'Limited data';
  else if (recent.length >= 4 && spread <= 7) conf = 'More consistent history';
  else conf = 'Building a pattern';
  var window_ = spread === null ? 3 : Math.max(2, Math.round(spread / 2));
  var nextStart = cwAddDays(lastStart, cl);
  var daysUntil = cwDiff(today, nextStart);
  var span = cwPeriodSpan(last);
  var lastLen = cwDiff(span.start, span.end) + 1;
  return {
    today: today, lastStart: lastStart, day: day, cycleLength: cl, periodLength: pl, basis: basis,
    cyclesLogged: recent.length, lens: lens, confidence: conf, spread: spread, window: window_,
    nextStart: nextStart, daysUntil: daysUntil, lastPeriodLen: lastLen,
    overdue: day > cl, stale: day > 120
  };
}

// Estimated phase on the user's own cycle. Luteal phase is typically ~12–14 days,
// so ovulation is estimated at (cycle length − 14); this is only an estimate.
function cwPhaseFor(day, cl, pl) {
  var ov = Math.max(pl + 2, cl - 14);
  if (day <= pl) return { key: 'menstrual', ov: ov };
  if (day < ov - 1) return { key: 'follicular', ov: ov };
  if (day <= ov + 1) return { key: 'ovulation', ov: ov };
  return { key: 'luteal', ov: ov };
}
// Maps the user's estimated position onto the illustrative 28-day teaching model.
function cwModelDay(day, cl, pl) {
  var ov = Math.max(pl + 2, cl - 14);
  var d;
  if (day <= pl) {
    d = pl <= 1 ? 1 : 1 + (day - 1) * (4 / (pl - 1));
  } else if (day < ov - 1) {
    d = 6 + (day - pl - 1) / Math.max(1, (ov - 1 - pl - 1)) * 7;
  } else if (day <= ov + 1) {
    d = 14;
  } else {
    d = 15 + (day - ov - 2) / Math.max(1, (cl - ov - 2)) * 13;
  }
  return Math.max(1, Math.min(28, Math.round(d * 10) / 10));
}

function cwLogsThisCycle(c) {
  if (!c) return 0;
  var n = 0, s = cwFmt(c.lastStart);
  Object.keys(CW.logs).forEach(function (k) { if (k >= s) n++; });
  return n;
}
