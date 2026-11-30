/* =====================================================================
   DEON — admin shell, shared by /admin and /invoice
   Sidebar, sign-in gate, access checks, confirm dialog, custom dropdown.
   Needs script.js first.
   ===================================================================== */

const ICON = {
  overview: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  projects: '<path d="M3 7h18M3 12h18M3 17h12"/>',
  money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  invoice: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  reminders: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  quotes: '<path d="M4 4h16v12H8l-4 4z"/>',
  payments: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  clients: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5c.8-4 3.8-6.2 7.5-6.2s6.7 2.2 7.5 6.2"/>',
  sms: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  emails: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>',
  team: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.4 3-5.2 6-5.2s5.4 1.8 6 5.2"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.8c1.6.7 2.6 2.4 3 5.2"/>',
};

/* view, label, section a team member needs (null = everyone, 'owner' = only you), href for real pages */
const ADMIN_NAV = [
  ['overview', 'Overview', null],
  ['clients', 'Clients', 'clients'],
  ['projects', 'Projects', 'projects'],
  ['money', 'Pending amounts', 'money'],
  ['invoice', 'Invoice builder', 'money', '/invoice'],
  ['reminders', 'Reminders', 'reminders'],
  ['emails', 'Emails', 'emails'],
  ['sms', 'SMS', 'sms'],
  ['quotes', 'Quotes', 'quotes'],
  ['payments', 'Payments', 'payments'],
  ['team', 'Team', 'owner'],
];

