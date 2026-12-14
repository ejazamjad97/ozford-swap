/* =====================================================================
   data.js – the XML data layer for Ozford Swap
   ---------------------------------------------------------------------
   - Loads data/ozford-swap.xml with fetch() and parses it with DOMParser.
   - Every change (new listing, message, meetup, moving-out mode) is made
     to the XML document itself, then the whole document is serialised
     with XMLSerializer and kept in localStorage. On the next page load
     the saved XML is used, so changes survive page changes and refreshes.
   - Pages never touch the XML directly; they call the functions below,
     which return plain JavaScript objects.
   ===================================================================== */

const XML_URL = 'data/ozford-swap.xml';
const STORE_KEY = 'ozswap-xml-v1';
const USER_KEY = 'ozswap-user';

let doc = null; // the live XML document

/* ---------- loading and saving ---------- */

export async function loadData() {
  if (doc) return doc;
  const saved = safeGet(STORE_KEY);
  if (saved) {
    const parsed = parse(saved);
    if (parsed) { doc = parsed; return doc; }
  }
  const res = await fetch(XML_URL);
  if (!res.ok) throw new Error('Could not load ' + XML_URL + ' (' + res.status + ')');
  doc = parse(await res.text());
  if (!doc) throw new Error('The XML data file is not well-formed.');
  return doc;
}

function parse(text) {
  const d = new DOMParser().parseFromString(text, 'application/xml');
  // DOMParser does not throw on bad XML; it returns a <parsererror> element instead
  return d.getElementsByTagName('parsererror').length ? null : d;
}

function save() {
  safeSet(STORE_KEY, new XMLSerializer().serializeToString(doc));
}

/** Clears every local change and goes back to the original XML file. */
export function resetData() {
  try { localStorage.removeItem(STORE_KEY); localStorage.removeItem(USER_KEY); } catch (e) { /* ignore */ }
  doc = null;
}

/** Returns the current XML as text (used by the "Download XML" button). */
export function exportXml() { return new XMLSerializer().serializeToString(doc); }

function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { console.warn('Storage full or blocked', e); } }

/* ---------- small XML helpers ---------- */

const $all = (sel, root = doc) => Array.from(root.querySelectorAll(sel));
const text = (el, tag) => { const c = el.querySelector(tag); return c ? c.textContent.trim() : ''; };
function addChild(parent, tag, value) {
  const el = doc.createElement(tag);
  if (value !== undefined) el.textContent = value;
  parent.appendChild(el);
  return el;
}
function nextId(prefix, sel) {
  const nums = $all(sel).map(e => parseInt(e.getAttribute('id').slice(prefix.length), 10) || 0);
  return prefix + (Math.max(0, ...nums) + 1);
}

/* ---------- reading: XML elements -> plain objects ---------- */

export function getCategories() {
  return $all('categories > category').map(c => ({ id: c.getAttribute('id'), name: c.textContent.trim(), image: c.getAttribute('image') }));
}

export function getSpots() {
  return $all('swapSpots > spot').map(s => ({ id: s.getAttribute('id'), name: text(s, 'name'), hours: text(s, 'hours') }));
}
export const getSpot = id => getSpots().find(s => s.id === id);

function toUser(u) {
  return {
    id: u.getAttribute('id'), name: text(u, 'name'), email: text(u, 'email'), course: text(u, 'course'),
    units: text(u, 'units').split(/\s+/).filter(Boolean), joined: text(u, 'joined'),
    verified: u.getAttribute('verified') === 'true',
    movingOut: u.getAttribute('movingOut') || '', discount: parseInt(u.getAttribute('discount') || '0', 10)
  };
}
export const getUsers = () => $all('users > user').map(toUser);
export const getUser = id => getUsers().find(u => u.id === id);

function toListing(l) {
  const seller = getUser(l.getAttribute('seller'));
  const base = parseFloat(text(l, 'price')) || 0;
  // Moving-out mode: the seller's discount lowers every one of their prices
  const price = seller && seller.discount ? Math.round(base * (100 - seller.discount) / 100) : base;
  return {
    id: l.getAttribute('id'), title: text(l, 'title'), basePrice: base, price,
    category: text(l, 'category'), unit: text(l, 'unit'), condition: text(l, 'condition'),
    spot: text(l, 'spot'), posted: text(l, 'posted'), description: text(l, 'description'),
    status: l.getAttribute('status') || 'active', photo: l.getAttribute('photo') || '',
    seller
  };
}
/** All listings, newest first. Sold items are hidden unless includeSold is true. */
export function getListings(includeSold = false) {
  return $all('listings > listing').map(toListing)
    .filter(l => includeSold || l.status !== 'sold')
    .sort((a, b) => b.posted.localeCompare(a.posted));
}
export const getListing = id => getListings(true).find(l => l.id === id);

