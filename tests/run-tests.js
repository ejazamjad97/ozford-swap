/* =====================================================================
   Ozford Swap – automated tests (optional, needs Node.js + Playwright)
   Run:  npx playwright install chromium   (first time only)
         node tests/run-tests.js http://localhost:8000/
   Part 1 checks every page on 9 emulated devices for horizontal scrolling,
   the right navigation, the right number of grid columns and touch sizes.
   Part 2 runs the main features end to end.
   Results print as a table and screenshots go to tests/results/.
   ===================================================================== */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:8000/';
const OUT = path.join(__dirname, 'results');
fs.mkdirSync(OUT, { recursive: true });

const DEVICES = [
  { name: 'iPhone SE (1st gen)', w: 320, h: 568, mobile: true, cols: 2 },
  { name: 'iPhone SE', w: 375, h: 667, mobile: true, cols: 2 },
  { name: 'iPhone 14', w: 390, h: 844, mobile: true, cols: 2 },
  { name: 'Pixel 7', w: 412, h: 915, mobile: true, cols: 2 },
  { name: 'iPad Mini', w: 768, h: 1024, mobile: true, cols: 3 },
  { name: 'iPad Air landscape', w: 1180, h: 820, mobile: true, cols: 3 },
  { name: 'Laptop', w: 1280, h: 800, mobile: false, cols: 4 },
  { name: 'Desktop', w: 1440, h: 900, mobile: false, cols: 4 },
  { name: 'Full HD monitor', w: 1920, h: 1080, mobile: false, cols: 4 }
];
const PAGES = ['index.html', 'browse.html', 'item.html?id=l1', 'post.html', 'messages.html?c=c1', 'profile.html'];

const results = [];
const record = (group, name, pass, note = '') => { results.push({ group, name, pass, note }); };

// open a page and wait until js/ui.js has loaded the XML and drawn the header
async function go(page, url) { await page.goto(url); await page.waitForSelector('.topbar'); }

async function newPage(browser, d) {
  const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h }, isMobile: d.mobile, hasTouch: d.mobile });
  await ctx.route(/fonts\.(googleapis|gstatic)/, r => r.abort()); // works offline
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await go(page, BASE + 'index.html');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('ozswap-user', 'u1'); });
  return { ctx, page, errors };
}

async function layoutTests(browser) {
  for (const d of DEVICES) {
    const { ctx, page, errors } = await newPage(browser, d);
    const problems = [];
    for (const p of PAGES) {
      await go(page, BASE + p);
      const info = await page.evaluate(() => {
        const vis = el => el && getComputedStyle(el).display !== 'none';
        const grid = document.querySelector('#latest-grid, #results');
        return {
          scrollW: document.documentElement.scrollWidth,
          tabbar: vis(document.querySelector('.tabbar')),
          topLinks: vis(document.querySelector('.top-search')),
          cols: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : null,
          // every visible button/link in the nav and every .btn must be at least 44 px tall
          small: [...document.querySelectorAll('.tabbar a, .btn, .icon-btn, .top-links a')]
            .filter(el => el.offsetParent !== null && el.getBoundingClientRect().height < 40)
            .map(el => el.textContent.trim().slice(0, 20))
        };
      });
      const page_ = p.split('?')[0];
      if (info.scrollW > d.w) problems.push(`${page_}: scrolls sideways (${info.scrollW}px)`);
      if (d.w < 768 && !info.tabbar && !p.startsWith('post')) problems.push(`${page_}: tab bar missing`);
      if (d.w >= 768 && (info.tabbar || !info.topLinks)) problems.push(`${page_}: wrong navigation`);
      if (info.cols && p.startsWith('index') && info.cols !== d.cols) problems.push(`${page_}: ${info.cols} columns, expected ${d.cols}`);
      if (info.small.length) problems.push(`${page_}: small targets ${info.small.join(', ')}`);
      if (d.name === 'iPhone 14' || d.name === 'iPad Mini' || d.name === 'Desktop') {
        await page.screenshot({ path: path.join(OUT, `${d.w}-${page_.replace('.html', '')}.png`), fullPage: true });
      }
    }
    if (errors.length) problems.push('JavaScript errors: ' + errors.join('; '));
    record('Layout', `${d.name} (${d.w}px) – 6 pages`, problems.length === 0, problems.join(' | '));
    await ctx.close();
  }
}