const Admin = {
  info: null,
  can(section) {
    const i = this.info;
    if (!i) return false;
    if (section === null) return true;
    if (section === 'owner') return i.owner;
    return i.owner || i.access.includes(section);
  },
  /* Changing or clearing the key also drops anything cached for the old one. */
  setKey(k) {
    k ? localStorage.setItem('deon.adminKey', k) : localStorage.removeItem('deon.adminKey');
    Object.keys(localStorage).filter((x) => x.startsWith('deon.c:')).forEach((x) => localStorage.removeItem(x));
  },

  /* Shows the last copy of a GET straight away (so pages open instantly, even while the server wakes up),
     then fetches it fresh and draws again only if it changed. draw(data, refresh) may run twice:
     refresh is true when it's the background update after the saved copy, so open forms should be kept.
     Only the first load of each path uses the saved copy; later loads (after you change something) wait for fresh data. */
  seen: new Set(),
  async live(path, draw) {
    const k = 'deon.c:' + path, old = localStorage.getItem(k), first = !this.seen.has(path);
    this.seen.add(path);
    const drewSaved = !!(old && first);
    if (drewSaved) { try { draw(JSON.parse(old), false); } catch {} }
    const data = await api(path, { admin: true });
    const fresh = JSON.stringify(data);
    try { localStorage.setItem(k, fresh); } catch {}
    if (!first || fresh !== old) draw(data, drewSaved);
    return data;
  },

  /* Draws the sidebar into #admSide. On /admin, items switch views; elsewhere they link back. */
  sidebar(active) {
    const onAdmin = location.pathname.replace(/\/$/, '') === '/admin';
    const items = ADMIN_NAV.filter(([, , need]) => this.can(need)).map(([v, label, , href]) => {
      const url = href || (onAdmin ? '#' + v : '/admin#' + v);
      return `<a href="${url}" data-view="${v}"${v === active ? ' class="on" aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[v]}</svg><span>${label}</span><span class="adm-count" data-count="${v}"></span></a>`;
    }).join('');
    const i = this.info;
    $('#admSide').innerHTML = `
      <div class="adm-brand"><a href="/admin" class="nav-logo">deon<span>.</span></a><span>Admin</span></div>
      <nav class="adm-nav" aria-label="Admin">${items}</nav>
      <div class="adm-side-foot">
        <div class="adm-me"><span class="adm-avatar">${esc(i.name.slice(0, 1).toUpperCase())}</span><div><strong>${esc(i.name)}</strong><span>${i.owner ? 'Owner' : 'Team member'}</span></div></div>
        <div class="adm-side-links">
          <span class="adm-pill${i.email ? '' : ' off'}">${i.email ? 'Email on' : 'Email off'}</span>
          ${i.owner ? '<button type="button" class="adm-link" id="testMail">Send test emails</button>' : ''}
          <a class="adm-link" href="/" target="_blank">View site</a>
          <button type="button" class="adm-link" id="lockBtn">Lock</button>
        </div>
      </div>`;
    $('#lockBtn').addEventListener('click', () => { this.setKey(''); location.href = '/admin'; });
    $('#testMail')?.addEventListener('click', async (e) => {
      e.target.disabled = true;
      try { const r = await api('/api/admin/email-test', { method: 'POST', admin: true }); toast(`Sent ${r.sent} sample emails to ${r.to}`); }
      catch (err) { toast(err.message); }
      finally { e.target.disabled = false; }
    });
  },
  mark(active) {
    $$('#admSide .adm-nav a').forEach((a) => {
      const on = a.dataset.view === active;
      a.classList.toggle('on', on);
      on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    });
  },
  count(view, n) { const c = $(`[data-count="${view}"]`); if (c) c.textContent = n || ''; },

  /* Checks the stored key. Resolves with the check info, or shows the gate and resolves null.
     If this browser signed in before, it opens at once with what it knew and checks the key in the background. */
  async start() {
    wakeApi();
    const gate = $('#gate'), app = $('#app');
    const lock = (e) => {
      gate.hidden = false; app.hidden = true;
      if (localStorage.getItem('deon.adminKey')) { $('#gateMsg').textContent = e.status === 401 ? 'That key doesn\'t work.' : e.message; $('#gateMsg').hidden = false; }
      return null;
    };
    const tryOpen = async () => {
      try { this.info = await api('/api/admin/check', { admin: true }); }
      catch (e) { return lock(e); }
      try { localStorage.setItem('deon.c:check', JSON.stringify(this.info)); } catch {}
      gate.hidden = true; app.hidden = false;
      return this.info;
    };
    let known = null;
    try { known = localStorage.getItem('deon.adminKey') && JSON.parse(localStorage.getItem('deon.c:check')); } catch {}
    if (known) {
      this.info = known;
      gate.hidden = true; app.hidden = false;
      api('/api/admin/check', { admin: true }).then((info) => {
        this.info = info;
        try { localStorage.setItem('deon.c:check', JSON.stringify(info)); } catch {}
        // Access changed since last time: start over so the sidebar and pages match.
        if (JSON.stringify(info.access) !== JSON.stringify(known.access) || info.owner !== known.owner) location.reload();
      }).catch((e) => {
        if (e.status === 401) { this.setKey(''); location.reload(); } // key revoked: back to the sign-in
      });
      return known;
    }
    return new Promise((resolve) => {
      $('#gateForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        this.setKey($('#a-key').value.trim());
        const btn = e.target.querySelector('button'); btn.disabled = true;
        const ok = await tryOpen(); btn.disabled = false;
        if (ok) resolve(ok);
      });
      if (localStorage.getItem('deon.adminKey')) tryOpen().then((ok) => ok && resolve(ok));
      else gate.hidden = false;
    });
  },
};

/* Redraws a list of cards without losing forms open in them (and what's typed there).
   Cards are matched by data-number or data-code. Used when fresh data arrives in the background. */
const keepSlots = (list, draw) => {
  const id = (card) => card?.dataset.number || card?.dataset.code;
  const open = $$('.adm-slot', list).filter((s) => s.dataset.open)
    .map((s) => ({ id: id(s.closest('[data-number],[data-code]')), key: s.dataset.open, nodes: [...s.childNodes] }));
  const focused = document.activeElement;
  draw();
  for (const o of open) {
    const card = $$('[data-number],[data-code]', list).find((c) => id(c) === o.id);
    const slot = card && $('.adm-slot', card);
    if (slot) { slot.dataset.open = o.key; slot.append(...o.nodes); }
  }
  if (focused && focused !== document.body && list.contains(focused)) focused.focus({ preventScroll: true });
};

/* An editable "To" list of emails: chips you can remove, type any address, or pick from contacts
   ([{ email, name, company? }], or a function returning a promise of them) as you type.
   Returns { emails() , typedOk() }. onChange runs whenever the list changes. */
