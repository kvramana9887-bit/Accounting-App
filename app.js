const STORAGE_KEY_DB = "acct_app_multico_db_v11";
const STORAGE_KEY_ACTIVE = "acct_app_active_co_v11";
const STORAGE_KEY_SEQ = "acct_app_next_co_seq_v11";

const ALL_CATEGORIES = ["Drawings", "Assets", "Expenses", "Liability", "Equity", "Revenue"];
const TODAY_ISO = new Date().toISOString().split("T")[0];

// Default Master Data for every newly created company (alpha-only names)
const DEFAULT_GL = [
  { name: "Equity", category: "Equity" },
  { name: "Drawings", category: "Drawings" },
  { name: "Sales", category: "Revenue" },
  { name: "Purchases", category: "Expenses" },
  { name: "Creditors", category: "Liability" },
  { name: "Debtors", category: "Assets" },
  { name: "Assets", category: "Assets" },
  { name: "Furniture", category: "Assets" },
  { name: "Conveyance", category: "Expenses" },
  { name: "Calculator", category: "Assets" }
];

// Demo/sample transactions — ONLY loaded when explicitly requested
const SAMPLE_TX = [
  { id: 1, date: "2026-12-01", type: "IN", category: "Revenue", account: "Sales", amount: 10000, desc: "Sales receipt" },
  { id: 2, date: "2026-12-01", type: "IN", category: "Equity", account: "Equity", amount: 10000, desc: "Capital introduced" },
  { id: 3, date: "2026-12-02", type: "IN", category: "Liability", account: "Creditors", amount: 4000, desc: "Creditors balance" },
  { id: 4, date: "2026-12-02", type: "OUT", category: "Expenses", account: "Purchases", amount: 6000, desc: "Stock purchase" },
  { id: 5, date: "2026-12-03", type: "OUT", category: "Expenses", account: "Conveyance", amount: 500, desc: "Local travel" },
  { id: 6, date: "2026-12-03", type: "OUT", category: "Assets", account: "Calculator", amount: 600, desc: "Office calculator" },
  { id: 7, date: "2026-12-04", type: "OUT", category: "Assets", account: "Furniture", amount: 12600, desc: "Office furniture" },
  { id: 8, date: "2026-12-04", type: "OUT", category: "Assets", account: "Debtors", amount: 3000, desc: "Debtors receivable" },
  { id: 9, date: "2026-12-05", type: "OUT", category: "Drawings", account: "Drawings", amount: 1300, desc: "Personal drawings" }
];

let companiesDB = JSON.parse(localStorage.getItem(STORAGE_KEY_DB)) || {};
let activeCompanyCode = localStorage.getItem(STORAGE_KEY_ACTIVE) || "";
let nextCompanySeq = parseInt(localStorage.getItem(STORAGE_KEY_SEQ) || "1", 10);
let setupModalMode = "ADD";

// DOM Elements
const companySwitcher = document.getElementById("companySwitcher");
const headerCompany = document.getElementById("headerCompany");
const exportCompanyLabel = document.getElementById("exportCompanyLabel");
const setupModal = document.getElementById("setupModal");
const setupModalTitle = document.getElementById("setupModalTitle");
const companyNameInput = document.getElementById("companyNameInput");
const currencyInput = document.getElementById("currencyInput");
const voiceBanner = document.getElementById("voiceBanner");
const voiceBannerText = document.getElementById("voiceBannerText");

const editTxModal = document.getElementById("editTxModal");
const editTxId = document.getElementById("editTxId");
const editTxType = document.getElementById("editTxType");
const editTxCategory = document.getElementById("editTxCategory");
const editTxAccount = document.getElementById("editTxAccount");
const editTxDate = document.getElementById("editTxDate");
const editTxAmount = document.getElementById("editTxAmount");
const editTxDesc = document.getElementById("editTxDesc");

const txDateInput = document.getElementById("txDate");
const txAccountInput = document.getElementById("txAccount");
const txAccountToggle = document.getElementById("txAccountToggle");
const txAccountMenu = document.getElementById("txAccountMenu");
const txInlineCategory = document.getElementById("txInlineCategory");
const glAccountsListAll = document.getElementById("glAccountsListAll");
const postingHint = document.getElementById("postingHint");
const journalPreview = document.getElementById("journalPreview");
const txDescInput = document.getElementById("txDesc");
const descCount = document.getElementById("descCount");
const dateRangeSelect = document.getElementById("dateRangeSelect");
const customDateInputs = document.getElementById("customDateInputs");
const filterFrom = document.getElementById("filterFrom");
const filterTo = document.getElementById("filterTo");
const reportFilterBar = document.getElementById("reportFilterBar");

function getActiveCompany() {
  return companiesDB[activeCompanyCode] || null;
}

function generateSequentialCode() {
  const code = String(nextCompanySeq).padStart(3, "0");
  nextCompanySeq += 1;
  return code;
}

function saveDB() {
  localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(companiesDB));
  localStorage.setItem(STORAGE_KEY_ACTIVE, activeCompanyCode);
  localStorage.setItem(STORAGE_KEY_SEQ, String(nextCompanySeq));
}

function sanitizeAlpha(str) {
  return (str || "").replace(/[^A-Za-z\s]/g, "").replace(/\s{2,}/g, " ").trimStart();
}

function isValidAlpha(str) {
  const trimmed = (str || "").trim();
  return trimmed.length > 0 && /^[A-Za-z\s]+$/.test(trimmed);
}

