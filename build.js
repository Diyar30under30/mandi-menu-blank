'use strict';
// Сборка index.html для варианта «Бланк заказа».
// Запуск: node build.js
// Источник данных: data/menu.json (копия menu_improved.json). Стили и скрипт: src/style.css, src/app.js.
// Фото: копируются из ../../images только те, на которые есть ссылки в готовой странице.

const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data/menu.json'), 'utf8'));
const css = fs.readFileSync(path.join(DIR, 'src/style.css'), 'utf8');
const js = fs.readFileSync(path.join(DIR, 'src/app.js'), 'utf8');

const NB = ' ';
const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const money = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
const price = (n) => money(n) + NB + '₸';
const pad = (n) => String(n).padStart(2, '0');
const norm = (s) => String(s).toLowerCase().replace(/ё/g, 'е')
  .replace(/[«»"'().,:;!?–—\-/]/g, ' ').replace(/\s+/g, ' ').trim();
const plural = (n, one, few, many) => {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return few;
  return many;
};

const meta = data.meta;
const SHEET_NAMES = { kitchen: 'Кухня', drinks: 'Напитки', desserts: 'Десерты' };

// Крупные фото (≥ 820 px) — «вклейки» с метками обреза. Миниатюры 140 px идут в контактные листы.
const PLATES = {
  mandi: { src: 'images/item-0-0-0.jpg', ratio: '2 / 1', pos: '50% 47%', cap: 'Манди подают на большом подносе с соусами', w: 820, h: 820, eager: true },
  starters: { src: 'images/item-0-1-3.jpg', ratio: '4 / 3', pos: '50% 86%', cap: 'Хумус с питой', w: 820, h: 1147 },
  karak: { src: 'images/item-2-0-0.jpg', ratio: '4 / 3', pos: '50% 40%', cap: 'Фирменный карак чай', w: 820, h: 1091 },
  lemonades: { src: 'images/cover-bar-mandi-lemonades.jpg', ratio: '820 / 655', pos: '50% 50%', cap: 'Фирменные лимонады', w: 820, h: 655 },
  'iced-coffee': { src: 'images/item-1-7-2.jpg', ratio: '4 / 3', pos: '50% 28%', cap: 'Бамбл кофе', w: 820, h: 902 },
};
const PAIR_PLATE = { src: 'images/cover-main-signature.jpg', ratio: '4 / 3', pos: '50% 80%', cap: 'Манди и карак на одном столе', w: 900, h: 1258 };
const ABOUT_PLATE = { src: 'images/hero.jpg', ratio: '4 / 3', pos: '50% 32%', cap: 'Зал Mandi Center на Нарикбаева, 5', w: 960, h: 1280 };

// ---------- индексы ----------
const byKey = {};
const cardById = {};
for (const s of data.sections) for (const c of s.categories) for (const card of c.cards) {
  cardById[card.id] = card;
  for (const o of card.options) byKey[o.key] = { card, opt: o, cat: c, sec: s };
}

let figNo = 0;
let cardNo = 0;
let catNo = 0;
const ITEMS = {}; // key -> данные для бланка (JS)
const cardNumbers = {};

function plate(p, extraClass = '') {
  figNo += 1;
  return `<figure class="plate ${extraClass}" style="--ratio:${p.ratio};--pos:${p.pos}">
  <div class="plate-img"><img src="${p.src}" alt="${esc(p.cap)}" width="${p.w}" height="${p.h}"${p.eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"></div>
  <figcaption><span class="fig-no">Рис.${NB}${figNo}.</span> ${esc(p.cap)}</figcaption>
</figure>`;
}

function registerItems(card, no) {
  cardNumbers[card.id] = no;
  for (const o of card.options) {
    const it = { t: card.title, l: o.label || '', p: o.price, c: card.id, n: pad(no) };
    if (o.photo) it.ph = o.photo;
    if (o.cookingOptions) it.ck = o.cookingOptions;
    ITEMS[o.key] = it;
  }
}

function addLabel(card, o) {
  const parts = [card.title];
  if (o.label) parts.push(o.label);
  return `Добавить в бланк: ${parts.join(', ')} — ${price(o.price)}`;
}

function qSpan() { return '<span class="q" aria-hidden="true"></span>'; }

function boxButton(card, o) {
  if (o.outOfStock || o.price == null) {
    return `<button class="box" type="button" data-add data-key="${o.key}" disabled aria-label="${esc(card.title)} — нет в наличии"><span class="box-x" aria-hidden="true"></span></button>`;
  }
  return `<button class="box" type="button" data-add data-key="${o.key}" aria-label="${esc(addLabel(card, o))}"><span class="box-plus" aria-hidden="true"></span>${qSpan()}</button>`;
}

function searchText(card, cat, sec) {
  return norm([card.title, card.desc, cat.label, cat.chip, sec.label, ...card.options.map((o) => o.label)].join(' '));
}

// ---------- строки обычных блюд ----------
function itemRow(card, cat, sec, compact) {
  const no = ++cardNo;
  registerItems(card, no);
  const opts = card.options;
  const multi = opts.length > 1;
  const out = opts.every((o) => o.outOfStock);
  const cls = ['it', multi ? 'it--multi' : 'it--single', compact ? 'it--list' : '', out ? 'it--out' : '', card.photo ? 'has-ph' : ''].filter(Boolean).join(' ');
  const badge = card.badge ? ` <mark class="hl">${esc(card.badge.toLowerCase())}</mark>` : '';
  let h = `<article class="${cls}" id="i-${card.id}" data-card="${card.id}" data-s="${esc(searchText(card, cat, sec))}">
  <h4 class="it-t"><span class="it-no" aria-hidden="true">${pad(no)}</span>${esc(card.title)}${badge}</h4>`;
  if (!multi) {
    const o = opts[0];
    h += `\n  <div class="it-buy">${o.label ? `<span class="it-vol">${esc(o.label)}</span>` : ''}${out ? '<span class="it-pr it-pr--none" aria-hidden="true">—</span>' : `<span class="it-pr">${price(o.price)}</span>`}</div>
  ${boxButton(card, o)}`;
  }
  if (card.desc) h += `\n  <p class="it-d">${esc(card.desc)}</p>`;
  if (out) h += `\n  <p class="it-out"><span class="stamp stamp--ink">нет в наличии</span></p>`;
  if (multi) {
    h += `\n  <div class="cells" style="--n:${opts.length}" role="group" aria-label="${esc(card.title)}: объём и цена">` + opts.map((o) => `<button class="cell" type="button" data-add data-key="${o.key}"${o.photo ? ` data-ph="${o.photo}"` : ''} aria-label="${esc(addLabel(card, o))}"><span class="cell-l">${esc(o.label)}</span><span class="cell-p">${price(o.price)}</span><span class="cell-plus" aria-hidden="true">+</span>${qSpan()}</button>`).join('') + `</div>`;
  }
  h += `\n  <div class="ledger" data-ledger="${card.id}" hidden></div>
</article>`;
  return h;
}

// ---------- манди: прайс-таблица ----------
const COLS = [1, 2, 5];
const COL_WORD = { 1: 'персона', 2: 'персоны', 5: 'персон' };

function mandiCell(card, o, col) {
  if (!o) {
    return `<div class="pc pc--none" role="note"><span class="pc-l">${col}${NB}${COL_WORD[col]}</span><span class="pc-dash" aria-hidden="true">—</span><span class="pc-none">нет</span><span class="sr">Порции на ${col} ${{ 1: 'персону', 2: 'персоны', 5: 'персон' }[col]} нет</span></div>`;
  }
  const pct = o.perPersonVs && typeof o.perPersonVs.pct === 'number' ? o.perPersonVs.pct : null;
  const showPct = pct != null && pct >= 5;
  let aria = `${card.title}, ${o.label}: ${price(o.price)}`;
  if (o.perPerson) aria += `, по ${price(o.perPerson)} с человека`;
  if (showPct) aria += `, на человека выгоднее на ${pct}${NB}% чем порция «${o.perPersonVs.baseLabel}»`;
  aria += '. Добавить в бланк';
  return `<button class="pc${showPct ? ' has-stamp' : ''}" type="button" data-add data-key="${o.key}"${o.photo ? ` data-ph="${o.photo}"` : ''} aria-label="${esc(aria)}">
      <span class="pc-l">${esc(o.label)}</span>
      <span class="pc-p">${money(o.price)}<span class="cur">${NB}₸</span></span>
      ${o.perPerson ? `<span class="pc-pp">${price(o.perPerson)}/чел.</span>` : '<span class="pc-pp pc-pp--base">за порцию</span>'}
      ${showPct ? `<span class="stamp" aria-hidden="true">−${pct}${NB}%</span>` : ''}
      ${qSpan()}
    </button>`;
}

function mandiRow(card, cat, sec) {
  const no = ++cardNo;
  registerItems(card, no);
  const byCol = {};
  for (const o of card.options) byCol[o.persons || 1] = o;
  const first = card.options[0];
  const ph = card.photo || first.photo;
  const phLabel = (card.options.find((o) => o.photo === ph) || first).label;
  const cook = first.cookingOptions;
  const badge = card.badge ? `<mark class="hl">${esc(card.badge.toLowerCase())}</mark>` : '';
  const ups = (card.upsellKeys || []).map((k) => {
    const r = byKey[k];
    return `<button class="chip" type="button" data-add data-key="${k}" aria-label="${esc(`Добавить к манди: ${r.card.title} — ${price(r.opt.price)}`)}"><span class="chip-t">${esc(r.card.title)}</span><span class="chip-p">${price(r.opt.price)}</span><span class="chip-plus" aria-hidden="true">+</span>${qSpan()}</button>`;
  }).join('');
  return `<article class="it mrow" id="i-${card.id}" data-card="${card.id}" data-s="${esc(searchText(card, cat, sec) + ' манди')}">
    <figure class="mrow-ph"><img src="${ph}" alt="" width="72" height="72" loading="lazy" decoding="async" data-ph-for="${card.id}"><figcaption data-phcap-for="${card.id}">${esc(phLabel)}</figcaption></figure>
    <div class="mrow-tx">
      <p class="mrow-no"><span class="it-no">${pad(no)}</span>${badge}</p>
      <h4 class="it-t mrow-t">${esc(card.title)}</h4>
      ${card.desc ? `<p class="it-d">${esc(card.desc)}</p>` : ''}
    </div>
    <div class="mrow-cells">
      ${COLS.map((c) => mandiCell(card, byCol[c], c)).join('\n      ')}
    </div>
    ${cook ? `<div class="cook" role="group" aria-labelledby="cook-l-${card.id}" data-cook-group="${card.id}">
      <span class="cook-l" id="cook-l-${card.id}">Способ приготовления</span>
      <span class="cook-bs">${cook.map((c) => `<button class="ck" type="button" data-cook="${esc(c)}" data-card="${card.id}" aria-pressed="false"><span class="ck-b" aria-hidden="true"></span>${esc(c)}</button>`).join('')}</span>
      <span class="cook-need" role="status" aria-live="polite"></span>
    </div>` : ''}
    <div class="ledger" data-ledger="${card.id}" hidden></div>
    ${ups ? `<div class="ups" hidden><p class="ups-l">К этому манди берут</p><div class="ups-c">${ups}</div></div>` : ''}
  </article>`;
}

function pairingBlock(p) {
  const rows = p.keys.map((k) => {
    const r = byKey[k];
    return `<li class="pr-row"><span class="pr-t">${esc(r.card.title)}${r.opt.label ? ` <span class="pr-l">${esc(r.opt.label)}</span>` : ''}</span><span class="pr-p">${price(r.opt.price)}</span>${boxButton(r.card, r.opt)}</li>`;
  }).join('\n      ');
  return `<aside class="pair" aria-labelledby="pair-h">
    ${plate(PAIR_PLATE, 'plate--pair')}
    <div class="pair-b">
      <p class="pair-k">Вкладыш к таблице</p>
      <h4 class="pair-t" id="pair-h">${esc(p.title)}</h4>
      <p class="pair-s">${esc(p.subtitle)}</p>
      <ul class="pair-l">
      ${rows}
      </ul>
    </div>
  </aside>`;
}

function mandiTable(cat, sec) {
  const rows = cat.cards.map((card) => mandiRow(card, cat, sec)).join('\n');
  return `<div class="mt" role="group" aria-label="Прайс-таблица манди: вид мяса и число персон">
  <p class="mt-how">Нажмите на цену — порция ляжет в бланк.</p>
  <div class="mt-head" aria-hidden="true">
    <span class="mt-hn">Манди <i>↓</i> &nbsp;Персон <i>→</i></span>
    ${COLS.map((c) => `<span class="mt-hc"><b>${c}</b>${COL_WORD[c]}</span>`).join('')}
  </div>
  ${rows}
  <div class="mt-legend">
    <p><span class="stamp stamp--demo" aria-hidden="true">−16${NB}%</span> на столько дешевле выходит на одного человека, чем в самой маленькой порции того же манди.</p>
    <p><span class="pc-dash-demo" aria-hidden="true">—</span> такой порции нет: ассорти готовят от 2 персон, судак — на 1 порцию или на 2 персоны.</p>
  </div>
  ${cat.descriptionFull ? `<p class="mt-foot"><span aria-hidden="true">*</span> ${esc(cat.descriptionFull)}</p>` : ''}
</div>`;
}

// ---------- категория ----------
function contactSheet(cat) {
  const frames = cat.cards.filter((c) => c.photo).map((c) => {
    const n = cardNumbers[c.id];
    return `<button class="fr" type="button" data-goto="i-${c.id}" aria-label="${esc(`${pad(n)}. ${c.title} — к строке`)}"><img src="${c.photo}" alt="" width="88" height="88" loading="lazy" decoding="async" data-ph-for="${c.id}"><span class="fr-n">${pad(n)}</span></button>`;
  });
  if (!frames.length) return '';
  return `<div class="strip" role="group" aria-label="Фото раздела «${esc(cat.label)}»">${frames.join('')}</div>`;
}

function category(cat, sec) {
  const no = ++catNo;
  const isMandi = cat.layout === 'feature';
  const compact = cat.layout === 'list';
  const p = PLATES[cat.id];
  const plateHtml = p ? plate(p) : '';
  let body;
  if (isMandi) {
    body = mandiTable(cat, sec) + (cat.pairing ? pairingBlock(cat.pairing) : '');
  } else {
    const rows = cat.cards.map((card) => itemRow(card, cat, sec, compact)).join('\n');
    body = contactSheet(cat) + `<div class="rows${compact ? ' rows--list' : ''}">\n${rows}\n</div>`;
  }
  const fullLabel = cat.label !== cat.chip ? `<span class="cat-full">${esc(cat.label)}</span>` : '';
  const sub = cat.subtitle ? `<p class="cat-sub">${esc(cat.subtitle)}</p>` : '';
  const lead = cat.lead ? `<p class="cat-lead">${esc(cat.lead)}${isMandi ? '<span aria-hidden="true">*</span>' : ''}</p>` : '';
  return {
    no, id: cat.id, chip: cat.chip, label: cat.label, count: cat.cards.length,
    html: `<section class="cat cat--${cat.layout}${p ? ' has-plate' : ''}" id="c-${cat.id}" data-cat="${cat.id}" data-sec="${sec.id}" aria-labelledby="h-${cat.id}">
  <div class="cat-top">
    <header class="cat-h">
      <p class="cat-meta"><span class="cat-no" aria-hidden="true">${pad(no)}</span><span class="cat-rule" aria-hidden="true"></span>${fullLabel}<span class="cat-cnt">${cat.cards.length}${NB}поз.</span></p>
      <div class="cat-tr"><h3 class="cat-t" id="h-${cat.id}"><span class="sr">${pad(no)}. </span>${esc(cat.chip)}</h3>${sub}</div>
      ${lead}
    </header>
    ${plateHtml}
  </div>
  ${body}
</section>`,
  };
}

// ---------- страница ----------
const toc = [];
let sheetsHtml = '';
data.sections.forEach((sec, i) => {
  const cats = sec.categories.map((c) => category(c, sec));
  const nCards = sec.categories.reduce((a, c) => a + c.cards.length, 0);
  toc.push({ sec, cats, nCards, idx: i + 1 });
  sheetsHtml += `<section class="sec${i === 0 ? ' sec--first' : ''}" id="s-${sec.id}" data-sec="${sec.id}" aria-labelledby="h-${sec.id}">
<header class="sec-h">
  <p class="sec-meta"><span>Лист ${i + 1} из ${data.sections.length} · ${esc(SHEET_NAMES[sec.id] || sec.label)}</span><span>${cats.length}${NB}${plural(cats.length, 'раздел', 'раздела', 'разделов')} · ${nCards}${NB}${plural(nCards, 'позиция', 'позиции', 'позиций')}</span></p>
  <h2 class="sec-t" id="h-${sec.id}">${esc(SHEET_NAMES[sec.id] || sec.label)}</h2>
</header>
${cats.map((c) => c.html).join('\n')}
</section>
`;
});

const chipsHtml = toc.map((t) => `<div class="chips-row" data-for="${t.sec.id}">${t.cats.map((c) => `<a class="chip-c" href="#c-${c.id}" data-chip="${c.id}"><b>${pad(c.no)}</b>${esc(c.chip)}</a>`).join('')}</div>`).join('');

const rec = (data.recommendedCards || []).filter((id) => cardById[id]);
const tocHtml = toc.map((t) => `<div class="toc-sec">
  <p class="toc-sh"><span>Лист ${t.idx}</span> ${esc(SHEET_NAMES[t.sec.id] || t.sec.label)}</p>
  <ol class="toc-l">${t.cats.map((c) => `<li><a href="#c-${c.id}" data-jump="c-${c.id}"><span class="toc-n">${pad(c.no)}</span><span class="toc-t">${esc(c.label)}</span><span class="toc-c">${c.count}</span></a></li>`).join('')}</ol>
</div>`).join('');
const recHtml = rec.map((id) => `<a href="#i-${id}" data-jump="i-${id}"><span class="toc-n">${pad(cardNumbers[id])}</span>${esc(cardById[id].title)}</a>`).join('');

const links = meta.links;
const phonePretty = links.phone.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/, `+7${NB}$1${NB}$2${NB}$3${NB}$4`);

const svgSearch = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"/></svg>';
const svgToc = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6h3M3 12h3M3 18h3M9 6h12M9 12h12M9 18h12" stroke="currentColor" stroke-width="1.8"/></svg>';

const itemsJson = JSON.stringify({ items: ITEMS }).replace(/</g, '\\u003c');

const fontsMain = 'https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Golos+Text:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600;700&display=swap';
const fontsAr = 'https://fonts.googleapis.com/css2?family=Handjet:wght@500&display=swap&text=' + encodeURIComponent('مندي');

const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Mandi Center — меню · Астана</title>
<meta name="description" content="Меню Mandi Center: манди на 1, 2 и 5 персон, горячее, салаты, карак, лимонады и десерты. ${esc(meta.cuisine)}, ${esc(meta.halalNote.toLowerCase())}. ${esc(meta.address)}.">
<meta name="theme-color" content="#F6F6F1">
<meta name="format-detection" content="telephone=no">
<meta property="og:title" content="Mandi Center — меню">
<meta property="og:description" content="${esc(meta.cuisine)}. Манди на 1, 2 и 5 персон.">
<meta property="og:image" content="images/item-0-0-0.jpg">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%23F6F6F1'/%3E%3Crect x='5' y='5' width='22' height='22' fill='none' stroke='%231F2A8A' stroke-width='3'/%3E%3Crect x='11' y='11' width='10' height='10' fill='%23FF5A1F'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${fontsMain}">
<link rel="stylesheet" href="${fontsAr}">
<link rel="preload" as="image" href="${PLATES.mandi.src}">
<style>
${css}
</style>
</head>
<body>
<a class="skip" href="#menu">Перейти к меню</a>
<div id="page">
<header class="mast">
  <div class="wrap mast-in">
    <p class="mast-top"><span class="reg" aria-hidden="true"></span><span>Бланк-меню</span><span class="mast-dot" aria-hidden="true">·</span><span>Астана</span><span class="mast-open" id="openNow">${esc(meta.hours.replace('Ежедневно, ', 'ежедневно '))}</span></p>
    <div class="mast-logo">
      <h1 class="logo"><span>Mandi</span> <span>Center</span></h1>
      <div class="stamp-ar" aria-hidden="true"><span class="stamp-ar-w" lang="ar" dir="rtl">مندي</span><span class="stamp-ar-s">манди</span></div>
    </div>
    <p class="mast-sub">${esc(meta.cuisine)} <span class="mast-hal">${esc(meta.halalNote)}</span></p>
    <form class="search" role="search" action="#" onsubmit="return false">
      <label class="search-l sr" for="q">Поиск по меню</label>
      <div class="search-f">
        <input id="q" type="search" placeholder="Найти блюдо…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
        <button class="search-x" type="button" id="qx" aria-label="Очистить поиск" hidden>×</button>
        <span class="search-i" aria-hidden="true">${svgSearch}</span>
      </div>
      <p class="search-r" id="qr" role="status" aria-live="polite"></p>
    </form>
  </div>
</header>

<nav class="bar" id="bar" aria-label="Разделы меню">
  <div class="wrap">
    <div class="tabs">
      ${data.sections.map((s) => `<a class="tab" href="#s-${s.id}" data-tab="${s.id}">${esc(SHEET_NAMES[s.id] || s.label)}</a>`).join('\n      ')}
      <span class="tabs-sp"></span>
      <button class="ibtn" type="button" id="toSearch" aria-label="Поиск по меню">${svgSearch}</button>
      <button class="ibtn" type="button" id="tocBtn" aria-label="Содержание" aria-haspopup="dialog">${svgToc}</button>
    </div>
  </div>
  <div class="chips" id="chips"><div class="wrap">${chipsHtml}</div></div>
</nav>

<main id="menu" class="wrap" tabindex="-1">
${sheetsHtml}
<p class="nothing" id="nothing" hidden>Ничего не нашлось. Попробуйте другое слово или спросите официанта.</p>
</main>

<footer class="about" id="about" aria-labelledby="h-about">
  <div class="wrap">
    <header class="sec-h">
      <p class="sec-meta"><span>Выходные данные</span><span>${esc(meta.tagline)}</span></p>
      <h2 class="sec-t" id="h-about">О ресторане</h2>
    </header>
    <div class="about-g">
      ${plate(ABOUT_PLATE, 'plate--about')}
      <div class="about-b">
        <dl class="about-dl">
          <div><dt>Кухня</dt><dd>${esc(meta.cuisine)}<br><span class="about-hal">${esc(meta.halalNote)}</span></dd></div>
          <div><dt>Адрес</dt><dd>${esc(meta.address)}</dd></div>
          <div><dt>Часы</dt><dd>${esc(meta.hours)}</dd></div>
          <div><dt>Телефон</dt><dd class="mono">${phonePretty}</dd></div>
        </dl>
        <div class="about-btns">
          <a class="btn btn--ink" href="tel:${esc(links.phone)}">Позвонить</a>
          <a class="btn" href="${esc(links.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>
          <a class="btn" href="${esc(links.instagram)}" target="_blank" rel="noopener">Instagram</a>
          <a class="btn" href="${esc(links.twogis)}" target="_blank" rel="noopener">2ГИС</a>
        </div>
        <p class="about-note"><b>*</b> О составе блюд и аллергенах спросите официанта.</p>
        <p class="about-note">Бланк заказа хранится только на вашем телефоне и никуда не отправляется — заказ принимает официант. Цены указаны в тенге.</p>
      </div>
    </div>
    <p class="colophon"><span>Mandi Center</span><span>${esc(meta.address)}</span><span>${esc(meta.hours)}</span></p>
  </div>
</footer>

<div class="stub" id="stub" aria-hidden="true">
  <button class="stub-b" type="button" id="stubBtn" aria-haspopup="dialog" tabindex="-1">
    <span class="stub-n" id="stubN">0</span>
    <span class="stub-m"><span class="stub-t">Бланк заказа</span><span class="stub-last" id="stubLast">Открыть бланк</span></span>
    <span class="stub-s" id="stubS">0${NB}₸</span>
    <span class="stub-a" aria-hidden="true">→</span>
  </button>
</div>
</div>

<div class="ov sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetH" hidden>
  <div class="ov-bg" data-close></div>
  <div class="sheet-p">
    <div class="perf" aria-hidden="true"></div>
    <header class="sheet-h">
      <div>
        <p class="sheet-k">Бланк заказа <span id="sheetNo"></span></p>
        <h2 class="sheet-t" id="sheetH">Ваш заказ</h2>
      </div>
      <button class="x" type="button" data-close aria-label="Закрыть бланк">×</button>
    </header>
    <p class="sheet-note">Бланк хранится только на этом телефоне и никуда не отправляется. Покажите его официанту — заказ примет он.</p>
    <ol class="sheet-l" id="sheetList"></ol>
    <p class="sheet-empty" id="sheetEmpty">Бланк пока пуст. Нажмите на цену в таблице манди или на квадрат «+» рядом с блюдом.</p>
    <div class="sheet-foot">
      <div class="sheet-tot" id="sheetTotRow"><span>Итого</span><b id="sheetTot">0${NB}₸</b></div>
      <div class="sheet-act">
        <button class="btn btn--ink btn--big" type="button" id="toWaiter">Показать официанту →</button>
        <button class="btn btn--line" type="button" id="clearBtn">Очистить</button>
      </div>
    </div>
  </div>
</div>

<div class="ov waiter" id="waiter" role="dialog" aria-modal="true" aria-labelledby="wH" hidden>
  <div class="w-bar">
    <button class="w-btn" type="button" id="wBack">← Изменить</button>
    <button class="w-btn" type="button" id="wBig" aria-pressed="false">Крупнее</button>
  </div>
  <div class="w-scroll">
    <div class="receipt">
      <p class="rc-brand">Mandi Center</p>
      <h2 class="rc-h" id="wH">Заказ <span id="rcNo"></span></h2>
      <p class="rc-meta" id="rcMeta"></p>
      <label class="rc-table"><span>Стол №</span><input id="tableNo" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="__"></label>
      <ol class="rc-l" id="rcList"></ol>
      <div class="rc-tot"><span>Итого</span><b id="rcTot"></b></div>
      <p class="rc-cnt" id="rcCnt"></p>
      <p class="rc-foot">Заказ не отправлен. Покажите этот экран официанту.</p>
    </div>
  </div>
</div>

<div class="ov toc" id="toc" role="dialog" aria-modal="true" aria-labelledby="tocH" hidden>
  <div class="ov-bg" data-close></div>
  <div class="toc-p">
    <header class="sheet-h">
      <div><p class="sheet-k">Бланк-меню</p><h2 class="sheet-t" id="tocH">Содержание</h2></div>
      <button class="x" type="button" data-close aria-label="Закрыть содержание">×</button>
    </header>
    ${tocHtml}
    <div class="toc-sec">
      <p class="toc-sh"><span>Отмечено</span> Рекомендуем</p>
      <div class="toc-rec">${recHtml}<a href="#about" data-jump="about"><span class="toc-n">→</span>О ресторане и контакты</a></div>
    </div>
  </div>
</div>

<p class="sr" id="live" role="status" aria-live="polite"></p>
<script type="application/json" id="menu-data">${itemsJson}</script>
<script>
${js}
</script>
</body>
</html>
`;

fs.writeFileSync(path.join(DIR, 'index.html'), html);

// ---------- фото: копируем только используемые ----------
const used = new Set(html.match(/images\/[\w.-]+\.(?:jpg|jpeg|png|webp)/g) || []);
const srcImages = path.resolve(DIR, '../../images');
const dstImages = path.join(DIR, 'images');
fs.mkdirSync(dstImages, { recursive: true });
const missing = [];
for (const rel of used) {
  const dst = path.join(DIR, rel);
  const src = path.join(srcImages, path.basename(rel));
  if (fs.existsSync(src)) {
    if (!fs.existsSync(dst) || fs.statSync(dst).size !== fs.statSync(src).size) fs.copyFileSync(src, dst);
  }
  if (!fs.existsSync(dst)) missing.push(rel);
}
let removed = 0;
for (const f of fs.readdirSync(dstImages)) {
  if (!used.has('images/' + f)) { fs.unlinkSync(path.join(dstImages, f)); removed++; }
}
const keys = (html.match(/data-key="\d+-\d+-\d+"/g) || []).length;
console.log(`index.html: ${(html.length / 1024).toFixed(1)} КБ, data-key: ${keys}, позиций в бланке: ${Object.keys(ITEMS).length}`);
console.log(`Фото: используется ${used.size}, удалено лишних ${removed}`);
if (missing.length) { console.error('НЕТ ФОТО: ' + missing.join(', ')); process.exit(1); }
