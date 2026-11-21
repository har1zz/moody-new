// ============================================================ 3D JOURNEY — UI CONTROLLER
var CWJUI = {
  scene: null, preview: null, built: false, open: false, day: 1, playing: false, tab: 'journey',
  organ: null, hormone: 'estrogen', lastFocus: null, stageKey: '', raf: 0, lastT: 0, tween: null,
  stopAt: null, stepAcc: 0, motionOn: !CWJ.reducedMotion(), dashVisible: false, dashDay: 1,
  dashPersonal: false, dashTimer: 0, dashAuto: 0, chartBuilt: false, observer: null, personalNote: '',
  quiz: { i: 0, score: 0, sel: -1, checked: false, done: false }, previewFailed: false, sceneFailed: false
};
var JU = CWJUI;
function jq(id) { return document.getElementById(id); }
function jEsc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function jDay() { return Math.floor(JU.day + 1e-6); }
function jReduced() { return !JU.motionOn; }

var JV_VIEW_FOR_DAY = { 1: 'uterus', 7: 'overview', 14: 'ovary', 21: 'overview' };
var JV_PHASE_BLURB = {
  menstrual: 'The uterine lining is being shed as menstrual bleeding. Estrogen and progesterone are at their lowest.',
  follicular: 'A follicle in an ovary is maturing and rising estrogen is rebuilding the uterine lining.',
  ovulation: 'A mature follicle releases an egg, which enters the fallopian tube. Timing varies from person to person.',
  luteal: 'The corpus luteum makes progesterone, which maintains the lining. If there is no pregnancy, hormones fall and the next period begins.'
};

