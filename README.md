# Smart Expense Tracker

A clean, modern, fully client-side expense tracker. No backend, no build
step, no dependencies to install — open `index.html` in a browser and it
works. All data is saved in your browser's **Local Storage**, so your
transactions are still there the next time you open the app on the same
device/browser.

Built for a Computer Science coursework/portfolio project, but usable as
a real day-to-day budgeting tool.

![tech](https://img.shields.io/badge/HTML-5-orange) ![tech](https://img.shields.io/badge/CSS-3-blue) ![tech](https://img.shields.io/badge/JavaScript-ES6-yellow)

---

## ✨ Features

- **Add income & expense transactions** with description, amount, date, and category
- **Automatic totals**: balance, total income, total expenses
- **Charts** (via Chart.js):
  - Doughnut chart — spending broken down by category
  - Line chart — income vs. expense trend over the last 6 months
- **Search & filter** transactions by keyword or type
- **Delete** any transaction
- **Currency switcher** ($, €, £, ৳, ₹)
- **Persistent storage** — everything is saved to `localStorage`, so a page refresh never loses your data
- **Fully responsive** — sidebar collapses to a compact top bar on mobile
- **Accessible** — visible keyboard focus states, semantic HTML, ARIA labels on icon-only buttons
- **No frameworks, no build tools** — just HTML, CSS, and vanilla JavaScript

---

## 📁 Folder Structure

```
smart-expense-tracker/
├── index.html          # Page markup: layout, summary cards, charts, table, modal form
├── css/
│   └── style.css        # All styling: design tokens, layout, components, responsive rules
├── js/
│   └── app.js            # All application logic: storage, rendering, charts, events
└── README.md            # This file
```

This structure keeps **content (HTML)**, **presentation (CSS)**, and
**behavior (JS)** fully separated — a standard, professional convention
that makes the project easy to navigate and extend.

---

## 📄 File-by-file explanation

### `index.html`
The skeleton of the app. Contains:
- The `<head>`, which loads Google Fonts, the Phosphor icon set, our own
  `style.css`, and the **Chart.js** library from a CDN.
- The **sidebar** (brand, navigation, currency selector, "clear data" button).
- The **main dashboard**: three receipt-style summary cards, two chart
  panels (`<canvas>` elements that Chart.js draws into), and the
  transactions table with a search box and type filter.
- A hidden **modal dialog** containing the "Add Transaction" form, which
  JavaScript shows/hides.
- A single `<script src="js/app.js">` at the very end, so the DOM exists
  before our script tries to attach event listeners to it.

Every section is wrapped in an HTML comment describing its purpose.

### `css/style.css`
All visual design lives here, organized into 10 numbered sections
(design tokens → resets → layout → sidebar → summary cards → charts →
table → modal → buttons → responsive breakpoints). Key ideas:

- **Design tokens** (`:root` CSS variables) define the entire color
  palette, fonts, spacing, and radii in one place — change a variable
  once and it updates everywhere.
- The **summary cards** are styled to look like torn paper receipts
  (a scalloped bottom edge made with a CSS mask, no images required) —
  this is the project's signature visual detail, tying the "expense
  tracker" concept to a real-world ledger/receipt metaphor.
- **Responsive design** uses two breakpoints: one that stacks the two
  charts on tablets, and one that turns the sidebar into a compact
  horizontal bar on phones.

### `js/app.js`
All application behavior, organized into 6 numbered sections:

1. **State & constants** — the in-memory `transactions` array and the
   localStorage keys used to persist it.
2. **LocalStorage helpers** — `loadFromStorage()` and `saveTransactions()`
   are the *only* two functions that touch `localStorage` directly.
3. **Rendering functions** — pure functions that read from the
   `transactions` array and update the DOM: summary totals, the
   transactions table (with search/filter applied), and formatting helpers.
4. **Chart.js setup** — builds the doughnut (by category) and line
   (income vs. expense trend) charts, destroying and recreating them
   whenever the data changes, since Chart.js requires that pattern for
   clean redraws.
5. **Event handlers** — form submission, modal open/close, delete
   buttons, search/filter inputs, currency switching, and "clear all data".
6. **Initialization** — runs once on `DOMContentLoaded`: loads saved
   data, sets sensible defaults (today's date), and renders everything.

The data flow is always the same direction: **user action → update the
`transactions` array → save to localStorage → re-render the UI** —
which keeps the app predictable and easy to reason about.

---

## 🚀 How to run it

No installation needed:

1. Download/clone the `smart-expense-tracker` folder.
2. Double-click `index.html` (or right-click → *Open with* your browser).

That's it — the app runs entirely in your browser.

**Optional (for local development with a live server):**
```bash
# From inside the smart-expense-tracker folder:
npx serve .
# or, with Python installed:
python3 -m http.server 8000
```

---

## 🛠️ Built With

| Technology | Purpose |
|---|---|
| HTML5 | Page structure & semantics |
| CSS3 | Styling, layout (CSS Grid/Flexbox), responsiveness |
| JavaScript (ES6+) | App logic, DOM rendering, localStorage persistence |
| [Chart.js](https://www.chartjs.org/) | Doughnut & line charts (loaded via CDN) |
| [Phosphor Icons](https://phosphoricons.com/) | Icon set (loaded via CDN) |
| Google Fonts | Space Grotesk, Inter, IBM Plex Mono |

---

## 💡 Possible Extensions

Ideas if you want to extend this for a bigger course project:
- Add a monthly budget-limit feature per category (the sidebar already
  has a "Budget" nav placeholder for this)
- Export transactions to CSV/PDF
- Sync data to a real backend + database instead of `localStorage`
- Add user authentication for multi-user support
- Add recurring transactions (e.g. monthly rent auto-added)

---

## 📜 License

Free to use and modify for learning, coursework, or personal projects.
