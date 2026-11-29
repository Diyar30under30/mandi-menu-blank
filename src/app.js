// Mandi Center — «Бланк заказа». Бланк хранится только в localStorage этого телефона и никуда не отправляется.
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const ITEMS = JSON.parse($('#menu-data').textContent).items;
  const LS_KEY = 'mandi-blank-cart';
  const TABLE_KEY = 'mandi-blank-table';
  const NB = ' ';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const beh = () => (reduce.matches ? 'auto' : 'smooth');

  const money = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  const fmt = (n) => money(n) + NB + '₸';
  const pad2 = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plural = (n, one, few, many) => {
    const a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return one;
    if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return few;
    return many;
  };
  const pos = (n) => `${n}${NB}${plural(n, 'позиция', 'позиции', 'позиций')}`;
  const baseKey = (id) => id.split('|')[0];
  const lineLabel = (id) => {
    const [k, ck] = id.split('|');
    return [ITEMS[k].l, ck].filter(Boolean).join(' · ');
  };

  // ---------- состояние бланка ----------
  function validLine(id) {
    const parts = id.split('|');
    if (parts.length > 2) return false;
    const it = ITEMS[parts[0]];
    if (!it || it.p == null) return false;
    if (it.ck) return parts.length === 2 && it.ck.includes(parts[1]);
    return parts.length === 1;
  }
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
      const lines = raw && Array.isArray(raw.lines) ? raw.lines : [];
      const out = [];
      const seen = new Set();
      for (const l of lines) {
        if (!Array.isArray(l) || typeof l[0] !== 'string' || seen.has(l[0]) || !validLine(l[0])) continue;
        const q = Math.min(99, Math.floor(Number(l[1])));
        if (q > 0) { out.push([l[0], q]); seen.add(l[0]); }
      }
      return out;
    } catch (e) {
      return [];
    }
  }
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ v: 1, lines: cart })); } catch (e) { /* приватный режим */ }
  }
  let cart = load();
  const qty = (id) => { const l = cart.find((x) => x[0] === id); return l ? l[1] : 0; };
  function totals() {
    let units = 0, sum = 0;
    for (const [id, q] of cart) { units += q; sum += q * ITEMS[baseKey(id)].p; }
    return { units, sum };
  }
  function setQty(id, q) {
    q = Math.max(0, Math.min(99, q));
    const i = cart.findIndex((x) => x[0] === id);
    if (q === 0) { if (i > -1) cart.splice(i, 1); }
    else if (i > -1) cart[i][1] = q;
    else cart.push([id, q]);
    save();
    render();
  }

  // ---------- элементы ----------
  const page = $('#page');
  const addEls = $$('[data-add][data-key]');
  const ledgers = $$('[data-ledger]');
  const stub = $('#stub'), stubBtn = $('#stubBtn'), stubN = $('#stubN'), stubS = $('#stubS'), stubLast = $('#stubLast');
  const sheet = $('#sheet'), sheetList = $('#sheetList'), sheetEmpty = $('#sheetEmpty'), sheetTot = $('#sheetTot'),
    sheetTotRow = $('#sheetTotRow'), sheetNo = $('#sheetNo'), toWaiter = $('#toWaiter'), clearBtn = $('#clearBtn');
  const waiter = $('#waiter'), rcList = $('#rcList'), rcTot = $('#rcTot'), rcCnt = $('#rcCnt'), rcNo = $('#rcNo'),
    rcMeta = $('#rcMeta'), wBig = $('#wBig'), tableNo = $('#tableNo');
  const toc = $('#toc');
  const live = $('#live');
  const STUB_IDLE = stubLast.textContent;

  let liveT;
  function announce(text) {
    clearTimeout(liveT);
    live.textContent = '';
    liveT = setTimeout(() => { live.textContent = text; }, 40);
  }

  // ---------- отрисовка ----------
  function ledgerLine(id, q) {
    const it = ITEMS[baseKey(id)];
    const lab = lineLabel(id);
    const name = esc(it.t + (lab ? ', ' + lab : ''));
    const a = esc(id);
    return `<div class="lg"><span class="lg-l"><span class="lg-ok" aria-hidden="true">✓</span>${esc(lab || 'в бланке')} <b>×${q}</b></span>`
      + `<span class="lg-s">${fmt(it.p * q)}</span>`
      + `<button class="lg-b" type="button" data-dec="${a}" aria-label="Убрать одну: ${name}">−</button>`
      + `<button class="lg-b" type="button" data-inc="${a}" aria-label="Добавить ещё: ${name}">+</button></div>`;
  }

  function sheetLine(id, q) {
    const it = ITEMS[baseKey(id)];
    const lab = lineLabel(id);
    const name = esc(it.t + (lab ? ', ' + lab : ''));
    const a = esc(id);
    return `<li class="sl"><span class="sl-n" aria-hidden="true">${it.n}</span>`
      + `<p class="sl-t">${esc(it.t)}</p>`
      + `<span class="sl-s">${fmt(it.p * q)}</span>`
      + `<p class="sl-l">${lab ? esc(lab) + '<br>' : ''}${fmt(it.p)}${q > 1 ? ' × ' + q : ''}</p>`
      + `<div class="step" role="group" aria-label="Количество: ${name}">`
      + `<button class="step-b" type="button" data-dec="${a}" aria-label="Меньше: ${name}">−</button>`
      + `<span class="step-q">${q}</span>`
      + `<button class="step-b" type="button" data-inc="${a}" aria-label="Больше: ${name}">+</button></div></li>`;
  }

  function rememberFocus() {
    const a = document.activeElement;
    if (!a || !a.getAttribute) return null;
    for (const attr of ['data-inc', 'data-dec']) {
      if (a.hasAttribute(attr)) {
        const scope = a.closest('[data-ledger]') || a.closest('#sheet');
        return { attr, v: a.getAttribute(attr), scope };
      }
    }
    return null;
  }
  function restoreFocus(f) {
    if (!f || (document.activeElement && document.activeElement.isConnected && document.activeElement !== document.body)) return;
    const root = f.scope && f.scope.isConnected ? f.scope : document;
    const same = $$(`[${f.attr}]`, root).find((b) => b.getAttribute(f.attr) === f.v);
    if (same) { same.focus({ preventScroll: true }); return; }
    if (f.scope && f.scope.id === 'sheet') {
      const first = $('.step-b', sheetList) || $('.x', sheet);
      if (first) first.focus({ preventScroll: true });
    } else if (f.scope) {
      const art = f.scope.closest('.it');
      const btn = art && $('[data-add]', art);
      if (btn) btn.focus({ preventScroll: true });
    }
  }

  function render() {
    const f = rememberFocus();
    const byKey = {};
    const byCard = {};
    for (const [id, q] of cart) {
      const k = baseKey(id);
      byKey[k] = (byKey[k] || 0) + q;
      const c = ITEMS[k].c;
      (byCard[c] = byCard[c] || []).push([id, q]);
    }
    for (const el of addEls) {
      const q = byKey[el.dataset.key] || 0;
      if (el.dataset.q === String(q)) continue;
      el.dataset.q = String(q);
      const s = el.querySelector('.q');
      if (s) s.textContent = q ? (el.classList.contains('box') ? String(q) : '×' + q) : '';
    }
    for (const el of ledgers) {
      const lines = byCard[el.dataset.ledger];
      const art = el.closest('.it');
      const ups = art && art.querySelector('.ups');
      if (!lines) {
        if (!el.hidden) {
          el.hidden = true;
          el.textContent = '';
          el.dataset.sig = '';
          art.classList.remove('is-on');
          if (ups) ups.hidden = true;
        }
        continue;
      }
      const sig = JSON.stringify(lines);
      if (el.dataset.sig !== sig) { el.innerHTML = lines.map(([id, q]) => ledgerLine(id, q)).join(''); el.dataset.sig = sig; }
      el.hidden = false;
      art.classList.add('is-on');
      if (ups) ups.hidden = false;
    }
    const { units, sum } = totals();
    const on = units > 0;
    stub.classList.toggle('on', on);
    stub.setAttribute('aria-hidden', on ? 'false' : 'true');
    stubBtn.tabIndex = on ? 0 : -1;
    document.body.classList.toggle('has-cart', on);
    stubN.textContent = String(units);
    stubS.textContent = fmt(sum);
    stubBtn.setAttribute('aria-label', `Открыть бланк заказа: ${pos(units)}, итого ${fmt(sum)}`);
    if (!sheet.hidden) renderSheet();
    if (!waiter.hidden) renderWaiter();
    restoreFocus(f);
  }

  function renderSheet() {
    const { units, sum } = totals();
    sheetList.innerHTML = cart.map(([id, q]) => sheetLine(id, q)).join('');
    sheetEmpty.hidden = units > 0;
    sheetTotRow.hidden = units === 0;
    sheetTot.textContent = fmt(sum);
    sheetNo.textContent = units ? `· ${pos(units)}` : '';
    toWaiter.disabled = units === 0;
    clearBtn.disabled = units === 0;
  }

  function renderWaiter() {
    const { units, sum } = totals();
    if (!units) { closeOv(waiter); return; }
    rcList.innerHTML = cart.map(([id, q]) => {
      const it = ITEMS[baseKey(id)];
      const lab = lineLabel(id);
      return `<li class="rl"><p class="rl-t"><span class="rl-q">${q}${NB}×</span><span>${esc(it.t)}</span></p>`
        + `<p class="rl-d"><span>${esc(lab)}</span><span class="rl-s">${fmt(it.p * q)}</span></p></li>`;
    }).join('');
    rcTot.textContent = fmt(sum);
    rcCnt.textContent = pos(units);
  }

  // ---------- добавление ----------
  const cookSel = {};
  const pending = {};
  let lastT;

  function flashStub(text) {
    stubLast.textContent = text;
    stub.classList.remove('bump');
    void stub.offsetWidth;
    stub.classList.add('bump');
    clearTimeout(lastT);
    lastT = setTimeout(() => { stubLast.textContent = STUB_IDLE; }, 2400);
  }

  function addLine(id) {
    setQty(id, qty(id) + 1);
    const it = ITEMS[baseKey(id)];
    const lab = lineLabel(id);
    const txt = it.t + (lab ? ', ' + lab : '');
    flashStub('+ ' + txt);
    const { units, sum } = totals();
    announce(`В бланке: ${txt}, ${qty(id)} шт. Всего ${pos(units)} на ${fmt(sum)}.`);
  }

  function swapPhoto(card, src, label) {
    for (const img of $$(`img[data-ph-for="${card}"]`)) if (img.getAttribute('src') !== src) img.src = src;
    for (const c of $$(`[data-phcap-for="${card}"]`)) c.textContent = label;
  }

  function needCook(card, key) {
    const g = $(`[data-cook-group="${card}"]`);
    if (!g) return;
    const msg = $('.cook-need', g);
    g.classList.remove('need');
    void g.offsetWidth;
    g.classList.add('need');
    msg.textContent = `Отметьте способ приготовления — «${ITEMS[key].l}» сразу ляжет в бланк.`;
    const r = g.getBoundingClientRect();
    if (r.bottom > window.innerHeight - 90) window.scrollBy({ top: r.bottom - window.innerHeight + 110, behavior: beh() });
  }

  function onAdd(btn) {
    if (btn.disabled) return;
    const k = btn.dataset.key;
    const it = ITEMS[k];
    if (!it || it.p == null) return;
    if (btn.dataset.ph) swapPhoto(it.c, btn.dataset.ph, it.l);
    if (it.ck) {
      const ck = cookSel[it.c];
      if (!ck) { pending[it.c] = k; needCook(it.c, k); return; }
      addLine(k + '|' + ck);
      return;
    }
    addLine(k);
  }

  function onCook(btn) {
    const card = btn.dataset.card;
    const v = btn.dataset.cook;
    cookSel[card] = v;
    for (const b of $$(`[data-cook][data-card="${card}"]`)) b.setAttribute('aria-pressed', String(b === btn));
    const g = btn.closest('[data-cook-group]');
    g.classList.remove('need');
    $('.cook-need', g).textContent = '';
    if (pending[card]) {
      const k = pending[card];
      delete pending[card];
      addLine(k + '|' + v);
    }
  }

  // ---------- оверлеи ----------
  const stack = [];
  function openOv(ov) {
    if (!ov.hidden) return;
    stack.push({ ov, from: document.activeElement });
    for (const s of stack) if (s.ov !== ov) s.ov.inert = true;
    ov.hidden = false;
    ov.inert = false;
    page.inert = true;
    document.documentElement.classList.add('lock');
    requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.add('open')));
    const f = $('[data-autofocus]', ov) || $('.x', ov) || $('button', ov);
    if (f) f.focus({ preventScroll: true });
  }
  function closeOv(ov, noRestore) {
    if (!ov || ov.hidden) return;
    const i = stack.findIndex((s) => s.ov === ov);
    const entry = i > -1 ? stack.splice(i, 1)[0] : null;
    ov.classList.remove('open');
    const hide = () => { if (!ov.classList.contains('open')) ov.hidden = true; };
    if (reduce.matches || noRestore) hide(); else setTimeout(hide, 280);
    const top = stack[stack.length - 1];
    if (top) top.ov.inert = false;
    else { page.inert = false; document.documentElement.classList.remove('lock'); }
    if (!noRestore && entry && entry.from && entry.from.isConnected) entry.from.focus({ preventScroll: true });
  }

  function openSheet() { renderSheet(); disarm(); openOv(sheet); }

  function openWaiter() {
    if (!cart.length) return;
    const d = new Date();
    const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    rcNo.textContent = '№' + NB + hm;
    rcMeta.textContent = `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()} · ул. Максута Нарикбаева, 5`;
    try { tableNo.value = sessionStorage.getItem(TABLE_KEY) || ''; } catch (e) { /* ничего */ }
    renderWaiter();
    openOv(waiter);
  }

  let armT;
  function disarm() {
    clearTimeout(armT);
    clearBtn.classList.remove('armed');
    clearBtn.textContent = 'Очистить';
  }
  clearBtn.addEventListener('click', () => {
    if (clearBtn.classList.contains('armed')) {
      cart = [];
      save();
      disarm();
      render();
      announce('Бланк очищен');
      $('.x', sheet).focus({ preventScroll: true });
      return;
    }
    clearBtn.classList.add('armed');
    clearBtn.textContent = 'Точно? Нажмите ещё раз';
    clearTimeout(armT);
    armT = setTimeout(disarm, 4000);
  });

  stubBtn.addEventListener('click', openSheet);
  toWaiter.addEventListener('click', openWaiter);
  $('#wBack').addEventListener('click', () => closeOv(waiter));
  wBig.addEventListener('click', () => {
    const big = !waiter.classList.contains('big');
    waiter.classList.toggle('big', big);
    wBig.setAttribute('aria-pressed', String(big));
  });
  tableNo.addEventListener('input', () => {
    tableNo.value = tableNo.value.replace(/[^\d]/g, '').slice(0, 4);
    try { sessionStorage.setItem(TABLE_KEY, tableNo.value); } catch (e) { /* ничего */ }
  });
  $('#tocBtn').addEventListener('click', () => openOv(toc));

  // ---------- переходы ----------
  function goTo(id, block) {
    const el = document.getElementById(id);
    if (!el) return;
    if (el.closest('[hidden]') && document.body.classList.contains('searching')) clearSearch();
    el.scrollIntoView({ behavior: beh(), block });
    if (el.classList.contains('it')) {
      el.classList.remove('flash');
      void el.offsetWidth;
      el.classList.add('flash');
    }
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  }

  document.addEventListener('click', (e) => {
    if (e.target.classList && e.target.classList.contains('ov-bg')) { closeOv(e.target.closest('.ov')); return; }
    const t = e.target.closest('button, a');
    if (!t) return;
    if (t.hasAttribute('data-add')) { onAdd(t); return; }
    if (t.hasAttribute('data-inc')) { setQty(t.dataset.inc, qty(t.dataset.inc) + 1); return; }
    if (t.hasAttribute('data-dec')) {
      const id = t.dataset.dec;
      setQty(id, qty(id) - 1);
      if (!qty(id)) announce('Убрано из бланка: ' + ITEMS[baseKey(id)].t);
      return;
    }
    if (t.hasAttribute('data-cook')) { onCook(t); return; }
    if (t.hasAttribute('data-goto')) { goTo(t.dataset.goto, 'center'); return; }
    if (t.hasAttribute('data-jump')) {
      e.preventDefault();
      closeOv(t.closest('.ov'), true);
      goTo(t.dataset.jump, t.dataset.jump.startsWith('i-') ? 'center' : 'start');
      return;
    }
    if (t.hasAttribute('data-close')) closeOv(t.closest('.ov'));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !stack.length) return;
    closeOv(stack[stack.length - 1].ov);
  });

  // ---------- поиск ----------
  const q = $('#q'), qx = $('#qx'), qr = $('#qr'), nothing = $('#nothing');
  const rowsAll = $$('main .it');
  const cats = $$('main .cat');
  const secs = $$('main .sec');
  const normS = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/[«»"'().,:;!?–—\-/]/g, ' ').replace(/\s+/g, ' ').trim();
  let st;
  function runSearch() {
    const v = normS(q.value);
    const on = v.length > 0;
    const words = v.split(' ');
    document.body.classList.toggle('searching', on);
    let n = 0;
    for (const r of rowsAll) {
      const m = !on || words.every((w) => r.dataset.s.includes(w));
      r.hidden = !m;
      if (on && m) n++;
    }
    for (const c of cats) c.hidden = on && !c.querySelector('.it:not([hidden])');
    for (const s of secs) s.hidden = on && !s.querySelector('.cat:not([hidden])');
    nothing.hidden = !on || n > 0;
    qr.textContent = on ? (n ? `Найдено: ${pos(n)}` : 'Ничего не нашлось') : '';
    updateSpy();
  }
  function clearSearch() { q.value = ''; qx.hidden = true; runSearch(); }
  q.addEventListener('input', () => { qx.hidden = !q.value; clearTimeout(st); st = setTimeout(runSearch, 90); });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); q.blur(); } });
  qx.addEventListener('click', () => { clearSearch(); q.focus(); });
  $('#toSearch').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: beh() });
    q.focus({ preventScroll: true });
  });

  // ---------- навигация следит за прокруткой ----------
  const bar = $('#bar');
  const tabs = $$('.tab');
  const chipRows = $$('.chips-row');
  const chips = $$('.chip-c');
  let navH = 0, curCat = null, curSec = null;
  function measure() {
    navH = bar.offsetHeight;
    document.documentElement.style.setProperty('--navh', navH + 'px');
  }
  function scrollChip(ch) {
    const row = ch.parentElement;
    const left = ch.offsetLeft - (row.clientWidth - ch.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: beh() });
  }
  function updateSpy() {
    const y = navH + 48;
    let sec = null;
    for (const s of secs) {
      if (s.hidden) continue;
      if (!sec || s.getBoundingClientRect().top <= y) sec = s; else break;
    }
    let active = null;
    if (sec) {
      for (const c of cats) {
        if (c.hidden || c.dataset.sec !== sec.dataset.sec) continue;
        if (!active || c.getBoundingClientRect().top <= y) active = c; else break;
      }
    }
    const cid = active ? active.dataset.cat : null;
    const sid = sec ? sec.dataset.sec : null;
    if (sid !== curSec) {
      curSec = sid;
      for (const t of tabs) {
        if (t.dataset.tab === sid) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
      }
      for (const r of chipRows) r.classList.toggle('on', r.dataset.for === sid);
      curCat = null;
    }
    if (cid !== curCat) {
      curCat = cid;
      for (const ch of chips) {
        const on = ch.dataset.chip === cid;
        ch.classList.toggle('on', on);
        if (on) { ch.setAttribute('aria-current', 'true'); scrollChip(ch); } else ch.removeAttribute('aria-current');
      }
    }
  }
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; updateSpy(); });
  }, { passive: true });
  window.addEventListener('resize', () => { measure(); updateSpy(); });
  window.addEventListener('storage', (e) => { if (e.key === LS_KEY) { cart = load(); render(); } });

  // ---------- открыто ли сейчас (Астана, UTC+5) ----------
  (() => {
    const el = $('#openNow');
    const d = new Date();
    const m = (d.getUTCHours() * 60 + d.getUTCMinutes() + 300) % 1440;
    const open = m >= 600; // 10:00–24:00
    el.textContent = open ? 'Открыто до 24:00' : 'Закрыто · откроемся в 10:00';
    el.classList.toggle('is-open', open);
  })();

  measure();
  render();
  updateSpy();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); updateSpy(); });
})();