// ------------------------------------------------------------ build static pieces
function jvBuild() {
  // bands
  jq('jvBands').innerHTML = [['menstrual', 5], ['follicular', 8], ['ovulation', 1], ['luteal', 14]].map(function (b) {
    return '<i style="flex:' + b[1] + ';background:' + CWJ.PHASES[b[0]].color + '"></i>';
  }).join('');
  // checkpoints
  jq('jvChecks').innerHTML = CWJ.CHECKPOINTS.map(function (c) {
    return '<button type="button" data-day="' + c.day + '"><b>' + c.label + '</b><span>' + c.sub + '</span></button>';
  }).join('');
  jq('jvChecks').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-day]'); if (!b) return;
    var d = +b.getAttribute('data-day');
    jvPause(); jvGoto(d);
    if (JU.scene && JU.tab !== 'anatomy') JU.scene.flyTo(JV_VIEW_FOR_DAY[d] || 'overview');
  });
  // phase jump chips + story
  jq('jvPhaseJump').innerHTML = CWJ.PHASE_ORDER.map(function (k) {
    var p = CWJ.PHASES[k];
    return '<button type="button" class="jv-chip" data-phase="' + k + '"><span class="sw" style="border-color:' + p.color + '"></span>' + p.short + '</button>';
  }).join('');
  jq('jvStory').innerHTML = CWJ.STORY.map(function (s, i) {
    var p = CWJ.PHASES[s.phase];
    return '<article class="jv-chapter" id="jvch-' + s.phase + '" data-i="' + i + '" style="--c:' + p.color + '">' +
      '<div class="rng">' + p.range + ' · illustrative</div><h3>' + s.title + '</h3><p>' + s.text + '</p>' +
      '<div class="link"><strong>The connection:</strong> ' + s.link + '</div>' +
      '<button type="button" class="go" data-play="' + s.phase + '">▶ Play this phase</button></article>';
  }).join('');
  jq('jvPhaseJump').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-phase]'); if (!b) return;
    var el = jq('jvch-' + b.getAttribute('data-phase'));
    if (el) el.scrollIntoView({ behavior: jReduced() ? 'auto' : 'smooth', block: 'start' });
  });
  jq('jvStory').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-play]'); if (!b) return;
    var p = CWJ.PHASES[b.getAttribute('data-play')];
    jvPlayRange(p.from, p.to);
  });
  // hormones
  jq('jvHormoneSel').innerHTML = CWJ.HORMONE_ORDER.map(function (k) {
    var h = CWJ.HORMONES[k];
    return '<button type="button" class="jv-chip" data-h="' + k + '" aria-pressed="false"><span class="sw" style="border-color:' + h.color + ';border-top-style:' + (h.dash ? 'dashed' : 'solid') + '"></span>' + h.name + '</button>';
  }).join('');
  jq('jvHormoneSel').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-h]'); if (!b) return;
    JU.hormone = b.getAttribute('data-h'); jvRenderChart(false); jvRenderHormoneCard(); jvSyncHormoneChips();
  });
  // bars
  jq('jvBars').innerHTML = CWJ.HORMONE_ORDER.map(function (k) {
    var h = CWJ.HORMONES[k];
    return '<div class="jv-bar"><span>' + h.name + '</span><div class="track"><div class="fill" id="jvbar-' + k + '" style="background:' + h.color + ';width:0"></div></div><span class="word" id="jvbarw-' + k + '"></span></div>';
  }).join('');
  // organs
  jq('jvOrganList').innerHTML = Object.keys(CWJ.ORGANS).map(function (k) {
    return '<button type="button" data-organ="' + k + '">' + CWJ.ORGANS[k].name + '</button>';
  }).join('');
  jq('jvOrganList').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-organ]'); if (!b) return;
    jvSelectOrgan(b.getAttribute('data-organ'), false);
  });
  jq('jvHotspots').innerHTML = CWJ.HOTSPOTS.map(function (h) {
    return '<button type="button" class="jv-hot" data-organ="' + h.organ + '" aria-label="' + h.label + ': show information"><span class="lbl">' + h.label + '</span></button>';
  }).join('');
  jq('jvHotspots').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-organ]'); if (!b) return;
    jvSelectOrgan(b.getAttribute('data-organ'), false);
  });
  // comparison
  var opts = '';
  for (var d = 1; d <= 28; d++) opts += '<option value="' + d + '">Day ' + d + ' · ' + CWJ.PHASES[CWJ.phaseOf(d)].short + '</option>';
  jq('jvCmpA').innerHTML = opts; jq('jvCmpB').innerHTML = opts;
  jq('jvCmpA').value = '5'; jq('jvCmpB').value = '21';
  jq('jvCmpA').addEventListener('change', jvRenderCompare); jq('jvCmpB').addEventListener('change', jvRenderCompare);
  jvRenderCompare();
  // personal note
  var note = document.createElement('div'); note.className = 'jv-fine'; note.id = 'jvPersonalNote'; note.style.cssText = 'margin:-4px 0 12px';
  jq('jvp-journey').insertBefore(note, jq('jvPhaseChip'));
  // tabs
  var tabs = jq('journeyOverlay').querySelectorAll('.jv-tabs button');
  tabs.forEach(function (b) {
    b.addEventListener('click', function () { jvTab(b.getAttribute('data-tab'), true); });
    b.addEventListener('keydown', function (e) {
      var list = Array.prototype.slice.call(tabs), i = list.indexOf(b), n = null;
      if (e.key === 'ArrowRight') n = list[(i + 1) % list.length];
      else if (e.key === 'ArrowLeft') n = list[(i - 1 + list.length) % list.length];
      else if (e.key === 'Home') n = list[0]; else if (e.key === 'End') n = list[list.length - 1];
      if (n) { e.preventDefault(); n.focus(); jvTab(n.getAttribute('data-tab'), true); }
    });
  });
  // controls
  jq('jvClose').addEventListener('click', closeJourney);
  jq('jvPlay').addEventListener('click', function () { JU.playing ? jvPause() : jvPlay(); });
  jq('jvReplay').addEventListener('click', function () { jvPause(); jvSetDay(1); jvPlay(); });
  jq('jvReset').addEventListener('click', function () {
    jvPause(); jvSetDay(1); jvSelectOrgan(null); if (JU.scene) JU.scene.resetView();
    jq('jvAlt').textContent = 'Reset to day 1 and the default camera view.';
  });
  jq('jvSlider').addEventListener('input', function (e) { jvPause(); JU.tween = null; jvSetDay(parseFloat(e.target.value)); });
  jq('journeyOverlay').querySelectorAll('.jv-tools [data-view]').forEach(function (b) {
    b.addEventListener('click', function () { if (JU.scene) JU.scene.flyTo(b.getAttribute('data-view')); });
  });
  jq('jvMode').addEventListener('click', function () {
    if (!JU.scene) return;
    var seeThrough = JU.scene.getMode() === 'cutaway';
    JU.scene.setMode(seeThrough ? 'seethrough' : 'cutaway');
    this.setAttribute('aria-pressed', String(seeThrough));
    this.textContent = seeThrough ? 'Cutaway' : 'See-through';
  });
  var mb = jq('jvMotion');
  function syncMotionBtn() { mb.setAttribute('aria-pressed', String(JU.motionOn)); mb.textContent = JU.motionOn ? 'Motion on' : 'Motion off'; }
  syncMotionBtn();
  mb.addEventListener('click', function () {
    JU.motionOn = !JU.motionOn; syncMotionBtn();
    if (JU.scene) JU.scene.setReduced(!JU.motionOn);
    if (JU.preview) JU.preview.setReduced(!JU.motionOn);
    if (!JU.motionOn) jvPause();
  });
  jq('jvCanvas').addEventListener('pointerdown', function () { jq('jvHint').classList.add('is-hidden'); });
  // keyboard: escape + focus trap
  document.addEventListener('keydown', function (e) {
    if (!JU.open) return;
    if (e.key === 'Escape') { e.preventDefault(); closeJourney(); return; }
    if (e.key === 'Tab') {
      var f = jq('journeyOverlay').querySelectorAll('button:not([disabled]):not([hidden]), input, select, [href], [tabindex]:not([tabindex="-1"])');
      var vis = Array.prototype.filter.call(f, function (n) { return n.offsetParent !== null && !n.closest('[hidden]'); });
      if (!vis.length) return;
      var first = vis[0], last = vis[vis.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  // pop close
  jq('jvPop').addEventListener('click', function (e) {
    if (e.target.closest('.x')) jvSelectOrgan(null);
    else if (e.target.closest('[data-more]')) jvTab('anatomy', true);
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (JU.scene) JU.scene.stop(); if (JU.preview) JU.preview.stop(); jvPause(); }
    else { if (JU.open && JU.scene) JU.scene.start(); jdSync(); }
  });
}

// ------------------------------------------------------------ open / close
function jvPersonalDay() {
  try {
    if (typeof cwCompute !== 'function') return null;
    var c = cwCompute();
    if (!c || c.stale || c.day < 1) return null;
    var ph = cwPhaseFor(c.day, c.cycleLength, c.periodLength);
    return { day: Math.round(cwModelDay(c.day, c.cycleLength, c.periodLength)), c: c, phase: ph.key };
  } catch (e) { return null; }
}

function openJourney(opts) {
  opts = opts || {};
  var ov = jq('journeyOverlay'); if (!ov) return;
  JU.lastFocus = document.activeElement;
  if (!JU.built) { jvBuild(); JU.built = true; }
  JU.open = true;
  ov.hidden = false;
  document.body.style.overflow = 'hidden';
  if (JU.preview) JU.preview.stop();
  var p = jvPersonalDay();
  var startDay = opts.day || (p ? p.day : 1);
  var note = jq('jvPersonalNote');
  if (p && !opts.day) {
    note.textContent = 'Opened at the illustrative day that matches your estimated phase (your estimated cycle day ' + p.c.day + '). The model shows a typical cycle, not your own anatomy or an exact prediction.';
  } else note.textContent = '';
  jvTab(opts.tab || 'journey', false);
  jvSetDay(startDay);
  jvEnsureScene();
  jq('jvClose').focus();
}
function closeJourney() {
  var ov = jq('journeyOverlay'); if (!ov || !JU.open) return;
  jvPause(); JU.open = false; ov.hidden = true;
  document.body.style.overflow = '';
  jq('jvPop').hidden = true; jq('jvTip').hidden = true;
  if (JU.scene) JU.scene.stop();
  jdSync();
  if (JU.lastFocus && JU.lastFocus.focus) { try { JU.lastFocus.focus(); } catch (e) {} }
}

function jvEnsureScene() {
  var loading = jq('jvLoading'), fb = jq('jvFallback');
  if (JU.scene) { loading.hidden = true; JU.scene.start(); JU.scene.setDay(JU.day); jvApplyHighlight(); return; }
  if (JU.sceneFailed) { loading.hidden = true; fb.hidden = false; return; }
  if (!CWJ.webglOK()) { JU.sceneFailed = true; loading.hidden = true; jvFallback('Your browser or device does not support WebGL, so the 3D model cannot be shown.'); return; }
  loading.hidden = false;
  CWJ.loadThree().then(function () {
    if (JU.scene) return;
    var sc;
    try { sc = CWJ.createScene(jq('jvCanvas'), { interactive: true, reduced: jReduced() }); }
    catch (e) { console.error(e); JU.sceneFailed = true; loading.hidden = true; jvFallback('The 3D model could not start on this device.'); return; }
    JU.scene = sc;
    sc.onPick(function (organ) { jvSelectOrgan(organ, true); });
    sc.onHover(function (organ, x, y) {
      var tip = jq('jvTip');
      if (!organ) { tip.hidden = true; return; }
      tip.textContent = CWJ.ORGANS[organ].name; tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.hidden = false;
    });
    sc.onRender(jvPositionHotspots);
    loading.hidden = true;
    if (!JU.open) return;
    sc.setDay(JU.day); jvApplyHighlight(); sc.start();
  }).catch(function (e) {
    console.error(e); JU.sceneFailed = true; loading.hidden = true;
    jvFallback('The 3D library could not be loaded (check your connection). All explanations, the hormone chart and the quiz still work.');
  });
}
function jvFallback(msg) {
  var fb = jq('jvFallback'); fb.hidden = false;
  fb.innerHTML = '<div><strong style="display:block;font-family:var(--font-display);font-size:1.3rem;font-weight:500;color:#fff;margin-bottom:6px">3D view unavailable</strong>' + jEsc(msg) + '<br>The day slider, explanations, hormone graph and quiz still work.</div>';
}

// ------------------------------------------------------------ day / stage
function jvSetDay(d) {
  d = Math.max(1, Math.min(28.99, d));
  JU.day = d;
  var di = jDay(), phk = CWJ.phaseOf(d), ph = CWJ.PHASES[phk];
  jq('jvSlider').value = d;
  jq('jvSlider').setAttribute('aria-valuetext', 'Day ' + di + ', ' + ph.name);
  jq('jvDayLabel').textContent = 'Day ' + di + ' · ' + ph.name;
  jq('jvBadgeDay').textContent = 'Day ' + di;
  var bp = jq('jvBadgePhase'); bp.textContent = ph.name; bp.style.color = ph.color;
  if (JU.scene) JU.scene.setDay(d);
  var key = CWJ.stageOf(d).from + '-' + di;
  jq('jvChecks').querySelectorAll('button').forEach(function (b) {
    var cd = +b.getAttribute('data-day');
    b.classList.toggle('is-on', CWJ.stageOf(cd) === CWJ.stageOf(d) && Math.abs(cd - di) <= 3);
  });
  CWJ.HORMONE_ORDER.forEach(function (k) {
    var v = CWJ.level(k, d);
    var f = jq('jvbar-' + k), w = jq('jvbarw-' + k);
    if (f) f.style.width = Math.round(v * 100) + '%';
    if (w) w.textContent = CWJ.levelWord(v);
  });
  if (key !== JU.stageKey) { JU.stageKey = key; jvRenderStage(); }
  jvUpdateChartCursor();
  if (JU.organ && JU.tab === 'anatomy') jvRenderOrganCard();
  if (JU.tab === 'hormones') jvRenderHormoneCard();
}
function jvRenderStage() {
  var di = jDay(), st = CWJ.stageOf(di), ph = CWJ.PHASES[CWJ.phaseOf(di)];
  var chip = jq('jvPhaseChip');
  chip.style.color = ph.color; chip.innerHTML = '<i></i>' + ph.name + ' · ' + ph.range;
  jq('jvStageTitle').textContent = 'Day ' + di + ': ' + st.title;
  jq('jvHappening').textContent = st.happening;
  jq('jvHormonesTxt').textContent = st.hormones;
  jq('jvExp').innerHTML = st.experiences.map(function (x) { return '<li>' + jEsc(x) + '</li>'; }).join('');
  jq('jvOrgans').innerHTML = st.organs.map(function (k) {
    return '<button type="button" class="jv-chip" data-organ="' + k + '">' + CWJ.ORGANS[k === 'tubes' ? 'tubes' : k].name + '</button>';
  }).join('');
  jq('jvOrgans').querySelectorAll('button').forEach(function (b) {
    b.addEventListener('click', function () { jvSelectOrgan(b.getAttribute('data-organ'), true); });
  });
  jq('jvAlt').textContent = 'Day ' + di + ' of the illustrative 28-day cycle, ' + ph.name + '. ' + st.alt;
  jvApplyHighlight();
}
function jvApplyHighlight() {
  if (!JU.scene) return;
  JU.scene.setHighlight(JU.tab === 'anatomy' ? [] : CWJ.stageOf(jDay()).organs);
}

// ------------------------------------------------------------ playback
function jvSyncPlayBtn() {
  var b = jq('jvPlay');
  b.querySelector('.jv-ic-play').hidden = JU.playing; b.querySelector('.jv-ic-pause').hidden = !JU.playing;
  b.setAttribute('aria-label', JU.playing ? 'Pause the cycle animation' : 'Play the cycle animation');
}
function jvLoop(now) {
  if (!JU.playing && !JU.tween) { JU.raf = 0; return; }
  JU.raf = requestAnimationFrame(jvLoop);
  var dt = Math.min(0.1, (now - JU.lastT) / 1000 || 0.016); JU.lastT = now;
  if (JU.tween) {
    JU.tween.t += dt / JU.tween.dur;
    var k = Math.min(1, JU.tween.t); k = k * k * (3 - 2 * k);
    jvSetDay(JU.tween.from + (JU.tween.to - JU.tween.from) * k);
    if (JU.tween.t >= 1) JU.tween = null;
  } else if (JU.playing) {
    var end = JU.stopAt !== null ? JU.stopAt + 0.99 : 28.99, nd;
    if (jReduced()) { JU.stepAcc += dt; if (JU.stepAcc < 1.1) return; JU.stepAcc = 0; nd = jDay() + 1; }
    else nd = JU.day + dt * 1.6;
    if (nd >= end) { jvSetDay(Math.min(end, 28.99)); jvPause(); jq('jvAlt').textContent = 'Playback finished.'; return; }
    jvSetDay(nd);
  }
}
function jvKick() { if (!JU.raf) { JU.lastT = performance.now(); JU.raf = requestAnimationFrame(jvLoop); } }
function jvPlay() {
  if (JU.day >= 28.9) jvSetDay(1);
  JU.playing = true; JU.stopAt = null; JU.tween = null; jvSyncPlayBtn(); jvKick();
}
function jvPlayRange(from, to) {
  jvPause(); jvSetDay(from); JU.stopAt = to; JU.playing = true; jvSyncPlayBtn(); jvKick();
}
function jvPause() {
  JU.playing = false; JU.stopAt = null; JU.stepAcc = 0; jvSyncPlayBtn();
}
function jvGoto(d) {
  JU.tween = null;
  if (jReduced() || Math.abs(d - JU.day) < 0.05) { jvSetDay(d); return; }
  JU.tween = { from: JU.day, to: d, t: 0, dur: Math.min(1.8, 0.5 + Math.abs(d - JU.day) * 0.08) };
  jvKick();
}

// ------------------------------------------------------------ tabs
function jvTab(name, user) {
  JU.tab = name;
  var tabs = jq('journeyOverlay').querySelectorAll('.jv-tabs button');
  tabs.forEach(function (b) {
    var on = b.getAttribute('data-tab') === name;
    b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
  });
  ['journey', 'anatomy', 'story', 'hormones', 'quiz'].forEach(function (n) { jq('jvp-' + n).hidden = n !== name; });
  jq('jvHotspots').hidden = name !== 'anatomy';
  jq('jvPanel').scrollTop = 0;
  if (name !== 'anatomy') { /* keep selection but show floating info if any */ }
  jvApplyHighlight();
  if (name === 'anatomy') { jvRenderOrganCard(); jvSyncOrganUI(); jq('jvPop').hidden = true; if (JU.scene) { jvPositionHotspots(); JU.scene.requestRender(); } }
  if (name === 'story') jvSetupStory();
  if (name === 'hormones') { jvRenderChart(true); jvRenderHormoneCard(); jvSyncHormoneChips(); }
  if (name === 'quiz') jvRenderQuiz();
  if (user && JU.scene && name === 'anatomy') JU.scene.flyTo('overview');
}

// ------------------------------------------------------------ organs
function jvOrganNow(id) {
  var d = jDay(), f = cwjKF(CWJ.KF.lining, d);
  if (id === 'endometrium') {
    var w = f < 0.3 ? 'thin' : f < 0.55 ? 'thickening' : 'thick';
    if (d <= 5) return 'On day ' + d + ' of the example cycle the lining is thin and is being shed.';
    return 'On day ' + d + ' of the example cycle the lining is ' + w + '.';
  }
  if (id === 'ovaries') {
    if (d <= 5) return 'On day ' + d + ' several small follicles are starting to grow.';
    if (d <= 13) return 'On day ' + d + ' one dominant follicle is growing larger (visible in the ovary on the left of the screen).';
    if (d === 14) return 'On day 14 of the example cycle the follicle has released an egg.';
    if (d <= 26) return 'On day ' + d + ' the corpus luteum (golden) is producing progesterone.';
    return 'On day ' + d + ' the corpus luteum is regressing.';
  }
  if (id === 'tubes' && d >= 14 && d <= 15) return 'On day ' + d + ' of the example cycle the egg is entering and travelling along the tube.';
  return '';
}
function jvRenderOrganCard() {
  var c = jq('jvOrganCard'), id = JU.organ;
  if (!id) { c.innerHTML = '<p class="empty">Nothing selected yet. Tap an organ on the model, a marker, or choose from the list.</p>'; return; }
  var o = CWJ.ORGANS[id], now = jvOrganNow(id);
  c.innerHTML = '<h3>' + o.name + '</h3><div class="sum">' + o.summary + '</div><p>' + o.detail + '</p>' + (now ? '<p style="margin-top:10px;color:var(--jv-accent)"><strong>Right now:</strong> ' + now + '</p>' : '');
}
function jvSyncOrganUI() {
  jq('jvOrganList').querySelectorAll('button').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-organ') === JU.organ); });
  jq('jvHotspots').querySelectorAll('button').forEach(function (b) { b.classList.toggle('is-sel', b.getAttribute('data-organ') === JU.organ); });
}
function jvSelectOrgan(id, from3d) {
  JU.organ = id;
  if (JU.scene) JU.scene.setSelected(id);
  jvSyncOrganUI();
  var pop = jq('jvPop');
  if (!id) { pop.hidden = true; jvRenderOrganCard(); return; }
  if (JU.tab === 'anatomy') { jvRenderOrganCard(); pop.hidden = true; }
  else if (from3d) {
    var o = CWJ.ORGANS[id], now = jvOrganNow(id);
    pop.innerHTML = '<button type="button" class="x" aria-label="Close">×</button><h4>' + o.name + '</h4>' + o.summary + (now ? '<br><em>' + now + '</em>' : '') + '<br><button type="button" data-more>Open in Anatomy →</button>';
    pop.hidden = false;
    jq('jvAlt').textContent = o.name + ': ' + o.summary;
  } else { jvTab('anatomy', false); jvRenderOrganCard(); }
}
function jvPositionHotspots() {
  if (!JU.scene || JU.tab !== 'anatomy') return;
  var hs = jq('jvHotspots'); if (hs.hidden) return;
  var back = JU.scene.facingBack();
  CWJ.HOTSPOTS.forEach(function (h, i) {
    var el = hs.children[i]; if (!el) return;
    var p = JU.scene.project(h.anchor);
    el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
    el.style.visibility = (back || p.behind) ? 'hidden' : 'visible';
  });
}

// ------------------------------------------------------------ story (scroll-triggered)
function jvSetupStory() {
  if (!JU.observer && 'IntersectionObserver' in window) {
    JU.observer = new IntersectionObserver(function (entries) {
      if (JU.tab !== 'story') return;
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var ch = CWJ.STORY[+en.target.getAttribute('data-i')];
        jq('jvStory').querySelectorAll('.jv-chapter').forEach(function (n) { n.classList.toggle('is-active', n === en.target); });
        jq('jvPhaseJump').querySelectorAll('button').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-phase') === ch.phase); });
        if (!JU.playing) {
          jvGoto(ch.day);
          if (JU.scene) JU.scene.flyTo(ch.phase === 'menstrual' ? 'uterus' : ch.phase === 'ovulation' ? 'ovary' : 'overview');
        }
      });
    }, { root: jq('jvPanel'), threshold: 0.6, rootMargin: '0px 0px -10% 0px' });
    jq('jvStory').querySelectorAll('.jv-chapter').forEach(function (n) { JU.observer.observe(n); });
  } else if (!JU.observer) {
    jq('jvStory').querySelectorAll('.jv-chapter').forEach(function (n) { n.classList.add('is-active'); });
  }
}