const emailPicker = (host, { initial = [], contacts = [], onChange = () => {} }) => {
  const RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  host.classList.add('rcpt-wrap');
  host.innerHTML = '<div class="rcpt"><div class="rcpt-chips"></div><input class="rcpt-in" autocomplete="off" placeholder="Type a name or email" role="combobox" aria-expanded="false" aria-label="Send to" /></div><ul class="dd-menu rcpt-suggest" role="listbox" hidden></ul>';
  const box = $('.rcpt', host), chips = $('.rcpt-chips', host), input = $('.rcpt-in', host), menu = $('.rcpt-suggest', host);
  const list = new Map(); // lower-case email -> { email, name }
  let book = [], hits = [], focus = 0;
  Promise.resolve(typeof contacts === 'function' ? contacts() : contacts).then((b) => { book = b || []; for (const r of list.values()) if (!r.name) r.name = known(r.email)?.name || ''; draw(); }).catch(() => {});
  const known = (email) => book.find((c) => c.email.toLowerCase() === email.toLowerCase());
  const add = (email, name = '') => { email = email.trim(); if (!RE.test(email)) return false; const c = known(email); list.set(email.toLowerCase(), { email: c?.email || email, name: name || c?.name || '' }); return true; };
  const draw = () => {
    chips.innerHTML = [...list.values()].map((r) => `<span class="rcpt-chip" title="${esc(r.email)}">${esc(r.name ? `${r.name} · ${r.email}` : r.email)}<button type="button" data-rm="${esc(r.email.toLowerCase())}" aria-label="Remove ${esc(r.email)}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg></button></span>`).join('');
    host.closest('.field')?.classList.remove('invalid');
  };
  const changed = () => { draw(); onChange(); };
  const suggest = () => {
    const q = input.value.trim().toLowerCase();
    hits = q ? book.filter((c) => !list.has(c.email.toLowerCase()) && [c.name, c.email, c.company, c.team_of].some((f) => String(f || '').toLowerCase().includes(q))).slice(0, 7) : [];
    if (RE.test(input.value.trim()) && !known(input.value.trim()) && !list.has(input.value.trim().toLowerCase())) hits.push({ email: input.value.trim(), name: '', raw: true });
    focus = Math.min(focus, Math.max(0, hits.length - 1));
    menu.hidden = !hits.length;
    input.setAttribute('aria-expanded', String(!menu.hidden));
    menu.innerHTML = hits.map((c, i) => `<li role="option" data-i="${i}" class="${i === focus ? 'focus' : ''}"><span>${c.raw ? `Add <strong>${esc(c.email)}</strong>` : `${esc(c.name)} <em class="muted">${esc(c.email)}</em>`}</span>${c.team_of ? `<em>${esc(c.team_of)}'s team</em>` : c.company ? `<em>${esc(c.company)}</em>` : ''}</li>`).join('');
  };
  const pick = (i) => { const c = hits[i]; if (!c) return; add(c.email, c.name); input.value = ''; focus = 0; suggest(); changed(); input.focus(); };
  const commit = () => {
    const parts = input.value.split(/[\s,;]+/).filter(Boolean);
    if (!parts.length) return true;
    const bad = parts.filter((x) => !add(x));
    input.value = bad.join(', ');
    changed(); suggest();
    if (bad.length) { toast(`That doesn't look like an email: ${bad[0]}`); return false; }
    return true;
  };
  input.addEventListener('input', () => { if (/[,;\s]$/.test(input.value) && input.value.trim()) { commit(); return; } focus = 0; suggest(); });
  input.addEventListener('keydown', (e) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) { e.preventDefault(); focus = (focus + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; suggest(); }
    else if (e.key === 'Enter') { e.preventDefault(); hits.length ? pick(focus) : commit(); }
    else if (e.key === 'Escape') { menu.hidden = true; }
    else if (e.key === 'Backspace' && !input.value && list.size) { list.delete([...list.keys()].pop()); changed(); }
  });
  input.addEventListener('blur', () => setTimeout(() => { menu.hidden = true; if (RE.test(input.value.trim())) commit(); }, 150));
  menu.addEventListener('mousedown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); pick(Number(li.dataset.i)); } });
  box.addEventListener('click', (e) => { const rm = e.target.closest('[data-rm]'); if (rm) { list.delete(rm.dataset.rm); changed(); } input.focus(); });
  initial.forEach((x) => typeof x === 'string' ? add(x) : add(x.email, x.name));
  draw();
  return { emails: () => [...list.values()].map((r) => r.email), typedOk: commit };
};

/* Today as YYYY-MM-DD in local time (for date inputs). */
const localToday = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

/* Adds "Pick a date…" to a "Due in N days" select, with a date input that shows when it's chosen.
   body() gives the API fields: { due_days } or { due_date }. */
const customDue = (select) => {
  select.insertAdjacentHTML('beforeend', '<option value="custom">Pick a date…</option>');
  const input = document.createElement('input');
  Object.assign(input, { type: 'date', hidden: true, className: 'due-date', min: localToday() });
  input.setAttribute('aria-label', 'Due date');
  // After the select's custom control, if it has one (see script.js), so the date shows under it.
  (select.nextElementSibling?.classList.contains('cs') ? select.nextElementSibling : select).after(input);
  const sync = () => {
    input.hidden = select.value !== 'custom';
    if (!input.hidden) setTimeout(() => { try { input.showPicker(); } catch { input.focus(); } }); // after the picker shows
  };
  select.addEventListener('change', sync);
  select.form?.addEventListener('reset', () => setTimeout(() => { input.value = ''; input.hidden = true; }));
  input.addEventListener('input', () => select.closest('.field')?.classList.remove('invalid'));
  return {
    input,
    get custom() { return select.value === 'custom'; },
    ok() { const bad = this.custom && !input.value; select.closest('.field')?.classList.toggle('invalid', bad); return !bad; },
    days() { return this.custom ? !input.value ? 0 : Math.round((new Date(input.value + 'T00:00') - new Date(new Date().toDateString())) / 864e5) : Number(select.value); },
    body() { return this.custom ? { due_date: input.value } : { due_days: Number(select.value) }; },
  };
};

/* In-page dialog with one text field. Resolves the typed value, '' when cleared (if allowClear), or null when cancelled.
   check(value) may return an error message to show instead of closing. */
const promptUI = ({ title, label = '', value = '', placeholder = '', hint = '', ok = 'Save', allowClear = false, clearText = 'Remove', inputmode = 'text', check }) => new Promise((resolve) => {
  const wrap = document.createElement('div');
  wrap.className = 'adm-modal';
  wrap.innerHTML = `
    <form class="adm-modal-card form" role="dialog" aria-modal="true" aria-labelledby="pTitle" novalidate>
      <h2 id="pTitle">${esc(title)}</h2>
      <div class="field"><label for="pIn">${esc(label)}</label><input id="pIn" value="${esc(value)}" placeholder="${esc(placeholder)}" inputmode="${inputmode}" autocomplete="off" />
        <p class="field-hint" data-hint>${esc(hint)}</p></div>
      <div class="adm-modal-actions">
        ${allowClear ? `<button type="button" class="adm-link danger" data-clear style="margin-right:auto">${esc(clearText)}</button>` : ''}
        <button type="button" class="btn btn-sm btn-outline" data-no>Cancel</button>
        <button type="submit" class="btn btn-sm btn-ink">${esc(ok)}</button>
      </div>
    </form>`;
  const input = $('#pIn', wrap), form = $('form', wrap), hintEl = $('[data-hint]', wrap), last = document.activeElement;
  const close = (v) => { wrap.classList.remove('show'); removeEventListener('keydown', key); setTimeout(() => wrap.remove(), 180); last?.focus?.(); resolve(v); };
  const key = (e) => { if (e.key === 'Escape') close(null); };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = check?.(input.value.trim());
    if (err) { input.closest('.field').classList.add('invalid'); hintEl.innerHTML = `<span class="adm-red">${esc(err)}</span>`; input.focus(); return; }
    close(input.value.trim());
  });
  input.addEventListener('input', () => { input.closest('.field').classList.remove('invalid'); hintEl.textContent = hint; });
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-no]')) close(null); if (e.target.closest('[data-clear]')) close(''); });
  addEventListener('keydown', key);
  document.body.append(wrap);
  requestAnimationFrame(() => wrap.classList.add('show'));
  input.focus(); input.select();
});

