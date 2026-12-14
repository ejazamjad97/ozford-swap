/* profile.js – Profile, My listings and moving-out mode
   - Moving-out mode writes movingOut and discount attributes on the student's <user>
     element. data.js then lowers every one of their prices when listings are read.
   - Mark reserved / sold / relist changes the status attribute of a <listing>.
   - "Download data (XML)" saves the current XML document, including the changes. */
import { getListings, getConversations, getUser, setListingStatus, setMovingOut, exportXml, resetData } from './data.js';
import { initPage, esc, money, picture, avatar, icon, toast, doSignOut, emptyState } from './ui.js';

const user = await initPage('profile', { requireUser: true });
if (user) setup();

function setup() {
  let tab = 'active';
  const $ = id => document.getElementById(id);

  function drawProfile() {
    const me = getUser(user.id);
    const mine = getListings(true).filter(l => l.seller.id === me.id);
    $('profile-card').innerHTML = `
      ${avatar(me.name, 72)}
      <div>
        <h2 style="margin-bottom:4px">${esc(me.name)}</h2>
        ${me.verified ? `<span class="badge badge-verified">${icon('check', 14)} Verified Ozford student</span>` : ''}
        <p class="small muted" style="margin-top:8px">${esc(me.course || 'Ozford student')}${me.units.length ? ' · ' + esc(me.units.join(', ')) : ''}<br>${esc(me.email)}</p>
        <div class="stats">
          <div><b>${mine.filter(l => l.status === 'active').length}</b><span>Active</span></div>
          <div><b>${mine.filter(l => l.status === 'sold').length}</b><span>Sold</span></div>
          <div><b>${getConversations(me.id).length}</b><span>Chats</span></div>
        </div>
      </div>`;

    // Moving-out panel reflects what is stored in the XML
    const on = !!me.movingOut;
    $('move-off').hidden = !on;
    $('move-save').textContent = on ? 'Update' : 'Turn on';
    if (on) {
      $('move-date').value = me.movingOut;
      $('move-discount').value = String(me.discount);
      $('moving-status').innerHTML = `<b>On:</b> all your prices are ${me.discount}% lower and buyers see “pick up by ${new Date(me.movingOut).toLocaleDateString('en-AU', { day: 'numeric', month: 'long' })}”.`;
    } else {
      $('moving-status').textContent = 'Set one pickup deadline and lower all your prices at once.';
    }
  }

  function drawList() {
    const mine = getListings(true).filter(l => l.seller.id === user.id && l.status === tab);
    document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    $('my-list').innerHTML = mine.length ? mine.map(l => `
      <article class="my-row">
        ${picture(l, '(min-width: 768px) 280px, 72px')}
        <div>
          <h3><a href="item.html?id=${l.id}">${esc(l.title)}</a></h3>
          <p><b>${money(l.price)}</b>${l.price !== l.basePrice ? ` <s class="muted">$${l.basePrice}</s>` : ''} · <span class="muted">${esc(l.condition)}</span></p>
        </div>
        <div class="my-actions">
          ${l.status === 'active' ? `
            <button class="btn btn-ghost" type="button" data-act="reserved" data-id="${l.id}">Mark reserved</button>
            <button class="btn btn-primary" type="button" data-act="sold" data-id="${l.id}">Mark sold</button>`
          : `<button class="btn btn-ghost" type="button" data-act="active" data-id="${l.id}">Relist</button>
             ${l.status === 'reserved' ? `<button class="btn btn-primary" type="button" data-act="sold" data-id="${l.id}">Mark sold</button>` : ''}`}
        </div>
      </article>`).join('')
      : emptyState(tab === 'active' ? 'You have no active listings.' : `Nothing ${tab} yet.`);
  }

  // Status buttons (one listener for the whole list)
  $('my-list').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    setListingStatus(b.dataset.id, b.dataset.act);
    toast(b.dataset.act === 'sold' ? 'Marked as sold. Nice work!' : b.dataset.act === 'reserved' ? 'Marked as reserved.' : 'Listing is live again.');
    drawProfile(); drawList();
  });

  document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; drawList(); }));

  // Moving-out mode
  const today = new Date().toISOString().slice(0, 10);
  $('move-date').min = today;
  $('moving-form').addEventListener('submit', e => {
    e.preventDefault();
    const d = $('move-date');
    if (!d.value || d.value < today) {
      $('move-date-error').textContent = 'Choose a date from today onwards.';
      d.setAttribute('aria-invalid', 'true');
      return;
    }
    $('move-date-error').textContent = ''; d.removeAttribute('aria-invalid');
    setMovingOut(user.id, d.value, parseInt($('move-discount').value, 10));
    toast('Moving-out mode is on. Your prices have been lowered.');
    drawProfile(); drawList();
  });
  $('move-off').addEventListener('click', () => {
    setMovingOut(user.id, '', 0);
    toast('Moving-out mode is off. Prices are back to normal.');
    drawProfile(); drawList();
  });

  // Prototype tools
  $('download-xml').addEventListener('click', () => {
    const blob = new Blob([exportXml()], { type: 'application/xml' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'ozford-swap-data.xml' });
    a.click();
    URL.revokeObjectURL(a.href);
  });
  $('reset').addEventListener('click', () => { resetData(); location.href = 'index.html'; });
  $('signout').addEventListener('click', doSignOut);

  drawProfile();
  drawList();
}