// ------------------------------------------------------------ lining before/after (2D cross-sections)
function jvHex(list, d) {
  function h2(s) { return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]; }
  var a = list[0], b = list[list.length - 1];
  if (d <= a[0]) return a[1]; if (d >= b[0]) return b[1];
  for (var i = 1; i < list.length; i++) if (d <= list[i][0]) {
    var p = list[i - 1], q = list[i], t = (d - p[0]) / (q[0] - p[0]), c1 = h2(p[1]), c2 = h2(q[1]);
    return 'rgb(' + [0, 1, 2].map(function (j) { return Math.round(c1[j] + (c2[j] - c1[j]) * t); }).join(',') + ')';
  }
  return b[1];
}
function jvLiningSVG(day, uid) {
  var f = cwjKF(CWJ.KF.lining, day) * 0.9;
  var col = jvHex(CWJ.LINING_COLORS, day);
  var cav = 'M100 40 C70 40 52 62 54 88 C56 108 78 124 94 132 L94 152 L106 152 L106 132 C122 124 144 108 146 88 C148 62 130 40 100 40 Z';
  var out = 'M100 20 C60 20 30 50 30 90 C30 120 55 140 78 150 L82 186 L118 186 L122 150 C145 140 170 120 170 90 C170 50 140 20 100 20 Z';
  var sw = (f * 36).toFixed(1);
  return '<svg viewBox="0 0 200 200" role="img" aria-label="Cross-section of the uterus on day ' + day + ' with a ' + jvQual(f).toLowerCase() + ' lining">' +
    '<defs><clipPath id="cp' + uid + '"><path d="' + cav + '"/></clipPath></defs>' +
    '<path d="M30 70 C12 60 8 48 14 36" stroke="#d68a95" stroke-width="7" fill="none" stroke-linecap="round" opacity=".8"/>' +
    '<path d="M170 70 C188 60 192 48 186 36" stroke="#d68a95" stroke-width="7" fill="none" stroke-linecap="round" opacity=".8"/>' +
    '<path d="' + out + '" fill="#b9707b"/>' +
    '<path d="' + cav + '" fill="#26142f"/>' +
    '<path d="' + cav + '" fill="none" stroke="' + col + '" stroke-width="' + sw + '" clip-path="url(#cp' + uid + ')"/>' +
    '</svg>';
}
function jvQual(f) { return f < 0.2 ? 'Thin' : f < 0.4 ? 'Thickening' : f < 0.62 ? 'Thick' : 'Thickest'; }
function jvRenderCompare() {
  var a = +jq('jvCmpA').value, b = +jq('jvCmpB').value;
  jq('jvCmpGrid').innerHTML = [['Before', a, 'A'], ['After', b, 'B']].map(function (x) {
    var f = cwjKF(CWJ.KF.lining, x[1]) * 0.9, note = x[1] <= 5 ? ' (being shed)' : '';
    return '<div class="jv-cmp"><div class="cap">' + x[0] + '</div><div class="big">Day ' + x[1] + '</div>' + jvLiningSVG(x[1], x[2]) +
      '<div class="meter" role="img" aria-label="Relative lining thickness"><i style="width:' + Math.round(f / 0.8 * 100) + '%;background:' + jvHex(CWJ.LINING_COLORS, x[1]) + '"></i></div>' +
      '<div class="qual">' + jvQual(f) + note + '</div></div>';
  }).join('');
}

