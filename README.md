# Ozford Swap – working prototype (ICT6400 Assessment 2)

Ozford Swap is a responsive web app for Ozford students to buy, sell, swap and give away
textbooks, furniture and other items. It is built from the Assessment 1 wireframes, mockups
and style guide using **HTML5, CSS3, JavaScript and XML only**. No framework, no build step.

## How to run it

The pages load their data from `data/ozford-swap.xml` with `fetch()`. Browsers block `fetch()`
for files opened by double-clicking (`file://`), so the site must be opened through a local
web server.

| Option | Steps |
|---|---|
| VS Code | Install the **Live Server** extension, right-click `index.html` → *Open with Live Server* |

### Demo account
Press **Sign in** and use `daniel.k@student.ozford.edu.au` (there is a shortcut in the dialog).
Any address ending in `@student.ozford.edu.au` also works and creates a new verified student.
Other addresses (for example Gmail) are rejected.

### Resetting the data
Changes you make (new listings, messages, meetups, moving-out mode) are saved as XML in the
browser's localStorage. **Profile → Reset demo data** goes back to the original XML file.
**Profile → Download data (XML)** saves the current XML, including your changes.

## Pages

| Page | File | What it does |
|---|---|---|
| Home | `index.html` | Hero search, categories, "For your units" textbooks, latest and free items |
| Browse | `browse.html` | Search by item or unit code, filters (sidebar / slide-in panel / bottom sheet), chips, sort |
| Item detail | `item.html?id=l1` | Photo, price, verified seller, Swap Spot safety tip, Message seller, similar items |
| Post an item | `post.html` | Validated form, photo upload with preview, unit code, live preview card |
| Messages | `messages.html` | Split view (tablet/desktop) or list → chat (phone), meetup card to agree a Swap Spot and time |
| Profile | `profile.html` | Profile card, moving-out mode, My listings with Mark reserved / sold / Relist |

## Folder structure

```
ozford-swap/
├── index.html, browse.html, item.html, post.html, messages.html, profile.html
├── css/style.css          mobile-first styles; media queries at 768 px and 1200 px
├── js/
│   ├── data.js            XML data layer: load, read, change and save the XML
│   ├── ui.js              shared header, tab bar, listing card, sign-in dialog, helpers
│   └── home.js, browse.js, item.js, post.js, messages.js, profile.js   (one per page)
├── data/ozford-swap.xml   sample data: categories, Swap Spots, users, listings, conversations
├── img/                   category images at 400 px and 800 px (used with srcset)
└── tests/run-tests.js     optional automated tests (Playwright)
```

## Breakpoints (from the Assessment 1 style guide)

| Breakpoint | Width | Layout |
|---|---|---|
| Mobile (base styles) | 0–767 px | Bottom tab bar, 2-column grid, filters as a full-screen sheet |
| Tablet | 768–1199 px | Top bar with search, 3-column grid, filters as a slide-in panel |
| Desktop | 1200 px and up | Full top bar, 4-column grid in a 1200 px container, filter sidebar |
