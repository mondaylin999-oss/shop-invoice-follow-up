const express = require("express");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 3019;
const ROOT = __dirname;
const SEED_PATH = path.join(ROOT, "data", "seed.json");
const RUNTIME_PATH = path.join(ROOT, "data", "runtime.json");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeRuntime(state) {
  fs.writeFileSync(RUNTIME_PATH, JSON.stringify(state, null, 2));
}

function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function daysBetween(asOf, dueDate) {
  const start = new Date(`${asOf}T00:00:00Z`);
  const end = new Date(`${dueDate}T00:00:00Z`);
  return Math.round((end - start) / 86400000);
}

function hydrate(seed) {
  return {
    ...seed,
    invoices: seed.invoices.map((invoice) => ({
      ...invoice,
      dueDate: invoice.dueDate || addDays(seed.asOf, invoice.dueOffsetDays || 0),
    })),
    drafts: seed.drafts || [],
  };
}

function loadState() {
  if (!fs.existsSync(RUNTIME_PATH)) {
    writeRuntime(hydrate(readJson(SEED_PATH)));
  }
  return readJson(RUNTIME_PATH);
}

function money(amount, currency) {
  return `${currency} ${amount.toLocaleString("en-IN")}`;
}

function draftBody(shop, invoice, daysUntil) {
  const overdueDays = Math.abs(Math.min(daysUntil, 0));
  const amount = money(invoice.amount, shop.currency);
  if (daysUntil < -7) {
    return [
      `Hello ${invoice.customer},`,
      ``,
      `This is a draft reminder from ${shop.name} about invoice ${invoice.id} for ${invoice.items}.`,
      `The amount ${amount} was due on ${invoice.dueDate} and is now ${overdueDays} days overdue.`,
      `Please review the invoice and reply with a payment date. This text is a draft for the shop owner to check.`,
      ``,
      `Thank you,`,
      shop.name,
    ].join("\n");
  }
  if (daysUntil < 0) {
    return [
      `Hello ${invoice.customer},`,
      ``,
      `A short draft reminder from ${shop.name}: invoice ${invoice.id} for ${amount} was due on ${invoice.dueDate}.`,
      `If payment is already on the way, please ignore this note after the owner reviews it.`,
      ``,
      `Thank you,`,
      shop.name,
    ].join("\n");
  }
  return [
    `Hello ${invoice.customer},`,
    ``,
    `Invoice ${invoice.id} from ${shop.name} for ${amount} is due on ${invoice.dueDate}.`,
    `This is a courtesy draft for the owner to review before any follow-up.`,
    ``,
    `Thank you,`,
    shop.name,
  ].join("\n");
}

function decorate(state) {
  const invoices = state.invoices.map((invoice) => {
    const daysUntil = daysBetween(state.asOf, invoice.dueDate);
    let aging = "paid";
    if (invoice.status !== "paid") {
      if (daysUntil < 0) aging = "overdue";
      else if (daysUntil <= 3) aging = "due-soon";
      else aging = "open";
    }
    return { ...invoice, daysUntil, aging };
  });
  const unpaid = invoices.filter((invoice) => invoice.status !== "paid");
  return {
    ...state,
    invoices,
    drafts: state.drafts,
    totals: {
      outstanding: unpaid.reduce((sum, invoice) => sum + invoice.amount, 0),
      overdueCount: unpaid.filter((invoice) => invoice.aging === "overdue").length,
      overdueAmount: unpaid.filter((invoice) => invoice.aging === "overdue").reduce((sum, invoice) => sum + invoice.amount, 0),
      draftCount: state.drafts.length,
      reviewedCount: state.drafts.filter((draft) => draft.status === "reviewed").length,
    },
    sendPolicy: "Drafts stay in this app. Nothing is emailed, messaged, or sent.",
  };
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(ROOT, "public")));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, app: "shop-invoice-follow-up", sendsMessages: false, port: PORT });
});

app.get("/api/state", (_req, res) => {
  res.json(decorate(loadState()));
});

app.post("/api/invoices/:id/draft", (req, res) => {
  const state = loadState();
  const invoice = state.invoices.find((entry) => entry.id === req.params.id);
  if (!invoice) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }
  if (invoice.status === "paid") {
    res.status(400).json({ error: "Paid invoices do not need a reminder draft" });
    return;
  }
  const daysUntil = daysBetween(state.asOf, invoice.dueDate);
  const existing = state.drafts.find((draft) => draft.invoiceId === invoice.id && draft.status !== "reviewed");
  if (existing) {
    res.json(decorate(state));
    return;
  }
  state.drafts.unshift({
    id: `draft-${Date.now()}`,
    invoiceId: invoice.id,
    customer: invoice.customer,
    tone: daysUntil < -7 ? "firm" : "polite",
    body: draftBody(state.shop, invoice, daysUntil),
    status: "draft",
    createdAt: state.asOf,
  });
  writeRuntime(state);
  res.status(201).json(decorate(state));
});

app.post("/api/drafts/:id", (req, res) => {
  const state = loadState();
  const draft = state.drafts.find((entry) => entry.id === req.params.id);
  if (!draft) {
    res.status(404).json({ error: "Draft not found" });
    return;
  }
  if (typeof req.body.body === "string") {
    draft.body = req.body.body;
  }
  if (req.body.status === "reviewed") {
    draft.status = "reviewed";
  }
  writeRuntime(state);
  res.json(decorate(state));
});

app.post("/api/invoices/:id/paid", (req, res) => {
  const state = loadState();
  const invoice = state.invoices.find((entry) => entry.id === req.params.id);
  if (!invoice) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }
  invoice.status = "paid";
  writeRuntime(state);
  res.json(decorate(state));
});

app.post("/api/send", (_req, res) => {
  res.status(403).json({
    error: "Sending is disabled. This prototype only drafts reminders for review.",
  });
});

app.post("/api/reset", (_req, res) => {
  const hydrated = hydrate(readJson(SEED_PATH));
  writeRuntime(hydrated);
  res.json(decorate(hydrated));
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`Shop Invoice Follow-up running at http://127.0.0.1:${PORT}`);
});