// ------------------------------------------------------------ hormone chart
var JV_CH = { W: 560, H: 270, L: 34, R: 14, T: 22, B: 34 };
function jvX(d) { return JV_CH.L + (d - 1) / 28 * (JV_CH.W - JV_CH.L - JV_CH.R); }
function jvY(v) { return JV_CH.T + (JV_CH.H - JV_CH.T - JV_CH.B) * (1 - v); }
function jvRenderChart(animate) {
  var svg = jq('jvChart'), C = JV_CH, iw = C.W - C.L - C.R, ih = C.H - C.T - C.B;
  var s = '<title id="jvChartT">Illustrative hormone levels across a 28-day cycle</title><desc id="jvChartD">Educational illustration of typical patterns. Estrogen rises to a peak just before day 14, dips, and has a smaller rise in the luteal phase. LH surges sharply around day 13 to 14. FSH rises early and has a small bump at mid-cycle. Progesterone rises after ovulation, peaks around day 21 to 22, then falls.</desc>';
  [['menstrual', 1, 6], ['follicular', 6, 14], ['ovulation', 14, 15], ['luteal', 15, 29]].forEach(function (b) {
    var p = CWJ.PHASES[b[0]];
    s += '<rect x="' + jvX(b[1]) + '" y="' + C.T + '" width="' + (jvX(b[2]) - jvX(b[1])) + '" height="' + ih + '" fill="' + p.color + '" opacity=".12"/>';
    if (b[0] !== 'ovulation') s += '<text x="' + ((jvX(b[1]) + jvX(b[2])) / 2) + '" y="' + (C.T - 7) + '" text-anchor="middle" style="fill:' + p.color + ';font-weight:600">' + p.short + '</text>';
  });
  [0, 0.5, 1].forEach(function (v) { s += '<line x1="' + C.L + '" x2="' + (C.W - C.R) + '" y1="' + jvY(v) + '" y2="' + jvY(v) + '" stroke="rgba(255,255,255,.1)"/>'; });
  s += '<text x="' + (C.L - 6) + '" y="' + (jvY(1) + 4) + '" text-anchor="end">High</text><text x="' + (C.L - 6) + '" y="' + (jvY(0) + 4) + '" text-anchor="end">Low</text>';
  [1, 7, 14, 21, 28].forEach(function (d) { s += '<text x="' + jvX(d) + '" y="' + (C.H - 14) + '" text-anchor="middle">' + d + '</text>'; });
  s += '<text x="' + (C.L + iw / 2) + '" y="' + (C.H - 1) + '" text-anchor="middle">Day of illustrative 28-day cycle · relative level (not a measurement)</text>';
  s += '<clipPath id="jvRev"><rect id="jvRevRect" x="' + C.L + '" y="0" width="' + iw + '" height="' + C.H + '" style="transform-box:fill-box;transform-origin:left center"/></clipPath><g clip-path="url(#jvRev)">';
  CWJ.HORMONE_ORDER.forEach(function (k) {
    var h = CWJ.HORMONES[k], on = JU.hormone === k, path = '';
    for (var d = 1; d <= 28.99; d += 0.25) path += (path ? 'L' : 'M') + jvX(d).toFixed(1) + ' ' + jvY(CWJ.level(k, d)).toFixed(1);
    s += '<path d="' + path + '" fill="none" stroke="' + h.color + '" stroke-width="' + (on ? 3.4 : 2) + '" stroke-linecap="round" stroke-linejoin="round" opacity="' + (on ? 1 : 0.4) + '"' + (h.dash ? ' stroke-dasharray="' + h.dash + '"' : '') + '/>';
  });
  s += '</g><g id="jvCursor"><line id="jvCurLine" y1="' + C.T + '" y2="' + (C.H - C.B) + '" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 3" opacity=".8"/>';
  CWJ.HORMONE_ORDER.forEach(function (k) { s += '<circle id="jvCur-' + k + '" r="5" fill="' + CWJ.HORMONES[k].color + '" stroke="#140e1b" stroke-width="2"/>'; });
  s += '<text id="jvCurLbl" y="' + (C.H - C.B + 12) + '" text-anchor="middle" style="fill:#fff;font-weight:700"></text></g>';
  svg.innerHTML = s;
  var rr = jq('jvRevRect');
  if (animate && !jReduced()) {
    rr.style.transform = 'scaleX(0)'; rr.getBoundingClientRect();
    rr.style.transition = 'transform 1.6s cubic-bezier(.4,0,.2,1)'; rr.style.transform = 'scaleX(1)';
  } else { rr.style.transform = 'scaleX(1)'; }
  jvUpdateChartCursor();
}
function jvUpdateChartCursor() {
  var ln = jq('jvCurLine'); if (!ln) return;
  var d = Math.max(1, Math.min(28.99, JU.day)), x = jvX(d);
  ln.setAttribute('x1', x); ln.setAttribute('x2', x);
  CWJ.HORMONE_ORDER.forEach(function (k) {
    var c = jq('jvCur-' + k); if (!c) return;
    c.setAttribute('cx', x); c.setAttribute('cy', jvY(CWJ.level(k, d))); c.setAttribute('r', JU.hormone === k ? 6 : 4);
  });
  var l = jq('jvCurLbl'); l.setAttribute('x', Math.min(Math.max(x, 24), JV_CH.W - 24)); l.textContent = 'Day ' + jDay();
}
function jvSyncHormoneChips() {
  jq('jvHormoneSel').querySelectorAll('button').forEach(function (b) {
    var on = b.getAttribute('data-h') === JU.hormone; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on));
  });
}
function jvRenderHormoneCard() {
  var h = CWJ.HORMONES[JU.hormone], v = CWJ.level(JU.hormone, JU.day);
  jq('jvHCard').innerHTML = '<h3 style="color:' + h.color + '">' + h.name + '</h3><dl>' +
    '<div><dt>What it does</dt><dd>' + h.does + '</dd></div>' +
    '<div><dt>Where it comes from</dt><dd>' + h.from + '</dd></div>' +
    '<div><dt>How it changes</dt><dd>' + h.pattern + '</dd></div>' +
    '<div><dt>Day ' + jDay() + ' of the example cycle</dt><dd>' + CWJ.levelWord(v) + ' (relative, illustrative)</dd></div></dl>';
}

