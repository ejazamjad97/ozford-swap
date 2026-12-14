/* browse.js – search and filters
   - Search matches title, unit code, category and description ("ict 6400" also finds ICT6400).
   - Desktop (>= 1200 px): filters apply live as they change.
   - Tablet and phone: filters apply when "Show N results" is pressed; the button shows
     the count before applying, so the student knows what they will get.
   - Starting filters can come from the URL: ?q=  ?cat=  ?free=1 */
import { getCategories, getListings, getSpots } from './data.js';
import { initPage, card, esc, qs, emptyState } from './ui.js';

await initPage('browse');

const all = getListings();
const cats = getCategories();
const spots = getSpots();
const desktop = window.matchMedia('(min-width: 1200px)');

const form = document.getElementById('filters');
const qInput = document.getElementById('q');
const maxInput = document.getElementById('max-price');
const maxOut = document.getElementById('max-out');
const freeBox = document.getElementById('free-only');
const sortSel = document.getElementById('sort');

// Build category and Swap Spot checkboxes from the XML
document.getElementById('cat-boxes').innerHTML = cats.map(c =>
  `<label class="check"><input type="checkbox" name="cat" value="${c.id}"> ${esc(c.name)}</label>`).join('');
document.getElementById('spot-boxes').innerHTML = spots.map(s =>
  `<label class="check"><input type="checkbox" name="spot" value="${s.id}"> ${esc(s.name)}</label>`).join('');

// Starting state from the URL
qInput.value = qs.get('q') || '';
if (qs.get('cat')) form.querySelector(`[name=cat][value="${CSS.escape(qs.get('cat'))}"]`)?.click();
if (qs.get('free')) freeBox.checked = true;

/* ---------- read filters from the form ---------- */
function readState() {
  const checked = name => [...form.querySelectorAll(`[name=${name}]:checked`)].map(i => i.value);
  return {
    q: qInput.value.trim(),
    cats: checked('cat'),
    conds: checked('cond'),
    spots: checked('spot'),
    max: parseInt(maxInput.value, 10),
    free: freeBox.checked,
    sort: sortSel.value
  };
}

const norm = s => s.toLowerCase().replace(/\s+/g, '');

function filter(st) {
  const terms = st.q.toLowerCase().split(/\s+/).filter(Boolean);
  const qNoSpace = norm(st.q);
  let out = all.filter(l => {
    const catName = (cats.find(c => c.id === l.category) || {}).name || '';
    const hay = `${l.title} ${l.unit} ${catName} ${l.description}`.toLowerCase();
    const textOk = !terms.length || terms.every(t => hay.includes(t)) || (l.unit && norm(l.unit) === qNoSpace);
    return textOk
      && (!st.cats.length || st.cats.includes(l.category))
      && (!st.conds.length || st.conds.includes(l.condition))
      && (!st.spots.length || st.spots.includes(l.spot))
      && (st.max >= 100 || l.price <= st.max)
      && (!st.free || l.price === 0);
  });
  if (st.sort === 'low') out.sort((a, b) => a.price - b.price);
  if (st.sort === 'high') out.sort((a, b) => b.price - a.price);
  return out; // "new" keeps the newest-first order from data.js
}

/* ---------- draw results and chips ---------- */
function render() {
  const st = readState();
  const res = filter(st);
  document.getElementById('results').innerHTML = res.length
    ? res.map(card).join('')
    : emptyState('No items match these filters.', '<button class="btn btn-ghost" type="button" id="empty-clear">Clear all filters</button>');
  document.getElementById('empty-clear')?.addEventListener('click', clearAll);
  document.getElementById('count').textContent = `${res.length} item${res.length === 1 ? '' : 's'}`;
  document.getElementById('results-title').textContent = st.q ? `Results for “${st.q}”` : 'All items';
  document.title = (st.q ? `“${st.q}”` : 'Browse items') + ' – Ozford Swap';

  // Removable chips for every active filter
  const chips = [];
  if (st.q) chips.push(['q', '', `“${st.q}”`]);
  st.cats.forEach(v => chips.push(['cat', v, cats.find(c => c.id === v).name]));
  st.conds.forEach(v => chips.push(['cond', v, v]));
  st.spots.forEach(v => chips.push(['spot', v, spots.find(s => s.id === v).name]));
  if (st.max < 100) chips.push(['max', '', `Up to $${st.max}`]);
  if (st.free) chips.push(['free', '', 'Free only']);
  document.getElementById('chips').innerHTML = chips.map(([k, v, label]) =>
    `<button class="chip" type="button" data-k="${k}" data-v="${esc(v)}" aria-label="Remove filter ${esc(label)}">${esc(label)}</button>`).join('');
  document.getElementById('filter-btn-label').textContent = chips.length ? `Filters (${chips.length})` : 'Filters';

  // Keep the URL in step so a search can be shared or bookmarked
  const url = new URL(location);
  st.q ? url.searchParams.set('q', st.q) : url.searchParams.delete('q');
  history.replaceState(null, '', url);
}

function updateCountButton() {
  const n = filter(readState()).length;
  document.getElementById('apply-filters').textContent = `Show ${n} result${n === 1 ? '' : 's'}`;
}

document.getElementById('chips').addEventListener('click', e => {
  const b = e.target.closest('.chip');
  if (!b) return;
  const { k, v } = b.dataset;
  if (k === 'q') qInput.value = '';
  else if (k === 'max') maxInput.value = 100;
  else if (k === 'free') freeBox.checked = false;
  else form.querySelector(`[name=${k}][value="${CSS.escape(v)}"]`).checked = false;
  updateMax();
  render();
});

function clearAll() {
  form.reset(); qInput.value = ''; updateMax(); render(); updateCountButton();
}

/* ---------- events ---------- */
function updateMax() { maxOut.textContent = maxInput.value >= 100 ? 'Any' : '$' + maxInput.value; }

form.addEventListener('input', () => {
  updateMax();
  updateCountButton();
  if (desktop.matches) render(); // live on desktop only
});
document.getElementById('search-form').addEventListener('submit', e => { e.preventDefault(); render(); });
sortSel.addEventListener('change', render);
document.getElementById('clear-filters').addEventListener('click', clearAll);

/* ---------- open / close the sheet or panel ---------- */
const openBtn = document.getElementById('open-filters');
const backdrop = document.getElementById('backdrop');
function openFilters() {
  form.classList.add('open'); backdrop.hidden = false; openBtn.setAttribute('aria-expanded', 'true');
  updateCountButton();
  form.querySelector('input').focus();
}
function closeFilters() {
  form.classList.remove('open'); backdrop.hidden = true; openBtn.setAttribute('aria-expanded', 'false');
  openBtn.focus();
}
openBtn.addEventListener('click', openFilters);
document.getElementById('close-filters').addEventListener('click', closeFilters);
backdrop.addEventListener('click', closeFilters);
document.getElementById('apply-filters').addEventListener('click', () => { render(); closeFilters(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && form.classList.contains('open')) closeFilters(); });
// If the window grows to desktop width while the sheet is open, tidy up
desktop.addEventListener('change', () => { form.classList.remove('open'); backdrop.hidden = true; render(); });

updateMax();
render();
