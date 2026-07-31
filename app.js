/* =====================================================================
   SMART EXPENSE TRACKER — APPLICATION LOGIC
   ---------------------------------------------------------------------
   This file is organized into clear sections:
     1. State & constants
     2. LocalStorage helpers (load/save)
     3. Rendering functions (summary cards, table, charts)
     4. Chart.js setup
     5. Event handlers (form, modal, filters, delete, currency)
     6. Initialization
   Every function is commented so you can follow the data flow:
   user action -> update state -> save to localStorage -> re-render.
   ===================================================================== */

/* ---------------------------------------------------------------------
   1. STATE & CONSTANTS
--------------------------------------------------------------------- */

// The key we use inside localStorage to store all transactions as JSON.
const STORAGE_KEY = "smart-expense-tracker:transactions";
const CURRENCY_KEY = "smart-expense-tracker:currency";

// In-memory copy of all transactions. This mirrors what's in localStorage
// and is what all rendering functions read from directly.
let transactions = [];

// The current currency symbol (defaults to "$", but the user can change it).
let currencySymbol = "$";

// Chart.js instances are kept here so we can destroy & redraw them
// whenever the underlying data changes (Chart.js requires this).
let categoryChartInstance = null;
let trendChartInstance = null;

/* ---------------------------------------------------------------------
   2. LOCALSTORAGE HELPERS
   These are the only two functions that talk to localStorage directly.
   Every other function works with the in-memory `transactions` array
   and calls saveTransactions() whenever it changes something.
--------------------------------------------------------------------- */

/**
 * Reads transactions (and the saved currency) from localStorage into memory.
 * Called once when the page loads.
 */
function loadFromStorage() {
  const raw = localStorage.getItem(STORAGE_KEY);
  transactions = raw ? JSON.parse(raw) : [];

  const savedCurrency = localStorage.getItem(CURRENCY_KEY);
  if (savedCurrency) currencySymbol = savedCurrency;
}

/**
 * Writes the current in-memory `transactions` array back to localStorage.
 * Called after every add/delete so nothing is lost on refresh.
 */
function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

/** Persists the chosen currency symbol so it survives a page reload. */
function saveCurrency() {
  localStorage.setItem(CURRENCY_KEY, currencySymbol);
}

/* ---------------------------------------------------------------------
   3. RENDERING FUNCTIONS
--------------------------------------------------------------------- */

/** Formats a number as money using the currently selected currency symbol. */
function formatMoney(amount) {
  return `${currencySymbol}${Math.abs(amount).toFixed(2)}`;
}

/**
 * Recomputes total balance, total income and total expense from the
 * `transactions` array and writes them into the summary cards.
 */
function renderSummary() {
  const income = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const expense = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  const balance = income - expense;

  document.getElementById("totalBalance").textContent = `${balance < 0 ? "-" : ""}${formatMoney(balance)}`;
  document.getElementById("totalIncome").textContent = formatMoney(income);
  document.getElementById("totalExpense").textContent = formatMoney(expense);

  const incomeCount = transactions.filter((t) => t.type === "income").length;
  const expenseCount = transactions.filter((t) => t.type === "expense").length;
  document.getElementById("incomeCount").textContent = `${incomeCount} ${incomeCount === 1 ? "entry" : "entries"}`;
  document.getElementById("expenseCount").textContent = `${expenseCount} ${expenseCount === 1 ? "entry" : "entries"}`;
}

/**
 * Rebuilds the transactions table body based on the current search text
 * and type filter. Reads directly from the `transactions` array (newest first).
 */
function renderTable() {
  const searchTerm = document.getElementById("searchInput").value.trim().toLowerCase();
  const typeFilter = document.getElementById("filterType").value;

  const rows = [...transactions]
    // Newest transactions first
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    // Apply the type filter (all / income / expense)
    .filter((t) => typeFilter === "all" || t.type === typeFilter)
    // Apply the search box against the description and category
    .filter((t) => {
      if (!searchTerm) return true;
      return (
        t.description.toLowerCase().includes(searchTerm) ||
        t.category.toLowerCase().includes(searchTerm)
      );
    });

  const tbody = document.getElementById("transactionBody");
  tbody.innerHTML = ""; // clear existing rows before re-drawing

  document.getElementById("tableEmpty").style.display = rows.length ? "none" : "block";

  rows.forEach((t) => {
    const tr = document.createElement("tr");

    tr.innerHTML = `
      <td>${escapeHtml(t.description)}</td>
      <td><span class="cat-tag">${escapeHtml(t.category)}</span></td>
      <td>${formatDate(t.date)}</td>
      <td>
        <span class="amount ${t.type === "income" ? "amount--income" : "amount--expense"}">
          ${t.type === "income" ? "+" : "−"}${formatMoney(t.amount)}
        </span>
      </td>
      <td>
        <button class="delete-btn" data-id="${t.id}" aria-label="Delete transaction">
          <i class="ph-trash"></i>
        </button>
      </td>
    `;

    tbody.appendChild(tr);
  });

  // Wire up the delete button for every row we just created.
  tbody.querySelectorAll(".delete-btn").forEach((btn) => {
    btn.addEventListener("click", () => deleteTransaction(btn.dataset.id));
  });
}

