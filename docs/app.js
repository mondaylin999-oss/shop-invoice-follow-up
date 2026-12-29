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

function rupees(amount) {
  return `${state.shop.currency} ${amount.toLocaleString("en-IN")}`;
}

function render() {
  stats.innerHTML = `
    <article class="stat"><span class="muted">${state.shop.name}</span><strong>${rupees(state.totals.outstanding)}</strong><span class="muted">Outstanding</span></article>
    <article class="stat"><span class="muted">Overdue invoices</span><strong>${state.totals.overdueCount}</strong></article>
    <article class="stat"><span class="muted">Overdue amount</span><strong>${rupees(state.totals.overdueAmount)}</strong></article>
    <article class="stat"><span class="muted">Reviewed drafts</span><strong>${state.totals.reviewedCount}/${state.totals.draftCount}</strong></article>
  `;
  policy.textContent = state.sendPolicy;

  invoiceList.innerHTML = state.invoices.map((invoice) => `
    <article class="card">
      <div><span class="badge ${invoice.aging}">${invoice.aging}</span> · ${invoice.id}</div>
      <strong>${invoice.customer}</strong>
      <div class="muted">${invoice.items} · ${rupees(invoice.amount)} · due ${invoice.dueDate}</div>
      <div class="actions">
        ${invoice.status !== "paid" ? `<button type="button" data-draft="${invoice.id}">Draft reminder</button>` : ""}
        ${invoice.status !== "paid" ? `<button type="button" class="ghost" data-paid="${invoice.id}">Mark paid</button>` : ""}
      </div>
    </article>
  `).join("");

  if (!state.drafts.length) {
    draftList.innerHTML = `<p class="muted">No drafts yet. Choose an unpaid invoice and draft a reminder for review.</p>`;
    return;
  }

  draftList.innerHTML = state.drafts.map((draft) => `
    <article class="card" data-draft-card="${draft.id}">
      <div><span class="badge ${draft.status}">${draft.status}</span> · ${draft.tone} · ${draft.invoiceId}</div>
      <strong>${draft.customer}</strong>
      <textarea data-body="${draft.id}">${draft.body}</textarea>
      <div class="actions">
        <button type="button" data-save="${draft.id}">Save edit</button>
        ${draft.status !== "reviewed" ? `<button type="button" data-review="${draft.id}">Mark reviewed</button>` : ""}
      </div>
      <p class="status" data-status="${draft.id}"></p>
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
  stats.innerHTML = `<article class="stat"><strong>Could not load demo data</strong><span>${error.message}</span></article>`;
});
