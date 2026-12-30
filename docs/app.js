const stats = document.getElementById("stats");
const invoiceList = document.getElementById("invoiceList");
const draftList = document.getElementById("draftList");
const policy = document.getElementById("policy");
const resetBtn = document.getElementById("resetBtn");

let state = null;

async function api(path, options) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function rupees(amount) {
  return `${state.shop.currency} ${amount.toLocaleString("en-IN")}`;
}

function render() {
  stats.innerHTML = `
    <article class="stat"><span class="label">${escapeHtml(state.shop.name)}</span><strong>${escapeHtml(rupees(state.totals.outstanding))}</strong><span class="hint">Outstanding</span></article>
    <article class="stat"><span class="label">Overdue invoices</span><strong>${state.totals.overdueCount}</strong><span class="hint">Need a draft review</span></article>
    <article class="stat"><span class="label">Overdue amount</span><strong>${escapeHtml(rupees(state.totals.overdueAmount))}</strong><span class="hint">Unpaid overdue total</span></article>
    <article class="stat"><span class="label">Reviewed drafts</span><strong>${state.totals.reviewedCount}/${state.totals.draftCount}</strong><span class="hint">Still unsent</span></article>
  `;
  policy.textContent = state.sendPolicy;

  invoiceList.innerHTML = state.invoices.map((invoice) => `
    <article class="card invoice-card ${escapeHtml(invoice.aging)}">
      <div>
        <div class="card-kicker"><span class="badge ${escapeHtml(invoice.aging)}">${escapeHtml(invoice.aging)}</span><span class="invoice-id">${escapeHtml(invoice.id)}</span></div>
        <strong class="customer">${escapeHtml(invoice.customer)}</strong>
      </div>
      <div class="amount">${escapeHtml(rupees(invoice.amount))}</div>
      <div class="meta-line">${escapeHtml(invoice.items)} · due ${escapeHtml(invoice.dueDate)}</div>
      <div class="actions">
        ${invoice.status !== "paid" ? `<button type="button" data-draft="${escapeHtml(invoice.id)}">Draft reminder</button>` : ""}
        ${invoice.status !== "paid" ? `<button type="button" class="ghost" data-paid="${escapeHtml(invoice.id)}">Mark paid</button>` : `<span class="muted">Paid in this demo ledger</span>`}
      </div>
    </article>
  `).join("");

  if (!state.drafts.length) {
    draftList.innerHTML = `<div class="empty"><strong>No drafts yet</strong><p class="muted">Choose an unpaid invoice and draft a reminder for review.</p></div>`;
    return;
  }

  draftList.innerHTML = state.drafts.map((draft) => `
    <article class="card" data-draft-card="${escapeHtml(draft.id)}">
      <div class="card-kicker"><span class="badge ${escapeHtml(draft.status)}">${escapeHtml(draft.status)}</span><span class="draft-meta">${escapeHtml(draft.tone)} · ${escapeHtml(draft.invoiceId)}</span></div>
      <strong class="customer">${escapeHtml(draft.customer)}</strong>
      <textarea data-body="${escapeHtml(draft.id)}">${escapeHtml(draft.body)}</textarea>
      <div class="actions">
        <button type="button" data-save="${escapeHtml(draft.id)}">Save edit</button>
        ${draft.status !== "reviewed" ? `<button type="button" class="review" data-review="${escapeHtml(draft.id)}">Mark reviewed</button>` : ""}
      </div>
      <p class="status" data-status="${escapeHtml(draft.id)}"></p>
    </article>
  `).join("");
}

async function refresh() {
  state = await api("/api/state");
  render();
}

invoiceList.addEventListener("click", async (event) => {
  const draftId = event.target.getAttribute("data-draft");
  const paidId = event.target.getAttribute("data-paid");
  if (draftId) {
    state = await api(`/api/invoices/${draftId}/draft`, { method: "POST", body: "{}" });
    render();
    const card = document.querySelector("[data-draft-card]");
    if (card && window.matchMedia("(max-width: 900px)").matches) {
      card.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  if (paidId) {
    state = await api(`/api/invoices/${paidId}/paid`, { method: "POST", body: "{}" });
    render();
  }
});

draftList.addEventListener("click", async (event) => {
  const saveId = event.target.getAttribute("data-save");
  const reviewId = event.target.getAttribute("data-review");
  const id = saveId || reviewId;
  if (!id) return;
  const body = document.querySelector(`[data-body="${id}"]`).value;
  const payload = saveId ? { body } : { body, status: "reviewed" };
  state = await api(`/api/drafts/${id}`, { method: "POST", body: JSON.stringify(payload) });
  render();
  const status = document.querySelector(`[data-status="${id}"]`);
  if (status) status.textContent = reviewId ? "Draft marked reviewed. Nothing was sent." : "Draft saved locally.";
});

resetBtn.addEventListener("click", async () => {
  state = await api("/api/reset", { method: "POST", body: "{}" });
  render();
});

refresh().catch((error) => {
  stats.innerHTML = `<article class="stat"><strong>Could not load demo data</strong><span>${escapeHtml(error.message)}</span></article>`;
});
