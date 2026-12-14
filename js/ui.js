/* =====================================================================
   ui.js – shared interface pieces used on every page
   - header (top bar) and mobile bottom tab bar
   - listing card markup (one function, so every grid looks the same)
   - sign-in dialog that only accepts Ozford student emails
   - formatting helpers and a small toast message
   ===================================================================== */

import { loadData, currentUser, signIn, signOut, OZFORD_EMAIL, getSpots } from './data.js';

/* ---------- helpers ---------- */

/** Escapes text before it goes into innerHTML (listing titles and messages are user input). */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export const money = n => (n === 0 ? 'Free' : '$' + n);
export const qs = new URLSearchParams(location.search);

export function ago(iso) {
  const mins = Math.max(0, (Date.now() - new Date(iso)) / 60000);
  if (mins < 60) return Math.max(1, Math.round(mins)) + 'm ago';
  if (mins < 1440) return Math.round(mins / 60) + 'h ago';
  const days = Math.round(mins / 1440);
  return days < 14 ? days + 'd ago' : Math.round(days / 7) + 'w ago';
}

export function niceDate(iso) {
  return new Date(iso).toLocaleString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/* ---------- icons (inline SVG, inherit currentColor) ---------- */

const PATHS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  grid: '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
  pin: '<path d="M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>',
  check: '<path d="M5 12l4 4 10-10"/>',
  shield: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  send: '<path d="M4 12l16-8-6 16-2-7z"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  flag: '<path d="M5 21V4h11l-1 4 1 4H5"/>',
  camera: '<path d="M4 7h4l2-3h4l2 3h4v12H4z"/><circle cx="12" cy="13" r="4"/>'
};
export function icon(name, size = 20) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ''}</svg>`;
}

/* ---------- images: two sizes so the browser picks the smaller file on phones ---------- */

export function picture(listing, sizes, cls = '') {
  if (listing.photo) return `<img class="${cls}" src="${listing.photo}" alt="Photo of ${esc(listing.title)}">`;
  const c = listing.category || 'other';
  return `<img class="${cls}" src="img/${c}-400.png" srcset="img/${c}-400.png 400w, img/${c}-800.png 800w"
    sizes="${sizes}" alt="${esc(listing.title)} (category image)" loading="lazy" width="400" height="300">`;
}

/* ---------- listing card ---------- */

export function card(l) {
  const badge = l.price === 0 ? '<span class="badge badge-free">Free</span>'
    : l.status === 'reserved' ? '<span class="badge badge-reserved">Reserved</span>' : '';
  return `
  <article class="card">
    <a class="card-link" href="item.html?id=${l.id}">
      <div class="card-media">
        ${picture(l, '(min-width: 1200px) 280px, (min-width: 768px) 33vw, 50vw')}
        ${l.unit ? `<span class="unit-tag">${esc(l.unit)}</span>` : ''}
        ${badge}
      </div>
      <div class="card-body">
        <p class="price">${money(l.price)}${l.price !== l.basePrice ? ` <s>$${l.basePrice}</s>` : ''}</p>
        <h3 class="card-title">${esc(l.title)}</h3>
        <p class="card-meta">${esc(l.condition)} · ${ago(l.posted)}</p>
        <p class="card-meta">${icon('pin', 14)} ${esc(spotName(l.spot))}</p>
      </div>
    </a>
  </article>`;
}
let spotNames = {};
const spotName = id => spotNames[id] || id;

export function emptyState(msg, linkHtml = '') {
  return `<div class="empty"><p>${esc(msg)}</p>${linkHtml}</div>`;
}

/* ---------- page shell: header + tab bar ---------- */

const NAV = [
  { href: 'index.html', key: 'home', label: 'Home', icon: 'home' },
  { href: 'browse.html', key: 'browse', label: 'Browse', icon: 'grid' },
  { href: 'post.html', key: 'post', label: 'Post', icon: 'plus' },
  { href: 'messages.html', key: 'messages', label: 'Messages', icon: 'chat' },
  { href: 'profile.html', key: 'profile', label: 'Profile', icon: 'user' }
];

function header(active, user) {
  const links = NAV.filter(n => n.key !== 'post' && n.key !== 'home')
    .map(n => `<a href="${n.href}" ${n.key === active ? 'aria-current="page"' : ''}>${n.label}</a>`).join('');
  return `
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="topbar">
    <div class="container topbar-inner">
      <a class="logo" href="index.html" aria-label="Ozford Swap home">
        <img src="img/favicon.png" alt="" width="32" height="32"><span>Ozford <b>Swap</b></span>
      </a>
      <form class="top-search" action="browse.html" role="search">
        <label class="sr-only" for="top-q">Search items or unit codes</label>
        ${icon('search', 18)}
        <input id="top-q" name="q" type="search" placeholder="Search items or unit codes" value="${esc(qs.get('q') || '')}">
      </form>
      <nav class="top-links" aria-label="Main">${links}</nav>
      <a class="btn btn-accent top-post" href="post.html">${icon('plus', 18)} Post an item</a>
      ${user
        ? `<a class="avatar-link" href="profile.html" title="${esc(user.name)}">${avatar(user.name, 36)}</a>`
        : `<button class="btn btn-ghost" type="button" data-signin>Sign in</button>`}
    </div>
  </header>`;
}

function tabbar(active) {
  return `<nav class="tabbar" aria-label="Main">
    ${NAV.map(n => `<a href="${n.href}" class="${n.key === 'post' ? 'tab-post' : ''}" ${n.key === active ? 'aria-current="page"' : ''}>
      <span class="tab-icon">${icon(n.icon, n.key === 'post' ? 24 : 22)}</span><span>${n.label}</span></a>`).join('')}
  </nav>`;
}

function footer() {
  return `<footer class="footer"><div class="container footer-inner">
    <p><b>Ozford Swap</b> – buy, sell, swap and give away with verified Ozford students.</p>
    <p class="footer-links"><a href="browse.html">Browse</a><a href="post.html">Post an item</a><a href="#" data-safety>Safety at Swap Spots</a></p>
    <p class="muted small">Student prototype for ICT6400. Sample data only.</p>
  </div></footer>`;
}

export function avatar(name, size = 40) {
  const initials = name.split(/\s+/).map(s => s[0]).join('').replace('.', '').slice(0, 2).toUpperCase();
  return `<span class="avatar" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.4)}px" aria-hidden="true">${esc(initials)}</span>`;
}

