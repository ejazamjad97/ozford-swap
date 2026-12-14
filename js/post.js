/* post.js – Post an item
   - Uses the HTML5 constraints in the form (required, minlength, pattern, min/max)
     and shows a plain-English message beside each field that fails.
   - Photo: FileReader reads the file, a canvas crops it to 4:3 and shrinks it to
     400 px wide so it is small enough to keep with the XML data.
   - Live preview card updates as the student types.
   - On submit a new <listing> element is added to the XML (data.js addListing). */
import { getCategories, getSpots, addListing } from './data.js';
import { initPage, card, esc } from './ui.js';

const user = await initPage('post', { requireUser: true, noTabbar: true, noFooter: true });
if (user) setup();

function setup() {
  const form = document.getElementById('post-form');
  const f = id => document.getElementById(id);
  let photoData = '';

  f('category').insertAdjacentHTML('beforeend', getCategories().map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join(''));
  f('spot').innerHTML = getSpots().map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('');

  /* ---------- validation messages ---------- */
  const MESSAGES = {
    title: el => el.validity.valueMissing ? 'Give your item a title.' : 'Use at least 5 characters so buyers know what it is.',
    category: () => 'Choose a category.',
    unit: () => 'Unit codes look like ICT6400: three letters then four numbers.',
    price: el => el.validity.valueMissing ? 'Enter a price, or tick "Give it away free".' : 'Price must be between $0 and $500.',
    condition: () => 'Choose the condition.',
    description: el => el.validity.valueMissing ? 'Add a short description.' : 'Please write at least 20 characters.'
  };

  function check(name, show = true) {
    const el = name === 'condition' ? form.querySelector('[name=condition]') : f(name);
    const ok = el.checkValidity();
    if (show) {
      f(name + '-error').textContent = ok ? '' : MESSAGES[name](el);
      if (name !== 'condition') ok ? el.removeAttribute('aria-invalid') : el.setAttribute('aria-invalid', 'true');
    }
    return ok;
  }

  // Check a field when the student leaves it, and clear its error as soon as it is fixed
  ['title', 'category', 'unit', 'price', 'description'].forEach(n => {
    f(n).addEventListener('blur', () => check(n));
    f(n).addEventListener('input', () => { if (f(n).hasAttribute('aria-invalid')) check(n); });
  });

  // Unit codes are always upper case with no spaces
  f('unit').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/\s/g, ''); });

  // "Give it away free" sets the price to 0 and locks the field
  f('free').addEventListener('change', e => {
    f('price').value = e.target.checked ? 0 : '';
    f('price').readOnly = e.target.checked;
    check('price', e.target.checked);
  });

  // Unit code only makes sense for textbooks
  f('category').addEventListener('change', () => {
    const isBook = f('category').value === 'textbooks';
    f('unit').closest('.field').style.opacity = isBook ? 1 : .6;
  });

  /* ---------- photo ---------- */
  f('photo').addEventListener('change', e => {
    const file = e.target.files[0];
    f('photo-error').textContent = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { f('photo-error').textContent = 'Please choose an image file.'; return; }
    if (file.size > 10 * 1024 * 1024) { f('photo-error').textContent = 'That photo is over 10 MB. Try a smaller one.'; return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const W = 400, H = 300, c = document.createElement('canvas');
        c.width = W; c.height = H;
        const scale = Math.max(W / img.width, H / img.height); // cover crop, like object-fit: cover
        const w = img.width * scale, h = img.height * scale;
        c.getContext('2d').drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
        photoData = c.toDataURL('image/jpeg', 0.75);
        f('photo-thumb').src = photoData;
        update();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  /* ---------- live preview and progress ---------- */
  function values() {
    return {
      title: f('title').value.trim(),
      category: f('category').value,
      unit: f('category').value === 'textbooks' ? f('unit').value.trim() : '',
      price: f('price').value === '' ? NaN : parseInt(f('price').value, 10),
      condition: (form.querySelector('[name=condition]:checked') || {}).value || '',
      spot: f('spot').value,
      description: f('description').value.trim(),
      photo: photoData
    };
  }

  function update() {
    const v = values();
    f('desc-count').textContent = `${f('description').value.length} / 500 characters (at least 20)`;
    f('preview-card').innerHTML = card({
      id: 'preview', title: v.title || 'Your item title', price: isNaN(v.price) ? 0 : v.price, basePrice: isNaN(v.price) ? 0 : v.price,
      category: v.category || 'other', unit: v.unit, condition: v.condition || 'Condition', spot: v.spot,
      posted: new Date().toISOString(), status: 'active', photo: v.photo
    }).replace(/href="[^"]*"/, 'href="#preview-h"');

    const done = ['title', 'category', 'price', 'condition', 'description'].filter(n => check(n, false)).length;
    f('progress-fill').style.width = (done / 5 * 100) + '%';
    f('progress-text').textContent = `${done} of 5 required fields done`;
  }
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  update();

  /* ---------- submit ---------- */
  form.addEventListener('submit', e => {
    e.preventDefault();
    const fields = ['title', 'category', 'unit', 'price', 'condition', 'description'];
    const bad = fields.filter(n => !check(n));
    if (bad.length) {
      const first = bad[0] === 'condition' ? form.querySelector('[name=condition]') : f(bad[0]);
      first.focus();
      return;
    }
    const id = addListing(values(), user.id);
    location.href = `item.html?id=${id}`;
  });
}
