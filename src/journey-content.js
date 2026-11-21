// ============================================================ 3D JOURNEY — CONTENT
// Educational content. The 28-day timeline is an ILLUSTRATIVE MODEL, not a
// universal cycle and not the user's personal prediction.
var CWJ = {};

CWJ.PHASES = {
  menstrual:  { key: 'menstrual',  name: 'Menstrual phase',  short: 'Menstrual',  range: 'Days 1–5',   color: '#E58A93', rep: 3,  from: 1,  to: 5 },
  follicular: { key: 'follicular', name: 'Follicular phase', short: 'Follicular', range: 'Days 6–13',  color: '#E7A878', rep: 9,  from: 6,  to: 13 },
  ovulation:  { key: 'ovulation',  name: 'Ovulation',        short: 'Ovulation',  range: 'Day 14',     color: '#9AD0A5', rep: 14, from: 14, to: 14 },
  luteal:     { key: 'luteal',     name: 'Luteal phase',     short: 'Luteal',     range: 'Days 15–28', color: '#B7A6DE', rep: 21, from: 15, to: 28 }
};
CWJ.PHASE_ORDER = ['menstrual', 'follicular', 'ovulation', 'luteal'];
CWJ.phaseOf = function (day) {
  var d = Math.floor(day + 1e-6);
  if (d <= 5) return 'menstrual';
  if (d <= 13) return 'follicular';
  if (d === 14) return 'ovulation';
  return 'luteal';
};

CWJ.CHECKPOINTS = [
  { day: 1,  label: 'Day 1',  sub: 'Menstruation begins' },
  { day: 7,  label: 'Day 7',  sub: 'Follicles developing' },
  { day: 14, label: 'Day 14', sub: 'Ovulation (example)' },
  { day: 21, label: 'Day 21', sub: 'Luteal phase' }
];

