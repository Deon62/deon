/* =====================================================================
   DEON — shared script
   Nav, reveal, formatting helpers, the service catalogue, the API
   client, and the home hero animation.
   ===================================================================== */

/* ── Business details: edit these ── */
const BUSINESS = {
  name: 'Deon Orina',
  title: 'Software Developer',
  email: 'ceo@ardena.co.ke',
  phone: '0702 248 984',
  location: 'Kenya',
  pin: '', // KRA PIN, shown on invoices and receipts when set
};

/* ── Services: names used by the quote and pay pages.
      The home and services pages have this content written into the HTML for SEO. ── */
const SERVICES = [
  { id: 'website', name: 'Websites' },
  { id: 'webapp', name: 'Web applications' },
  { id: 'mobile', name: 'Mobile apps' },
  { id: 'payments', name: 'Payments & APIs' },
  { id: 'ai', name: 'AI engineering' },
  { id: 'contracts', name: 'Smart contracts' },
  { id: 'data', name: 'Data science' },
  { id: 'care', name: 'Maintenance' },
  { id: 'consult', name: 'Consultation' },
];

/* ── Helpers ── */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const kes = (n) => 'KES ' + Math.round(Number(n) || 0).toLocaleString('en-KE');
const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtDateTime = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const params = () => Object.fromEntries(new URLSearchParams(location.search));

/* Normalise a Kenyan number to 2547XXXXXXXX / 2541XXXXXXXX, or null. */
const normalisePhone = (raw) => {
  const d = String(raw || '').replace(/\D/g, '');
  const m = d.match(/^(?:254|0)?([17]\d{8})$/);
  return m ? '254' + m[1] : null;
};

/* ── Backend (FastAPI on Render). Local pages talk to a local API. ── */
const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
  ? 'http://localhost:8000'
  : 'https://deon-api.onrender.com';

/* Calls the API and returns JSON. Throws an Error with a readable message. */
const api = async (path, { method = 'GET', body, admin = false } = {}) => {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (admin) headers['X-Admin-Key'] = localStorage.getItem('deon.adminKey') || '';
  let res;
  try {
    res = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw Object.assign(new Error('Could not reach the server. Check your connection and try again.'), { status: 0 });
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const d = data?.detail;
    const msg = typeof d === 'string' ? d : Array.isArray(d) ? 'Please check the highlighted details.' : 'Something went wrong. Please try again.';
    throw Object.assign(new Error(msg), { status: res.status, data });
  }
  return data;
};
/* The free Render plan sleeps when idle: wake it as soon as a page that needs it opens. */
const wakeApi = () => fetch(API + '/health').catch(() => {});

/* Form submissions go to Formspree. Returns true on success. */
const FORMSPREE = 'https://formspree.io/f/xbgoyawp';
const sendForm = async (data) => {
  try {
    const res = await fetch(FORMSPREE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data),
    });
    return res.ok;
  } catch {
    return false;
  }
};