/* 2547XXXXXXXX -> 0712 345 678 */
const showPhone = (p) => /^254\d{9}$/.test(p || '') ? '0' + p.slice(3).replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3') : (p || '');
const kePhone = (v) => { const m = String(v || '').replace(/\D/g, '').match(/^(?:254|0)?([17]\d{8})$/); return m ? '254' + m[1] : null; };

/* In-page confirm dialog. Resolves true when confirmed. */
const confirmUI = ({ title, text = '', ok = 'Confirm', danger = false }) => new Promise((resolve) => {
  const wrap = document.createElement('div');
  wrap.className = 'adm-modal';
  wrap.innerHTML = `
    <div class="adm-modal-card" role="alertdialog" aria-modal="true" aria-labelledby="mTitle" aria-describedby="mText">
      <h2 id="mTitle">${esc(title)}</h2>
      ${text ? `<p id="mText">${text}</p>` : ''}
      <div class="adm-modal-actions">
        <button type="button" class="btn btn-sm btn-outline" data-no>Cancel</button>
        <button type="button" class="btn btn-sm ${danger ? 'btn-danger' : 'btn-ink'}" data-yes>${esc(ok)}</button>
      </div>
    </div>`;
  const last = document.activeElement;
  const close = (v) => {
    wrap.classList.remove('show');
    removeEventListener('keydown', key);
    setTimeout(() => wrap.remove(), 180);
    last?.focus?.();
    resolve(v);
  };
  const key = (e) => {
    if (e.key === 'Escape') close(false);
    if (e.key === 'Tab') { // keep focus inside
      const b = $$('button', wrap), first = b[0], end = b[b.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); end.focus(); }
      else if (!e.shiftKey && document.activeElement === end) { e.preventDefault(); first.focus(); }
    }
  };
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-no]')) close(false); if (e.target.closest('[data-yes]')) close(true); });
  addEventListener('keydown', key);
  document.body.append(wrap);
  requestAnimationFrame(() => wrap.classList.add('show'));
  $(danger ? '[data-no]' : '[data-yes]', wrap).focus();
});

