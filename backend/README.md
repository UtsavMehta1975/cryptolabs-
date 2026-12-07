# MagicChef Backend (`backend/`)

Standalone Express + TypeScript API server for **MagicChef (`cryptolekh`)**.

## Single-File Calculation Architecture

All decoding logic, cryptographic operations, heuristics, and Magic search live in **one file**:

- **`src/calculator.ts`** — The **only file** backend developers need to edit to add operations, upgrade scoring heuristics, or replace the Magic algorithm.

```text
backend/
├── package.json
├── tsconfig.json
├── .env.example
├── README.md
└── src/
    ├── calculator.ts   <-- EDIT ONLY THIS FILE FOR ALL CALCULATIONS
    ├── server.ts       <-- Express HTTP wiring & validation
    └── types.ts        <-- Shared JSON request/response interfaces
```

## Exported Calculation Functions (`src/calculator.ts`)

| Function | HTTP Endpoint | Purpose |
| --- | --- | --- |
| `getOperations()` | `GET /api/operations` | Returns metadata for available operations |
| `runMagicCalculation(request)` | `POST /api/magic` | Runs Magic search and returns top 5 ranked recipes |
| `executeRecipeCalculation(input, recipe)` | `POST /api/execute` | Runs an explicit operation chain on `input` |

## Run Locally

```bash
cd backend
npm install
npm run dev
```

The API listens on `http://localhost:4000` by default.

## Connect the Frontend to This Backend

In the project root (`/Users/stony/cryptolekh`), create a `.env` file (or set an Environment Variable in Vercel):

```bash
VITE_API_BASE_URL=http://localhost:4000/api
```

When `VITE_API_BASE_URL` is set, the frontend (`src/services/backend/index.ts`) automatically switches from `MockBackendService` to `RealBackendService`, hides the mock-backend warning banner, and enables **Intensive mode**.