document.querySelectorAll(".alpha-only").forEach(input => {
  input.addEventListener("input", () => {
    const cleaned = sanitizeAlpha(input.value);
    if (input.value !== cleaned) input.value = cleaned;
  });
});

function init() {
  txDateInput.value = TODAY_ISO;
  filterFrom.value = TODAY_ISO;
  filterTo.value = TODAY_ISO;
  dateRangeSelect.value = "ALL";
  customDateInputs.classList.add("hidden");

  if (!activeCompanyCode || !companiesDB[activeCompanyCode]) {
    const codes = Object.keys(companiesDB);
    if (codes.length > 0) {
      activeCompanyCode = codes[0];
    } else {
      openCompanyModal("ADD");
    }
  }

  renderCompanySwitcher();
  applyCompanySettings();
  populateAccountDropdown();
  refreshAll();
  applyShortcutTab();
  setupVoiceButtons();
  setupVoiceNavigation();
  setupVoiceSaveButton();
  setupPWA();
}

function renderCompanySwitcher() {
  const codes = Object.keys(companiesDB).sort();
  companySwitcher.innerHTML = codes.map(code => {
    const co = companiesDB[code];
    return `<option value="${code}" ${code === activeCompanyCode ? "selected" : ""}>${co.code} — ${co.name}</option>`;
  }).join("");
}

function applyCompanySettings() {
  const co = getActiveCompany();
  if (!co) {
    headerCompany.textContent = "Accounting App";
    if (exportCompanyLabel) exportCompanyLabel.textContent = "No active company";
    return;
  }
  headerCompany.textContent = `${co.name} (${co.code})`;
  if (exportCompanyLabel) exportCompanyLabel.textContent = `${co.code} — ${co.name}`;
  document.querySelectorAll(".currency-label").forEach(el => {
    el.textContent = co.currency;
  });
}

