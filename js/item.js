/* item.js – Item detail page
   Layout: gallery 7 / details 5 columns on desktop, gallery above two columns on tablet,
   full-width photo with a sticky "Message seller" bar on phones (see CSS section 8). */
import { getListing, getListings, getSpot, getCategories, startConversation } from './data.js';
import { initPage, card, esc, money, ago, picture, icon, avatar, qs, emptyState, openSignIn, toast } from './ui.js';

const user = await initPage('browse');
const main = document.getElementById('main');
const item = getListing(qs.get('id'));

if (!item) {
  main.innerHTML = emptyState('Sorry, this item could not be found. It may have been removed.', '<a class="btn btn-primary" href="browse.html">Browse items</a>');
} else {
  draw();
}

function draw() {
  const spot = getSpot(item.spot);
  const cat = getCategories().find(c => c.id === item.category);
  const own = user && user.id === item.seller.id;
  const similar = getListings().filter(l => l.id !== item.id && l.category === item.category && l.status === 'active').slice(0, 4);
  document.title = `${item.title} – Ozford Swap`;

  const statusBadge = item.status === 'reserved' ? '<span class="badge badge-reserved">Reserved</span>'
    : item.status === 'sold' ? '<span class="badge badge-sold">Sold</span>' : '';
  const mainAction = own
    ? `<a class="btn btn-ghost btn-block" href="profile.html">Manage in My listings</a>`
    : `<button class="btn btn-primary btn-block" type="button" data-message ${item.status === 'sold' ? 'disabled' : ''}>${icon('chat', 18)} Message seller</button>`;

  main.innerHTML = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="browse.html?cat=${item.category}">${esc(cat ? cat.name : '')}</a> › ${esc(item.title)}</nav>
    <div class="detail-grid">
      <div class="detail-media">
        ${picture(item, '(min-width: 1200px) 680px, (min-width: 768px) 100vw, 100vw')}
      </div>

      <div class="detail-info">
        <h1>${esc(item.title)}</h1>
        <p class="detail-price">${money(item.price)}${item.price !== item.basePrice ? ` <s class="muted small">$${item.basePrice}</s> <span class="badge badge-free">Moving-out price</span>` : ''}</p>
        <div class="tag-row">
          ${item.unit ? `<span class="unit-tag">${esc(item.unit)}</span>` : ''}
          <span class="badge badge-reserved">${esc(item.condition)}</span>
          ${statusBadge}
          <span class="muted small">Posted ${ago(item.posted)}</span>
        </div>
        ${item.seller.movingOut ? `<p class="small"><b>Moving out:</b> pick up by ${new Date(item.seller.movingOut).toLocaleDateString('en-AU', { day: 'numeric', month: 'long' })}</p>` : ''}

        <div class="detail-cols">
          <div>
            <div class="actions-desktop">${mainAction}</div>

            <div class="panel seller">
              ${avatar(item.seller.name, 48)}
              <div>
                <p><b>${esc(item.seller.name)}</b></p>
                <p class="small muted">${esc(item.seller.course || 'Ozford student')}</p>
                ${item.seller.verified ? `<span class="badge badge-verified">${icon('check', 14)} Verified student</span>` : ''}
              </div>
            </div>

            <div class="safety">
              ${icon('shield', 22)}
              <p><b>Meet at ${esc(spot.name)}</b> (${esc(spot.hours)}). Check the item before you pay and keep the chat in Ozford Swap.</p>
            </div>
          </div>

          <div>
            <h2>Details</h2>
            <dl class="facts">
              <dt>Category</dt><dd>${esc(cat ? cat.name : '')}</dd>
              ${item.unit ? `<dt>Unit</dt><dd><a href="browse.html?q=${encodeURIComponent(item.unit)}">${esc(item.unit)} – see all</a></dd>` : ''}
              <dt>Condition</dt><dd>${esc(item.condition)}</dd>
              <dt>Swap Spot</dt><dd>${esc(spot.name)}</dd>
            </dl>
            <h2>Description</h2>
            <p>${esc(item.description)}</p>
            ${own ? '' : `<button class="btn btn-danger-text" type="button" data-report>${icon('flag', 16)} Report this listing</button>`}
          </div>
        </div>
      </div>
    </div>

    ${similar.length ? `<section class="section" aria-labelledby="sim-h">
      <h2 id="sim-h">Similar items</h2>
      <div class="grid">${similar.map(card).join('')}</div>
    </section>` : ''}

    <div class="sticky-bar">
      <p class="price">${money(item.price)}</p>
      ${mainAction}
    </div>`;

  document.body.classList.add('has-sticky');
  main.querySelectorAll('[data-message]').forEach(b => b.addEventListener('click', messageSeller));
  main.querySelector('[data-report]')?.addEventListener('click', () => toast('Thanks. This listing has been sent to Ozford staff for review.'));
}

function messageSeller() {
  if (!user) { openSignIn(); return; }
  const convId = startConversation(item.id, user.id);
  location.href = `messages.html?c=${convId}`;
}

