/* Page interactions: nav, hub nodes + card, scroll spy, copy email. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const P = {
    gbm: { short: 'Glioblastoma research', href: '#research', note: 'First-author manuscript in prep' },
    blood: { short: 'Blood cell CNN', href: 'bloodmnist.html', note: '90.76% test accuracy' },
    meta: { short: 'METABRIC survival', href: 'metabric.html', note: 'Cox · Kaplan–Meier' },
    bayes: { short: 'Bayesian treatment response', href: 'bayesian.html', note: 'brms · posterior checks' },
    pca: { short: 'PCA + QDA', href: 'pca-qda.html', note: 'Benign vs. malignant' },
    dl: { short: 'Deep learning explorations', href: 'transformer-llm.html', note: 'CNNs · Transformers' }
  };
  // Research directions live on the brain; each one connects to its projects.
  const HUBS = [
    { short: 'Medical imaging', desc: 'Quantitative MRI and radiopathomic maps — turning complex scans into interpretable features.', color: '#2f6bff', target: [-0.62, 0.32, -0.42], projects: ['gbm', 'bayes'] },
    { short: 'Statistics', desc: 'Survival analysis, Cox regression and Bayesian modeling for clinical questions.', color: '#8b5cff', target: [-0.42, 0.6, 0.02], projects: ['meta', 'bayes', 'gbm'] },
    { short: 'Machine learning', desc: 'Classification, PCA / QDA and feature engineering on biomedical data.', color: '#20b26b', target: [-0.76, -0.22, 0.24], projects: ['pca', 'blood'] },
    { short: 'Deep learning & AI', desc: 'CNNs for medical images, residual networks and Transformer foundations.', color: '#0fb3d8', target: [-0.56, 0.36, 0.56], projects: ['blood', 'dl'] },
    { short: 'Neuroscience & BCI', desc: 'Neural signal processing and brain–computer interfaces — an emerging direction I am building toward.', color: '#ff6b7a', target: [-0.38, -0.4, -0.74], projects: [], more: { short: 'My research interests', href: 'cv.html#research-interests' } }
  ];
  HUBS.forEach((h) => { h.sats = h.projects.map((k) => P[k]); if (h.more) h.sats.push(h.more); });

  /* ---------- 3D network + hubs ---------- */
  const sections = $$('main .screen');
  const canvas = $('#net');
  let net = null;
  try { net = new window.JZNetwork(canvas, { sections, hubs: HUBS }); } catch (err) { console.error(err); }

  const layer = $('#hubs'), card = $('#hubCard'), list = $('#hubList');
  let clearT, active = -1;
  const showCard = (h) => {
    card.innerHTML = '';
    const tag = document.createElement('span'); tag.className = 'tag'; tag.style.color = h.color; tag.textContent = h.projects.length ? 'Research direction · ' + h.projects.length + ' project' + (h.projects.length > 1 ? 's' : '') : 'Emerging direction';
    const st = document.createElement('strong'); st.textContent = h.short;
    const p = document.createElement('p'); p.textContent = h.desc;
    const ul = document.createElement('ul'); ul.className = 'card-links';
    h.sats.forEach((s) => { const li = document.createElement('li'), a = document.createElement('a'); a.href = s.href; a.textContent = s.short + ' →'; li.appendChild(a); ul.appendChild(li); });
    card.append(tag, st, p, ul); card.hidden = false;
  };
  const activate = (k) => {
    clearTimeout(clearT);
    if (active === k) return;
    active = k; if (net) { net.hover = k; net.dirty = true; }
    hubEls.forEach((el, i) => el.classList.toggle('is-on', i === k));
    satEls.forEach((arr, i) => arr.forEach((el) => { el.tabIndex = i === k ? 0 : -1; }));
  };
  const release = () => {
    clearTimeout(clearT);
    clearT = setTimeout(() => {
      active = -1; if (net) { net.hover = -1; net.dirty = true; }
      hubEls.forEach((el) => el.classList.remove('is-on'));
      satEls.forEach((arr) => arr.forEach((el) => { el.tabIndex = -1; }));
      card.hidden = true;
    }, 320);
  };
  const keep = () => clearTimeout(clearT);
  card.addEventListener('mouseenter', keep); card.addEventListener('mouseleave', release);
  card.addEventListener('focusin', keep); card.addEventListener('focusout', release);

  const hubEls = HUBS.map((h, k) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'hub'; b.style.setProperty('--c', h.color); b.setAttribute('aria-label', h.short + ' — show related projects');
    const d = document.createElement('span'); d.className = 'dot';
    const nm = document.createElement('span'); nm.className = 'name'; nm.textContent = h.short;
    const ds = document.createElement('span'); ds.className = 'desc'; ds.textContent = h.desc;
    b.append(d, nm, ds);
    b.addEventListener('mouseenter', () => activate(k)); b.addEventListener('focus', () => activate(k)); b.addEventListener('click', () => activate(k));
    b.addEventListener('mouseleave', release); b.addEventListener('blur', release);
    layer.appendChild(b);
    const li = document.createElement('li'); li.style.setProperty('--c', h.color);
    const dot = document.createElement('span'); li.append(dot, document.createTextNode(h.short)); list.appendChild(li);
    return b;
  });
  const satEls = HUBS.map((h) => h.sats.map((s) => {
    const a = document.createElement('a');
    a.className = 'sat'; a.href = s.href; a.tabIndex = -1; a.style.setProperty('--c', h.color);
    const nm = document.createElement('strong'); nm.textContent = s.short;
    a.appendChild(nm);
    if (s.note) { const nt = document.createElement('span'); nt.textContent = s.note; a.appendChild(nt); }
    a.addEventListener('mouseenter', keep); a.addEventListener('mouseleave', release);
    a.addEventListener('focus', keep); a.addEventListener('blur', release);
    layer.appendChild(a);
    return a;
  }));
  if (net) {
    net.setHubElements(hubEls, satEls);
    const copy = $('.hero-copy');
    const measure = () => { const r = copy.getBoundingClientRect(); const text = [...copy.children].reduce((m, c) => Math.max(m, c.getBoundingClientRect().right), r.left); net.leftLimit = text + 20; };
    measure(); addEventListener('resize', measure);
  } else layer.hidden = true;

  /* ---------- research screens ---------- */
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = 'home';
  const setS = (k, v) => { if (net) net.set(k, v); };

  // Research 1 · four timepoints
  const TP = [
    { name: 'Pre-RT', step: 'Timepoint 1 of 4 · Baseline', desc: 'MRI before radiation therapy — the starting picture of the tumor region.' },
    { name: 'Post-RT', step: 'Timepoint 2 of 4 · After treatment', desc: 'Imaging after radiation therapy — how the region responds.' },
    { name: 'Pre-progression', step: 'Timepoint 3 of 4 · Last stable scan', desc: 'The final scan before progression is detected.' },
    { name: 'Progression', step: 'Timepoint 4 of 4 · Progression', desc: 'Imaging at confirmed progression.' }
  ];
  const tpCard = $('#tpCard'), tpInline = $('#tpInline');
  let tp = -1, tpHold = false;
  const tpChips = [], tpBtns = [];
  const showTp = (k) => {
    if (k === tp) return; tp = k; setS('tp', k);
    $('.r-step', tpCard).textContent = TP[k].step; $('strong', tpCard).textContent = TP[k].name; $('p', tpCard).textContent = TP[k].desc;
    tpCard.classList.toggle('flash', false); void tpCard.offsetWidth; tpCard.classList.toggle('flash', true);
    tpChips.forEach((el, i) => el.classList.toggle('is-on', i === k));
    tpBtns.forEach((el, i) => el.setAttribute('aria-pressed', String(i === k)));
  };
  TP.forEach((d, k) => {
    const mk = (cls) => {
      const b = document.createElement('button'); b.type = 'button'; if (cls) b.className = cls;
      const i = document.createElement('i'); if (k === 3) i.style.setProperty('--c', '#ff5d73'); b.append(i, document.createTextNode(d.name));
      const on = () => { tpHold = true; showTp(k); }, off = () => { tpHold = false; };
      b.addEventListener('mouseenter', on); b.addEventListener('focus', on); b.addEventListener('click', on);
      b.addEventListener('mouseleave', off); b.addEventListener('blur', off);
      return b;
    };
    const chip = mk('tp-chip' + (k === 3 ? ' prog' : '')); chip.tabIndex = -1; layer.appendChild(chip); tpChips.push(chip);
    if (net && net.S.timeline) net.addAnchor('timeline', chip, () => net.S.timeline.anchor(k));
    const b = mk(''); b.setAttribute('aria-pressed', 'false'); tpInline.appendChild(b); tpBtns.push(b);
  });
  showTp(0);
  if (!reduced) setInterval(() => { if (current === 'research' && !tpHold && !document.hidden) showTp((tp + 1) % 4); }, 2800);

  // Research 2 · two feature-extraction strategies
  const SL = net && net.S.slices, slc = $('#slice2d'), thr = $('#thr'), thrBox = $('.thr'), roiLi = $('.roi-only');
  const heat = (v) => { const t = Math.min(1, Math.max(0, (v - 0.25) / 0.9)); return 'hsl(' + (230 - t * 230).toFixed(0) + ',85%,' + (45 + t * 10).toFixed(0) + '%)'; };
  const drawSlice = () => {
    if (!SL || !slc) return;
    const st = net.state, d = Math.min(2, devicePixelRatio || 1), W = 240, H = 260, g = slc.getContext('2d');
    slc.width = W * d; slc.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const S2 = 158, x0 = W / 2, y0 = H / 2, half = SL.fine[0].step * S2 / 2 + 0.35;
    SL.fine.forEach((v) => { g.fillStyle = st.slice === 1 && v.I > st.thr ? '#ff4d5e' : heat(v.I); g.fillRect(x0 + v.x * S2 - half, y0 - v.z * S2 - half, half * 2, half * 2); });
    const line = (pts, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(x0 + p[0] * S2, y0 - p[2] * S2) : g.moveTo(x0 + p[0] * S2, y0 - p[2] * S2))); g.closePath(); g.stroke(); };
    line(SL.O[3], '#ffffff', 2);
    if (st.slice === 0) line(SL.ROI[2], '#e83fd0', 2.5);
    const n = SL.vox.filter((v) => SL.red(v, st)).length;
    $('#voxStat').textContent = n + ' / ' + SL.vox.length + '  (' + Math.round(n / SL.vox.length * 100) + '%)';
  };
  $$('.r-mode').forEach((b) => b.addEventListener('click', () => {
    const k = +b.dataset.slice; setS('slice', k);
    $$('.r-mode').forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
    thrBox.hidden = k !== 1; roiLi.hidden = k !== 0; $('#redLabel').textContent = k === 0 ? 'Inside the tumor ROI' : 'Above intensity threshold';
    drawSlice();
  }));
  if (thr) thr.addEventListener('input', () => { const v = thr.value / 100; setS('thr', v); $('#thrVal').textContent = v.toFixed(2); drawSlice(); });
  drawSlice();

  // Research 3 · Cox model → risk score → risk groups
  const TERMS = ['x₁ — an imaging feature (e.g. an ROI intensity profile).', 'x₂ — change in abnormal-region volume between timepoints.', 'x₃ — a clinical covariate used for adjustment.'];
  const termDesc = $('#termDesc'), termDefault = termDesc ? termDesc.innerHTML : '';
  let cox = 0, coxHold = false;
  const showCox = (k) => {
    cox = k; setS('cox', k);
    $$('.r-stepbtn').forEach((x) => { const on = +x.dataset.cox === k; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
  };
  $$('.r-stepbtn').forEach((b) => {
    const go = () => { coxHold = true; showCox(+b.dataset.cox); }, off = () => { coxHold = false; };
    b.addEventListener('mouseenter', go); b.addEventListener('focus', go); b.addEventListener('click', go);
    b.addEventListener('mouseleave', off); b.addEventListener('blur', off);
  });
  $$('.term').forEach((b) => {
    const k = +b.dataset.term;
    const on = () => { coxHold = true; showCox(0); setS('term', k); termDesc.textContent = TERMS[k]; $$('.term').forEach((x) => x.classList.toggle('is-on', x === b)); };
    const off = () => { coxHold = false; setS('term', -1); termDesc.innerHTML = termDefault; b.classList.toggle('is-on', false); };
    b.addEventListener('mouseenter', on); b.addEventListener('focus', on); b.addEventListener('click', on);
    b.addEventListener('mouseleave', off); b.addEventListener('blur', off);
  });
  if (!reduced) setInterval(() => { if (current === 'research-3' && !coxHold && !document.hidden) showCox((cox + 1) % 3); }, 3800);

  // Experience · milestone cards pinned to the neurons of the pathway
  if (net && net.S.pathway) {
    document.documentElement.classList.add('has-net');
    const axon = (s) => [s, -0.42 + (s + 1.9) * 0.2 + 0.13 * Math.sin(s * 1.7), 0.08 * Math.sin(s * 2.3)];
    const M = [-1.45, -0.48, 0.48, 1.45];
    $$('#msList li').forEach((li, k) => {
      const card = document.createElement('div'); card.className = 'ms-node'; card.innerHTML = li.innerHTML; layer.appendChild(card);
      net.addAnchor('pathway', card, () => { const p = axon(M[k]); return [p[0], p[1] + (k % 2 ? -0.42 : 0.42), p[2]]; });
    });
  }

  const wfSteps = $$('.wf-step'), wfBar = $('.wf');

  /* ---------- nav: menu, spy, dots ---------- */
  const menu = $('.menu-btn'), links = $('#navLinks');
  const setMenu = (open) => { links.classList.toggle('open', open); menu.setAttribute('aria-expanded', String(open)); menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); };
  menu.addEventListener('click', () => setMenu(!links.classList.contains('open')));
  $$('a', links).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  const dots = $('#dots');
  const dotEls = sections.map(() => { const s = document.createElement('span'); dots.appendChild(s); return s; });
  const spyLinks = $$('[data-spy]');
  // The active section follows what the figure shows (the morph's dominant shape),
  // so the workflow bar, nav and auto-cycling never disagree with the picture.
  const enter = (el) => {
    const id = el.id, idx = sections.indexOf(el), nav = el.dataset.nav || id;
    current = id;
    dotEls.forEach((d, i) => d.classList.toggle('on', i === idx));
    spyLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + nav));
    wfSteps.forEach((a) => a.classList.toggle('is-on', a.getAttribute('href') === '#' + id));
    if (wfBar) wfBar.classList.toggle('show', nav === 'research');
    if (idx !== 0 && active >= 0) release();
  };
  if (net) { net.onSection = (i) => enter(sections[i]); enter(sections[net.domIdx || 0]); }
  else {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) enter(en.target); }), { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((s) => io.observe(s));
  }

  /* ---------- copy email ---------- */
  const toast = $('#toast'); let tT;
  const say = (m) => { toast.textContent = m; toast.classList.add('show'); clearTimeout(tT); tT = setTimeout(() => toast.classList.remove('show'), 2200); };
  $('#copyEmail')?.addEventListener('click', async (e) => {
    const email = e.currentTarget.dataset.email;
    try { await navigator.clipboard.writeText(email); say('Email copied — talk soon!'); } catch (err) { location.href = 'mailto:' + email; }
  });
  const y = $('#year'); if (y) y.textContent = new Date().getFullYear();
})();