const toast = (msg) => {
  let t = $('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2400);
};

/* ── Nav: scroll state + mobile drawer ── */
(() => {
  const nav = $('#nav');
  addEventListener('scroll', () => nav?.classList.toggle('scrolled', scrollY > 20), { passive: true });

  const toggle = $('#navToggle');
  const drawer = $('#navDrawer');
  if (!toggle || !drawer) return;
  const set = (open) => {
    drawer.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    const s = toggle.querySelectorAll('span');
    s[0].style.transform = open ? 'rotate(45deg) translate(5px, 5px)' : '';
    s[1].style.opacity   = open ? '0' : '';
    s[2].style.transform = open ? 'rotate(-45deg) translate(5px, -5px)' : '';
  };
  toggle.addEventListener('click', () => set(!drawer.classList.contains('open')));
  $$('a', drawer).forEach((a) => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', (e) => e.key === 'Escape' && set(false));
})();

/* =====================================================================
   MOTION — quiet details, all off under reduced motion
   ===================================================================== */
const MOTION_OK = !matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── Headlines rise in line by line from behind a mask ── */
(() => {
  if (!MOTION_OK) return;
  const heads = $$('h1.type-statement, h2.type-statement').filter((h) => !h.children.length);
  const split = (h) => {
    const text = h.dataset.text || (h.dataset.text = h.textContent.trim().replace(/\s+/g, ' '));
    h.innerHTML = text.split(' ').map((w) => `<span class="w">${esc(w)}</span>`).join(' ');
    const lines = [];
    let top = null;
    $$('.w', h).forEach((w) => {
      if (w.offsetTop !== top) { lines.push([]); top = w.offsetTop; }
      lines[lines.length - 1].push(w.textContent);
    });
    h.innerHTML = lines.map((l, i) => `<span class="ln" style="--i:${i}"><span>${esc(l.join(' '))}</span></span>`).join('');
  };
  heads.forEach((h) => {
    if (!h.hasAttribute('aria-label')) h.setAttribute('aria-label', h.textContent.trim().replace(/\s+/g, ' '));
    h.classList.add('lines');
    split(h);
    // Page titles (no scroll trigger) reveal straight away.
    if (!h.hasAttribute('data-anim')) setTimeout(() => h.classList.add('in-view'), 80);
  });
  // Re-measure once the web font is in, and when the width changes.
  document.fonts?.ready.then(() => heads.forEach(split));
  let lastW = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === lastW) return;
    lastW = innerWidth;
    heads.forEach(split);
  });
})();

/* ── How it works: a line fills across the steps as you scroll ── */
(() => {
  const steps = $('.steps');
  if (!steps) return;
  const items = $$('li', steps);
  steps.classList.add('track');
  if (!MOTION_OK) return items.forEach((li) => { li.style.setProperty('--fill', 1); li.classList.add('lit'); });
  let raf = 0;
  const update = () => {
    raf = 0;
    const r = steps.getBoundingClientRect();
    const start = innerHeight * 0.85, end = innerHeight * 0.35;
    const p = Math.min(1, Math.max(0, (start - r.top) / (start - end + r.height * 0.4)));
    items.forEach((li, i) => {
      const f = Math.min(1, Math.max(0, p * items.length - i));
      li.style.setProperty('--fill', f.toFixed(3));
      li.classList.toggle('lit', f >= 1);
    });
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  addEventListener('resize', update);
  update();
})();

/* ── About: the portrait assembles from green halftone dots, then resolves ── */
(() => {
  const fig = $('.about-photo');
  const photo = fig?.querySelector('img');
  if (!fig || !photo || !MOTION_OK) return;
  fig.classList.add('dots');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  fig.append(canvas);
  const ctx = canvas.getContext('2d');

  const run = () => {
    const W = fig.clientWidth, H = fig.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Sample the photo at the figure's size (object-fit: cover, top).
    const off = document.createElement('canvas');
    off.width = W; off.height = H;
    const g = off.getContext('2d', { willReadFrequently: true });
    const r = Math.max(W / photo.naturalWidth, H / photo.naturalHeight);
    g.drawImage(photo, (W - photo.naturalWidth * r) / 2, 0, photo.naturalWidth * r, photo.naturalHeight * r);
    const data = g.getImageData(0, 0, W, H).data;
    const step = Math.max(6, Math.round(W / 64));
    const dots = [];
    for (let py = step / 2; py < H; py += step) {
      for (let px = step / 2; px < W; px += step) {
        const i = ((py | 0) * W + (px | 0)) * 4;
        const lum = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
        const dark = Math.pow(1 - lum, 1.6); // ease the midtones so features read
        if (dark < 0.06) continue;
        dots.push({
          x: px, y: py, r: Math.min(step * 0.6, step * 0.62 * dark + 0.45),
          sx: px + (Math.random() - 0.5) * W * 0.6, sy: H + Math.random() * H * 0.5,
          d: (1 - py / H) * 500 + Math.random() * 300,
          c: dark > 0.55 ? '#16181D' : dark > 0.25 ? '#08513F' : '#2EA078',
        });
      }
    }
    const t0 = performance.now(), FLY = 1100;
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const frame = (now) => {
      const t = now - t0;
      ctx.clearRect(0, 0, W, H);
      let done = true;
      for (const p of dots) {
        const e = Math.min(1, Math.max(0, (t - p.d) / FLY));
        if (e < 1) done = false;
        if (e === 0) continue;
        const k = ease(e);
        ctx.globalAlpha = k;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.sx + (p.x - p.sx) * k, p.sy + (p.y - p.sy) * k, p.r, 0, 6.283);
        ctx.fill();
      }
      if (!done) return requestAnimationFrame(frame);
      // Hold the halftone for a beat, then let the photo resolve through it.
      setTimeout(() => fig.classList.add('resolved'), 450);
    };
    requestAnimationFrame(frame);
  };

  const ready = () => new IntersectionObserver(([e], io) => {
    if (e.isIntersecting) { io.disconnect(); setTimeout(run, 250); }
  }, { threshold: 0.3 }).observe(fig);
  photo.complete && photo.naturalWidth ? ready() : photo.addEventListener('load', ready, { once: true });
})();