/** Escapes user-entered text before injecting it into innerHTML (basic XSS safety). */
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

/** Formats an ISO date string (YYYY-MM-DD) into a friendlier "Jan 5, 2026" style. */
function formatDate(isoDate) {
  const date = new Date(isoDate + "T00:00:00");
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/* ---------------------------------------------------------------------
   4. CHART.JS SETUP
--------------------------------------------------------------------- */

/**
 * Builds/updates the doughnut chart showing expense totals grouped by
 * category. Hides the chart (and shows an empty-state message) if there
 * are no expenses yet.
 */
function renderCategoryChart() {
  const expenses = transactions.filter((t) => t.type === "expense");
  const canvas = document.getElementById("categoryChart");
  const emptyState = document.getElementById("categoryEmpty");

  if (expenses.length === 0) {
    canvas.style.display = "none";
    emptyState.style.display = "block";
    if (categoryChartInstance) {
      categoryChartInstance.destroy();
      categoryChartInstance = null;
    }
    return;
  }

  canvas.style.display = "block";
  emptyState.style.display = "none";

  // Group expenses by category into a { category: totalAmount } map.
  const totalsByCategory = {};
  expenses.forEach((t) => {
    totalsByCategory[t.category] = (totalsByCategory[t.category] || 0) + t.amount;
  });

  const labels = Object.keys(totalsByCategory);
  const data = Object.values(totalsByCategory);

  // A small, ledger-appropriate palette (greens/rusts/neutrals) rather
  // than Chart.js's default rainbow, to stay on-brand.
  const palette = ["#35694C", "#B24B32", "#7A9E86", "#D98A5E", "#4E7A63", "#8C5A3C", "#A9B7AC", "#C97B63"];

  if (categoryChartInstance) categoryChartInstance.destroy();

  categoryChartInstance = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels,
      datasets: [
        {
          data,
          backgroundColor: labels.map((_, i) => palette[i % palette.length]),
          borderColor: "#FFFFFF",
          borderWidth: 2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "right",
          labels: { font: { family: "Inter" }, boxWidth: 12, padding: 12 },
        },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.label}: ${formatMoney(ctx.raw)}`,
          },
        },
      },
    },
  });
}

/**
 * Builds/updates a line chart comparing income vs. expense totals for
 * each of the last 6 calendar months (including months with no data,
 * which show as zero so the trend line stays continuous).
 */
function renderTrendChart() {
  const canvas = document.getElementById("trendChart");

  // Build an array of the last 6 months as { year, month, label } objects.
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      year: d.getFullYear(),
      month: d.getMonth(),
      label: d.toLocaleDateString(undefined, { month: "short" }),
    });
  }

  // Sum income/expense per month bucket.
  const incomeData = months.map(({ year, month }) =>
    transactions
      .filter((t) => t.type === "income")
      .filter((t) => {
        const d = new Date(t.date + "T00:00:00");
        return d.getFullYear() === year && d.getMonth() === month;
      })
      .reduce((sum, t) => sum + t.amount, 0)
  );

  const expenseData = months.map(({ year, month }) =>
    transactions
      .filter((t) => t.type === "expense")
      .filter((t) => {
        const d = new Date(t.date + "T00:00:00");
        return d.getFullYear() === year && d.getMonth() === month;
      })
      .reduce((sum, t) => sum + t.amount, 0)
  );

  if (trendChartInstance) trendChartInstance.destroy();

  trendChartInstance = new Chart(canvas, {
    type: "line",
    data: {
      labels: months.map((m) => m.label),
      datasets: [
        {
          label: "Income",
          data: incomeData,
          borderColor: "#35694C",
          backgroundColor: "rgba(53, 105, 76, 0.12)",
          tension: 0.35,
          fill: true,
          pointRadius: 3,
        },
        {
          label: "Expense",
          data: expenseData,
          borderColor: "#B24B32",
          backgroundColor: "rgba(178, 75, 50, 0.10)",
          tension: 0.35,
          fill: true,
          pointRadius: 3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { font: { family: "Inter" }, boxWidth: 12 } },
        tooltip: {
          callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${formatMoney(ctx.raw)}` },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { callback: (val) => formatMoney(val) },
          grid: { color: "#DADFD2" },
        },
        x: { grid: { display: false } },
      },
    },
  });
}