/**
 * Every page calls this first. It loads the XML, draws the shared shell
 * and returns the signed-in user (or null).
 * options.requireUser: show the sign-in dialog if nobody is signed in.
 */
export async function initPage(active, options = {}) {
  const main = document.getElementById('main');
  try {
    await loadData();
  } catch (err) {
    main.innerHTML = `<div class="container empty"><h1>Data could not be loaded</h1>
      <p>${esc(err.message)}</p>
      <p>Open the site through a local web server (see README.md), not by double-clicking the file.</p></div>`;
    throw err;
  }
  spotNames = Object.fromEntries(getSpots().map(s => [s.id, s.name]));

  const user = currentUser();
  document.body.insertAdjacentHTML('afterbegin', header(active, user));
  document.body.insertAdjacentHTML('beforeend', (options.noFooter ? '' : footer()) + (options.noTabbar ? '' : tabbar(active)) + signInDialog());
  if (options.noTabbar) document.body.classList.add('no-tabbar');

  document.querySelectorAll('[data-signin]').forEach(b => b.addEventListener('click', () => openSignIn()));
  document.querySelectorAll('[data-safety]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    toast('Meet at a Swap Spot during opening hours, check the item before paying, and never share bank details in chat.');
  }));

  if (options.requireUser && !user) {
    main.innerHTML = `<div class="container empty"><h1>Sign in to continue</h1>
      <p>Only verified Ozford students can post items and send messages.</p>
      <button class="btn btn-primary" type="button" data-signin-main>Sign in with your student email</button></div>`;
    main.querySelector('[data-signin-main]').addEventListener('click', () => openSignIn());
    openSignIn();
    return null;
  }
  return user;
}

/* ---------- sign-in dialog ---------- */

function signInDialog() {
  return `<dialog id="signin" class="dialog" aria-labelledby="signin-title">
    <form method="dialog" class="dialog-body" novalidate>
      <div class="dialog-head"><h2 id="signin-title">Sign in to Ozford Swap</h2>
        <button class="icon-btn" value="cancel" aria-label="Close">${icon('close')}</button></div>
      <p class="muted">Ozford Swap is only for Ozford students. Use your student email.</p>
      <div class="field">
        <label for="signin-email">Student email</label>
        <input id="signin-email" type="email" autocomplete="email" placeholder="name@student.ozford.edu.au" required>
        <p class="field-error" id="signin-error" role="alert"></p>
      </div>
      <p class="hint">Demo account: <button type="button" class="link-btn" data-demo>daniel.k@student.ozford.edu.au</button></p>
      <button class="btn btn-primary btn-block" type="submit" value="ok" id="signin-submit">Sign in</button>
    </form>
  </dialog>`;
}

export function openSignIn() {
  const dlg = document.getElementById('signin');
  const input = dlg.querySelector('#signin-email');
  const error = dlg.querySelector('#signin-error');
  dlg.querySelector('[data-demo]').onclick = () => { input.value = 'daniel.k@student.ozford.edu.au'; input.focus(); };
  dlg.querySelector('#signin-submit').onclick = e => {
    e.preventDefault();
    if (!OZFORD_EMAIL.test(input.value.trim())) {
      error.textContent = 'Please use an Ozford student email ending in @student.ozford.edu.au';
      input.setAttribute('aria-invalid', 'true');
      return;
    }
    signIn(input.value);
    dlg.close();
    location.reload();
  };
  input.oninput = () => { error.textContent = ''; input.removeAttribute('aria-invalid'); };
  dlg.showModal();
}

export function doSignOut() { signOut(); location.href = 'index.html'; }

/* ---------- toast ---------- */

export function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status');
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 4000);
}
