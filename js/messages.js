/* messages.js – chat and the meetup card
   - Conversations come from <conversations> in the XML.
   - Sending a message adds a <message> element; proposing or accepting a meetup
     sets the <meetup> element. Both are saved straight away (data.js).
   - The meetup card lets students agree on a campus Swap Spot and a time inside
     the chat, so they never need to swap phone numbers. */
import { getConversations, getSpots, getSpot, addMessage, setMeetup } from './data.js';
import { initPage, esc, money, niceDate, picture, icon, avatar, qs, emptyState } from './ui.js';

const user = await initPage('messages', { requireUser: true, noFooter: true });
if (user) setup();

function setup() {
  const layout = document.getElementById('layout');
  const listEl = document.getElementById('convo-list');
  const threadEl = document.getElementById('thread');
  const wide = window.matchMedia('(min-width: 768px)');
  let current = qs.get('c');

  function drawList() {
    const convos = getConversations(user.id);
    if (!convos.length) {
      listEl.innerHTML = `<li>${emptyState('No messages yet. Find an item and press “Message seller”.', '<a class="btn btn-primary" href="browse.html">Browse items</a>')}</li>`;
      return convos;
    }
    listEl.innerHTML = convos.map(c => {
      const last = c.messages[c.messages.length - 1];
      return `<li><a href="messages.html?c=${c.id}" data-c="${c.id}" ${c.id === current ? 'aria-current="true"' : ''}>
        ${avatar(c.other.name, 44)}
        <span class="convo-text">
          <p><b>${esc(c.other.name)}</b> <span class="small">· ${esc(c.listing.title)}</span></p>
          <p class="small">${last ? esc((last.from === user.id ? 'You: ' : '') + last.text) : 'No messages yet'}</p>
        </span></a></li>`;
    }).join('');
    return convos;
  }

  function drawThread() {
    const convos = getConversations(user.id);
    const c = convos.find(x => x.id === current);
    if (!c) { threadEl.innerHTML = ''; layout.classList.remove('show-thread'); return; }
    layout.classList.add('show-thread');
    const l = c.listing;

    threadEl.innerHTML = `
      <div class="thread">
        <div class="thread-head">
          <a class="icon-btn back-btn" href="messages.html" aria-label="Back to all messages">${icon('back')}</a>
          ${picture(l, '48px')}
          <div style="flex:1;min-width:0">
            <p><b>${esc(c.other.name)}</b> ${c.other.verified ? `<span class="badge badge-verified">${icon('check', 12)} Verified</span>` : ''}</p>
            <p class="small"><a href="item.html?id=${l.id}">${esc(l.title)}</a> · ${money(l.price)}</p>
          </div>
        </div>
        <div class="thread-body" id="thread-body" aria-live="polite">
          ${c.messages.map(m => `<div class="bubble ${m.from === user.id ? 'mine' : ''}">
              <p>${esc(m.text)}</p><time datetime="${m.time}">${niceDate(m.time)}</time></div>`).join('')}
          ${meetupCard(c)}
        </div>
        <form class="composer" id="composer">
          <label class="sr-only" for="msg">Message</label>
          <input id="msg" autocomplete="off" placeholder="Write a message…" maxlength="500">
          <button class="icon-btn" type="submit" aria-label="Send" style="background:var(--navy);color:#fff">${icon('send', 18)}</button>
        </form>
      </div>`;

    const body = document.getElementById('thread-body');
    body.scrollTop = body.scrollHeight;

    document.getElementById('composer').addEventListener('submit', e => {
      e.preventDefault();
      const input = document.getElementById('msg');
      const text = input.value.trim();
      if (!text) return;
      addMessage(c.id, user.id, text);
      redraw();
      document.getElementById('msg').focus();
    });

    // Meetup buttons
    threadEl.querySelector('[data-accept]')?.addEventListener('click', () => {
      setMeetup(c.id, c.meetup.spot, c.meetup.time, c.meetup.by, 'accepted');
      addMessage(c.id, user.id, `Meetup accepted: ${getSpot(c.meetup.spot).name}, ${niceDate(c.meetup.time)}.`);
      redraw();
    });
    threadEl.querySelector('[data-change]')?.addEventListener('click', () => showMeetupForm(c));
    threadEl.querySelector('[data-propose]')?.addEventListener('click', () => showMeetupForm(c));
  }

  function meetupCard(c) {
    const m = c.meetup;
    if (!m) {
      return `<div class="meetup"><h3>${icon('pin', 18)} Meet at a Swap Spot</h3>
        <p class="small">Pick a campus spot and time. Nobody needs to share a phone number.</p>
        <button class="btn btn-accent btn-block" type="button" data-propose>Propose a meetup</button>
        <div id="meetup-form-slot"></div></div>`;
    }
    const spot = getSpot(m.spot);
    const mine = m.by === user.id;
    if (m.status === 'accepted') {
      return `<div class="meetup accepted"><h3>${icon('check', 18)} Meetup confirmed</h3>
        <p><b>${esc(spot.name)}</b><br>${niceDate(m.time)}</p>
        <p class="small">Open ${esc(spot.hours)}. Check the item before you pay.</p></div>`;
    }
    return `<div class="meetup"><h3>${icon('calendar', 18)} Meetup ${mine ? 'proposed by you' : 'proposed'}</h3>
      <p><b>${esc(spot.name)}</b><br>${niceDate(m.time)}</p>
      ${mine
        ? `<p class="small">Waiting for ${esc(c.other.name)} to accept.</p>
           <button class="btn btn-ghost btn-block" type="button" data-change>Change time or place</button>`
        : `<div style="display:flex;gap:8px"><button class="btn btn-success" style="flex:1" type="button" data-accept>Accept</button>
           <button class="btn btn-ghost" style="flex:1" type="button" data-change>Suggest another</button></div>`}
      <div id="meetup-form-slot"></div></div>`;
  }

  function showMeetupForm(c) {
    const slot = document.getElementById('meetup-form-slot');
    // hide the Propose / Accept / Change buttons while the form is open
    slot.closest('.meetup').querySelectorAll('button').forEach(b => { b.hidden = true; });
    // Earliest choice is the next full hour
    const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1);
    const p = n => String(n).padStart(2, '0');
    const min = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:00`;
    slot.innerHTML = `<form class="meetup-form" id="meetup-form" style="margin-top:12px">
      <div class="field" style="margin:0"><label for="m-spot">Swap Spot</label>
        <select id="m-spot">${getSpots().map(s => `<option value="${s.id}" ${s.id === c.listing.spot ? 'selected' : ''}>${esc(s.name)} (${esc(s.hours)})</option>`).join('')}</select></div>
      <div class="field" style="margin:0"><label for="m-time">Date and time</label>
        <input id="m-time" type="datetime-local" min="${min}" value="${min}" required>
        <p class="field-error" id="m-time-error"></p></div>
      <button class="btn btn-primary" type="submit">Send proposal</button>
    </form>`;
    document.getElementById('meetup-form').addEventListener('submit', e => {
      e.preventDefault();
      const t = document.getElementById('m-time');
      if (!t.value || t.value < min) {
        document.getElementById('m-time-error').textContent = 'Choose a time in the future.';
        return;
      }
      const spot = document.getElementById('m-spot').value;
      setMeetup(c.id, spot, t.value, user.id, 'proposed');
      addMessage(c.id, user.id, `Meetup proposed: ${getSpot(spot).name}, ${niceDate(t.value)}.`);
      redraw();
    });
    document.getElementById('m-spot').focus();
  }

  function redraw() { drawList(); drawThread(); }

  // Phones: tapping a chat opens it without reloading
  listEl.addEventListener('click', e => {
    const a = e.target.closest('a[data-c]');
    if (!a) return;
    e.preventDefault();
    current = a.dataset.c;
    history.pushState(null, '', `messages.html?c=${current}`);
    redraw();
  });
  window.addEventListener('popstate', () => { current = new URLSearchParams(location.search).get('c'); redraw(); });

  const convos = drawList();
  // Wider screens show the newest chat straight away
  if (!current && wide.matches && convos.length) current = convos[0].id;
  drawThread();
}
