# DukaanDost AI

**A voice-first business companion for India's small shops.** DukaanDost helps shopkeepers record sales, expenses and customer udhaar in Hindi, Hinglish or English, with a confirmation step before anything is saved.

## What works in this prototype

- Responsive dashboard with today's sales, expenses, net cash flow and pending udhaar.
- Voice command input using the browser Web Speech API where supported.
- Text command fallback for every voice workflow.
- Local command parser for common Hindi/Hinglish/English sales, expense, udhaar and repayment phrases.
- Review-before-save confirmation. Cancelling does not write a transaction.
- Manual entry forms, transaction history, customer balances and CSV export.
- Browser-local persistence using `localStorage`.
- No API keys, paid services, database setup or build step.

## Run with Docker (one command)

Requirements: Docker Desktop with Docker Compose.

From the project directory, run:

```bash
docker compose up --build
```

Open **http://localhost:8080**.

To stop:

```bash
docker compose down
```

## Run without Docker

You can open `index.html` directly in a modern browser. For a local web server, use VS Code Live Server or run:

```bash
python -m http.server 8000
```

Then open **http://localhost:8000**.

## Deploy to Vercel

1. Push this folder to a public GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Keep the framework preset as **Other**.
4. Leave the build command and output directory empty/default; this is a static site with `index.html` at the repository root.
5. Deploy. The site is also configured with a minimal `vercel.json`.

## Try these commands

- `Aaj 500 rupaye ki sales hui`
- `Dukaan ka 200 rupaye bijli bill expense`
- `Ramesh ko 300 rupaye udhaar diya`
- `Ramesh ne 100 rupaye udhaar wapas kiya`

Voice recognition availability depends on the browser, microphone permission and browser speech service. Chrome desktop is a good demo target. If voice is unavailable or recognition is inaccurate, use **Type a command** or **Add entry**.

## Important prototype limitations

- This is a front-end prototype. Transactions are saved in the current browser's `localStorage`; they are not synced between devices or users and can be cleared by browser data cleanup.
- The command understanding is a lightweight local rule-based Hindi/Hinglish/English parser, not a cloud LLM. It is designed for the example flows and can ask for clearer input when it cannot confidently identify a command.
- The Web Speech API is browser-dependent and may require an internet connection for recognition. Manual text entry is always available.
- The dashboard's snapshot totals are for the current local calendar day. Customer outstanding balances are calculated across all locally stored entries.

## Demo safety

DukaanDost always presents a confirmation screen before saving a parsed command. Selecting **Not now** cancels the pending entry. For real deployments, the prototype would need authenticated accounts, server-side storage, robust speech/intent processing, audit logs, backups and stronger validation.

## Project structure

```text
dukaandost-ai/
├── index.html
├── styles.css
├── app.js
├── Dockerfile
├── compose.yaml
├── vercel.json
├── .dockerignore
├── .gitignore
└── README.md
```

Built as a focused hackathon prototype for **Livelihoods and small business**.
