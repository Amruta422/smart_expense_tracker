const STORAGE_KEY = "smartExpenseTracker.transactions";
const THEME_KEY = "smartExpenseTracker.theme";

const categories = {
  expense: ["Food", "Bills", "Shopping", "Travel", "Health", "Education", "Rent", "Other"],
  income: ["Salary", "Freelance", "Gift", "Investment", "Other"]
};

const chartColors = ["#5b6ee1", "#25b47e", "#f2b84b", "#e45667", "#35b7d4", "#9b6ee8", "#ff8a4c", "#4fc3a1"];

const elements = {
  form: document.querySelector("#expenseForm"),
  titleInput: document.querySelector("#titleInput"),
  amountInput: document.querySelector("#amountInput"),
  typeInput: document.querySelector("#typeInput"),
  categoryInput: document.querySelector("#categoryInput"),
  dateInput: document.querySelector("#dateInput"),
  submitButton: document.querySelector("#submitButton"),
  balanceValue: document.querySelector("#balanceValue"),
  incomeValue: document.querySelector("#incomeValue"),
  expenseValue: document.querySelector("#expenseValue"),
  transactionCount: document.querySelector("#transactionCount"),
  transactionBody: document.querySelector("#transactionBody"),
  emptyState: document.querySelector("#emptyState"),
  searchInput: document.querySelector("#searchInput"),
  filterCategory: document.querySelector("#filterCategory"),
  filterType: document.querySelector("#filterType"),
  sortInput: document.querySelector("#sortInput"),
  categoryChart: document.querySelector("#categoryChart"),
  categoryLegend: document.querySelector("#categoryLegend"),
  monthLabel: document.querySelector("#monthLabel"),
  updatedAt: document.querySelector("#updatedAt"),
  themeToggle: document.querySelector("#themeToggle"),
  exportButton: document.querySelector("#exportButton"),
  openModalButton: document.querySelector("#openModalButton")
};

let transactions = loadTransactions();
let editingId = null;

function loadTransactions() {
  const savedValue = localStorage.getItem(STORAGE_KEY);
  let saved = null;

  try {
    saved = JSON.parse(savedValue || "null");
  } catch {
    saved = null;
  }

  if (Array.isArray(saved)) {
    return saved;
  }

  return [
    createTransaction("Monthly Salary", 45000, "income", "Salary", today(-6)),
    createTransaction("Groceries", 2400, "expense", "Food", today(-5)),
    createTransaction("Internet Bill", 799, "expense", "Bills", today(-3)),
    createTransaction("Metro Card", 600, "expense", "Travel", today(-2))
  ];
}

function createTransaction(title, amount, type, category, date) {
  const browserCrypto = window.crypto || {};

  return {
    id: browserCrypto.randomUUID ? browserCrypto.randomUUID() : String(Date.now() + Math.random()),
    title,
    amount: Number(amount),
    type,
    category,
    date
  };
}

function today(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value);
}

function formatDate(dateString) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(`${dateString}T00:00:00`));
}

function updateCategoryOptions() {
  const type = elements.typeInput.value;
  elements.categoryInput.innerHTML = categories[type]
    .map((category) => `<option value="${category}">${category}</option>`)
    .join("");
}

function updateFilterOptions() {
  const allCategories = [...new Set(Object.values(categories).flat())];
  elements.filterCategory.innerHTML = [
    `<option value="all">All Categories</option>`,
    ...allCategories.map((category) => `<option value="${category}">${category}</option>`)
  ].join("");
}

function getCurrentMonthTransactions() {
  const now = new Date();
  return transactions.filter((transaction) => {
    const date = new Date(`${transaction.date}T00:00:00`);
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  });
}

function calculateTotals(list = getCurrentMonthTransactions()) {
  return list.reduce(
    (totals, transaction) => {
      totals[transaction.type] += transaction.amount;
      return totals;
    },
    { income: 0, expense: 0 }
  );
}

function getFilteredTransactions() {
  const search = elements.searchInput.value.trim().toLowerCase();
  const category = elements.filterCategory.value;
  const type = elements.filterType.value;
  const sort = elements.sortInput.value;

  return transactions
    .filter((transaction) => {
      const matchesSearch = transaction.title.toLowerCase().includes(search);
      const matchesCategory = category === "all" || transaction.category === category;
      const matchesType = type === "all" || transaction.type === type;
      return matchesSearch && matchesCategory && matchesType;
    })
    .sort((a, b) => {
      if (sort === "oldest") return new Date(a.date) - new Date(b.date);
      if (sort === "highest") return b.amount - a.amount;
      if (sort === "lowest") return a.amount - b.amount;
      return new Date(b.date) - new Date(a.date);
    });
}