function formatNum(num) {
  return Number(num || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function getImpactText(cat) {
  if (cat === "Revenue") return "Profit & Loss — Receipt side";
  if (cat === "Liability" || cat === "Equity") return "Balance Sheet — Liabilities side";
  if (cat === "Drawings") return "Balance Sheet — Deduction from Equity";
  if (cat === "Assets") return "Balance Sheet — Assets side";
  if (cat === "Expenses") return "Profit & Loss — Expenses side";
  return "";
}

function getSelectedAccountObj() {
  const co = getActiveCompany();
  if (!co) return null;
  const typed = sanitizeAlpha(txAccountInput.value).trim().toLowerCase();
  if (!typed) return null;
  return co.glMaster.find(g => g.name.toLowerCase() === typed) || null;
}

// Return ALL Account Names from Chart of Accounts (optional text search only)
function getAllAccountsForDropdown(filterText = "") {
  const co = getActiveCompany();
  if (!co) return [];
  const q = filterText.trim().toLowerCase();
  return q
    ? co.glMaster.filter(g => g.name.toLowerCase().includes(q))
    : co.glMaster;
}

function renderAccountMenu(filterText = "") {
  const list = getAllAccountsForDropdown(filterText);
  if (list.length === 0) {
    txAccountMenu.innerHTML = `<div class="combo-empty">New Account Name — select category and click <strong>Add</strong> or <strong>Post</strong>.</div>`;
    return;
  }
  txAccountMenu.innerHTML = list.map(g => `
    <div class="combo-item" data-name="${g.name}" data-cat="${g.category}">
      <span>${g.name}</span>
      <span class="combo-cat">${g.category}</span>
    </div>
  `).join("");

  txAccountMenu.querySelectorAll(".combo-item").forEach(item => {
    item.addEventListener("mousedown", (e) => {
      e.preventDefault();
      txAccountInput.value = item.dataset.name;
      txInlineCategory.value = item.dataset.cat;
      txAccountMenu.classList.add("hidden");
      updatePostingHintAndPreview();
    });
  });
}

function populateAccountDropdown(selectedName = "") {
  const co = getActiveCompany();
  if (!co) {
    txAccountMenu.innerHTML = "";
    return;
  }
  const txType = document.querySelector('input[name="txType"]:checked').value;
  glAccountsListAll.innerHTML = co.glMaster.map(g => `<option value="${g.name}">`).join("");

  if (selectedName) {
    txAccountInput.value = selectedName;
  } else {
    txAccountInput.value = "";
  }

  const acctObj = getSelectedAccountObj();
  txInlineCategory.value = acctObj
    ? acctObj.category
    : (txType === "IN" ? "Revenue" : "Expenses");

  renderAccountMenu("");
  updatePostingHintAndPreview();
}

function updatePostingHintAndPreview() {
  const txType = document.querySelector('input[name="txType"]:checked').value;
  const acctObj = getSelectedAccountObj();
  const typedName = sanitizeAlpha(txAccountInput.value).trim();
  const displayCat = acctObj ? acctObj.category : txInlineCategory.value;
  const acctName = acctObj ? acctObj.name : (typedName || "[Account Name]");

  postingHint.textContent = getImpactText(displayCat);

  if (txType === "IN") {
    journalPreview.innerHTML = `<strong>Journal Entry:</strong><br>Cash A/c <strong>Debit</strong> (increases Cash Balance)<br>${acctName} <strong>Credit</strong>`;
  } else {
    journalPreview.innerHTML = `<strong>Journal Entry:</strong><br>${acctName} <strong>Debit</strong><br>Cash A/c <strong>Credit</strong> (reduces Cash Balance)`;
  }
}

function getNetCashBalance(list) {
  return list.reduce((bal, t) => t.type === "IN" ? bal + Number(t.amount) : bal - Number(t.amount), 0);
}

function getFilteredTransactions() {
  const co = getActiveCompany();
  if (!co) return [];
  const mode = dateRangeSelect.value;
  if (mode === "ALL") return co.transactions;

  const today = new Date().toISOString().split("T")[0];
  let from = "";
  let to = "";

  if (mode === "DAILY") {
    from = today;
    to = today;
  } else if (mode === "WEEKLY") {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    from = d.toISOString().split("T")[0];
    to = today;
  } else if (mode === "MONTHLY") {
    const d = new Date();
    from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
    to = today;
  } else {
    from = filterFrom.value;
    to = filterTo.value;
  }

  return co.transactions.filter(t => {
    if (from && t.date < from) return false;
    if (to && t.date > to) return false;
    return true;
  });
}

function getDateRangeLabel() {
  const mode = dateRangeSelect.value;
  if (mode === "CUSTOM") return `from ${filterFrom.value} to ${filterTo.value}`;
  if (mode === "DAILY") return "Daily";
  if (mode === "WEEKLY") return "Weekly";
  if (mode === "MONTHLY") return "Monthly";
  return "All Dates";
}

function refreshAll() {
  renderRecentTx();
  renderGLMatrix();
  renderPnL();
  renderBalanceSheet();
  renderTrialBalance();
  renderCashBook();
  populateAccountDropdown(txAccountInput.value);
}

function renderRecentTx() {
  const co = getActiveCompany();
  const tbody = document.querySelector("#recentTxTable tbody");
  if (!co || co.transactions.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="center hint" style="padding:16px;">No transactions posted yet for ${co ? co.name : "this company"}.</td></tr>`;
    return;
  }
  const sorted = [...co.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  tbody.innerHTML = sorted.slice(0, 20).map(t => {
    const entryText = t.type === "IN"
      ? `Dr Cash / Cr ${t.account}`
      : `Dr ${t.account} / Cr Cash`;
    return `
      <tr>
        <td>${t.date}</td>
        <td><strong>${t.account}</strong><br><small class="hint">${entryText}${t.desc ? " • " + t.desc : ""}</small></td>
        <td><span class="badge ${t.type === "IN" ? "badge-in" : "badge-out"}">${t.type === "IN" ? "Receipt" : "Payment"}</span></td>
        <td class="num">${formatNum(t.amount)}</td>
        <td class="center">
          <div class="action-btns">
            <button class="edit-btn" onclick="openEditTx(${t.id})" title="Edit Entry">✎</button>
            <button class="del-btn" onclick="deleteTx(${t.id})" title="Delete Entry">✕</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

function populateEditCategories(typeVal, selectedCat) {
  const cats = typeVal === "IN"
    ? ["Liability", "Equity", "Revenue"]
    : ["Drawings", "Assets", "Expenses"];
  editTxCategory.innerHTML = cats.map(c =>
    `<option value="${c}" ${c === selectedCat ? "selected" : ""}>${c}</option>`
  ).join("");
}

window.openEditTx = function(id) {
  const co = getActiveCompany();
  if (!co) return;
  const tx = co.transactions.find(t => t.id === id);
  if (!tx) return;
  editTxId.value = tx.id;
  editTxType.value = tx.type;
  populateEditCategories(tx.type, tx.category);
  editTxAccount.value = tx.account;
  editTxDate.value = tx.date;
  editTxAmount.value = tx.amount;
  editTxDesc.value = tx.desc || "";
  editTxModal.classList.remove("hidden");
};

editTxType.addEventListener("change", () => {
  populateEditCategories(editTxType.value, editTxType.value === "IN" ? "Revenue" : "Expenses");
});

document.getElementById("cancelEditBtn").addEventListener("click", () => {
  editTxModal.classList.add("hidden");
});

document.getElementById("editTxForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const co = getActiveCompany();
  if (!co) return;
  const id = Number(editTxId.value);
  const idx = co.transactions.findIndex(t => t.id === id);
  if (idx === -1) return;

  const newType = editTxType.value;
  const newCat = editTxCategory.value;
  const newAccount = sanitizeAlpha(editTxAccount.value).trim();
  const newDate = editTxDate.value;
  const newAmount = parseFloat(editTxAmount.value);
  const newDesc = editTxDesc.value.trim().slice(0, 30);

  if (!isValidAlpha(newAccount)) {
    alert("Account Name must contain letters only (no numbers).");
    return;
  }
  if (!newAmount) return;

  co.transactions[idx] = {
    ...co.transactions[idx],
    type: newType,
    category: newCat,
    account: newAccount,
    date: newDate,
    amount: newAmount,
    desc: newDesc
  };

  const glIdx = co.glMaster.findIndex(g => g.name.toLowerCase() === newAccount.toLowerCase());
  if (glIdx === -1) {
    co.glMaster.push({ name: newAccount, category: newCat });
  } else {
    co.glMaster[glIdx].category = newCat;
  }

  saveDB();
  refreshAll();
  editTxModal.classList.add("hidden");
});

window.deleteTx = function(id) {
  const co = getActiveCompany();
  if (!co) return;
  co.transactions = co.transactions.filter(t => t.id !== id);
  saveDB();
  refreshAll();
};

function renderGLMatrix() {
  const co = getActiveCompany();
  const tbody = document.querySelector("#glMatrixTable tbody");
  if (!co) {
    tbody.innerHTML = "";
    return;
  }
  tbody.innerHTML = co.glMaster.map((gl, idx) => `
    <tr>
      <td><strong>${gl.name}</strong></td>
      ${ALL_CATEGORIES.map(cat => `
        <td class="center">
          <input type="radio" name="gl_cat_${idx}" value="${cat}" ${gl.category === cat ? "checked" : ""}
            onchange="updateGlCategory(${idx}, '${cat}')" />
        </td>
      `).join("")}
    </tr>
  `).join("");
}

window.updateGlCategory = function(idx, newCat) {
  const co = getActiveCompany();
  if (!co) return;
  co.glMaster[idx].category = newCat;
  saveDB();
  refreshAll();
};

function groupDoubleEntry(list) {
  const map = {};
  list.forEach(t => {
    const amt = Number(t.amount);
    if (!map[t.account]) {
      map[t.account] = { account: t.account, category: t.category, dr: 0, cr: 0 };
    }
    if (t.type === "IN") map[t.account].cr += amt;
    else map[t.account].dr += amt;
  });
  return Object.values(map);
}

// ---------- Report Builders ----------

function getPnLData() {
  const grouped = groupDoubleEntry(getFilteredTransactions());
  const revenues = grouped.filter(g => g.category === "Revenue");
  const expenses = grouped.filter(g => g.category === "Expenses");
  const totalRev = revenues.reduce((s, r) => s + (r.cr - r.dr), 0);
  const totalExp = expenses.reduce((s, e) => s + (e.dr - e.cr), 0);
  const diff = totalRev - totalExp;

  const rows = [];
  revenues.forEach(r => rows.push([r.account, "", r.cr - r.dr]));
  expenses.forEach(e => rows.push([e.account, e.dr - e.cr, ""]));
  if (revenues.length > 0 || expenses.length > 0) {
    if (diff >= 0) rows.push(["Profit", diff, ""]);
    else rows.push(["Loss", "", Math.abs(diff)]);
  }
  const grandTotal = Math.max(totalRev, totalExp);
  return {
    sheetName: "Profit & Loss",
    title: "Profit & Loss a/c",
    headers: ["Account Name", "Expenses", "Revenue"],
    rows,
    totals: [["Total", grandTotal, grandTotal]]
  };
}

function getBSData() {
  const filtered = getFilteredTransactions();
  const grouped = groupDoubleEntry(filtered);
  const assets = grouped.filter(g => g.category === "Assets");
  const liabilities = grouped.filter(g => g.category === "Liability");
  const totalEquity = grouped.filter(g => g.category === "Equity").reduce((s, g) => s + (g.cr - g.dr), 0);
  const totalDrawings = grouped.filter(g => g.category === "Drawings").reduce((s, g) => s + (g.dr - g.cr), 0);
  const equityNet = totalEquity - totalDrawings;
  const totalRev = grouped.filter(g => g.category === "Revenue").reduce((s, g) => s + (g.cr - g.dr), 0);
  const totalExp = grouped.filter(g => g.category === "Expenses").reduce((s, g) => s + (g.dr - g.cr), 0);
  const profit = totalRev - totalExp;
  const netCash = getNetCashBalance(filtered);

  const rows = [];
  let sumAssets = 0;
  let sumLiab = 0;

  if (filtered.length > 0 && netCash !== 0) {
    if (netCash > 0) {
      sumAssets += netCash;
      rows.push(["Cash", netCash, ""]);
    } else {
      sumLiab += Math.abs(netCash);
      rows.push(["Cash (Overdraft)", "", Math.abs(netCash)]);
    }
  }
  assets.forEach(a => {
    const net = a.dr - a.cr;
    sumAssets += net;
    rows.push([a.account, net, ""]);
  });
  liabilities.forEach(l => {
    const net = l.cr - l.dr;
    sumLiab += net;
    rows.push([l.account, "", net]);
  });
  if (totalEquity !== 0 || totalDrawings !== 0) {
    sumLiab += equityNet;
    rows.push(["Equity Less Drawings", "", equityNet]);
  }
  if (profit !== 0) {
    sumLiab += profit;
    rows.push(["Profit & Surplus", "", profit]);
  }
  return {
    sheetName: "Balance Sheet",
    title: "Balance Sheet",
    headers: ["Account Name", "Assets", "Liabilities"],
    rows,
    totals: [["Total", sumAssets, sumLiab]]
  };
}

function getTBData() {
  const filtered = getFilteredTransactions();
  const grouped = groupDoubleEntry(filtered);
  const rows = [];
  let sumDr = 0;
  let sumCr = 0;

  if (filtered.length > 0) {
    grouped.forEach(g => {
      const net = g.dr - g.cr;
      const drVal = net > 0 ? net : "";
      const crVal = net < 0 ? Math.abs(net) : "";
      if (drVal !== "") sumDr += drVal;
      if (crVal !== "") sumCr += crVal;
      rows.push([g.account, drVal, crVal]);
    });
    const netCash = getNetCashBalance(filtered);
    if (netCash !== 0) {
      if (netCash > 0) {
        sumDr += netCash;
        rows.push(["Cash", netCash, ""]);
      } else {
        sumCr += Math.abs(netCash);
        rows.push(["Cash", "", Math.abs(netCash)]);
      }
    }
  }
  return {
    sheetName: "Trial Balance",
    title: "Trial Balance",
    headers: ["Account Name", "Debit", "Credit"],
    rows,
    totals: [["Total", sumDr, sumCr]]
  };
}

function getCBData() {
  const filtered = getFilteredTransactions().sort((a, b) => a.date.localeCompare(b.date));
  const rows = [];
  let sumIn = 0;
  let sumOut = 0;

  filtered.forEach(t => {
    const amt = Number(t.amount);
    if (t.type === "IN") {
      sumIn += amt;
      rows.push([t.date, t.account, t.desc || "-", amt, ""]);
    } else {
      sumOut += amt;
      rows.push([t.date, t.account, t.desc || "-", "", amt]);
    }
  });

  const totals = [["", "", "Total", sumIn, sumOut]];
  if (filtered.length > 0) {
    const netCash = sumIn - sumOut;
    if (netCash >= 0) {
      totals.push(["", "", "Closing Cash Balance (Dr)", netCash, ""]);
    } else {
      totals.push(["", "", "Closing Cash Balance (Cr / Overdraft)", "", Math.abs(netCash)]);
    }
  }
  return {
    sheetName: "Cash Book",
    title: "Cash Book (Receipts & Payments)",
    headers: ["Date", "Account Name", "Note", "Debit (Receipt)", "Credit (Payment)"],
    rows,
    totals
  };
}

function getReportByKey(key) {
  if (key === "pnl") return getPnLData();
  if (key === "bs") return getBSData();
  if (key === "tb") return getTBData();
  if (key === "cb") return getCBData();
  return null;
}

// Render Functions
function renderPnL() {
  const co = getActiveCompany();
  const label = co ? `${co.code} — ${co.name}` : "Company";
  const curr = co ? co.currency : "INR";
  document.getElementById("pnlHeading").textContent = `${label} — Profit & Loss a/c: ${getDateRangeLabel()} (${curr})`;
  const data = getPnLData();

  const tbody = document.querySelector("#pnlTable tbody");
  tbody.innerHTML = data.rows.length === 0
    ? `<tr><td colspan="3" class="center hint" style="padding:14px;">No P & L transactions for this period.</td></tr>`
    : data.rows.map(r => `<tr><td>${r[0] === "Profit" || r[0] === "Loss" ? `<strong>${r[0]}</strong>` : r[0]}</td><td class="num">${r[1] !== "" ? formatNum(r[1]) : ""}</td><td class="num">${r[2] !== "" ? formatNum(r[2]) : ""}</td></tr>`).join("");

  document.querySelector("#pnlTable tfoot").innerHTML =
    `<tr><td>Total</td><td class="num">${formatNum(data.totals[0][1])}</td><td class="num">${formatNum(data.totals[0][2])}</td></tr>`;
}

function renderBalanceSheet() {
  const co = getActiveCompany();
  const label = co ? `${co.code} — ${co.name}` : "Company";
  const curr = co ? co.currency : "INR";
  document.getElementById("bsHeading").textContent = `${label} — Balance Sheet: ${getDateRangeLabel()} (${curr})`;
  const data = getBSData();

  const tbody = document.querySelector("#bsTable tbody");
  tbody.innerHTML = data.rows.length === 0
    ? `<tr><td colspan="3" class="center hint" style="padding:14px;">No Balance Sheet data for this period.</td></tr>`
    : data.rows.map(r => `<tr><td>${r[0].startsWith("Cash") ? `<strong>${r[0]}</strong>` : r[0]}</td><td class="num">${r[1] !== "" ? formatNum(r[1]) : ""}</td><td class="num">${r[2] !== "" ? formatNum(r[2]) : ""}</td></tr>`).join("");

  document.querySelector("#bsTable tfoot").innerHTML =
    `<tr><td>Total</td><td class="num">${formatNum(data.totals[0][1])}</td><td class="num">${formatNum(data.totals[0][2])}</td></tr>`;
}

function renderTrialBalance() {
  const co = getActiveCompany();
  const label = co ? `${co.code} — ${co.name}` : "Company";
  const curr = co ? co.currency : "INR";
  document.getElementById("tbHeading").textContent = `${label} — Trial Balance: ${getDateRangeLabel()} (${curr})`;
  const data = getTBData();

  const tbody = document.querySelector("#tbTable tbody");
  tbody.innerHTML = data.rows.length === 0
    ? `<tr><td colspan="3" class="center hint" style="padding:14px;">No Trial Balance data for this period.</td></tr>`
    : data.rows.map(r => `<tr><td>${r[0] === "Cash" ? `<strong>${r[0]}</strong>` : r[0]}</td><td class="num">${r[1] !== "" ? formatNum(r[1]) : ""}</td><td class="num">${r[2] !== "" ? formatNum(r[2]) : ""}</td></tr>`).join("");

  document.querySelector("#tbTable tfoot").innerHTML =
    `<tr><td>Total</td><td class="num">${formatNum(data.totals[0][1])}</td><td class="num">${formatNum(data.totals[0][2])}</td></tr>`;
}

function renderCashBook() {
  const co = getActiveCompany();
  const label = co ? `${co.code} — ${co.name}` : "Company";
  const curr = co ? co.currency : "INR";
  document.getElementById("cbHeading").textContent = `${label} — Cash Book: ${getDateRangeLabel()} (${curr})`;
  const data = getCBData();

  const tbody = document.querySelector("#cbTable tbody");
  tbody.innerHTML = data.rows.length === 0
    ? `<tr><td colspan="5" class="center hint" style="padding:14px;">No Cash Book entries for this period.</td></tr>`
    : data.rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td class="num">${r[3] !== "" ? formatNum(r[3]) : ""}</td><td class="num">${r[4] !== "" ? formatNum(r[4]) : ""}</td></tr>`).join("");

  document.querySelector("#cbTable tfoot").innerHTML = data.totals.map(t =>
    `<tr><td colspan="3">${t[2]}</td><td class="num">${t[3] !== "" ? formatNum(t[3]) : ""}</td><td class="num">${t[4] !== "" ? formatNum(t[4]) : ""}</td></tr>`
  ).join("");
}

// ---------- Excel & PDF Export Functions ----------

window.exportSingleReportExcel = function(key) {
  if (!window.XLSX) {
    alert("Excel library (SheetJS) failed to load. Check your internet connection.");
    return;
  }
  const co = getActiveCompany();
  if (!co) return alert("Please add/select a company first.");
  const rep = getReportByKey(key);
  if (!rep) return;

  const sheetData = [
    [`${co.code} - ${co.name}`],
    [`${rep.title} | ${getDateRangeLabel()} | Currency: ${co.currency}`],
    [],
    rep.headers,
    ...rep.rows,
    ...rep.totals
  ];
  const ws = window.XLSX.utils.aoa_to_sheet(sheetData);
  const wb = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(wb, ws, rep.sheetName);
  window.XLSX.writeFile(wb, `${co.code}_${rep.sheetName.replace(/\s+/g, "_")}.xlsx`);
};

window.exportAllReportsExcel = function() {
  if (!window.XLSX) {
    alert("Excel library (SheetJS) failed to load. Check your internet connection.");
    return;
  }
  const co = getActiveCompany();
  if (!co) return alert("Please add/select a company first.");

  const wb = window.XLSX.utils.book_new();
  ["pnl", "bs", "tb", "cb"].forEach(key => {
    const rep = getReportByKey(key);
    const sheetData = [
      [`${co.code} - ${co.name}`],
      [`${rep.title} | ${getDateRangeLabel()} | Currency: ${co.currency}`],
      [],
      rep.headers,
      ...rep.rows,
      ...rep.totals
    ];
    const ws = window.XLSX.utils.aoa_to_sheet(sheetData);
    window.XLSX.utils.book_append_sheet(wb, ws, rep.sheetName);
  });
  window.XLSX.writeFile(wb, `${co.code}_All_Financial_Reports.xlsx`);
};

function writeReportToPDF(doc, co, rep, startY) {
  doc.setFontSize(13);
  doc.setTextColor(2, 132, 199);
  doc.text(`${co.code} - ${co.name}`, 14, startY);
  doc.setFontSize(10);
  doc.setTextColor(50, 50, 50);
  doc.text(`${rep.title} | ${getDateRangeLabel()} | Currency: ${co.currency}`, 14, startY + 6);

  const formattedBody = rep.rows.map(r => r.map(cell => (typeof cell === "number" ? formatNum(cell) : cell)));
  const formattedFoot = rep.totals.map(r => r.map(cell => (typeof cell === "number" ? formatNum(cell) : cell)));

  doc.autoTable({
    startY: startY + 10,
    head: [rep.headers],
    body: formattedBody.length ? formattedBody : [["No data for this period"]],
    foot: formattedFoot,
    theme: "grid",
    headStyles: { fillColor: [2, 132, 199] },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" }
  });
}

window.exportSingleReportPDF = function(key) {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert("PDF library (jsPDF) failed to load. Check your internet connection.");
    return;
  }
  const co = getActiveCompany();
  if (!co) return alert("Please add/select a company first.");
  const rep = getReportByKey(key);
  if (!rep) return;

  const doc = new window.jspdf.jsPDF();
  writeReportToPDF(doc, co, rep, 16);
  doc.save(`${co.code}_${rep.sheetName.replace(/\s+/g, "_")}.pdf`);
};

window.exportAllReportsPDF = function() {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert("PDF library (jsPDF) failed to load. Check your internet connection.");
    return;
  }
  const co = getActiveCompany();
  if (!co) return alert("Please add/select a company first.");

  const doc = new window.jspdf.jsPDF();
  ["pnl", "bs", "tb", "cb"].forEach((key, idx) => {
    if (idx > 0) doc.addPage();
    writeReportToPDF(doc, co, getReportByKey(key), 16);
  });
  doc.save(`${co.code}_All_Financial_Reports.pdf`);
};

// ---------- Company Modal Helpers ----------
function openCompanyModal(mode) {
  setupModalMode = mode;
  if (mode === "ADD") {
    setupModalTitle.textContent = "Add New Company";
    companyNameInput.value = "";
    currencyInput.value = "INR";
  } else {
    const co = getActiveCompany();
    if (!co) return openCompanyModal("ADD");
    setupModalTitle.textContent = `Edit Company (${co.code})`;
    companyNameInput.value = co.name;
    currencyInput.value = co.currency;
  }
  setupModal.classList.remove("hidden");
}

document.getElementById("addCompanyBtn").addEventListener("click", () => openCompanyModal("ADD"));
document.getElementById("settingsBtn").addEventListener("click", () => openCompanyModal("EDIT"));
document.getElementById("cancelSetupBtn").addEventListener("click", () => {
  if (getActiveCompany()) setupModal.classList.add("hidden");
});

companySwitcher.addEventListener("change", () => {
  activeCompanyCode = companySwitcher.value;
  saveDB();
  applyCompanySettings();
  populateAccountDropdown("");
  refreshAll();
});

document.getElementById("saveSetupBtn").addEventListener("click", () => {
  const name = companyNameInput.value.trim();
  const currency = currencyInput.value.trim().toUpperCase() || "INR";

  if (!name) {
    alert("Please enter a Company Name.");
    companyNameInput.focus();
    return;
  }

  if (setupModalMode === "ADD") {
    const code = generateSequentialCode();
    companiesDB[code] = {
      code,
      name,
      currency,
      glMaster: DEFAULT_GL.map(g => ({ ...g })),
      transactions: []
    };
    activeCompanyCode = code;
  } else {
    companiesDB[activeCompanyCode].name = name;
    companiesDB[activeCompanyCode].currency = currency;
  }

  saveDB();
  renderCompanySwitcher();
  applyCompanySettings();
  populateAccountDropdown("");
  refreshAll();
  setupModal.classList.add("hidden");
});

document.getElementById("resetSampleBtn").addEventListener("click", () => {
  const co = getActiveCompany();
  if (!co) return;
  co.glMaster = DEFAULT_GL.map(g => ({ ...g }));
  co.transactions = SAMPLE_TX.map(t => ({ ...t }));
  filterFrom.value = "2026-12-01";
  filterTo.value = "2026-12-05";
  dateRangeSelect.value = "CUSTOM";
  customDateInputs.classList.remove("hidden");
  saveDB();
  refreshAll();
  setupModal.classList.add("hidden");
});

// Transaction Form & Account Combo Listeners
document.querySelectorAll('input[name="txType"]').forEach(r => {
  r.addEventListener("change", () => populateAccountDropdown(txAccountInput.value));
});

txAccountInput.addEventListener("focus", () => {
  const exactMatch = getSelectedAccountObj();
  renderAccountMenu(exactMatch ? "" : txAccountInput.value);
  txAccountMenu.classList.remove("hidden");
});

txAccountInput.addEventListener("input", () => {
  const acctObj = getSelectedAccountObj();
  if (acctObj) {
    txInlineCategory.value = acctObj.category;
  }
  renderAccountMenu(txAccountInput.value);
  txAccountMenu.classList.remove("hidden");
  updatePostingHintAndPreview();
});

txAccountInput.addEventListener("change", () => {
  const acctObj = getSelectedAccountObj();
  if (acctObj) {
    txInlineCategory.value = acctObj.category;
  }
  updatePostingHintAndPreview();
});

txInlineCategory.addEventListener("change", updatePostingHintAndPreview);

txAccountToggle.addEventListener("click", () => {
  if (txAccountMenu.classList.contains("hidden")) {
    renderAccountMenu("");
    txAccountMenu.classList.remove("hidden");
    txAccountInput.focus();
  } else {
    txAccountMenu.classList.add("hidden");
  }
});

document.addEventListener("click", (e) => {
  if (!e.target.closest(".combo-wrapper")) {
    txAccountMenu.classList.add("hidden");
  }
});

document.getElementById("inlineAddGlBtn").addEventListener("click", () => {
  const co = getActiveCompany();
  if (!co) return;
  const name = sanitizeAlpha(txAccountInput.value).trim();
  const cat = txInlineCategory.value;
  if (!isValidAlpha(name)) {
    alert("Account Name must contain letters only (no numbers).");
    return;
  }

  const existing = co.glMaster.find(g => g.name.toLowerCase() === name.toLowerCase());
  if (!existing) {
    co.glMaster.push({ name, category: cat });
  } else {
    existing.category = cat;
  }

  const targetType = ["Liability", "Equity", "Revenue"].includes(cat) ? "IN" : "OUT";
  document.querySelector(`input[name="txType"][value="${targetType}"]`).checked = true;

  saveDB();
  txAccountMenu.classList.add("hidden");
  renderGLMatrix();
  populateAccountDropdown(name);
});

txDescInput.addEventListener("input", () => {
  descCount.textContent = txDescInput.value.length;
});

document.getElementById("txForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const co = getActiveCompany();
  if (!co) {
    openCompanyModal("ADD");
    return;
  }
  const type = document.querySelector('input[name="txType"]:checked').value;
  const date = txDateInput.value;
  const name = sanitizeAlpha(txAccountInput.value).trim();
  const amount = parseFloat(document.getElementById("txAmount").value);
  const desc = txDescInput.value.trim().slice(0, 30);

  if (!isValidAlpha(name)) {
    alert("Account Name must contain letters only (no numbers).");
    return;
  }
  if (!amount) return;

  let accountObj = co.glMaster.find(g => g.name.toLowerCase() === name.toLowerCase());
  if (!accountObj) {
    accountObj = { name, category: txInlineCategory.value };
    co.glMaster.push(accountObj);
  }

  co.transactions.push({
    id: Date.now(),
    date,
    type,
    category: accountObj.category,
    account: accountObj.name,
    amount,
    desc
  });

  saveDB();
  txAccountInput.value = "";
  document.getElementById("txAmount").value = "";
  txDescInput.value = "";
  descCount.textContent = "0";
  txAccountMenu.classList.add("hidden");
  updatePostingHintAndPreview();
  refreshAll();
});

document.getElementById("addGlBtn").addEventListener("click", () => {
  const co = getActiveCompany();
  if (!co) return;
  const name = sanitizeAlpha(document.getElementById("newGlName").value).trim();
  const category = document.getElementById("newGlCategory").value;
  if (!isValidAlpha(name)) {
    alert("Account Name must contain letters only (no numbers).");
    return;
  }
  if (!co.glMaster.some(g => g.name.toLowerCase() === name.toLowerCase())) {
    co.glMaster.push({ name, category });
    saveDB();
    document.getElementById("newGlName").value = "";
    refreshAll();
  }
});

// Tab Switching
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");

    const showFilter = ["pnlTab", "bsTab", "tbTab", "cbTab", "exportTab"].includes(btn.dataset.tab);
    reportFilterBar.classList.toggle("hidden", !showFilter);
  });
});

dateRangeSelect.addEventListener("change", () => {
  customDateInputs.classList.toggle("hidden", dateRangeSelect.value !== "CUSTOM");
  refreshAll();
});
filterFrom.addEventListener("change", refreshAll);
filterTo.addEventListener("change", refreshAll);

// ---------- Voice Command Logic (Retained for future activation) ----------
function setupVoiceSaveButton() {
  const voiceSaveBtn = document.getElementById("voiceSaveBtn");
  if (!voiceSaveBtn) return;
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  voiceSaveBtn.addEventListener("click", () => {
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    voiceSaveBtn.classList.add("listening");
    voiceBannerText.textContent = 'Listening... say "Save" or "Cancel"';
    voiceBanner.classList.remove("hidden");

    recognition.onresult = (event) => {
      const spoken = event.results[0][0].transcript.trim().toLowerCase();
      if (spoken.includes("save") || spoken.includes("ok") || spoken.includes("done")) {
        document.getElementById("saveSetupBtn").click();
      } else if (spoken.includes("cancel") || spoken.includes("close")) {
        document.getElementById("cancelSetupBtn").click();
      }
    };
    recognition.onend = () => {
      voiceSaveBtn.classList.remove("listening");
      setTimeout(() => voiceBanner.classList.add("hidden"), 1800);
    };
    recognition.start();
  });
}

function setupVoiceButtons() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  document.querySelectorAll(".mic-btn:not(#voiceNavBtn):not(#voiceSaveBtn)").forEach(btn => {
    btn.addEventListener("click", () => {
      if (!SpeechRecognition) return;
      const targetEl = document.getElementById(btn.dataset.target);
      const mode = btn.dataset.mode;
      if (!targetEl) return;

      const recognition = new SpeechRecognition();
      recognition.lang = "en-IN";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      btn.classList.add("listening");
      voiceBannerText.textContent = "Listening... speak now";
      voiceBanner.classList.remove("hidden");

      recognition.onresult = (event) => {
        const spoken = event.results[0][0].transcript.trim();
        if (mode === "alpha") {
          targetEl.value = sanitizeAlpha(spoken).trim();
          targetEl.dispatchEvent(new Event("input"));
        } else if (mode === "number") {
          const num = spoken.replace(/[^0-9.]/g, "");
          if (num) targetEl.value = num;
        } else if (mode === "code") {
          targetEl.value = spoken.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
        } else {
          targetEl.value = spoken.slice(0, targetEl.maxLength > 0 ? targetEl.maxLength : 200);
          targetEl.dispatchEvent(new Event("input"));
        }
      };
      recognition.onend = () => {
        btn.classList.remove("listening");
        setTimeout(() => voiceBanner.classList.add("hidden"), 1800);
      };
      recognition.start();
    });
  });
}

function setupVoiceNavigation() {
  const voiceNavBtn = document.getElementById("voiceNavBtn");
  if (!voiceNavBtn) return;
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  voiceNavBtn.addEventListener("click", () => {
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    voiceNavBtn.classList.add("listening");
    voiceBannerText.textContent = "Listening for screen name...";
    voiceBanner.classList.remove("hidden");

    recognition.onresult = (event) => {
      const spoken = event.results[0][0].transcript.trim().toLowerCase();
      let targetTab = null;
      if (spoken.includes("journal")) targetTab = "entryTab";
      else if (spoken.includes("account")) targetTab = "glTab";
      else if (spoken.includes("profit") || spoken.includes("p and l") || spoken.includes("p&l") || spoken.includes("pnl")) targetTab = "pnlTab";
      else if (spoken.includes("balance")) targetTab = "bsTab";
      else if (spoken.includes("trial")) targetTab = "tbTab";
      else if (spoken.includes("cash")) targetTab = "cbTab";
      else if (spoken.includes("download") || spoken.includes("export") || spoken.includes("excel") || spoken.includes("pdf")) targetTab = "exportTab";

      if (targetTab) {
        const btn = document.querySelector(`.tab-btn[data-tab="${targetTab}"]`);
        if (btn) btn.click();
      }
    };
    recognition.onend = () => {
      voiceNavBtn.classList.remove("listening");
      setTimeout(() => voiceBanner.classList.add("hidden"), 2200);
    };
    recognition.start();
  });
}

// ---------- PWA Registration, Install Prompt & Shortcut Handling ----------
function applyShortcutTab() {
  const params = new URLSearchParams(window.location.search);
  const tabId = params.get("tab");
  if (!tabId) return;
  const targetBtn = document.querySelector(`.tab-btn[data-tab="${tabId}"]`);
  if (targetBtn) targetBtn.click();
}

function setupPWA() {
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.protocol === "http:")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((err) => {
        console.warn("Service worker registration failed:", err);
      });
    });
  }

  const installBtn = document.getElementById("installAppBtn");
  if (!installBtn) return;

  let deferredInstallPrompt = null;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBtn.classList.remove("hidden");
  });

  installBtn.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try {
      const choice = await deferredInstallPrompt.userChoice;
      if (choice && choice.outcome === "accepted") {
        installBtn.classList.add("hidden");
      }
    } finally {
      deferredInstallPrompt = null;
    }
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    installBtn.classList.add("hidden");
  });
}

init();