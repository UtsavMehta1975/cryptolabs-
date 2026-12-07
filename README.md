# MagicChef (`cryptolekh`)

**MagicChef** is a modern, lightweight frontend web application inspired by CyberChef's **Magic** button. Paste encoded text or hexadecimal data, click **✨ Magic**, and receive a ranked list of multi-layer decoding chains (recipes) scored by heuristic confidence—then apply any recipe to the Workspace or build custom chains manually.

All backend logic (operation metadata, recursive Magic search, and recipe execution) is strictly isolated behind a clean, Promise-based `BackendService` interface (`src/services/backend/`) so you can swap the local browser mock for a real HTTP API without touching any UI or state-management code.

---

## Features

- **✨ Automatic Magic Decoding:** Recursively tries common decoders (`From Base64`, `From Hex`, `URL Decode`, `ROT13`, `Gunzip`, `From Char Code`) up to configurable depth (`1–5`), preserving binary intermediates (`Uint8Array`) for chains like `From Base64 → Gunzip`.
- **Confidence Scoring & Ranking:** Scores candidates using UTF-8 validity, printable character ratio, Shannon entropy, and linguistic/JSON readability, returning the top 5 ranked recipes.
- **Interactive Workspace:** Apply any discovered or manual recipe to view the full output, copy results, inspect recipe JSON, or feed output back into Input.
- **Manual Operations Builder:** Collapsible drawer to browse, search, filter, and chain operations manually.
- **Built-in Samples & File Upload:** One-click sample payloads (`Base64 JSON`, `URL + Base64`, `Hex + ROT13`, `Base64 + Gunzip`, `Char Codes`) plus local file loading.
- **Dark / Light Mode & Persistence:** CyberChef-inspired dark theme by default, persisted alongside recent inputs and depth in `localStorage`.
- **Swappable Backend Architecture:** Clearly marked mock-backend banner and single swap point at `src/services/backend/index.ts`.

---

## Tech Stack

- **React 18** + **TypeScript**
- **Vite** (dev server & production bundler)
- **Tailwind CSS** (custom components, dark/light mode)
- **Zustand** (state management + `localStorage` persistence)
- **lucide-react** (icons)
- **pako** (browser-native Gzip/Gunzip compression without Node polyfills)
- **Vitest** (unit testing)

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev

# 3. Run unit tests
npm test

# 4. Build for production
npm run build
```

---

## Project Structure

```text
cryptolekh/
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
├── README.md
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── index.css
    ├── components/
    │   ├── Header.tsx              # App title, theme toggle, settings button, dismissible mock banner
    │   ├── InputPanel.tsx          # Input textarea, samples, file upload, recents, byte/encoding stats
    │   ├── MagicButton.tsx         # ✨ Magic CTA, Depth slider (1–5), disabled Intensive mode toggle
    │   ├── ResultsPanel.tsx        # Ranked Magic recipe cards, loading & empty states
    │   ├── RecipeCard.tsx          # Individual recipe card with pills, confidence bar & actions
    │   ├── RecipeDetailsModal.tsx  # Full output, heuristic metrics, and portable Recipe JSON
    │   ├── Workspace.tsx           # Applied recipe chain, full output viewer, Copy & Use as Input
    │   ├── OperationsPanel.tsx     # Collapsible manual operations catalog & custom chain builder
    │   ├── SettingsModal.tsx       # Dark/light toggle, backend status, clear localStorage
    │   └── Toast.tsx               # Error/success/info toast notifications
    ├── services/
    │   └── backend/
    │       ├── types.ts            # Shared JSON-serializable API types & BackendService interface
    │       ├── mockBackend.ts      # PLACEHOLDER local simulation of Magic engine & operations
    │       └── index.ts            # Singleton export (single swap point for real API)
    ├── store/
    │   └── useStore.ts             # Zustand store with localStorage persistence
    ├── utils/
    │   └── format.ts               # Byte sizing, encoding hint stub, clipboard, sample payloads
    └── tests/
        └── mockBackend.test.ts     # Vitest unit tests for operations & Magic chains
```

---

## Architecture Overview

```text
React Components  ──▶  Zustand Store (src/store/useStore.ts)
                              │
                              ▼
                   backendService (src/services/backend/index.ts)
                              │
             ┌────────────────┴────────────────┐
             ▼                                 ▼
   MockBackendService (current)       RealBackendService (future)
   Local Uint8Array + pako engine     fetch() calls to REST API