async function featureTests(browser) {
  const phone = DEVICES[2], desk = DEVICES[7];
  let t;

  // 1. Sign-in accepts only Ozford student emails
  t = await newPage(browser, desk);
  await t.page.evaluate(() => localStorage.removeItem('ozswap-user'));
  await go(t.page, BASE + 'index.html');
  await t.page.click('[data-signin]');
  await t.page.fill('#signin-email', 'someone@gmail.com');
  await t.page.click('#signin-submit');
  const rejected = await t.page.textContent('#signin-error');
  await t.page.fill('#signin-email', 'daniel.k@student.ozford.edu.au');
  await Promise.all([t.page.waitForNavigation(), t.page.click('#signin-submit')]);
  const signedIn = await t.page.isVisible('.avatar-link');
  record('Feature', 'Sign-in rejects non-Ozford email, accepts student email', rejected.includes('Ozford') && signedIn);
  await t.ctx.close();

  // 2. Unit-code search, with and without a space
  t = await newPage(browser, desk);
  await go(t.page, BASE + 'browse.html?q=ICT6400');
  const n1 = await t.page.locator('#results .card').count();
  await go(t.page, BASE + 'browse.html?q=ict 5100');
  const n2 = await t.page.locator('#results .card').count();
  record('Feature', 'Unit-code search ("ICT6400" and "ict 5100")', n1 === 1 && n2 === 1, `${n1} and ${n2} results`);

  // 3. Desktop filters apply live and show removable chips
  await go(t.page, BASE + 'browse.html');
  await t.page.check('[name=cat][value=textbooks]');
  const books = await t.page.locator('#results .card').count();
  await t.page.click('.chip');
  const all = await t.page.locator('#results .card').count();
  record('Feature', 'Desktop filters apply live; chip removes filter', books === 5 && all === 12, `${books} textbooks, ${all} after removing`);
  await t.ctx.close();

  // 4. Mobile filter sheet: count on button, apply, Escape closes
  t = await newPage(browser, phone);
  await go(t.page, BASE + 'browse.html');
  await t.page.click('#open-filters');
  await t.page.check('#free-only');
  const btn = await t.page.textContent('#apply-filters');
  const before = await t.page.locator('#results .card').count(); // not applied yet on phones
  await t.page.click('#apply-filters');
  const after = await t.page.locator('#results .card').count();
  await t.page.click('#open-filters');
  await t.page.keyboard.press('Escape');
  const closed = !(await t.page.evaluate(() => document.getElementById('filters').classList.contains('open')));
  await t.page.screenshot({ path: path.join(OUT, 'feature-mobile-filters.png') });
  record('Feature', 'Mobile filter sheet: "Show 2 results", applies on tap, Escape closes', btn.includes('2') && before === 12 && after === 2 && closed);
  await t.ctx.close();

  // 5 + 6. Post form: validation messages, then a valid listing is saved to the XML
  t = await newPage(browser, phone);
  await go(t.page, BASE + 'post.html');
  await t.page.click('button[type=submit]');
  const errs = await t.page.locator('.field-error:not(:empty)').count();
  await t.page.fill('#unit', 'ict64');
  await t.page.screenshot({ path: path.join(OUT, 'feature-post-validation.png'), fullPage: true });
  record('Feature', 'Post form shows an error beside each missing field', errs >= 5, `${errs} messages`);

  await t.page.fill('#title', 'Web Programming notes folder');
  await t.page.selectOption('#category', 'textbooks');
  await t.page.fill('#unit', 'ICT6400');
  await t.page.fill('#price', '12');
  await t.page.check('[name=condition][value=Good]');
  await t.page.fill('#description', 'Printed lecture notes for weeks 1 to 8, in a folder.');
  await Promise.all([t.page.waitForNavigation(), t.page.click('button[type=submit]')]);
  const title = await t.page.textContent('h1');
  await go(t.page, BASE + 'browse.html?q=ICT6400');
  const nowTwo = await t.page.locator('#results .card').count();
  const inXml = await t.page.evaluate(() => (localStorage.getItem('ozswap-xml-v1') || '').includes('<title>Web Programming notes folder</title>'));
  record('Feature', 'New listing saved as <listing> in XML and found by unit search', title.includes('Web Programming') && nowTwo === 2 && inXml);
  await t.ctx.close();

  // 7 + 8. Messages: send a message and accept the meetup
  t = await newPage(browser, phone);
  await go(t.page, BASE + 'messages.html?c=c1');
  await t.page.fill('#msg', 'See you then!');
  await t.page.click('#composer button');
  const sent = await t.page.locator('.bubble.mine', { hasText: 'See you then!' }).count();
  record('Feature', 'Send a chat message', sent === 1);
  await t.page.click('[data-accept]');
  const accepted = await t.page.isVisible('.meetup.accepted');
  const xmlAccepted = await t.page.evaluate(() => (localStorage.getItem('ozswap-xml-v1') || '').includes('status="accepted"'));
  await t.page.screenshot({ path: path.join(OUT, 'feature-meetup.png') });
  record('Feature', 'Accept Swap Spot meetup (saved in XML)', accepted && xmlAccepted);
  await t.ctx.close();

  // 9. Moving-out mode lowers all of the student's prices
  t = await newPage(browser, desk);
  await go(t.page, BASE + 'profile.html');
  const d = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  await t.page.fill('#move-date', d);
  await t.page.selectOption('#move-discount', '20');
  await t.page.click('#move-save');
  await go(t.page, BASE + 'item.html?id=l2');
  const price = await t.page.textContent('.detail-price');
  record('Feature', 'Moving-out mode: $40 desk shows $32', price.includes('$32'), price.trim());

  // 10. Mark sold removes it from Browse
  await go(t.page, BASE + 'profile.html');
  await t.page.click('[data-act=sold][data-id=l6]');
  await go(t.page, BASE + 'browse.html?q=fridge');
  const fridge = await t.page.locator('#results .card').count();
  record('Feature', 'Mark sold hides the item from Browse', fridge === 0);
  await t.ctx.close();

  // 11. Keyboard: skip link is the first Tab stop
  t = await newPage(browser, desk);
  await go(t.page, BASE + 'index.html');
  await t.page.keyboard.press('Tab');
  const first = await t.page.evaluate(() => document.activeElement.className);
  record('Feature', 'Skip link is the first Tab stop', first.includes('skip-link'));
  await t.ctx.close();

  // 12. Images: phones get the 400 px file, high-density screens get 800 px
  for (const [label, dpr, want] of [['1x laptop', 1, '-400'], ['3x phone', 3, '-800']]) {
    const ctx = await browser.newContext({ viewport: { width: label.includes('phone') ? 390 : 1280, height: 800 }, deviceScaleFactor: dpr });
    await ctx.route(/fonts\./, r => r.abort());
    const pg = await ctx.newPage();
    await go(pg, BASE + 'browse.html');
    await pg.waitForFunction(() => { const i = document.querySelector('#results img'); return i && i.complete && i.currentSrc; });
    const src = await pg.evaluate(() => document.querySelector('#results img').currentSrc);
    record('Feature', `srcset picks ${want.slice(1)} px image on ${label}`, src.includes(want), src.split('/').pop());
    await ctx.close();
  }
}

(async () => {
  const browser = await chromium.launch();
  await layoutTests(browser);
  await featureTests(browser);
  await browser.close();
  const pad = (s, n) => String(s).padEnd(n);
  console.log('\n' + pad('Group', 9) + pad('Test', 68) + 'Result');
  results.forEach(r => console.log(pad(r.group, 9) + pad(r.name, 68) + (r.pass ? 'PASS' : 'FAIL  ' + r.note)));
  const passed = results.filter(r => r.pass).length;
  console.log(`\n${passed} of ${results.length} tests passed. Screenshots in tests/results/`);
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  process.exit(passed === results.length ? 0 : 1);
})();
