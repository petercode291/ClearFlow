# Pocketwise — Local-First Personal Finance

A privacy-first personal budgeting app built as a static website. Track transactions, budgets, savings goals and spending patterns without an account or backend.

**Live demo:** `https://YOUR-GITHUB-USERNAME.github.io/YOUR-REPOSITORY/`

## Features

- Dashboard with income, expenses, cash flow and category summaries
- Add, edit, delete, search and filter transactions
- Monthly category budgets with progress and limit warnings
- Savings goals with contributions and progress tracking
- Monthly calendar view
- Spending insights and savings-rate estimate
- Light and dark themes; configurable currency
- JSON backup and restore
- IndexedDB persistence and offline app shell (PWA)
- Responsive layout and keyboard-friendly native form controls

## Architecture

```text
Browser UI (HTML/CSS)
       |
Application layer (src/app.js)
       |
Domain utilities (src/finance.js)
       |
Repository abstraction (src/db.js)
       |
IndexedDB (on this browser/device)
```

The app is deliberately serverless. GitHub Pages serves static assets; financial records are stored locally in IndexedDB and are not uploaded to GitHub Pages. The service worker caches the application shell for offline use.

## Run locally

Because JavaScript modules and service workers need an HTTP origin, use a local static server:

```bash
python -m http.server 8000
```

Open `http://localhost:8000`.

## Deploy to GitHub Pages

1. Create a public GitHub repository, for example `pocketwise`.
2. Upload the contents of this project to the repository root (not the parent folder).
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select branch `main` and folder `/ (root)`, then save.
6. Wait for the Pages deployment. Your URL will be `https://YOUR-GITHUB-USERNAME.github.io/pocketwise/`.

If the repository is named `YOUR-GITHUB-USERNAME.github.io`, the URL is `https://YOUR-GITHUB-USERNAME.github.io/`.

## Data and privacy

- Transactions, budgets, goals and preferences are stored in IndexedDB for this browser's site origin.
- No login, server, analytics or third-party finance API is used.
- Browser site data can be cleared. Export a JSON backup before clearing browser data or moving to another device.
- A backup contains personal financial information. Keep it somewhere private.
- Private browsing modes and some browser policies may restrict persistence.
- Offline availability begins after the app has been loaded successfully once while online.

## Engineering notes

- `Repository` isolates IndexedDB access from the UI.
- `finance.js` contains pure domain helpers and transaction validation.
- Database schema has an explicit version (`DB_VERSION`) to support future migrations.
- All user-entered text is escaped before rendering into HTML.
- Currency is display formatting only; changing currency does not convert stored amounts.
- Recurring payments are represented in the product roadmap, not auto-generated in this starter release. No bank sync or automatic financial advice is provided.

## Suggested next engineering steps

- Add automated unit tests for domain functions and browser integration tests.
- Add recurring transaction templates and a transaction import preview.
- Add optional local encryption for exported backups.
- Add accessibility audits and cross-browser testing.
- Add database migration tests before changing `DB_VERSION`.

## License

MIT — see `LICENSE`.