// ------------------------------------------------------------ quiz
function jvRenderQuiz() {
  var Q = JU.quiz, el = jq('jvQuiz');
  if (Q.done) {
    var pct = Math.round(Q.score / CWJ.QUIZ.length * 100);
    el.innerHTML = '<div class="jv-q"><div class="jv-score"><div class="n">' + Q.score + '/' + CWJ.QUIZ.length + '</div><p class="jv-p" style="margin:8px auto">' +
      (pct >= 80 ? 'Great work. You know your cycle biology well.' : pct >= 50 ? 'Nice effort. Revisit the Phases and Hormones tabs to fill in the gaps.' : 'A good start. Explore the journey and the phases, then try again.') +
      '</p><div class="jv-q-actions" style="justify-content:center"><button type="button" class="jv-btn" id="jvQRetry">Try again</button><button type="button" class="jv-btn alt" id="jvQExplore">Back to the journey</button></div></div></div>';
    jq('jvQRetry').onclick = function () { JU.quiz = { i: 0, score: 0, sel: -1, checked: false, done: false }; jvRenderQuiz(); };
    jq('jvQExplore').onclick = function () { jvTab('journey', true); };
    return;
  }
  var q = CWJ.QUIZ[Q.i];
  var opts = q.a.map(function (t, i) {
    var cls = 'jv-opt' + (Q.checked ? (i === q.c ? ' is-right' : (i === Q.sel ? ' is-wrong' : '')) : (i === Q.sel ? ' is-sel' : ''));
    return '<label class="' + cls + '"><input type="radio" name="jvq" value="' + i + '"' + (i === Q.sel ? ' checked' : '') + (Q.checked ? ' disabled' : '') + '><span>' + jEsc(t) + '</span></label>';
  }).join('');
  el.innerHTML = '<div class="jv-q"><div class="jv-q-meta"><span>Question ' + (Q.i + 1) + ' of ' + CWJ.QUIZ.length + '</span><span>Score ' + Q.score + '</span></div>' +
    '<h3 id="jvQText">' + jEsc(q.q) + '</h3><fieldset class="jv-opts" aria-labelledby="jvQText">' + opts + '</fieldset>' +
    '<div class="jv-q-fb" id="jvQFb" aria-live="polite">' + (Q.checked ? (Q.sel === q.c ? '<b>Correct.</b> ' : '<b>Not quite.</b> ') + jEsc(q.why) : '') + '</div>' +
    '<div class="jv-q-actions">' + (Q.checked ? '<button type="button" class="jv-btn" id="jvQNext">' + (Q.i === CWJ.QUIZ.length - 1 ? 'See my score' : 'Next question') + '</button>' : '<button type="button" class="jv-btn" id="jvQCheck"' + (Q.sel < 0 ? ' disabled' : '') + '>Check answer</button>') + '</div></div>';
  el.querySelectorAll('input[name=jvq]').forEach(function (r) {
    r.addEventListener('change', function () { Q.sel = +r.value; jvRenderQuiz(); var n = jq('jvQuiz').querySelector('input:checked'); if (n) n.focus(); });
  });
  var chk = jq('jvQCheck'), nxt = jq('jvQNext');
  if (chk) chk.onclick = function () { Q.checked = true; if (Q.sel === q.c) Q.score++; jvRenderQuiz(); jq('jvQNext').focus(); };
  if (nxt) nxt.onclick = function () { if (Q.i === CWJ.QUIZ.length - 1) Q.done = true; else { Q.i++; Q.sel = -1; Q.checked = false; } jvRenderQuiz(); };
}