function renderSummary() {
  const monthly = getCurrentMonthTransactions();
  const totals = calculateTotals(monthly);
  const balance = totals.income - totals.expense;

  elements.balanceValue.textContent = formatCurrency(balance);
  elements.incomeValue.textContent = formatCurrency(totals.income);
  elements.expenseValue.textContent = formatCurrency(totals.expense);
  elements.transactionCount.textContent = String(transactions.length);
  elements.monthLabel.textContent = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(new Date());
  elements.updatedAt.textContent = `Updated ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
}

function renderTransactions() {
  const filtered = getFilteredTransactions();
  elements.emptyState.style.display = filtered.length ? "none" : "block";

  elements.transactionBody.innerHTML = filtered
    .map((transaction) => {
      const sign = transaction.type === "income" ? "+" : "-";
      const amountClass = transaction.type === "income" ? "amount-income" : "amount-expense";

      return `
        <tr>
          <td>
            <span class="transaction-title">${transaction.title}</span>
            <span class="transaction-type">${transaction.type}</span>
          </td>
          <td>${transaction.category}</td>
          <td>${formatDate(transaction.date)}</td>
          <td class="${amountClass}">${sign} ${formatCurrency(transaction.amount)}</td>
          <td>
            <button class="edit-button" type="button" data-action="edit" data-id="${transaction.id}" title="Edit">Edit</button>
            <button class="delete-button" type="button" data-action="delete" data-id="${transaction.id}" title="Delete">Del</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function renderChart() {
  const monthlyExpenses = getCurrentMonthTransactions().filter((transaction) => transaction.type === "expense");
  const totalsByCategory = monthlyExpenses.reduce((acc, transaction) => {
    acc[transaction.category] = (acc[transaction.category] || 0) + transaction.amount;
    return acc;
  }, {});

  const entries = Object.entries(totalsByCategory);
  const canvas = elements.categoryChart;
  const ctx = canvas.getContext("2d");
  const center = canvas.width / 2;
  const radius = 116;
  const total = entries.reduce((sum, [, amount]) => sum + amount, 0);

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!entries.length) {
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--muted");
    ctx.font = "18px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("No expenses yet", center, center);
    elements.categoryLegend.innerHTML = `<p class="empty-state" style="display:block">Add expenses to see category analytics.</p>`;
    return;
  }

  let startAngle = -Math.PI / 2;
  entries.forEach(([category, amount], index) => {
    const angle = (amount / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(center, center);
    ctx.arc(center, center, radius, startAngle, startAngle + angle);
    ctx.closePath();
    ctx.fillStyle = chartColors[index % chartColors.length];
    ctx.fill();
    startAngle += angle;
  });

  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(center, center, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";

  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--text");
  ctx.font = "700 18px Segoe UI";
  ctx.textAlign = "center";
  ctx.fillText(formatCurrency(total), center, center + 6);

  elements.categoryLegend.innerHTML = entries
    .map(([category, amount], index) => {
      const percent = Math.round((amount / total) * 100);
      return `
        <div class="legend-item">
          <span class="legend-dot" style="background:${chartColors[index % chartColors.length]}"></span>
          <span>${category}</span>
          <strong>${formatCurrency(amount)} - ${percent}%</strong>
        </div>
      `;
    })
    .join("");
}

function render() {
  saveTransactions();
  renderSummary();
  renderTransactions();
  renderChart();
}

function resetForm() {
  editingId = null;
  elements.form.reset();
  elements.dateInput.value = today();
  elements.typeInput.value = "expense";
  updateCategoryOptions();
  elements.submitButton.textContent = "Add Transaction";
}

function handleSubmit(event) {
  event.preventDefault();

  const transaction = createTransaction(
    elements.titleInput.value.trim(),
    elements.amountInput.value,
    elements.typeInput.value,
    elements.categoryInput.value,
    elements.dateInput.value
  );

  if (editingId) {
    transactions = transactions.map((item) => (item.id === editingId ? { ...transaction, id: editingId } : item));
  } else {
    transactions.unshift(transaction);
  }

  resetForm();
  render();
}

function handleTableClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = button.dataset.id;
  const action = button.dataset.action;

  if (action === "delete") {
    transactions = transactions.filter((transaction) => transaction.id !== id);
    render();
    return;
  }

  const transaction = transactions.find((item) => item.id === id);
  if (!transaction) return;

  editingId = id;
  elements.titleInput.value = transaction.title;
  elements.amountInput.value = transaction.amount;
  elements.typeInput.value = transaction.type;
  updateCategoryOptions();
  elements.categoryInput.value = transaction.category;
  elements.dateInput.value = transaction.date;
  elements.submitButton.textContent = "Update Transaction";
  elements.titleInput.focus();
}

function applyTheme() {
  const theme = localStorage.getItem(THEME_KEY);
  document.body.classList.toggle("dark", theme === "dark");
  elements.themeToggle.textContent = theme === "dark" ? "Light" : "Dark";
}

function toggleTheme() {
  const isDark = document.body.classList.toggle("dark");
  localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
  elements.themeToggle.textContent = isDark ? "Light" : "Dark";
  renderChart();
}

function bindEvents() {
  elements.form.addEventListener("submit", handleSubmit);
  elements.typeInput.addEventListener("change", updateCategoryOptions);
  elements.transactionBody.addEventListener("click", handleTableClick);
  [elements.searchInput, elements.filterCategory, elements.filterType, elements.sortInput].forEach((element) => {
    element.addEventListener("input", renderTransactions);
  });
  elements.themeToggle.addEventListener("click", toggleTheme);
  elements.exportButton.addEventListener("click", () => window.print());
  elements.openModalButton.addEventListener("click", () => {
    elements.form.scrollIntoView({ behavior: "smooth", block: "start" });
    elements.titleInput.focus();
  });
}

function init() {
  elements.dateInput.value = today();
  updateCategoryOptions();
  updateFilterOptions();
  applyTheme();
  bindEvents();
  render();
}

init();
