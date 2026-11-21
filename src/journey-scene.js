// ============================================================ 3D JOURNEY — SCENE
// Procedural, schematic 3D model of the female reproductive system built with Three.js.
// It is an educational illustration (not to scale, not a clinical model).
CWJ.THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
CWJ.ORBIT_URL = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js';

CWJ._loading = null;
CWJ.loadScript = function (url) {
  return new Promise(function (resolve, reject) {
    var s = document.createElement('script');
    s.src = url; s.async = true;
    s.onload = resolve; s.onerror = function () { reject(new Error('Failed to load ' + url)); };
    document.head.appendChild(s);
  });
};
CWJ.loadThree = function () {
  if (window.THREE && window.THREE.OrbitControls) return Promise.resolve();
  if (CWJ._loading) return CWJ._loading;
  CWJ._loading = (window.THREE ? Promise.resolve() : CWJ.loadScript(CWJ.THREE_URL))
    .then(function () { return window.THREE.OrbitControls ? null : CWJ.loadScript(CWJ.ORBIT_URL); })
    .catch(function (e) { CWJ._loading = null; throw e; });
  return CWJ._loading;
};
CWJ.webglOK = function () {
  try {
    var c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch (e) { return false; }
};
CWJ.reducedMotion = function () {
  return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
};

// piecewise-linear keyframe interpolation
function cwjKF(kf, x) {
  if (x <= kf[0][0]) return kf[0][1];
  for (var i = 1; i < kf.length; i++) {
    if (x <= kf[i][0]) {
      var a = kf[i - 1], b = kf[i];
      var t = (x - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return kf[kf.length - 1][1];
}
function cwjSmooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

CWJ.KF = {
  lining: [[1, .62], [2, .50], [3, .38], [4, .28], [5, .22], [7, .30], [10, .45], [13, .60], [14, .64], [17, .74], [21, .86], [24, .86], [26, .82], [29, .70]],
  shed: [[1, .9], [2, 1], [3, .7], [4, .4], [5, .15], [5.6, 0], [29, 0]],
  follicle: [[1, .05], [5, .06], [7, .09], [10, .14], [13, .19], [13.6, .21], [13.8, .15], [14, .045], [14.15, 0], [29, 0]],
  cl: [[13.8, 0], [14, .06], [15, .09], [18, .13], [24, .13], [26, .10], [28, .06], [29, .05]],
  cohort: [[1, 1], [7, 1], [10, .55], [14, .4], [18, .35], [29, .5]],
  eggS: [[13.6, 0], [14, .2], [15, .42], [15.8, .5]],
  eggA: [[13.2, 0], [13.4, 1], [15, 1], [15.8, 0]]
};
CWJ.LINING_COLORS = [[1, '#8a1c2c'], [3, '#9b2a3c'], [5, '#c97a86'], [9, '#e3a0aa'], [13, '#e690a0'], [17, '#d6788c'], [21, '#c4607a'], [26, '#b24e66'], [29, '#8a1c2c']];
CWJ.CL_COLORS = [[14, '#b8402f'], [16, '#d9822f'], [18, '#e6b33c'], [24, '#e0a83a'], [27, '#c9a98a'], [29, '#c9b4a0']];

CWJ.createScene = function (canvas, opts) {
  opts = opts || {};
  var THREE = window.THREE;
  var interactive = !!opts.interactive;
  var reduced = !!opts.reduced;
  var mobile = window.innerWidth < 760;
  var api = {};

  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !mobile || window.devicePixelRatio < 2, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0x000000, 0);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  var target = new THREE.Vector3(0, 0.15, 0);
  var baseDist = 7;

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0xfff1f4, 0x4a3a5c, 0.5));
  var key = new THREE.DirectionalLight(0xffffff, 0.62); key.position.set(2.5, 3.5, 5); scene.add(key);
  var rim = new THREE.DirectionalLight(0xb9a0ff, 0.55); rim.position.set(-4, 1.5, -3); scene.add(rim);
  var fill = new THREE.PointLight(0xffc9d4, 0.22, 9); fill.position.set(0, 0.4, 2.2); scene.add(fill);

  var group = new THREE.Group(); scene.add(group);
  var clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  var cutaway = true;

  function mat(color, extra) {
    var m = new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.62, metalness: 0.02, side: THREE.DoubleSide, emissive: new THREE.Color(0xff9fb5), emissiveIntensity: 0 }, extra || {}));
    return m;
  }

  // ---------- profiles ----------
  function spline(pts, n) {
    var c = new THREE.SplineCurve(pts.map(function (p) { return new THREE.Vector2(p[0], p[1]); }));
    return c.getPoints(n);
  }
  var outerPts = spline([[0, 1.02], [0.28, 1.0], [0.52, 0.93], [0.70, 0.80], [0.80, 0.62], [0.80, 0.42], [0.72, 0.18], [0.58, -0.08], [0.42, -0.30], [0.34, -0.45]], 36);
  var cavPts = spline([[0, 0.86], [0.2, 0.85], [0.38, 0.80], [0.5, 0.68], [0.52, 0.52], [0.46, 0.30], [0.34, 0.08], [0.2, -0.12], [0.1, -0.30], [0.06, -0.45]], 36);
  var SEG = mobile ? 40 : 56;

  function lathePolygon(a, b) { // a top->bottom, b top->bottom ; closed volume
    var pts = a.slice();
    for (var i = b.length - 1; i >= 0; i--) pts.push(b[i]);
    pts.push(a[0]);
    return new THREE.LatheGeometry(pts, SEG);
  }

  // ---------- uterine wall (myometrium) ----------
  var wallMat = mat(0xbf7782, { roughness: 0.75 });
  var wall = new THREE.Mesh(lathePolygon(outerPts, cavPts), wallMat);
  wall.scale.z = 0.55; wall.userData.organ = 'uterus'; wall.userData.clipped = true;
  group.add(wall);

  // ---------- cervix + vagina ----------
  var cervOuter = spline([[0.34, -0.45], [0.36, -0.6], [0.34, -0.8], [0.31, -0.98]], 14);
  var cervInner = spline([[0.06, -0.45], [0.06, -0.7], [0.07, -0.98]], 14);
  var cervixMat = mat(0xb0626f, { roughness: 0.75 });
  var cervix = new THREE.Mesh(lathePolygon(cervOuter, cervInner), cervixMat);
  cervix.scale.z = 0.75; cervix.userData.organ = 'cervix'; cervix.userData.clipped = true;
  group.add(cervix);

  var vagPts = spline([[0.5, -0.78], [0.46, -1.0], [0.4, -1.3], [0.37, -1.55]], 14);
  var vagMat = mat(0x9c5362, { transparent: true, opacity: 0.4, depthWrite: false });
  var vagina = new THREE.Mesh(new THREE.LatheGeometry(vagPts, SEG), vagMat);
  vagina.scale.z = 0.8; vagina.userData.organ = 'vagina'; vagina.userData.clipped = true; vagina.renderOrder = 1;
  group.add(vagina);

  // ---------- uterine lining (dynamic thickness) ----------
  var liningMat = mat(0xe3a0aa, { roughness: 0.55 });
  var nC = cavPts.length;
  var rows = nC * 2 + 1;
  var lpos = new Float32Array(rows * (SEG + 1) * 3);
  var lidx = [];
  for (var li = 0; li < rows - 1; li++) {
    for (var lj = 0; lj < SEG; lj++) {
      var a0 = li * (SEG + 1) + lj, b0 = a0 + SEG + 1;
      lidx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
    }
  }
  var liningGeo = new THREE.BufferGeometry();
  liningGeo.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
  liningGeo.setIndex(lidx);
  var lining = new THREE.Mesh(liningGeo, liningMat);
  lining.scale.set(0.985, 1, 0.55 * 0.985); lining.userData.organ = 'endometrium'; lining.userData.clipped = true;
  group.add(lining);
  var cen = [0, 0.30];
  function updateLining(f) {
    var inner = [];
    for (var i = 0; i < nC; i++) {
      var p = cavPts[i];
      var w = cwjSmooth(-0.45, 0.05, p.y);
      var sx = cen[0] + (p.x - cen[0]) * (1 - f), sy = cen[1] + (p.y - cen[1]) * (1 - f);
      inner.push([p.x + (sx - p.x) * w, p.y + (sy - p.y) * w]);
    }
    for (var r = 0; r < rows; r++) {
      var rx, ry;
      if (r < nC) { rx = cavPts[r].x; ry = cavPts[r].y; }
      else if (r < 2 * nC) { var q = inner[2 * nC - 1 - r]; rx = q[0]; ry = q[1]; }
      else { rx = cavPts[0].x; ry = cavPts[0].y; }
      for (var j = 0; j <= SEG; j++) {
        var ph = j / SEG * Math.PI * 2, o = (r * (SEG + 1) + j) * 3;
        lpos[o] = rx * Math.sin(ph); lpos[o + 1] = ry; lpos[o + 2] = rx * Math.cos(ph);
      }
    }
    liningGeo.attributes.position.needsUpdate = true;
    liningGeo.computeVertexNormals(); fixSeam(liningGeo, rows, SEG);
    liningGeo.computeBoundingSphere();
  }

  // ---------- tubes ----------
  function fixSeam(g, rowsN, cols) { // average normals across the duplicated seam column
    var n = g.attributes.normal;
    for (var r = 0; r < rowsN; r++) {
      var a = r * (cols + 1), b = a + cols;
      var x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b);
      var l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      n.setXYZ(a, x, y, z); n.setXYZ(b, x, y, z);
    }
    n.needsUpdate = true;
  }
  function taperedTube(curve, segs, radial, rfn) {
    var frames = curve.computeFrenetFrames(segs, false);
    var pos = [], idx = [];
    for (var i = 0; i <= segs; i++) {
      var t = i / segs, P = curve.getPointAt(t), r = rfn(t), N = frames.normals[i], B = frames.binormals[i];
      for (var j = 0; j <= radial; j++) {
        var a = j / radial * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        pos.push(P.x + r * (c * N.x + s * B.x), P.y + r * (c * N.y + s * B.y), P.z + r * (c * N.z + s * B.z));
      }
    }
    for (var i2 = 0; i2 < segs; i2++) for (var j2 = 0; j2 < radial; j2++) {
      var a1 = i2 * (radial + 1) + j2, b1 = a1 + radial + 1;
      idx.push(a1, b1, a1 + 1, b1, b1 + 1, a1 + 1);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals(); fixSeam(g, segs + 1, radial);
    return g;
  }
  var tubeMat = mat(0xd68a95, { transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.5 });
  var fimbMat = mat(0xd98a92, { roughness: 0.6 });
  var sides = [-1, 1]; // -1 = patient's right (viewer's left), +1 = patient's left
  var tubeCurves = {}, tubeEnds = {}, ovaries = {}, follicles = {}, cohorts = {}, clMeshes = {};
  var ovaryMat = mat(0xd69a8c, { transparent: true, opacity: 0.8, depthWrite: false, roughness: 0.8, side: THREE.FrontSide });
  var follMat = mat(0xf0e2cf, { transparent: true, opacity: 0.95, roughness: 0.45, emissive: new THREE.Color(0xff9fb5) });
  follMat.emissiveIntensity = 0.0;
  var domMat = mat(0xeadbc2, { transparent: true, opacity: 0.78, roughness: 0.35, emissive: new THREE.Color(0xff9fb5) });
  var clMat = mat(0xe6b33c, { roughness: 0.8 });
  var tubeMeshes = [];

  sides.forEach(function (s) {
    var curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.58 * s, 0.88, 0), new THREE.Vector3(0.9 * s, 1.02, 0.0), new THREE.Vector3(1.35 * s, 1.12, 0.04),
      new THREE.Vector3(1.8 * s, 0.98, 0.08), new THREE.Vector3(2.02 * s, 0.74, 0.10), new THREE.Vector3(2.08 * s, 0.52, 0.11)
    ]);
    tubeCurves[s] = curve;
    var tg = taperedTube(curve, 80, 18, function (t) {
      return 0.035 + 0.028 * cwjSmooth(0.1, 0.7, t) + 0.028 * cwjSmooth(0.85, 1, t);
    });
    var tube = new THREE.Mesh(tg, tubeMat); tube.userData.organ = 'tubes'; tube.renderOrder = 2;
    group.add(tube); tubeMeshes.push(tube);
    var end = curve.getPointAt(1); tubeEnds[s] = end;
    // fimbriae
    for (var k = 0; k < 12; k++) {
      var ang = k / 12 * Math.PI * 2;
      var cone = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.2, 8), fimbMat);
      cone.userData.organ = 'tubes';
      var dir = new THREE.Vector3(Math.cos(ang) * 0.55, -1, Math.sin(ang) * 0.55).normalize();
      cone.position.copy(end).addScaledVector(dir, 0.07);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate());
      group.add(cone);
    }
    // ovary
    var og = new THREE.SphereGeometry(1, 40, 28), pa = og.attributes.position;
    for (var v = 0; v < pa.count; v++) {
      var x = pa.getX(v), y = pa.getY(v), z = pa.getZ(v);
      var n = 1 + 0.05 * Math.sin(x * 9 + y * 5) * Math.cos(z * 8 + y * 3) + 0.03 * Math.sin(y * 13 + x * 4);
      pa.setXYZ(v, x * n, y * n, z * n);
    }
    og.computeVertexNormals();
    var ov = new THREE.Group();
    var shell = new THREE.Mesh(og, ovaryMat); shell.scale.set(0.2, 0.4, 0.15); shell.userData.organ = 'ovaries'; shell.renderOrder = 2;
    ov.add(shell);
    ov.position.set(1.92 * s, 0.12, 0.02); ov.rotation.z = -0.22 * s;
    group.add(ov); ovaries[s] = ov;
    // small cohort follicles
    var pos = [[-0.07, 0.08, 0.08], [0.07, 0.05, 0.07], [-0.06, -0.1, 0.08], [0.05, -0.22, 0.05], [0.0, -0.05, -0.07], [0.06, 0.22, -0.03]];
    cohorts[s] = pos.map(function (p, i) {
      var m = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), follMat);
      m.position.set(p[0], p[1], p[2]); m.userData.base = 0.038 + (i % 3) * 0.006; m.userData.organ = 'ovaries';
      ov.add(m); return m;
    });
  });

  // dominant follicle, oocyte & corpus luteum live in the patient's right ovary (s = -1)
  var OV = ovaries[-1];
  var dom = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), domMat);
  dom.position.set(0.0, 0.21, 0.075); dom.userData.organ = 'ovaries'; dom.renderOrder = 3; OV.add(dom);
  var oocyte = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffe9bd, emissive: 0xffc870, emissiveIntensity: 0.5 }));
  oocyte.position.set(0.0, 0.0, -0.4); dom.add(oocyte); // child of dom: position is in follicle units
  var cgeo = new THREE.SphereGeometry(1, 24, 18), cpa = cgeo.attributes.position;
  for (var cv = 0; cv < cpa.count; cv++) {
    var cx = cpa.getX(cv), cy = cpa.getY(cv), cz = cpa.getZ(cv);
    var cn = 1 + 0.1 * Math.sin(cx * 8 + cy * 6) * Math.cos(cz * 7);
    cpa.setXYZ(cv, cx * cn, cy * cn, cz * cn);
  }
  cgeo.computeVertexNormals();
  var cl = new THREE.Mesh(cgeo, clMat); cl.position.copy(dom.position); cl.userData.organ = 'ovaries'; cl.renderOrder = 3; OV.add(cl);

  // egg + glow
  var egg = new THREE.Group();
  var eggCore = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 16), new THREE.MeshStandardMaterial({ color: 0xffeec8, emissive: 0xffc870, emissiveIntensity: 0.45, transparent: true }));
  var eggHalo = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 16), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
  egg.add(eggCore); egg.add(eggHalo); egg.renderOrder = 6; eggCore.renderOrder = 6; eggHalo.renderOrder = 7;
  group.add(egg); egg.visible = false;
  group.updateMatrixWorld(true);
  var A = new THREE.Vector3(); dom.getWorldPosition(A);
  var Bp = tubeEnds[-1].clone().add(new THREE.Vector3(0.0, -0.02, 0.05));
  var tpts = [];
  for (var tt = 0; tt <= 6; tt++) tpts.push(tubeCurves[-1].getPointAt(1 - tt / 6 * 0.7));
  var eggPath = new THREE.CatmullRomCurve3([A, A.clone().lerp(Bp, 0.5).add(new THREE.Vector3(0, 0.05, 0.06)), Bp].concat(tpts));

  // ---------- shedding particles ----------
  var NP = mobile ? 40 : 70;
  var pgeo = new THREE.BufferGeometry();
  var ppos = new Float32Array(NP * 3);
  pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  var pmat = new THREE.PointsMaterial({ color: 0xb3202f, size: 0.055, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false });
  var particles = new THREE.Points(pgeo, pmat); particles.renderOrder = 5; particles.frustumCulled = false;
  group.add(particles);
  var pseed = [];
  for (var pi = 0; pi < NP; pi++) pseed.push({ a: Math.random(), x: (Math.random() - 0.5) * 0.7, y: 0.1 + Math.random() * 0.55, z: -(0.02 + Math.random() * 0.12), sp: 0.12 + Math.random() * 0.1 });
  function updateParticles(time) {
    var wp = [[0, 0, 0], [0, -0.35, -0.02], [0, -0.98, -0.02], [0, -1.65, -0.03]];
    for (var i = 0; i < NP; i++) {
      var s = pseed[i];
      var u = reduced ? s.a : ((time * s.sp + s.a) % 1);
      var x0 = s.x * (0.5 + 0.5 * (s.y > 0.4 ? 1 : 0.6)), y0 = s.y, z0 = s.z;
      var p, q, t;
      if (u < 0.35) { t = u / 0.35; p = [x0, y0, z0]; q = wp[1]; }
      else if (u < 0.65) { t = (u - 0.35) / 0.3; p = wp[1]; q = wp[2]; }
      else { t = (u - 0.65) / 0.35; p = wp[2]; q = wp[3]; }
      var o = i * 3;
      ppos[o] = p[0] + (q[0] - p[0]) * t; ppos[o + 1] = p[1] + (q[1] - p[1]) * t; ppos[o + 2] = p[2] + (q[2] - p[2]) * t;
    }
    pgeo.attributes.position.needsUpdate = true;
  }

  // ---------- organ registry / highlight ----------
  var organMats = {
    uterus: [wallMat], endometrium: [liningMat], ovaries: [ovaryMat, follMat, domMat, clMat], tubes: [tubeMat, fimbMat],
    cervix: [cervixMat], vagina: [vagMat]
  };
  var highlight = {}, selected = null;
  var curEmis = {};
  Object.keys(organMats).forEach(function (k) { curEmis[k] = 0; });

  // ---------- day state ----------
  var day = 1;
  function colorAt(list, d) {
    var a = list[0], b = list[list.length - 1];
    if (d <= a[0]) return new THREE.Color(a[1]);
    if (d >= b[0]) return new THREE.Color(b[1]);
    for (var i = 1; i < list.length; i++) {
      if (d <= list[i][0]) {
        var p = list[i - 1], q = list[i], t = (d - p[0]) / (q[0] - p[0]);
        return new THREE.Color(p[1]).lerp(new THREE.Color(q[1]), t);
      }
    }
    return new THREE.Color(b[1]);
  }
  var shed = 0;
  function applyDay() {
    var d = Math.max(1, Math.min(28.99, day));
    updateLining(cwjKF(CWJ.KF.lining, d) * 0.9);
    liningMat.color.copy(colorAt(CWJ.LINING_COLORS, d));
    shed = cwjKF(CWJ.KF.shed, d);
    pmat.opacity = 0.9 * Math.min(1, shed * 1.2);
    particles.visible = shed > 0.01;
    // follicles
    var fr = cwjKF(CWJ.KF.follicle, d);
    dom.visible = fr > 0.004; dom.scale.setScalar(Math.max(fr, 0.001));
    oocyte.visible = fr > 0.08 && d < 13.6;
    oocyte.scale.setScalar(0.03 / Math.max(fr, 0.03) * 1.0 + 0.001);
    oocyte.position.set(0, 0, -0.45);
    var cr = cwjKF(CWJ.KF.cl, d);
    cl.visible = d >= 13.8 && cr > 0.004; cl.scale.set(cr, cr * 0.9, cr);
    clMat.color.copy(colorAt(CWJ.CL_COLORS, d));
    var cs = cwjKF(CWJ.KF.cohort, d);
    sides.forEach(function (s) { cohorts[s].forEach(function (m) { m.scale.setScalar(m.userData.base * cs * (d < 14 || s === 1 ? 1 : 0.9)); }); });
    // egg
    var ea = cwjKF(CWJ.KF.eggA, d);
    if (ea > 0.01) {
      egg.visible = true;
      var s2 = d < 13.6 ? 0 : cwjKF(CWJ.KF.eggS, d);
      if (d < 13.6) {
        egg.position.copy(A);
        egg.scale.setScalar(0.55 + 0.45 * cwjSmooth(13.2, 13.6, d));
      } else {
        egg.position.copy(eggPath.getPointAt(Math.min(1, s2)));
        egg.scale.setScalar(1);
      }
      eggCore.material.opacity = ea; eggHalo.material.opacity = 0.22 * ea;
    } else egg.visible = false;
    needs = true;
  }

  // ---------- mode (cutaway / see-through) ----------
  function setClip(on) {
    [wallMat, liningMat, cervixMat, vagMat].forEach(function (m) { m.clippingPlanes = on ? [clip] : []; m.needsUpdate = true; });
  }
  api.setMode = function (m) {
    cutaway = m === 'cutaway';
    setClip(cutaway);
    wallMat.transparent = !cutaway; wallMat.opacity = cutaway ? 1 : 0.38; wallMat.depthWrite = cutaway; wallMat.needsUpdate = true;
    cervixMat.transparent = !cutaway; cervixMat.opacity = cutaway ? 1 : 0.5; cervixMat.depthWrite = cutaway; cervixMat.needsUpdate = true;
    needs = true;
  };
  api.getMode = function () { return cutaway ? 'cutaway' : 'seethrough'; };

  // ---------- camera ----------
  var controls = null, needs = true, running = false, raf = 0, tween = null, userMoved = false;
  var lastT = 0, time = 0, hoverCb = null, pickCb = null, renderCb = null;
  var camDir = new THREE.Vector3(0, 0.12, 1).normalize();

  function fit() {
    var w = canvas.clientWidth || 600, h = canvas.clientHeight || 400, a = w / h;
    camera.aspect = a; camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    baseDist = Math.max(6.2, 8.4 / a);
    if (controls) { controls.minDistance = 2.4; controls.maxDistance = baseDist * 1.7; }
    if (!userMoved) { camera.position.copy(target).addScaledVector(camDir, baseDist); camera.lookAt(target); }
    needs = true;
  }
  function presetOf(name) {
    var D = baseDist;
    if (name === 'ovary') return { pos: new THREE.Vector3(-0.95, 0.85, 3.0), tgt: new THREE.Vector3(-1.9, 0.38, 0.05) };
    if (name === 'uterus') return { pos: new THREE.Vector3(0, 0.6, Math.max(4.4, D * 0.62)), tgt: new THREE.Vector3(0, 0.1, 0) };
    if (name === 'side') return { pos: new THREE.Vector3(D, 0.4, 0.4), tgt: new THREE.Vector3(0, 0.1, 0) };
    return { pos: new THREE.Vector3(0, 0.15 * D / 7 + 0.5, D), tgt: new THREE.Vector3(0, 0.15, 0) };
  }
  api.flyTo = function (name) {
    var p = presetOf(name);
    userMoved = name !== 'overview';
    if (reduced || !interactive) { camera.position.copy(p.pos); target.copy(p.tgt); if (controls) controls.target.copy(target); camera.lookAt(target); needs = true; return; }
    tween = { fp: camera.position.clone(), ft: (controls ? controls.target : target).clone(), tp: p.pos, tt: p.tgt, t: 0, dur: 0.9 };
  };
  api.resetView = function () { userMoved = false; api.flyTo('overview'); };

  if (interactive && THREE.OrbitControls) {
    controls = new THREE.OrbitControls(camera, canvas);
    controls.enablePan = false; controls.enableDamping = !reduced; controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.7; controls.zoomSpeed = 0.8; controls.target.copy(target);
    controls.addEventListener('start', function () { userMoved = true; tween = null; });
    controls.addEventListener('change', function () { needs = true; });
    canvas.style.touchAction = 'none';
  }

  // ---------- picking ----------
  var ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  var pickables = [];
  group.traverse(function (o) { if (o.isMesh && o.userData.organ) pickables.push(o); });
  function pick(ev) {
    var r = canvas.getBoundingClientRect();
    ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    var hits = ray.intersectObjects(pickables, false);
    for (var i = 0; i < hits.length; i++) {
      var o = hits[i].object;
      if (!o.visible) continue;
      if (cutaway && o.userData.clipped && clip.distanceToPoint(hits[i].point) < 0) continue;
      return o.userData.organ;
    }
    return null;
  }
  if (interactive) {
    var down = null;
    canvas.addEventListener('pointerdown', function (e) { down = { x: e.clientX, y: e.clientY }; });
    canvas.addEventListener('pointerup', function (e) {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) {
        var o = pick(e); if (o && pickCb) pickCb(o);
      }
      down = null;
    });
    canvas.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' || e.buttons) return;
      var o = pick(e);
      canvas.style.cursor = o ? 'pointer' : 'grab';
      if (hoverCb) hoverCb(o, e.clientX, e.clientY);
    });
    canvas.addEventListener('pointerleave', function () { if (hoverCb) hoverCb(null); });
  }

  // ---------- projection helper for HTML hotspots ----------
  api.project = function (p) {
    var v = new THREE.Vector3(p[0], p[1], p[2]).project(camera);
    return { x: (v.x * 0.5 + 0.5) * canvas.clientWidth, y: (-v.y * 0.5 + 0.5) * canvas.clientHeight, behind: v.z > 1 };
  };
  api.facingBack = function () { return camera.position.z < -0.2; };

  // ---------- public setters ----------
  api.setDay = function (d) { day = d; applyDay(); };
  api.getDay = function () { return day; };
  api.setHighlight = function (list) { highlight = {}; (list || []).forEach(function (k) { highlight[k] = true; }); needs = true; };
  api.setSelected = function (k) { selected = k || null; needs = true; };
  api.onPick = function (f) { pickCb = f; };
  api.onHover = function (f) { hoverCb = f; };
  api.onRender = function (f) { renderCb = f; };
  api.setReduced = function (r) { reduced = r; if (controls) controls.enableDamping = !r; needs = true; };
  api.requestRender = function () { needs = true; };
  api.isInteractive = function () { return interactive; };
  api.setSway = function (on) { api._sway = on; needs = true; };

  function render() {
    renderer.render(scene, camera);
    if (renderCb) renderCb();
  }
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - lastT) / 1000 || 0.016); lastT = now; time += dt;
    if (tween) {
      tween.t += dt / tween.dur;
      var k = cwjSmooth(0, 1, tween.t);
      camera.position.lerpVectors(tween.fp, tween.tp, k);
      var tg = controls ? controls.target : target; tg.lerpVectors(tween.ft, tween.tt, k);
      target.copy(tg); camera.lookAt(tg);
      if (tween.t >= 1) tween = null;
      needs = true;
    }
    if (controls && controls.update()) needs = true;
    if (api._sway && !reduced) {
      var ang = Math.sin(time * 0.45) * 0.38;
      camera.position.set(Math.sin(ang) * baseDist, 0.55, Math.cos(ang) * baseDist);
      camera.lookAt(target); needs = true;
    }
    // organ emphasis easing
    Object.keys(organMats).forEach(function (k) {
      var want = selected === k ? 0.5 : (highlight[k] ? 0.26 + (reduced ? 0 : 0.06 * Math.sin(time * 3)) : 0);
      var cur = curEmis[k];
      var nx = reduced ? want : cur + (want - cur) * Math.min(1, dt * 8);
      if (Math.abs(nx - cur) > 0.002 || (highlight[k] && !reduced)) { curEmis[k] = nx; organMats[k].forEach(function (m) { m.emissiveIntensity = nx; }); needs = true; }
    });
    // follicle fluid gentle shimmer is skipped for performance; shedding flow:
    if (shed > 0.01 && !reduced) { updateParticles(time); needs = true; }
    else if (shed > 0.01 && needs) updateParticles(0);
    if (needs) { needs = false; render(); }
  }
  api.start = function () {
    if (running) return;
    running = true; lastT = performance.now(); needs = true; fit();
    raf = requestAnimationFrame(frame);
  };
  api.stop = function () { running = false; cancelAnimationFrame(raf); };
  api.resize = fit;
  api.snapshot = function () { render(); return canvas.toDataURL('image/png'); };
  api.dispose = function () {
    api.stop();
    scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
    renderer.dispose();
  };

  var ro = null;
  if (window.ResizeObserver) { ro = new ResizeObserver(function () { fit(); }); ro.observe(canvas); }

  api.setMode('cutaway');
  applyDay();
  fit();
  return api;
};