/* One outside-click handler for every dropdown: closes whichever is open. */
let openDropdown = null;
document.addEventListener('click', (e) => { if (openDropdown && !openDropdown.host.contains(e.target)) openDropdown.shut(); });

/* Custom dropdown. options: [{ value, label, count? }]. Returns { set(value), update(options) }. */
const dropdown = (host, { label, options, value, onChange }) => {
  host.classList.add('dd');
  host.innerHTML = `<button type="button" class="dd-btn" aria-haspopup="listbox" aria-expanded="false"><span class="dd-label">${esc(label)}</span><span class="dd-value"></span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5L6 7.5L9 4.5"/></svg></button><ul class="dd-menu" role="listbox" tabindex="-1" hidden></ul>`;
  const btn = $('.dd-btn', host), menu = $('.dd-menu', host);
  let opts = options, cur = value, focus = 0;
  const draw = () => {
    const o = opts.find((x) => x.value === cur) || opts[0];
    $('.dd-value', host).textContent = o.label;
    menu.innerHTML = opts.map((x, i) => `<li role="option" data-v="${esc(x.value)}" aria-selected="${x.value === cur}" class="${i === focus ? 'focus' : ''}"><span>${esc(x.label)}</span>${x.count != null ? `<em>${x.count}</em>` : ''}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.2l2.3 2.3 4.7-5"/></svg></li>`).join('');
  };
  const isOpen = () => !menu.hidden;
  const open = () => { if (openDropdown) openDropdown.shut(); openDropdown = { host, shut }; focus = Math.max(0, opts.findIndex((x) => x.value === cur)); draw(); menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); host.classList.add('open'); menu.focus(); };
  const shut = (refocus) => { if (openDropdown?.host === host) openDropdown = null; menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); host.classList.remove('open'); if (refocus) btn.focus(); };
  const pick = (v) => { shut(true); if (v !== cur) { cur = v; draw(); onChange(v); } };
  btn.addEventListener('click', () => isOpen() ? shut() : open());
  menu.addEventListener('click', (e) => { const li = e.target.closest('li'); if (li) pick(li.dataset.v); });
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); focus = (focus + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length; draw(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(opts[focus].value); }
    else if (e.key === 'Escape' || e.key === 'Tab') shut(e.key === 'Escape');
  });
  draw();
  return {
    set(v) { cur = v; draw(); },
    update(o) { opts = o; draw(); },
    get value() { return cur; },
  };
};