// Each stage covers a range of model days.
CWJ.STAGES = [
  {
    from: 1, to: 2, title: 'Menstruation begins',
    happening: 'The uterine lining (endometrium) that built up during the previous cycle is shed through the cervix and vagina as menstrual bleeding. The uterus contracts to help release it. In the ovaries, a group of small follicles has started to be recruited.',
    hormones: 'Estrogen and progesterone are both low, which is what allowed the lining to break down. FSH begins to rise slightly, nudging a cohort of ovarian follicles to start growing.',
    experiences: ['Cramping or lower-back aching', 'Tiredness or lower energy', 'Headaches', 'Feeling more sensitive or emotional'],
    organs: ['uterus', 'endometrium', 'cervix', 'ovaries'],
    alt: 'Cutaway view of the uterus with the lining coming away and a few small red particles moving down towards the cervix. Both ovaries hold several very small follicles.'
  },
  {
    from: 3, to: 5, title: 'Bleeding continues, lining thinning',
    happening: 'Most of the lining has been shed and what remains is thin. Bleeding usually tapers off by the end of this stage. Meanwhile a few ovarian follicles keep growing under the influence of FSH.',
    hormones: 'Estrogen is still low but starting to creep upward as growing follicles begin producing it. FSH remains modestly elevated.',
    experiences: ['Lighter flow as days go on', 'Cramps easing for some people', 'Energy starting to return for some'],
    organs: ['uterus', 'endometrium', 'ovaries'],
    alt: 'Cutaway view of the uterus with a thin lining and few remaining red particles. Small follicles are growing inside the ovaries.'
  },
  {
    from: 6, to: 9, title: 'A dominant follicle emerges, lining rebuilds',
    happening: 'One follicle (occasionally more) pulls ahead as the dominant follicle and keeps growing; the others stop growing and regress. Rising estrogen tells the uterus to rebuild its lining, a process called the proliferative phase.',
    hormones: 'Estrogen, made by the growing follicle, climbs steadily. Rising estrogen also dials FSH back down, which helps limit how many follicles keep developing.',
    experiences: ['A lift in mood or energy for some', 'Skin feeling clearer for some', 'No noticeable change for others'],
    organs: ['ovaries', 'endometrium', 'uterus'],
    alt: 'Cutaway view of the uterus with a progressively thicker lining. In the right ovary one follicle is larger than the rest.'
  },
  {
    from: 10, to: 13, title: 'Estrogen climbs, lining thickens',
    happening: 'The dominant follicle is now large and fluid-filled, and the uterine lining continues to thicken. Cervical mucus often becomes clearer and more slippery as estrogen peaks.',
    hormones: 'Estrogen reaches its peak shortly before ovulation. That high estrogen triggers a rapid rise in luteinizing hormone (LH): the LH surge, which in turn prompts the follicle to release its egg.',
    experiences: ['Higher energy for some', 'Changes in cervical mucus', 'Mild one-sided pelvic twinges around ovulation for some people'],
    organs: ['ovaries', 'endometrium', 'cervix'],
    alt: 'Cutaway view of the uterus with a thick, rebuilt lining. The right ovary holds one large fluid-filled follicle close to its surface.'
  },
  {
    from: 14, to: 14, title: 'Ovulation (in this example)',
    happening: 'The mature follicle releases an egg. The finger-like fimbriae at the end of the fallopian tube sweep it in, and it begins its journey along the tube towards the uterus. The empty follicle collapses and starts turning into the corpus luteum. An egg can only be fertilised for around 12–24 hours after release.',
    hormones: 'The LH surge, with a smaller FSH rise, triggers ovulation. Estrogen briefly dips right after the egg is released, while progesterone starts to rise.',
    experiences: ['Mild twinge on one side of the pelvis for some', 'Slight spotting for a few people', 'Changes in cervical mucus', 'Often nothing noticeable at all'],
    organs: ['ovaries', 'tubes', 'uterus'],
    alt: 'The right ovary releases a small glowing egg. It is drawn towards the fringed opening of the fallopian tube and enters it.'
  },
  {
    from: 15, to: 17, title: 'Corpus luteum forms',
    happening: 'The ruptured follicle becomes the corpus luteum, a temporary hormone-producing structure. Under rising progesterone the uterine lining stops thickening and begins to mature.',
    hormones: 'Progesterone climbs steeply, made by the corpus luteum, and estrogen is lower than at its peak. LH and FSH fall to low levels.',
    experiences: ['Breast tenderness for some', 'Feeling warmer or sleeping differently for some', 'Mood changes for some'],
    organs: ['ovaries', 'endometrium', 'tubes'],
    alt: 'The right ovary now shows a golden corpus luteum where the follicle was. The uterine lining is thick and still maturing.'
  },
  {
    from: 18, to: 24, title: 'Progesterone high, lining maintained',
    happening: 'The corpus luteum is at its most active. Progesterone keeps the thickened, nutrient-rich lining stable and receptive in case a fertilised egg implants. If that does not happen, the corpus luteum starts to break down towards the end of this stage.',
    hormones: 'Progesterone peaks around the middle of the luteal phase, with a second, smaller rise in estrogen.',
    experiences: ['Bloating or fluid retention for some', 'Breast tenderness for some', 'Food cravings or appetite changes for some', 'Feeling more tired or more irritable for some'],
    organs: ['ovaries', 'endometrium', 'uterus'],
    alt: 'Cutaway view of a thick, rich uterine lining and a golden corpus luteum on the right ovary.'
  },
  {
    from: 25, to: 28, title: 'Hormones fall, next period approaches',
    happening: 'If pregnancy has not occurred, the corpus luteum regresses and progesterone and estrogen fall. The lining loses its hormonal support and begins to break down, leading to the next menstrual bleed.',
    hormones: 'Progesterone and estrogen drop sharply. FSH starts to rise again, beginning the next cycle\'s follicle recruitment.',
    experiences: ['Premenstrual symptoms such as mood changes, bloating, cramps or headaches for some', 'Sleep changes for some', 'No noticeable symptoms for others'],
    organs: ['ovaries', 'endometrium', 'uterus'],
    alt: 'The corpus luteum is shrinking and fading. The uterine lining is beginning to loosen and thin.'
  }
];
CWJ.stageOf = function (day) {
  var d = Math.floor(day + 1e-6);
  for (var i = 0; i < CWJ.STAGES.length; i++) {
    if (d >= CWJ.STAGES[i].from && d <= CWJ.STAGES[i].to) return CWJ.STAGES[i];
  }
  return CWJ.STAGES[CWJ.STAGES.length - 1];
};