/** Re-renders every part of the UI. Call this after any data change. */
function renderAll() {
  renderSummary();
  renderTable();
  renderCategoryChart();
  renderTrendChart();
}

/* ---------------------------------------------------------------------
   5. EVENT HANDLERS
--------------------------------------------------------------------- */

/** Adds a new transaction, persists it, and re-renders the whole UI. */
function addTransaction(transaction) {
  transactions.push(transaction);
  saveTransactions();
  renderAll();
}

/** Removes a transaction by its unique id. */
function deleteTransaction(id) {
  transactions = transactions.filter((t) => t.id !== id);
  saveTransactions();
  renderAll();
}

/** Opens the "Add Transaction" modal and focuses the description field. */
function openModal() {
  document.getElementById("modalOverlay").classList.add("is-open");
  document.getElementById("descriptionInput").focus();
}

/** Closes the modal and resets the form so it's blank next time it opens. */
function closeModal() {
  document.getElementById("modalOverlay").classList.remove("is-open");
  document.getElementById("transactionForm").reset();
  setFormType("expense"); // reset the type toggle back to its default
}

/** Switches the Add Transaction form between "expense" and "income" mode. */
function setFormType(type) {
  document.getElementById("typeInput").value = type;
  document.querySelectorAll(".type-toggle__btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.type === type);
  });
}

/** Wires up all static event listeners. Called once during initialization. */
function attachEventListeners() {
  // Open / close the modal
  document.getElementById("openFormBtn").addEventListener("click", openModal);
  document.getElementById("closeFormBtn").addEventListener("click", closeModal);
  document.getElementById("modalOverlay").addEventListener("click", (e) => {
    // Only close if the click was on the dark overlay itself, not the modal card
    if (e.target.id === "modalOverlay") closeModal();
  });

  // Expense / Income toggle buttons inside the form
  document.querySelectorAll(".type-toggle__btn").forEach((btn) => {
    btn.addEventListener("click", () => setFormType(btn.dataset.type));
  });

  // Form submission -> build a transaction object and save it
  document.getElementById("transactionForm").addEventListener("submit", (e) => {
    e.preventDefault(); // stop the browser's default page-reload behavior

    const transaction = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), // unique id
      type: document.getElementById("typeInput").value,
      description: document.getElementById("descriptionInput").value.trim(),
      amount: parseFloat(document.getElementById("amountInput").value),
      date: document.getElementById("dateInput").value,
      category: document.getElementById("categoryInput").value,
    };

    addTransaction(transaction);
    closeModal();
  });

  // Live search + type filter for the table
  document.getElementById("searchInput").addEventListener("input", renderTable);
  document.getElementById("filterType").addEventListener("change", renderTable);

  // Currency selector: updates the symbol used everywhere and re-renders
  document.getElementById("currencySelect").addEventListener("change", (e) => {
    currencySymbol = e.target.value;
    saveCurrency();
    renderAll();
  });

  // "Clear all data" wipes localStorage after a confirmation prompt
  document.getElementById("clearDataBtn").addEventListener("click", () => {
    const confirmed = confirm("This will permanently delete all saved transactions. Continue?");
    if (!confirmed) return;
    transactions = [];
    saveTransactions();
    renderAll();
  });

  // Sidebar nav buttons: only "Dashboard" is a real view in this version,
  // but we still toggle the active state for a polished feel.
  document.querySelectorAll(".nav__item").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".nav__item").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
    });
  });
}

/* ---------------------------------------------------------------------
   6. INITIALIZATION
--------------------------------------------------------------------- */

/** Runs once the DOM is ready: loads saved data and renders the initial UI. */
function init() {
  loadFromStorage();

  // Reflect the saved currency in the <select> element
  document.getElementById("currencySelect").value = currencySymbol;

  // Default the date picker to today, for convenience
  document.getElementById("dateInput").valueAsDate = new Date();

  attachEventListeners();
  renderAll();
}

document.addEventListener("DOMContentLoaded", init);