export function getConversations(userId) {
  return $all('conversations > conversation')
    .filter(c => {
      const listing = getListing(c.getAttribute('listing'));
      return c.getAttribute('buyer') === userId || (listing && listing.seller.id === userId);
    })
    .map(c => {
      const listing = getListing(c.getAttribute('listing'));
      const buyerId = c.getAttribute('buyer');
      const otherId = buyerId === userId ? listing.seller.id : buyerId;
      const m = c.querySelector('meetup');
      return {
        id: c.getAttribute('id'), listing, other: getUser(otherId),
        messages: $all('message', c).map(x => ({ from: x.getAttribute('from'), time: x.getAttribute('time'), text: x.textContent })),
        meetup: m ? { spot: m.getAttribute('spot'), time: m.getAttribute('time'), by: m.getAttribute('by'), status: m.getAttribute('status') } : null
      };
    })
    .sort((a, b) => lastTime(b).localeCompare(lastTime(a)));
}
const lastTime = c => c.messages.length ? c.messages[c.messages.length - 1].time : '';

/* ---------- writing: changes go into the XML, then save() ---------- */

export function addListing(data, sellerId) {
  const id = nextId('l', 'listings > listing');
  const el = doc.createElement('listing');
  el.setAttribute('id', id);
  el.setAttribute('seller', sellerId);
  if (data.photo) el.setAttribute('photo', data.photo); // small data URL made in post.js
  addChild(el, 'title', data.title);
  addChild(el, 'price', String(data.price));
  addChild(el, 'category', data.category);
  if (data.unit) addChild(el, 'unit', data.unit);
  addChild(el, 'condition', data.condition);
  addChild(el, 'spot', data.spot);
  addChild(el, 'posted', nowIso());
  addChild(el, 'description', data.description);
  doc.querySelector('listings').appendChild(el);
  save();
  return id;
}

export function setListingStatus(id, status) {
  const el = doc.querySelector(`listing[id="${id}"]`);
  if (el) { el.setAttribute('status', status); save(); }
}

/** Finds the chat between a buyer and a listing, or starts a new one. */
export function startConversation(listingId, buyerId) {
  let c = doc.querySelector(`conversation[listing="${listingId}"][buyer="${buyerId}"]`);
  if (!c) {
    c = doc.createElement('conversation');
    c.setAttribute('id', nextId('c', 'conversations > conversation'));
    c.setAttribute('listing', listingId);
    c.setAttribute('buyer', buyerId);
    doc.querySelector('conversations').appendChild(c);
    save();
  }
  return c.getAttribute('id');
}

export function addMessage(convId, fromId, body) {
  const c = doc.querySelector(`conversation[id="${convId}"]`);
  const m = doc.createElement('message');
  m.setAttribute('from', fromId);
  m.setAttribute('time', nowIso());
  m.textContent = body;
  const meetup = c.querySelector('meetup');
  meetup ? c.insertBefore(m, meetup) : c.appendChild(m); // DTD: messages come before the meetup
  save();
}

export function setMeetup(convId, spot, time, by, status) {
  const c = doc.querySelector(`conversation[id="${convId}"]`);
  let m = c.querySelector('meetup');
  if (!m) { m = doc.createElement('meetup'); c.appendChild(m); }
  m.setAttribute('spot', spot);
  m.setAttribute('time', time);
  m.setAttribute('by', by);
  m.setAttribute('status', status);
  save();
}

export function setMovingOut(userId, date, discount) {
  const u = doc.querySelector(`user[id="${userId}"]`);
  if (date) { u.setAttribute('movingOut', date); u.setAttribute('discount', String(discount)); }
  else { u.removeAttribute('movingOut'); u.removeAttribute('discount'); }
  save();
}

/* ---------- sign-in (verified Ozford students only) ---------- */

export const OZFORD_EMAIL = /^[a-z0-9._-]+@student\.ozford\.edu\.au$/i;

export function currentUser() {
  const id = safeGet(USER_KEY);
  return id ? getUser(id) || null : null;
}

/** Signs in with an Ozford student email. New addresses get a new verified user. */
export function signIn(email, name) {
  email = email.trim().toLowerCase();
  if (!OZFORD_EMAIL.test(email)) return null;
  let u = $all('users > user').find(x => text(x, 'email').toLowerCase() === email);
  if (!u) {
    u = doc.createElement('user');
    u.setAttribute('id', nextId('u', 'users > user'));
    u.setAttribute('verified', 'true');
    addChild(u, 'name', name || email.split('@')[0]);
    addChild(u, 'email', email);
    addChild(u, 'course', '');
    addChild(u, 'units', '');
    addChild(u, 'joined', nowIso().slice(0, 7));
    doc.querySelector('users').appendChild(u);
    save();
  }
  safeSet(USER_KEY, u.getAttribute('id'));
  return toUser(u);
}

export function signOut() { try { localStorage.removeItem(USER_KEY); } catch (e) { /* ignore */ } }

/* ---------- dates ---------- */

// The sample data is dated around 18 Oct 2026; use local time in the same "YYYY-MM-DDTHH:MM" shape
function nowIso() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
