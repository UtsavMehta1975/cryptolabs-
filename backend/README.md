# MagicChef Python Backend (`backend/`) — Hosted on Vercel

This project hosts **both** the React/Vite frontend and the Python backend together on **Vercel** (zero separate backend server needed).

## Single Calculation File Architecture

```text
cryptolekh/
├── api/
│   └── index.py          <-- Vercel Python serverless entrypoint (routes /api/*)
├── backend/
│   ├── calculator.py     <-- ONLY FILE TO EDIT FOR ALL CRYPTO & MAGIC CALCULATIONS
│   ├── dev_server.py     <-- Local stdlib HTTP server for development (port 4000)
│   └── README.md
├── requirements.txt      <-- Python packages installed by Vercel (pycryptodome, zstandard, lz4, brotli)
└── vercel.json           <-- Routes /api/* to api/index.py and everything else to Vite dist/
```

### Developer Workflow

1. **Test new ideas right on the website:** Open the **Script Tester** panel on the website to edit & execute Python scripts live in a browser WebAssembly sandbox (`Pyodide`) and compare outputs side-by-side against the deployed `backend/calculator.py`.
2. **Deploy changes:** Copy your finalized code into **`backend/calculator.py`** and push to `main` — Vercel automatically rebuilds and deploys both the frontend and `/api/*` Python endpoints.
3. **Debug live on the website:** Open the **Debug Terminal** drawer in the app header to inspect live API requests, response timings, stack traces, and backend library/health diagnostics.

## Run Locally

```bash
# Optional: install extra crypto/compression libraries locally
pip3 install -r requirements.txt

# Terminal 1: Start local Python backend (port 4000)
python3 backend/dev_server.py

# Terminal 2: Start Vite frontend (proxies /api -> localhost:4000)
npm run dev
```
