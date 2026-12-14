/* home.js – Home page: categories, "For your units", latest and free items */
import { getCategories, getListings } from './data.js';
import { initPage, card, esc } from './ui.js';

const user = await initPage('home');
const listings = getListings().filter(l => l.status === 'active');

// Category chips, each with its listing count
document.getElementById('categories').innerHTML = getCategories().map(c => {
  const n = listings.filter(l => l.category === c.id).length;
  return `<a class="cat-tile" href="browse.html?cat=${c.id}">
    <img src="img/${c.image}-400.png" alt="" width="36" height="36">${esc(c.name)} <span class="muted">${n}</span></a>`;
}).join('');

// "For your units": textbooks tagged with the signed-in student's units.
// Visitors who are not signed in see the newest textbooks instead.
const unitBooks = user && user.units.length
  ? listings.filter(l => l.unit && user.units.includes(l.unit))
  : listings.filter(l => l.category === 'textbooks');
document.getElementById('units-h').textContent = user && user.units.length
  ? `For your units (${user.units.join(', ')})` : 'Textbooks for Ozford units';
document.getElementById('unit-grid').innerHTML = unitBooks.slice(0, 4).map(card).join('');
if (!unitBooks.length) document.getElementById('units-section').hidden = true;

document.getElementById('latest-grid').innerHTML = listings.slice(0, 8).map(card).join('');
document.getElementById('free-grid').innerHTML = listings.filter(l => l.price === 0).slice(0, 4).map(card).join('');