// ---------- Anatomy ----------
CWJ.ORGANS = {
  uterus: {
    name: 'Uterus (womb)',
    summary: 'A hollow, muscular, pear-shaped organ in the pelvis, roughly the size of a fist.',
    detail: 'Its thick muscular wall is called the myometrium. It contracts during menstruation and labour. The uterus is where a fertilised egg can implant and where a pregnancy develops. Its inner lining, the endometrium, changes through the menstrual cycle.'
  },
  endometrium: {
    name: 'Uterine lining (endometrium)',
    summary: 'The tissue lining the inside of the uterus that thickens and is shed through the cycle.',
    detail: 'Under the influence of estrogen it rebuilds and thickens; progesterone then matures it. If there is no pregnancy, hormone levels fall and most of the lining is shed as menstrual bleeding. Drag the day slider to watch it change.'
  },
  ovaries: {
    name: 'Ovaries',
    summary: 'Two almond-sized organs that hold eggs and make estrogen and progesterone.',
    detail: 'Each ovary contains follicles, small fluid-filled sacs that each hold an immature egg. Usually one follicle matures each cycle. After ovulation the empty follicle becomes the corpus luteum. Which ovary releases the egg can vary from cycle to cycle.'
  },
  tubes: {
    name: 'Fallopian tubes',
    summary: 'Two slim tubes that carry an egg from the ovary towards the uterus.',
    detail: 'The fringed ends (fimbriae) sweep the egg in after ovulation and tiny hair-like cilia and gentle muscle contractions move it along. Fertilisation, if it happens, usually occurs in the tube. Here the tubes are drawn semi-transparent so you can see the egg travel.'
  },
  cervix: {
    name: 'Cervix',
    summary: 'The narrow lower end of the uterus that opens into the vagina.',
    detail: 'The cervix has a small central canal. Menstrual blood passes out through it. Cervical mucus changes in texture across the cycle in response to hormones.'
  },
  vagina: {
    name: 'Vagina (upper part)',
    summary: 'A flexible muscular canal connecting the cervix to the outside of the body.',
    detail: 'Menstrual flow leaves the body through the vagina. Only the upper part is shown here.'
  }
};
CWJ.HOTSPOTS = [
  { organ: 'uterus',      label: 'Uterus',        anchor: [0.58, 0.55, 0.0] },
  { organ: 'endometrium', label: 'Uterine lining', anchor: [0.0, 0.18, 0.0] },
  { organ: 'tubes',       label: 'Fallopian tube', anchor: [-1.40, 1.07, 0.05] },
  { organ: 'ovaries',     label: 'Ovary',         anchor: [-1.88, 0.10, 0.14] },
  { organ: 'cervix',      label: 'Cervix',        anchor: [0.0, -0.72, 0.0] }
];

// ---------- Hormones (relative, illustrative curves, 0..1) ----------
function cwjG(d, m, s) { return Math.exp(-((d - m) * (d - m)) / (2 * s * s)); }
function cwjG2(d, m, sl, sr) { return cwjG(d, m, d < m ? sl : sr); }
CWJ.HORMONES = {
  estrogen: {
    name: 'Estrogen', color: '#F2A0B2', dash: '', short: 'Estrogen',
    fn: function (d) { return (0.10 + 0.78 * cwjG2(d, 12.8, 3.0, 1.6) + 0.45 * cwjG(d, 21, 3.2)) / 0.9; },
    does: 'Drives growth of the uterine lining, helps a follicle mature, and influences cervical mucus. Rising estrogen triggers the LH surge.',
    from: 'Mainly the growing ovarian follicles (the main form is estradiol); after ovulation the corpus luteum also makes some.',
    pattern: 'Low during menstruation, rises through the follicular phase to a peak just before ovulation, dips briefly, then has a smaller second rise in the luteal phase before falling.'
  },
  progesterone: {
    name: 'Progesterone', color: '#B9A4F0', dash: '7 4', short: 'Progesterone',
    fn: function (d) { return 0.04 + 0.96 * cwjG2(d, 21.5, 2.6, 2.8); },
    does: 'Matures and stabilises the uterine lining so it could support an embryo. When it falls, the lining is shed. Can slightly raise resting body temperature.',
    from: 'Mainly the corpus luteum after ovulation (and later the placenta in pregnancy).',
    pattern: 'Very low until ovulation, climbs steeply in the luteal phase to a mid-luteal peak, then falls if pregnancy does not occur.'
  },
  fsh: {
    name: 'FSH', color: '#F2C27A', dash: '2 4', short: 'FSH',
    fn: function (d) { return 0.14 + 0.38 * cwjG(d, 3, 3.6) + 0.50 * cwjG(d, 13.6, 1.1) + 0.20 * cwjG(d, 28.5, 2.2); },
    does: 'Follicle-stimulating hormone prompts a group of ovarian follicles to start growing each cycle.',
    from: 'The pituitary gland, a small gland at the base of the brain.',
    pattern: 'Rises at the start of the cycle, falls as estrogen climbs, has a smaller bump at mid-cycle alongside the LH surge, stays low in the luteal phase, then begins rising again before the next cycle.'
  },
  lh: {
    name: 'LH', color: '#8FD3C2', dash: '9 3 2 3', short: 'LH',
    fn: function (d) { return 0.08 + 0.92 * cwjG(d, 13.6, 0.95); },
    does: 'Luteinizing hormone triggers ovulation and helps the empty follicle become the corpus luteum.',
    from: 'The pituitary gland.',
    pattern: 'Low for most of the cycle, with a sharp, short surge about a day or so before ovulation, then back to low.'
  }
};
CWJ.HORMONE_ORDER = ['estrogen', 'progesterone', 'fsh', 'lh'];
CWJ.level = function (key, d) { return Math.max(0, Math.min(1, CWJ.HORMONES[key].fn(d))); };
CWJ.levelWord = function (v) {
  if (v < 0.2) return 'Low';
  if (v < 0.45) return 'Rising / moderate';
  if (v < 0.8) return 'High';
  return 'Peak';
};

