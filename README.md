# Shop Invoice Follow-up

Local small-business SaaS prototype for **Galuxium Nexus V3**, Enterprise SaaS track.

A shop desk reviews seeded invoices, drafts payment reminders, edits the draft, and marks it reviewed. **Reminders stay in this app. Nothing is emailed, messaged, or sent.** No paid API key is required.

This package is local project packaging only. It does not register, submit, join Discord, or pay for anything.

## Layout

```
19-galuxium-shop-invoice-follow-up/
  README.md
  package.json
  server.js
  data/seed.json
  public/index.html
  public/styles.css
  public/app.js
```

## Requirements

- Node.js 18 or newer
- npm

## Run

From the folder that contains this README:

```bash
cd 19-galuxium-shop-invoice-follow-up
npm install
npm start
```

There is no separate build step. The server serves the frontend from `public/`.

Open:

- URL: http://127.0.0.1:3019
- Port: **3019**

To use another port:

```bash
PORT=4019 npm start
```

## Demo workflow

1. Open the page. Nila Stationery shows outstanding and overdue totals from seeded invoices.
2. Choose overdue invoice **inv-1042** for Riverdale Tuition Centre.
3. Click **Draft reminder**. A polite or firm draft appears for review.
4. Edit the draft text and save it.
5. Mark the draft **reviewed**. The app still does not send it.
6. Optional: mark the invoice paid after the demo review.
7. Use **Reset demo data** to restore `data/seed.json`.

Due dates are offsets from the demo date `2026-12-29`.

Progress is saved in `data/runtime.json`, which is created on first start.

## Seeded data

`data/seed.json` holds the fictional shop, five invoices, and an empty draft list. Contact hints are placeholders.

## GitHub Pages demo

The docs/ folder is a static copy of this app for GitHub Pages. It runs entirely in the browser. There is no Node or Python server on Pages.

The original server behavior is included in docs/static-api.js, with the seeded demo data. Requests the app would send to /api are handled in the page. Changes that the original app saved on the server are stored in this browser's localStorage, so they stay after a reload on the same browser and are not shared with anyone else. Asset paths are relative, so the demo works from https://mondaylin999-oss.github.io/shop-invoice-follow-up/docs/.

To publish it, set GitHub Pages to deploy from the main branch and the /docs folder. To try it locally, serve this repository folder with any static file server and open /docs/. Opening docs/index.html directly from disk may not load the scripts.

The source app at the repository root is unchanged and still runs with its own local server, as described above.
