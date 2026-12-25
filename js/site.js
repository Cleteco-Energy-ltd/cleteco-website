/* Cleteco Energy website */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const pages = [...document.querySelectorAll('main > article')];
  const nav = $('nav'), menu = $('menu'), desc = document.querySelector('meta[name=description]');

  /* ---------- One page at a time, chosen by the address (#claimate, #projects...) ---------- */
  function show(first) {
    const page = pages.find(p => p.id === location.hash.slice(1)) || pages[0];
    pages.forEach(p => p.classList.toggle('on', p === page));
    document.title = page.dataset.title.includes('Cleteco') ? page.dataset.title : page.dataset.title + ' | Cleteco Energy';
    desc.content = page.dataset.desc;
    nav.querySelectorAll('a').forEach(a =>
      a.hash === '#' + page.id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    $('cta').hidden = page.id === 'start';
    closeMenu();
    if (!first) {
      const h = page.querySelector('h1');
      h.tabIndex = -1;
      h.style.outline = 'none';
      h.focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);
    if (page.id === 'home') drawStock();
  }
  function closeMenu() { nav.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); }
  menu.addEventListener('click', () => menu.setAttribute('aria-expanded', nav.classList.toggle('open')));
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { closeMenu(); menu.focus(); }
  });
  nav.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
  addEventListener('hashchange', () => show(false));

  /* ---------- 1,077 squares, the last 90 in amber ---------- */
  function drawStock() {
    const c = $('stock'), cols = 27, total = 1077, cell = 40, gap = 9, rows = Math.ceil(total / cols);
    c.width = cols * cell - gap;
    c.height = rows * cell - gap;
    const g = c.getContext('2d');
    for (let i = 0; i < total; i++) {
      g.fillStyle = i < total - 90 ? '#0f4d40' : '#e0932b';
      g.fillRect((i % cols) * cell, Math.floor(i / cols) * cell, cell - gap, cell - gap);
    }
  }

  /* ---------- Sealed readings: each seal covers its reading and the seal before it ---------- */
  const start = [398, 405, 412, 409, 431, 420];
  let now = start.slice(), pick = 2, sealed = null, run = 0;
  const chain = $('chain'), edit = $('edit');
  const fill = r => r.style.setProperty('--v', (r.value - r.min) / (r.max - r.min) * 100 + '%');

  async function seals(values) {
    const out = [];
    let prev = '';
    for (let i = 0; i < values.length; i++) {
      const data = new TextEncoder().encode(prev + '|' + (i + 1) + '|' + values[i] + ' kWh');
      const hash = await crypto.subtle.digest('SHA-256', data);
      prev = [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
      out.push(prev);
    }
    return out;
  }
  start.forEach((v, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = 'Reading ' + (i + 1) + '<strong></strong><code></code><span></span>';
    b.addEventListener('click', () => { pick = i; drawChain(); });
    chain.append(b);
  });
  async function drawChain() {
    const mine = ++run;
    edit.value = now[pick];
    fill(edit);
    $('which').textContent = pick + 1;
    $('val').textContent = now[pick];
    sealed = sealed || await seals(start);
    const fresh = await seals(now);
    if (mine !== run) return;
    let broken = -1;
    [...chain.children].forEach((b, i) => {
      const ok = fresh[i] === sealed[i];
      if (!ok && broken < 0) broken = i;
      b.setAttribute('aria-pressed', i === pick);
      b.classList.toggle('bad', !ok);
      b.querySelector('strong').textContent = now[i] + ' kWh';
      b.querySelector('code').textContent = fresh[i].slice(0, 8);
      b.querySelector('span').textContent = ok ? 'Seal matches' : 'No match';
    });
    const v = $('verdict');
    v.classList.toggle('bad', broken >= 0);
    v.textContent = broken < 0 ? 'All six seals match.'
      : broken === 5 ? 'The chain breaks at reading 6.'
      : 'The chain breaks at reading ' + (broken + 1) + '. Every seal from there on stops matching.';
  }
  edit.addEventListener('input', () => { now[pick] = +edit.value; drawChain(); });
  $('reset').addEventListener('click', () => { now = start.slice(); drawChain(); });

  /* ---------- Two witnesses ---------- */
  const w1 = $('w1'), w2 = $('w2');
  function drawWitness() {
    const m = +w1.value, e = +w2.value, both = Math.hypot(e, 10), gap = Math.abs(m - 100), ok = gap <= both;
    const x = n => 260 + (n - 100) * 4;
    const col = ok ? '#6bc839' : '#e0932b';
    const bar = (n, r, y, c) =>
      `<line x1="${x(n - r)}" x2="${x(n + r)}" y1="${y}" y2="${y}" stroke="${c}" stroke-width="3"/><circle cx="${x(n)}" cy="${y}" r="8" fill="${c}"/>`;
    $('wit').innerHTML =
      `<rect x="${x(100 - both)}" y="36" width="${both * 8}" height="81" fill="#1e6b5b"/>` +
      '<line x1="20" x2="500" y1="117" y2="117" stroke="#8fb8ab"/>' +
      [60, 80, 100, 120, 140].map(n => `<text x="${x(n)}" y="142" text-anchor="middle" fill="#cfe6dd">${n}</text>`).join('') +
      bar(m, e, 60, col) + bar(100, 10, 96, '#fff') +
      `<text x="${x(m)}" y="26" text-anchor="middle" fill="#fff">Meter</text>` +
      `<text x="${x(88) - 8}" y="101" text-anchor="end" fill="#fff">Independent</text>`;
    $('w1o').textContent = m;
    $('w2o').textContent = e;
    fill(w1); fill(w2);
    $('wv').classList.toggle('bad', !ok);
    $('wv').textContent = ok
      ? `The two sources agree. The gap is ${gap}, inside the combined margin of ${both.toFixed(1)}.`
      : `Someone needs to look. The gap is ${gap}, outside the combined margin of ${both.toFixed(1)}.`;
  }
  w1.addEventListener('input', drawWitness);
  w2.addEventListener('input', drawWitness);

  /* ---------- Filters (projects and events) ---------- */
  document.querySelectorAll('.filter').forEach(f => f.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    f.querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === b));
    [...f.nextElementSibling.children].forEach(el => { el.hidden = b.dataset.f !== 'all' && el.dataset.s !== b.dataset.f; });
  }));

  /* ---------- Contact form: opens a ready-written email in the visitor's own email app ---------- */
  $('form').addEventListener('submit', e => {
    e.preventDefault();
    const to = e.target.dataset.email, mail = $('f-mail'), get = id => $(id).value.trim();
    const ok = get('f-mail') !== '' && mail.checkValidity();
    $('f-err').textContent = ok ? '' : 'Please enter an email address we can reply to.';
    mail.setAttribute('aria-invalid', !ok);
    $('f-done').textContent = '';
    if (!ok) { mail.focus(); return; }
    const subject = 'Start with one site' + (get('f-org') ? ': ' + get('f-org') : '');
    const body = ['Name: ' + get('f-name'), 'Work email: ' + get('f-mail'), 'Organisation: ' + get('f-org'), '',
      'What we report, to whom, and what gets questioned:', get('f-q')].join('\r\n');
    location.href = 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    $('f-done').textContent = 'Your email app should now show the message. Press send there to reach us. If nothing opened, write to ' + to + '.';
  });

  drawWitness();
  show(true);
  drawChain();
})();