// ============================================================ DASHBOARD SECTION (preview)
function jdBuildPhases() {
  var el = jq('jdPhases'); if (!el || el.children.length) return;
  el.innerHTML = CWJ.PHASE_ORDER.map(function (k) {
    var p = CWJ.PHASES[k];
    return '<div class="jd-ph" role="listitem" data-phase="' + k + '"><div class="jd-ph-bar" style="background:' + p.color + '"></div><div class="jd-ph-name">' + p.short + '</div></div>';
  }).join('');
}
function jdMarkPhase(key) {
  var el = jq('jdPhases'); if (!el) return;
  Array.prototype.forEach.call(el.children, function (n) {
    var on = n.getAttribute('data-phase') === key;
    n.classList.toggle('is-current', on);
    if (on) n.setAttribute('aria-current', 'step'); else n.removeAttribute('aria-current');
  });
}
function jdRefresh() {
  var sec = jq('journeyDash'); if (!sec) return;
  jdBuildPhases();
  var p = jvPersonalDay();
  JU.dashPersonal = !!p;
  if (p) {
    var phk = p.phase, ph = CWJ.PHASES[phk], c = p.c;
    jq('jdNowLabel').textContent = 'Your estimated cycle day';
    jq('jdNowTitle').textContent = 'Day ' + c.day + ' · ' + ph.name + ' (estimated)';
    jq('jdNowDesc').textContent = JV_PHASE_BLURB[phk] + (c.overdue ? ' You are past your estimated cycle length, so this phase estimate is less certain.' : '') + ' (' + c.confidence + ')';
    jq('jdBadge').textContent = 'Illustrative model at your estimated phase';
    jq('jdFine').textContent = 'Based on the last period you logged. The 3D model is a schematic teaching illustration shown at the equivalent point of a typical cycle, not an exact picture of your body or a prediction.';
    jdMarkPhase(phk);
    JU.dashDay = p.day;
    jq('jdCanvas').setAttribute('aria-label', '3D cutaway illustration at the equivalent of day ' + p.day + ' of a typical cycle: ' + ph.name);
  } else {
    jq('jdNowLabel').textContent = 'General preview';
    jq('jdNowTitle').textContent = 'Follow an example 28-day cycle';
    jq('jdNowDesc').textContent = 'Log the first day of your last period to see your estimated cycle day here. Until then this is a general educational preview, not information about you.';
    jq('jdBadge').textContent = 'General preview · example 28-day cycle';
    jq('jdFine').textContent = 'The 3D model is a schematic teaching illustration of a typical 28-day cycle. Real cycles vary in length and timing.';
    jdMarkPhase(null);
    JU.dashDay = 1;
  }
  jdEnsurePreview();
}
function jdEnsurePreview() {
  var stage = jq('jdStage'); if (!stage || JU.preview || JU.previewFailed) { jdSync(); return; }
  if (!CWJ.webglOK()) { JU.previewFailed = true; jq('jdStageMsg').hidden = false; jq('jdStageMsg').textContent = '3D preview is unavailable on this device. Open the journey for the full text-based guide.'; return; }
  if (JU.previewLoading) return;
  JU.previewLoading = true;
  CWJ.loadThree().then(function () {
    JU.previewLoading = false;
    if (JU.preview) return;
    try { JU.preview = CWJ.createScene(jq('jdCanvas'), { interactive: false, reduced: jReduced() }); }
    catch (e) { console.error(e); JU.previewFailed = true; jq('jdStageMsg').textContent = '3D preview could not start on this device.'; return; }
    jq('jdStageMsg').hidden = true;
    JU.preview.setSway(true);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { JU.dashVisible = es[0].isIntersecting; jdSync(); }, { threshold: 0.15 }).observe(stage);
    } else { JU.dashVisible = true; }
    jdSync();
  }).catch(function (e) {
    console.error(e); JU.previewLoading = false; JU.previewFailed = true;
    jq('jdStageMsg').hidden = false; jq('jdStageMsg').textContent = '3D preview could not load. Open the journey for the full guide.';
  });
}
function jdSync() {
  var pv = JU.preview; if (!pv) return;
  var want = JU.dashVisible && !JU.open && !document.hidden;
  clearInterval(JU.dashTimer); JU.dashTimer = 0;
  if (!want) { pv.stop(); return; }
  pv.setReduced(jReduced());
  if (JU.dashPersonal) { pv.setDay(JU.dashDay); }
  else {
    var d = JU.dashAuto || (jReduced() ? 7 : 1);
    pv.setDay(d);
    if (!jReduced()) {
      JU.dashTimer = setInterval(function () {
        JU.dashAuto = (JU.dashAuto || 1) + 0.08; if (JU.dashAuto >= 28.99) JU.dashAuto = 1;
        pv.setDay(JU.dashAuto);
        var k = CWJ.phaseOf(JU.dashAuto);
        if (k !== JU.dashAutoPhase) { JU.dashAutoPhase = k; jdMarkPhase(k); }
      }, 100);
    }
    var k0 = CWJ.phaseOf(d); JU.dashAutoPhase = k0; jdMarkPhase(k0);
  }
  pv.start();
}