```

Components and stores **never** import `mockBackend.ts` directly. All backend calls go through `backendService` using JSON-serializable inputs and `Promise` return types.

---

## How to Replace the Mock Backend

To connect MagicChef to a real backend server:

### 1. Implement the Expected HTTP Endpoints

#### `GET /api/operations`
Returns the list of supported operations (`Operation[]`).

**Response (`200 OK`):**
```json
[
  {
    "id": "from_base64",
    "name": "From Base64",
    "description": "Decodes standard or URL-safe Base64 encoded data.",
    "category": "Encoding",
    "supportsMagic": true
  }
]
```

#### `POST /api/magic`
Runs the server-side Magic detection engine and returns ranked recipes (`MagicResponse`).

**Request:**
```json
{
  "input": "H4sIAAAAAAAC//NIzcnJ11Eozy/KSVEEAObG5usNAAAA",
  "depth": 3,
  "intensive": false
}
```

**Response (`200 OK`):**
```json
{
  "results": [
    {
      "rank": 1,
      "recipe": {
        "id": "from_base64__gunzip",
        "steps": [
          { "operationId": "from_base64", "operationName": "From Base64" },
          { "operationId": "gunzip", "operationName": "Gunzip" }
        ]
      },
      "confidence": 92,
      "preview": "Hello, world!",
      "fullOutput": "Hello, world!",
      "metrics": {
        "isValidUtf8": true,
        "printableRatio": 1,
        "entropy": 3.181
      }
    }
  ],
  "detectedEncoding": "Base64 (probable)",
  "elapsedMs": 14,
  "backendMode": "real"
}
```

#### `POST /api/execute`
Executes an explicit recipe chain on raw input.

**Request:**
```json
{
  "input": "SGVsbG8=",
  "recipe": {
    "id": "from_base64",
    "steps": [
      { "operationId": "from_base64", "operationName": "From Base64" }
    ]
  }
}
```

**Response (`200 OK`):**
```json
{
  "output": "Hello",
  "elapsedMs": 2
}
```

### 2. Create `src/services/backend/realBackend.ts`

```ts
import type {
  BackendService,
  MagicRequest,
  MagicResponse,
  Operation,
  Recipe,
} from './types';

export class RealBackendService implements BackendService {
  public readonly mode = 'real' as const;

  constructor(private readonly baseUrl: string) {}

  async getOperations(): Promise<Operation[]> {
    const res = await fetch(`${this.baseUrl}/operations`);
    if (!res.ok) throw new Error(`GET /operations failed (${res.status})`);
    return res.json();
  }

  async runMagic(request: MagicRequest): Promise<MagicResponse> {
    const res = await fetch(`${this.baseUrl}/magic`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    if (!res.ok) throw new Error(`POST /magic failed (${res.status})`);
    return res.json();
  }

  async executeRecipe(input: string, recipe: Recipe): Promise<string> {
    const res = await fetch(`${this.baseUrl}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input, recipe }),
    });
    if (!res.ok) throw new Error(`POST /execute failed (${res.status})`);
    const data = (await res.json()) as { output: string };
    return data.output;
  }
}
```

### 3. Swap the Export in `src/services/backend/index.ts`

```ts
import { RealBackendService } from './realBackend';
import type { BackendService } from './types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';
export const backendService: BackendService = new RealBackendService(API_BASE_URL);
```

Once `mode` is `'real'`, the UI automatically hides the mock-backend warning banner and enables the **Intensive mode** toggle.

---

## Implemented Operations & Mock Limitations

| Operation | Category | Magic Auto-Detect | Status in Mock |
| --- | --- | :---: | --- |
| From Base64 | Encoding | Yes | Implemented (standard & URL-safe) |
| To Base64 | Encoding | No | Implemented |
| From Hex | Encoding | Yes | Implemented (`0x`, spaces, colons supported) |
| To Hex | Encoding | No | Implemented |
| URL Decode | Encoding | Yes | Implemented |
| URL Encode | Encoding | No | Implemented |
| ROT13 | Cipher | Yes | Implemented |
| Gunzip | Compression | Yes | Implemented via `pako` (magic bytes `1F 8B`) |
| Gzip | Compression | No | Implemented via `pako` |
| From Char Code | Data Format | Yes | Implemented (decimal & `0x` hex) |
| To Char Code | Data Format | No | Implemented |
| XOR Brute Force | Analysis | No | **Stub** (returns placeholder notice) |

### Mock Limitations
- **Intensive mode** (e.g., brute-forcing single-byte XOR keys, Caesar shifts, or deep file-carving) is intentionally disabled in mock mode and requires a real backend.
- **Node cap:** The mock BFS search caps explored branches at 180 nodes to keep the browser UI snappy.
- **Text output focus:** Binary outputs without a further decoding layer (such as raw images or executables) are scored low and not rendered as file downloads.