// ---------- Story chapters (scroll-triggered) ----------
CWJ.STORY = [
  { phase: 'menstrual', day: 3, title: 'Menstrual phase',
    text: 'The cycle begins on the first day of bleeding. With estrogen and progesterone low, the lining built during the last cycle breaks down and is shed. This is cycle day 1, and the clock restarts.',
    link: 'Lining: shedding and thinning. Ovaries: small follicles begin to be recruited.' },
  { phase: 'follicular', day: 9, title: 'Follicular phase',
    text: 'FSH nudges follicles to grow and one becomes dominant. It produces more and more estrogen, which rebuilds the lining. (The follicular phase technically starts on day 1, so it overlaps with menstruation; here it is shown from the end of bleeding.)',
    link: 'Follicle grows → estrogen rises → lining thickens.' },
  { phase: 'ovulation', day: 14, title: 'Ovulation',
    text: 'High estrogen triggers an LH surge. The mature follicle releases an egg, which enters the fallopian tube. The egg survives for only about 12–24 hours unless fertilised. In this example it is shown on day 14, but real ovulation timing varies from person to person and cycle to cycle.',
    link: 'LH surge → egg released → follicle begins turning into the corpus luteum.' },
  { phase: 'luteal', day: 21, title: 'Luteal phase',
    text: 'The corpus luteum makes progesterone, which maintains the thickened lining. If no pregnancy occurs, the corpus luteum breaks down, hormone levels fall, and the lining is shed, starting the next cycle.',
    link: 'Corpus luteum → progesterone → stable lining. Falling progesterone → next period.' }
];

// ---------- Quiz ----------
CWJ.QUIZ = [
  { q: 'Which hormone surge directly triggers ovulation?',
    a: ['Progesterone', 'Luteinizing hormone (LH)', 'Estrogen alone', 'Prolactin'], c: 1,
    why: 'A rapid rise in LH, the LH surge, triggers the mature follicle to release its egg. It is itself prompted by high estrogen.' },
  { q: 'Does everyone ovulate on day 14 of their cycle?',
    a: ['Yes, always', 'Only if their cycle is exactly 28 days', 'No, timing varies between people and cycles', 'Yes, but only in the left ovary'], c: 2,
    why: 'Day 14 is just the midpoint of a hypothetical 28-day teaching model. Ovulation timing varies, even for the same person from cycle to cycle.' },
  { q: 'What does the ruptured follicle turn into after ovulation?',
    a: ['The endometrium', 'A fallopian tube fimbria', 'The corpus luteum', 'A new egg'], c: 2,
    why: 'The corpus luteum is a temporary structure that produces progesterone (and some estrogen) during the luteal phase.' },
  { q: 'What is menstruation?',
    a: ['Shedding of the uterine lining', 'Release of an egg from the ovary', 'Growth of the follicle', 'The corpus luteum forming'], c: 0,
    why: 'Menstrual bleeding is the shedding of the endometrium when hormone levels fall and no pregnancy has occurred.' },
  { q: 'Which day is counted as cycle day 1?',
    a: ['The day of ovulation', 'The first day of full menstrual bleeding', 'The day after the period ends', 'The day progesterone peaks'], c: 1,
    why: 'Cycle day 1 is the first day of bleeding. Cycle length is counted from one day 1 to the next.' },
  { q: 'If pregnancy does not occur, what happens to progesterone in the late luteal phase?',
    a: ['It keeps rising', 'It falls as the corpus luteum regresses', 'It turns into FSH', 'It stays constant until the next ovulation'], c: 1,
    why: 'Falling progesterone removes support for the lining, which then breaks down, leading to the next period.' }
];