/* ── Reveal on scroll ── */
(() => {
  const els = $$('[data-anim]');
  if (!('IntersectionObserver' in window)) return els.forEach((el) => el.classList.add('in-view'));
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in-view'); io.unobserve(e.target); }
  }), { threshold: 0.1, rootMargin: '0px 0px -48px 0px' });
  els.forEach((el) => io.observe(el));
})();

/* ── Footer year ── */
$$('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));

/* =====================================================================
   HERO — dot wave + words made of the wave
   A plane of dots in perspective rolls like a slow swell beneath the
   headline. The headline's changing word is not typed: dots lift off
   the wave, fly up along curved paths and assemble into the word,
   letter by letter from left to right. While it holds, the word
   shimmers and scatters away from the cursor, then the dots fall back
   into the wave just as the next word rises out of it.
   The real word stays in the HTML (transparent while the effect runs)
   for search engines, screen readers and copy/paste.
   Pauses off screen; still frame and plain text under reduced motion.
   ===================================================================== */
(() => {
  const canvas = $('#heroField');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;

  const DEEP  = [8, 81, 63];          // --green-deep
  const LIGHT = [46, 160, 120];       // lighter green
  const CREST = 'rgb(159, 224, 193)'; // --mint
  const SHADES = 24;
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const palette = Array.from({ length: SHADES }, (_, i) => `rgb(${mix(DEEP, LIGHT, i / (SHADES - 1)).join(',')})`);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W = 0, H = 0, frame = 0, running = false, visible = true;
  let cols = 0, rows = 0, ripples = [], nextRipple = 1500;
  const pointer = { x: -1e4, y: -1e4, lift: 0 };

  const grid = () => {
    cols = Math.round(Math.min(Math.max(W / 13, 44), 130));
    rows = Math.round(Math.min(Math.max(H / 20, 26), 48));
  };

  // u across (-1..1), v into the distance (0 near .. 1 far)
  const project = (u, v, h) => {
    const depth = 1 + v * 3.2;
    const horizon = H * 0.66;
    const ground = H * 0.38;
    return { x: W / 2 + (u * W * 0.95) / depth, y: horizon + (ground - h * H * 0.07) / depth };
  };

  const drawWave = (t) => {
    for (let r = rows - 1; r >= 0; r--) {
      const v = r / (rows - 1);
      for (let c = 0; c < cols; c++) {
        const u = (c / (cols - 1)) * 2 - 1;
        let h =
          Math.sin(u * 3.2 + t * 0.00055) * 0.55 +
          Math.sin(v * 7.0 - t * 0.0007) * 0.45 +
          Math.sin((u + v) * 5.0 + t * 0.0004) * 0.3;

        for (const rp of ripples) {
          const age = (t - rp.start) / 1000;
          const band = Math.hypot(u - rp.u, (v - rp.v) * 1.6) - age * 0.55;
          if (Math.abs(band) < 0.25) h += Math.cos(band * 18) * (1 - Math.abs(band) / 0.25) * 1.4 * Math.max(0, 1 - age / 3.2);
        }

        let p = project(u, v, h);
        const dx = p.x - pointer.x, dy = p.y - pointer.y, d2 = dx * dx + dy * dy;
        if (d2 < 40000) { h += Math.exp(-d2 / 9000) * 3.2 * pointer.lift; p = project(u, v, h); }

        const near = 1 - v;
        const size = 0.8 + near * 2.1 + Math.max(0, h) * 0.2;
        const edge = 1 - Math.abs(u) * 0.55;
        ctx.globalAlpha = Math.min((0.1 + near * 0.8 + Math.max(0, h) * 0.08) * edge, 0.9);
        ctx.fillStyle = h > 1.15 ? CREST : palette[Math.round(((u + 1) / 2) * (SHADES - 1))];
        ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      }
    }
    ctx.globalAlpha = 1;
  };

  /* ── Words made of the wave ── */
  const slot = $('#heroWord');
  const WORDS = slot ? slot.dataset.words.split(',') : [];
  const HOLD = 2800;
  let groups = [], wordIndex = 0, nextSwitch = Infinity, live = false, lastWidth = 0;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeIn = (t) => t * t * t;
  const fromWave = () => project(Math.random() * 1.6 - 0.8, 0.08 + Math.random() * 0.42, 0);

  // Lay the word out in the real headline, then sample its pixels.
  const sampleWord = (word) => {
    slot.textContent = word;
    const r = slot.getBoundingClientRect(), c = canvas.getBoundingClientRect();
    const cs = getComputedStyle(slot);
    const fs = parseFloat(cs.fontSize);
    const step = Math.max(2.6, fs / 17);
    const pad = Math.ceil(fs * 0.25);
    const w = Math.ceil(r.width + pad * 2), h = Math.ceil(r.height + pad * 2);
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const g = off.getContext('2d', { willReadFrequently: true });
    g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if ('letterSpacing' in g) g.letterSpacing = cs.letterSpacing;
    const m = g.measureText(word);
    // The slot is inline-block, so its box is the line height; centre the glyphs' content area in it.
    const A = m.fontBoundingBoxAscent ?? fs * 0.9, D = m.fontBoundingBoxDescent ?? fs * 0.25;
    g.fillText(word, pad, pad + (r.height - (A + D)) / 2 + A);
    const data = g.getImageData(0, 0, w, h).data;
    const ox = r.left - c.left - pad, oy = r.top - c.top - pad;
    const pts = [];
    for (let y = 0; y < h; y += step)
      for (let x = 0; x < w; x += step)
        if (data[((y | 0) * w + (x | 0)) * 4 + 3] > 140) pts.push([ox + x, oy + y]);
    return { pts, size: step * 0.82, left: r.left - c.left, width: r.width || 1 };
  };

  const retire = (t) => groups.forEach((gr) => {
    if (gr.falling) return;
    gr.falling = true;
    gr.parts.forEach((p) => {
      const d = fromWave();
      Object.assign(p, { fx: p.x, fy: p.y, dx: d.x, dy: d.y, t0: t + Math.random() * 380, dur: 650 + Math.random() * 500 });
    });
  });

  const spawn = (t, instant = false) => {
    retire(t);
    const { pts, size, left, width } = sampleWord(WORDS[wordIndex]);
    const parts = pts.map(([x, y]) => {
      const s = fromWave();
      const k = Math.min(1, Math.max(0, (x - left) / width));
      return {
        sx: s.x, sy: s.y, tx: x, ty: y, x: s.x, y: s.y, ox: 0, oy: 0, vx: 0, vy: 0, size,
        t0: instant ? t - 5000 : t + 120 + k * 520 + Math.random() * 380,
        dur: 900 + Math.random() * 600,
        curve: (Math.random() - 0.5) * 180,
        phase: Math.random() * 6.283,
        color: Math.random() < 0.1 ? CREST : palette[Math.min(SHADES - 1, Math.round(k * (SHADES - 1)))],
      };
    });
    groups.push({ parts, falling: false });
    nextSwitch = t + 1800 + HOLD;
    wordIndex = (wordIndex + 1) % WORDS.length;
  };

  const drawWords = (t) => {
    if (!live) return;
    if (t > nextSwitch) spawn(t);
    groups = groups.filter((gr) => !gr.falling || gr.parts.some((p) => t < p.t0 + p.dur));
    for (const gr of groups) {
      for (const p of gr.parts) {
        let x, y, a;
        if (gr.falling) {
          const e = Math.min(1, Math.max(0, (t - p.t0) / p.dur));
          if (e >= 1) continue;
          const k = easeIn(e);
          x = p.fx + (p.dx - p.fx) * k;
          y = p.fy + (p.dy - p.fy) * k;
          a = 1 - e * 0.8;
        } else {
          const e = Math.min(1, Math.max(0, (t - p.t0) / p.dur));
          if (e === 0) continue; // still part of the wave
          const k = easeInOut(e);
          x = p.sx + (p.tx - p.sx) * k + Math.sin(Math.PI * k) * p.curve;
          y = p.sy + (p.ty - p.sy) * k;
          if (e >= 1) {
            // Holding: spring back from the cursor, with a faint shimmer.
            const ddx = x + p.ox - pointer.x, ddy = y + p.oy - pointer.y, d2 = ddx * ddx + ddy * ddy;
            if (d2 < 6400 && pointer.lift > 0.5) {
              const d = Math.sqrt(d2) || 1, f = (1 - d / 80) * 2.4;
              p.vx += (ddx / d) * f; p.vy += (ddy / d) * f;
            }
            p.vx = (p.vx - p.ox * 0.07) * 0.82;
            p.vy = (p.vy - p.oy * 0.07) * 0.82;
            p.ox += p.vx; p.oy += p.vy;
            x += p.ox + Math.sin(t * 0.002 + p.phase) * 0.35;
            y += p.oy + Math.cos(t * 0.0023 + p.phase) * 0.35;
          }
          a = 0.3 + 0.7 * k;
          p.x = x; p.y = y;
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.fillRect(x - p.size / 2, y - p.size / 2, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  };

  const tick = (t) => {
    ripples = ripples.filter((rp) => t - rp.start < 3200);
    if (t > nextRipple && ripples.length < 2) {
      ripples.push({ u: Math.random() * 1.4 - 0.7, v: 0.1 + Math.random() * 0.5, start: t });
      nextRipple = t + 2600 + Math.random() * 2600;
    }
    pointer.lift += ((pointer.x > -1e3 ? 1 : 0) - pointer.lift) * 0.06;
    ctx.clearRect(0, 0, W, H);
    drawWave(t);
    drawWords(t);
    frame = requestAnimationFrame(tick);
  };

  const start = () => {
    if (running || reduced || !visible || document.hidden || W === 0) return;
    running = true;
    frame = requestAnimationFrame(tick);
  };
  const stop = () => { running = false; cancelAnimationFrame(frame); };

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    grid();
    // Re-lay the current word if the width changed (not on mobile toolbar height changes).
    if (live && W !== lastWidth) {
      groups = [];
      wordIndex = (wordIndex - 1 + WORDS.length) % WORDS.length;
      spawn(performance.now(), true);
    }
    lastWidth = W;
    if (W === 0) stop();
    else if (reduced) { ctx.clearRect(0, 0, W, H); drawWave(2000); }
    else start();
  };

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  // Start the word effect once the headline font is ready, so the shapes match.
  if (slot && WORDS.length && !reduced) {
    // Wait for the font, and for the headline's own fade-in to finish.
    (document.fonts?.ready || Promise.resolve()).then(() => new Promise((r) => setTimeout(r, 1000))).then(() => {
      live = true;
      slot.classList.add('is-live');
      lastWidth = W;
      spawn(performance.now());
    });
  }

  // The canvas sits behind the copy, so listen on the page. Touch works too.
  addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
  }, { passive: true });
  const clear = () => { pointer.x = pointer.y = -1e4; };
  document.documentElement.addEventListener('pointerleave', clear);
  addEventListener('pointerup', (e) => e.pointerType === 'touch' && clear());
})();

/* ── Custom dropdowns and date picker ──
   Every <select> and <input type="date"> on the site is shown as a custom control. The real field stays in the
   form (hidden), so form.field.value, change events, form reset and labels keep working. Fields added later
   (forms inside cards, dialogs) are picked up automatically. */
(() => {
  const SEL_VALUE = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  const SEL_INDEX = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
  const IN_VALUE = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const CHEVRON = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5L6 8L9.5 4.5"/></svg>';
  const TICK = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.2l2.3 2.3 4.7-5"/></svg>';
  const ARROW = (d) => `<svg viewBox="0 0 12 12" aria-hidden="true"><path d="${d === 'prev' ? 'M7.5 2.5L4 6l3.5 3.5' : 'M4.5 2.5L8 6l-3.5 3.5'}"/></svg>`;
  let open = null; // the control whose menu is open
  /* Safety net: if code changes a field's value in a way the control didn't see, catch up. */
  const live = new Set();
  setInterval(() => { if (!document.hidden) live.forEach((c) => { if (!c.el.isConnected) live.delete(c); else if (c.el.value !== c.shown) c.draw(); }); }, 500);
  document.addEventListener('mousedown', (e) => { if (open && !open.host.contains(e.target)) open.close(); });
  document.addEventListener('focusin', (e) => { if (open && !open.host.contains(e.target)) open.close(); });

  /* Fires the events code listens for, as if the user changed the real field. */
  const fire = (el) => { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  /* Keeps the custom control hidden/disabled along with the real field. */
  const mirror = (el, host, btn, draw) => {
    const sync = () => { host.hidden = el.hidden; btn.disabled = el.disabled; draw(); };
    new MutationObserver(sync).observe(el, { attributes: true, attributeFilter: ['hidden', 'disabled', 'min', 'max'] });
    el.form?.addEventListener('reset', () => setTimeout(draw));
    el.addEventListener('focus', () => btn.focus()); // e.g. clicking its <label>
    sync();
  };
  const place = (host, menu) => { // open upwards when there's no room below
    menu.classList.remove('up');
    const r = host.getBoundingClientRect(), h = menu.offsetHeight;
    if (r.bottom + h + 12 > innerHeight && r.top - h - 12 > 0) menu.classList.add('up');
  };

  /* ── Dropdown ── */
  const enhanceSelect = (sel) => {
    if (sel._ui || sel.multiple) return;
    const host = document.createElement('div');
    host.className = 'cs';
    host.innerHTML = `<button type="button" class="cs-btn" aria-haspopup="listbox" aria-expanded="false"><span class="cs-val"></span>${CHEVRON}</button><ul class="cs-menu" role="listbox" tabindex="-1" hidden></ul>`;
    sel.classList.add('cs-native');
    sel.tabIndex = -1;
    sel.setAttribute('aria-hidden', 'true');
    sel.after(host);
    const btn = $('.cs-btn', host), menu = $('.cs-menu', host);
    if (sel.id) { btn.id = sel.id + '-ui'; $$(`label[for="${CSS.escape(sel.id)}"]`).forEach((l) => l.htmlFor = btn.id); }
    let at = 0;
    const opts = () => [...sel.options].filter((o) => !o.hidden);
    const draw = () => {
      const cur = sel.options[SEL_INDEX.get.call(sel)];
      if (sel._ui) live.forEach((c) => { if (c.el === sel) c.shown = SEL_VALUE.get.call(sel); });
      $('.cs-val', host).textContent = cur ? cur.text : '';
      host.classList.toggle('empty', !cur || cur.value === '');
      if (!menu.hidden) list();
    };
    const list = () => {
      const o = opts(), v = SEL_VALUE.get.call(sel);
      menu.innerHTML = o.map((x, i) => `<li role="option" data-i="${i}" aria-selected="${x.value === v}" class="${i === at ? 'focus' : ''}${x.disabled ? ' off' : ''}"><span>${esc(x.text)}</span>${TICK}</li>`).join('');
      menu.querySelector('.focus')?.scrollIntoView({ block: 'nearest' });
    };
    const close = (refocus) => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); host.classList.remove('open'); if (open?.host === host) open = null; if (refocus) btn.focus(); };
    const show = () => {
      if (open) open.close();
      open = { host, close };
      at = Math.max(0, opts().findIndex((x) => x.value === SEL_VALUE.get.call(sel)));
      menu.hidden = false; list(); place(host, menu);
      btn.setAttribute('aria-expanded', 'true'); host.classList.add('open'); menu.focus();
    };
    const pick = (i) => {
      const o = opts()[i]; if (!o || o.disabled) return;
      close(true);
      if (o.value !== SEL_VALUE.get.call(sel)) { SEL_INDEX.set.call(sel, [...sel.options].indexOf(o)); draw(); fire(sel); }
    };
    btn.addEventListener('click', () => menu.hidden ? show() : close());
    btn.addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(); } });
    menu.addEventListener('click', (e) => { const li = e.target.closest('li'); if (li) pick(Number(li.dataset.i)); });
    menu.addEventListener('keydown', (e) => {
      const n = opts().length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; list(); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); at = e.key === 'Home' ? 0 : n - 1; list(); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(at); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') close();
      else if (e.key.length === 1) { // jump to the first option starting with that letter
        const i = opts().findIndex((x, j) => j > at && x.text.toLowerCase().startsWith(e.key.toLowerCase()));
        const k = i >= 0 ? i : opts().findIndex((x) => x.text.toLowerCase().startsWith(e.key.toLowerCase()));
        if (k >= 0) { at = k; list(); }
      }
    });
    // Code that rewrites the options (and sets the value with them) redraws via the observer; plain value
    // changes are caught on 'change' or by the safety net above.
    sel.addEventListener('change', draw);
    new MutationObserver(draw).observe(sel, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['selected', 'label'] });
    sel._ui = { open: show, close, draw };
    const ctl = { el: sel, shown: null, draw: () => { draw(); ctl.shown = sel.value; } };
    live.add(ctl);
    mirror(sel, host, btn, draw);
  };

  /* ── Date picker ── */
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parse = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? new Date(v + 'T00:00') : null;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const enhanceDate = (inp) => {
    if (inp._ui) return;
    const host = document.createElement('div');
    host.className = 'cs cd';
    host.innerHTML = `<button type="button" class="cs-btn" aria-haspopup="dialog" aria-expanded="false"><span class="cs-val"></span><svg viewBox="0 0 16 16" aria-hidden="true" class="cd-ico"><rect x="2" y="3.5" width="12" height="10.5" rx="2"/><path d="M2 7h12M5.5 2v3M10.5 2v3"/></svg></button>
      <div class="cs-menu cd-pop" role="dialog" aria-label="Choose a date" tabindex="-1" hidden>
        <div class="cd-head"><button type="button" class="cd-nav" data-m="-1" aria-label="Previous month">${ARROW('prev')}</button><strong class="cd-title"></strong><button type="button" class="cd-nav" data-m="1" aria-label="Next month">${ARROW('next')}</button></div>
        <div class="cd-week"><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span></div>
        <div class="cd-grid" role="grid"></div>
        <div class="cd-foot"><button type="button" class="adm-link cd-today">Today</button><button type="button" class="adm-link cd-clear">Clear</button></div>
      </div>`;
    inp.classList.add('cs-native');
    inp.tabIndex = -1;
    inp.setAttribute('aria-hidden', 'true');
    inp.after(host);
    const btn = $('.cs-btn', host), pop = $('.cd-pop', host), grid = $('.cd-grid', host);
    if (inp.id) { btn.id = inp.id + '-ui'; $$(`label[for="${CSS.escape(inp.id)}"]`).forEach((l) => l.htmlFor = btn.id); }
    let view = new Date(), at = null; // month shown, day with keyboard focus
    const val = () => IN_VALUE.get.call(inp);
    const limits = () => [parse(inp.min), parse(inp.max)];
    const allowed = (d) => { const [lo, hi] = limits(); return (!lo || d >= lo) && (!hi || d <= hi); };
    const draw = () => {
      const d = parse(val());
      if (inp._ui) live.forEach((c) => { if (c.el === inp) c.shown = val(); });
      $('.cs-val', host).textContent = d ? fmtDate(d) : (inp.placeholder || 'Pick a date');
      host.classList.toggle('empty', !d);
      $('.cd-clear', host).hidden = !d || inp.required;
      if (!pop.hidden) cal();
    };
    const cal = () => {
      const y = view.getFullYear(), m = view.getMonth(), today = ymd(new Date()), cur = val();
      $('.cd-title', host).textContent = `${MONTHS[m]} ${y}`;
      const first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
      const [lo, hi] = limits();
      $('[data-m="-1"]', host).disabled = !!lo && new Date(y, m, 0) < lo;
      $('[data-m="1"]', host).disabled = !!hi && new Date(y, m + 1, 1) > hi;
      let html = '<span></span>'.repeat(first);
      for (let i = 1; i <= days; i++) {
        const d = new Date(y, m, i), k = ymd(d), ok = allowed(d);
        html += `<button type="button" role="gridcell" data-d="${k}" class="${k === today ? 'today' : ''}${k === cur ? ' on' : ''}${k === at ? ' focus' : ''}" ${ok ? '' : 'disabled'} tabindex="${k === at ? 0 : -1}" aria-label="${fmtDate(d)}" aria-selected="${k === cur}">${i}</button>`;
      }
      grid.innerHTML = html;
    };
    const close = (refocus) => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); host.classList.remove('open'); if (open?.host === host) open = null; if (refocus) btn.focus(); };
    const show = () => {
      if (open) open.close();
      open = { host, close };
      const d = parse(val()) || limits()[0] && limits()[0] > new Date() && limits()[0] || new Date();
      view = new Date(d.getFullYear(), d.getMonth(), 1); at = ymd(d);
      pop.hidden = false; cal(); place(host, pop);
      btn.setAttribute('aria-expanded', 'true'); host.classList.add('open');
      (grid.querySelector('.focus') || pop).focus();
    };
    const set = (k) => { close(true); if (k !== val()) { IN_VALUE.set.call(inp, k); draw(); fire(inp); } };
    const move = (days) => {
      const d = parse(at) || new Date(); d.setDate(d.getDate() + days);
      at = ymd(d); view = new Date(d.getFullYear(), d.getMonth(), 1); cal(); grid.querySelector('.focus')?.focus();
    };
    btn.addEventListener('click', () => pop.hidden ? show() : close());
    btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); show(); } });
    $$('.cd-nav', host).forEach((b) => b.addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + Number(b.dataset.m), 1); cal(); }));
    grid.addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b && !b.disabled) set(b.dataset.d); });
    $('.cd-today', host).addEventListener('click', () => { const t = new Date(); t.setHours(0, 0, 0, 0); if (allowed(t)) set(ymd(t)); else { view = new Date(t.getFullYear(), t.getMonth(), 1); cal(); } });
    $('.cd-clear', host).addEventListener('click', () => set(''));
    pop.addEventListener('keydown', (e) => {
      const k = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (k && e.target.closest('.cd-grid')) { e.preventDefault(); move(k); }
      else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); const d = parse(at) || new Date(); d.setMonth(d.getMonth() + (e.key === 'PageUp' ? -1 : 1)); move(Math.round((d - (parse(at) || new Date())) / 864e5)); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
    });
    pop.addEventListener('focusout', (e) => { if (!host.contains(e.relatedTarget) && e.relatedTarget) close(); });
    Object.defineProperty(inp, 'value', { configurable: true, get() { return IN_VALUE.get.call(inp); }, set(v) { IN_VALUE.set.call(inp, v); draw(); } });
    inp.showPicker = show;
    inp._ui = { open: show, close, draw };
    const ctl = { el: inp, shown: null, draw: () => { draw(); ctl.shown = inp.value; } };
    live.add(ctl);
    mirror(inp, host, btn, draw);
  };

  const scan = (root) => {
    if (root.nodeType !== 1) return;
    if (root.matches('select')) enhanceSelect(root);
    else if (root.matches('input[type=date]')) enhanceDate(root);
    root.querySelectorAll?.('select, input[type=date]').forEach((el) => el.matches('select') ? enhanceSelect(el) : enhanceDate(el));
  };
  scan(document.body);
  new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(scan))).observe(document.body, { childList: true, subtree: true });
  window.enhanceFields = scan; // for fields built before they're added to the page
})();
