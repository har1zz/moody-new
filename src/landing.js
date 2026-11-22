// ============================================================ LANDING PAGE (hero model, showcase, reveal, petals)
var LD = { hero: null, show: null, heroVis: false, showVis: false, heroDay: 1, heroTimer: 0, showDay: 1, playing: false, playTimer: 0, started: false };
function ldReduced() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
function ldEl(id) { return document.getElementById(id); }

function ldPetals() {
  var box = ldEl('petals'); if (!box || ldReduced() || box.children.length) return;
  var n = window.innerWidth < 600 ? 8 : 16;
  for (var i = 0; i < n; i++) {
    var p = document.createElement('i'); p.className = 'petal';
    p.style.left = (Math.random() * 100) + '%';
    p.style.setProperty('--s', (8 + Math.random() * 12).toFixed(1) + 'px');
    p.style.setProperty('--d', (11 + Math.random() * 12).toFixed(1) + 's');
    p.style.setProperty('--delay', (-Math.random() * 20).toFixed(1) + 's');
    p.style.setProperty('--x', ((Math.random() - 0.5) * 240).toFixed(0) + 'px');
    box.appendChild(p);
  }
}

function ldReveal() {
  var els = document.querySelectorAll('#view-landing .reveal');
  els.forEach(function (el, i) { el.style.setProperty('--i', String(i % 4)); });
  if (!('IntersectionObserver' in window) || ldReduced()) { els.forEach(function (e) { e.classList.add('in'); }); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  els.forEach(function (e) { io.observe(e); });
  // safety net: never leave content hidden
  setTimeout(function () { els.forEach(function (e) { if (!e.classList.contains('in') && e.getBoundingClientRect().top < window.innerHeight * 1.2) e.classList.add('in'); }); }, 2500);
}

function ldCardGlow() {
  document.querySelectorAll('.feature-card').forEach(function (c) {
    c.addEventListener('pointermove', function (e) { var r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); });
  });
}

function ldHeroSync() {
  var s = LD.hero; if (!s) return;
  clearInterval(LD.heroTimer); LD.heroTimer = 0;
  if (!(LD.heroVis && !document.hidden)) { s.stop(); return; }
  s.setReduced(ldReduced());
  if (ldReduced()) { s.setDay(9); ldHeroChip(9); }
  else {
    s.setDay(LD.heroDay);
    LD.heroTimer = setInterval(function () {
      LD.heroDay += 0.08; if (LD.heroDay >= 28.99) LD.heroDay = 1;
      s.setDay(LD.heroDay); ldHeroChip(LD.heroDay);
    }, 90);
  }
  s.start();
}
function ldHeroChip(day) {
  var k = CWJ.phaseOf(day), P = CWJ.PHASES[k], d = Math.floor(day);
  var key = d + k; if (LD._chip === key) return; LD._chip = key;
  ldEl('heroChipText').textContent = 'Day ' + d + ' · ' + P.short + (k === 'ovulation' ? ' (example)' : '');
  ldEl('heroChipDot').style.background = P.color;
}

function ldShowSync() {
  var s = LD.show; if (!s) return;
  if (!(LD.showVis && !document.hidden)) { s.stop(); return; }
  s.setReduced(ldReduced()); s.setDay(LD.showDay); s.start();
}
function showSetDay(d, fromUser) {
  if (fromUser && LD.playing) showTogglePlay();
  d = Math.max(1, Math.min(28.99, d));
  LD.showDay = d;
  var sl = ldEl('showSlider'); if (sl && Math.abs(parseFloat(sl.value) - d) > 0.001) sl.value = String(Math.min(28, d));
  var k = CWJ.phaseOf(d), P = CWJ.PHASES[k], st = CWJ.stageOf(d);
  ldEl('showDay').textContent = 'Day ' + Math.floor(d);
  ldEl('showPhaseText').textContent = P.name + ' · ' + P.range;
  ldEl('showPhase').querySelector('.dot').style.background = P.color;
  ldEl('showTitle').textContent = st.title;
  var sentences = st.happening.match(/[^.]*\.(?:\s|$)/g) || [st.happening];
  ldEl('showText').textContent = sentences.slice(0, 2).join(' ');
  if (LD.show) LD.show.setDay(d);
}
function showTogglePlay() {
  var b = ldEl('showPlay');
  if (LD.playing) { LD.playing = false; clearInterval(LD.playTimer); b.textContent = '▶'; b.setAttribute('aria-label', 'Play the cycle animation'); return; }
  LD.playing = true; b.textContent = '❚❚'; b.setAttribute('aria-label', 'Pause the cycle animation');
  if (LD.showDay >= 28) LD.showDay = 1;
  LD.playTimer = setInterval(function () {
    var n = LD.showDay + (ldReduced() ? 0.5 : 0.1);
    if (n >= 28.9) { showSetDay(28, false); showTogglePlay(); return; }
    showSetDay(n, false);
  }, 100);
}

function ldStartScenes() {
  if (LD.started) return; LD.started = true;
  var hv = ldEl('heroCanvas'), sv = ldEl('showCanvas');
  if (!hv || !sv) return;
  function fail(msg) {
    ldEl('heroFallback').hidden = false; hv.hidden = true;
    var m = ldEl('showMsg'); m.hidden = false; m.textContent = msg;
  }
  if (!CWJ.webglOK()) { fail('3D isn’t available on this device. Open the full journey for the text guide.'); return; }
  CWJ.loadThree().then(function () {
    try {
      LD.hero = CWJ.createScene(hv, { interactive: false, reduced: ldReduced() });
      LD.hero.setSway(true);
      LD.show = CWJ.createScene(sv, { interactive: true, reduced: ldReduced() });
    } catch (e) { console.error(e); fail('The 3D view could not start on this device.'); return; }
    var mk = function (el, key) {
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { LD[key] = es[0].isIntersecting; key === 'heroVis' ? ldHeroSync() : ldShowSync(); }, { threshold: 0.1 }).observe(el);
      else { LD[key] = true; }
    };
    mk(ldEl('top-hero'), 'heroVis'); mk(ldEl('journey-landing'), 'showVis');
    ldHeroSync(); ldShowSync(); showSetDay(LD.showDay, false);
    document.addEventListener('visibilitychange', function () { ldHeroSync(); ldShowSync(); });
  }).catch(function (e) { console.error(e); fail('The 3D view could not load. Open the full journey for the text guide.'); });
}

function initLanding() {
  ldPetals(); ldReveal(); ldCardGlow();
  showSetDay(1, false);
  ldStartScenes();
}
