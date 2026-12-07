/**
 * ============================================================================
 * PLACEHOLDER / MOCK BACKEND SERVICE
 * ============================================================================
 * This file simulates the MagicChef backend locally in the browser so the UI
 * works end-to-end without a server.
 *
 * REPLACE WITH REAL API LATER:
 * Create a `realBackend.ts` implementing `BackendService` that delegates to:
 *   - GET  /api/operations
 *   - POST /api/magic
 *   - POST /api/execute
 * and update `src/services/backend/index.ts` to export it instead.
 * ============================================================================
 */

import pako from 'pako';
import type {
  BackendHealth,
  BackendService,
  ClassifyRequest,
  ClassifyResponse,
  CryptoParams,
  DecodeRequest,
  DecodeResponse,
  MagicRequest,
  MagicResponse,
  MagicResult,
  Operation,
  Recipe,
  RecipeStep,
} from './types';

// ---------------------------------------------------------------------------
// Static Operation Registry (Mock Metadata)
// ---------------------------------------------------------------------------

export const MOCK_OPERATIONS: Operation[] = [
  {
    id: 'from_base64',
    name: 'From Base64',
    description: 'Decodes standard or URL-safe Base64 encoded data into raw bytes/text.',
    category: 'Encoding',
    supportsMagic: true,
  },
  {
    id: 'to_base64',
    name: 'To Base64',
    description: 'Encodes raw bytes/text into a Base64 ASCII string.',
    category: 'Encoding',
    supportsMagic: false,
  },
  {
    id: 'from_hex',
    name: 'From Hex',
    description: 'Converts hexadecimal byte pairs (with optional 0x/space/colon delimiters) to raw bytes.',
    category: 'Encoding',
    supportsMagic: true,
  },
  {
    id: 'to_hex',
    name: 'To Hex',
    description: 'Converts input bytes into lowercase hexadecimal pairs.',
    category: 'Encoding',
    parameters: [
      {
        id: 'delimiter',
        name: 'Delimiter',
        type: 'select',
        defaultValue: 'Space',
        options: ['None', 'Space', 'Colon'],
        description: 'Separator inserted between hex bytes.',
      },
    ],
    supportsMagic: false,
  },
  {
    id: 'url_decode',
    name: 'URL Decode',
    description: 'Decodes percent-encoded (%XX) URL strings into UTF-8 text.',
    category: 'Encoding',
    supportsMagic: true,
  },
  {
    id: 'url_encode',
    name: 'URL Encode',
    description: 'Percent-encodes special characters for safe transmission in URLs.',
    category: 'Encoding',
    supportsMagic: false,
  },
  {
    id: 'rot13',
    name: 'ROT13',
    description: 'Applies the classic 13-letter Caesar substitution cipher to A-Z / a-z.',
    category: 'Cipher',
    supportsMagic: true,
  },
  {
    id: 'gunzip',
    name: 'Gunzip',
    description: 'Decompresses Gzip-compressed binary data (magic bytes 1F 8B) using pako.',
    category: 'Compression',
    supportsMagic: true,
  },
  {
    id: 'gzip',
    name: 'Gzip',
    description: 'Compresses input bytes into a Gzip stream using pako.',
    category: 'Compression',
    supportsMagic: false,
  },
  {
    id: 'xor_brute_force',
    name: 'XOR Brute Force',
    description: 'Tests single-byte XOR keys and ranks plaintext candidates (stubbed in mock mode).',
    category: 'Analysis',
    parameters: [
      {
        id: 'keyLength',
        name: 'Key Length',
        type: 'number',
        defaultValue: 1,
        description: 'Byte length of the XOR key to search.',
      },
    ],
    supportsMagic: false,
    isStub: true,
  },
  {
    id: 'from_charcode',
    name: 'From Char Code',
    description: 'Converts space- or comma-separated decimal/hex character codes into text.',
    category: 'Data Format',
    supportsMagic: true,
  },
  {
    id: 'to_charcode',
    name: 'To Char Code',
    description: 'Converts input bytes into space-separated decimal character codes.',
    category: 'Data Format',
    supportsMagic: false,
  },
];

const OPERATION_MAP = new Map<string, Operation>(
  MOCK_OPERATIONS.map((op) => [op.id, op])
);

// ---------------------------------------------------------------------------
// Browser-Native Byte / String Utilities (No Node Buffer Polyfill Needed)
// ---------------------------------------------------------------------------

const textEncoder = new TextEncoder();
const utf8FatalDecoder = new TextDecoder('utf-8', { fatal: true });
const utf8LenientDecoder = new TextDecoder('utf-8', { fatal: false });

export function stringToBytes(str: string): Uint8Array {
  return textEncoder.encode(str);
}

export function tryDecodeUtf8(bytes: Uint8Array): { valid: boolean; text: string } {
  try {
    return { valid: true, text: utf8FatalDecoder.decode(bytes) };
  } catch {
    return { valid: false, text: utf8LenientDecoder.decode(bytes) };
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(input: string): Uint8Array {
  const cleaned = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (cleaned.length === 0 || cleaned.length % 4 === 1) {
    throw new Error('Invalid Base64 length.');
  }
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned)) {
    throw new Error('Input contains invalid Base64 characters.');
  }
  const padded =
    cleaned.length % 4 === 0
      ? cleaned
      : cleaned + '='.repeat(4 - (cleaned.length % 4));

  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array, delimiter = ' '): string {
  const parts: string[] = new Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    parts[i] = bytes[i].toString(16).padStart(2, '0');
  }
  return parts.join(delimiter);
}

export function hexToBytes(input: string): Uint8Array {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Empty hex input.');
  }

  // Strip common delimiters and optional 0x prefixes
  const cleaned = trimmed
    .replace(/0x/gi, '')
    .replace(/[\s:,\-_]+/g, '');

  if (cleaned.length === 0 || cleaned.length % 2 !== 0) {
    throw new Error('Hex input must have an even number of hexadecimal digits.');
  }
  if (!/^[0-9a-fA-F]+$/.test(cleaned)) {
    throw new Error('Input contains non-hexadecimal characters.');
  }

  const bytes = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < cleaned.length; i += 2) {
    bytes[i / 2] = parseInt(cleaned.slice(i, i + 2), 16);
  }
  return bytes;
}

export function applyRot13(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b >= 65 && b <= 90) {
      out[i] = ((b - 65 + 13) % 26) + 65;
    } else if (b >= 97 && b <= 122) {
      out[i] = ((b - 97 + 13) % 26) + 97;
    } else {
      out[i] = b;
    }
  }
  return out;
}

export function charCodeToBytes(input: string): Uint8Array {
  const tokens = input
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean);

  if (tokens.length === 0) {
    throw new Error('Empty char code input.');
  }

  const chars: string[] = [];
  for (const token of tokens) {
    const isHex = /^0x[0-9a-fA-F]+$/i.test(token);
    const isDec = /^\d+$/.test(token);
    if (!isHex && !isDec) {
      throw new Error(`Invalid character code token: "${token}"`);
    }
    const code = isHex ? parseInt(token, 16) : parseInt(token, 10);
    if (Number.isNaN(code) || code < 0 || code > 0x10ffff) {
      throw new Error(`Character code out of range: ${token}`);
    }
    chars.push(String.fromCodePoint(code));
  }
  return stringToBytes(chars.join(''));
}

export function bytesToCharCode(bytes: Uint8Array): string {
  return Array.from(bytes).join(' ');
}

function isGzipBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 10 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/** Fast fingerprint for visited-state deduplication in Magic DFS */
function fingerprintBytes(bytes: Uint8Array): string {
  // FNV-1a 32-bit hash combined with length and head/tail samples
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  const head = bytes.length > 0 ? bytes[0] : -1;
  const tail = bytes.length > 0 ? bytes[bytes.length - 1] : -1;
  return `${bytes.length}:${hash >>> 0}:${head}:${tail}`;
}

// ---------------------------------------------------------------------------
// Operation Execution Engine (Operates on Uint8Array for Binary-Safe Chains)
// ---------------------------------------------------------------------------

function executeOperationBytes(
  bytes: Uint8Array,
  step: RecipeStep
): Uint8Array {
  switch (step.operationId) {
    case 'from_base64': {
      const { valid, text } = tryDecodeUtf8(bytes);
      if (!valid) throw new Error('Base64 input must be valid ASCII/UTF-8 text.');
      return base64ToBytes(text);
    }
    case 'to_base64': {
      return stringToBytes(bytesToBase64(bytes));
    }
    case 'from_hex': {
      const { valid, text } = tryDecodeUtf8(bytes);
      if (!valid) throw new Error('Hex input must be valid ASCII/UTF-8 text.');
      return hexToBytes(text);
    }
    case 'to_hex': {
      const delimiterSetting = step.args?.delimiter ?? 'None';
      const delimiter =
        delimiterSetting === 'Space'
          ? ' '
          : delimiterSetting === 'Colon'
            ? ':'
            : '';
      return stringToBytes(bytesToHex(bytes, delimiter));
    }
    case 'url_decode': {
      const { valid, text } = tryDecodeUtf8(bytes);
      if (!valid) throw new Error('URL decode input must be valid UTF-8 text.');
      const decoded = decodeURIComponent(text.replace(/\+/g, '%20'));
      return stringToBytes(decoded);
    }
    case 'url_encode': {
      const { text } = tryDecodeUtf8(bytes);
      return stringToBytes(encodeURIComponent(text));
    }
    case 'rot13': {
      return applyRot13(bytes);
    }
    case 'gunzip': {
      if (!isGzipBytes(bytes)) {
        throw new Error('Input does not start with valid Gzip magic bytes (1F 8B).');
      }
      return pako.ungzip(bytes);
    }
    case 'gzip': {
      return pako.gzip(bytes);
    }
    case 'from_charcode': {
      const { valid, text } = tryDecodeUtf8(bytes);
      if (!valid) throw new Error('Char code input must be valid ASCII/UTF-8 text.');
      return charCodeToBytes(text);
    }
    case 'to_charcode': {
      return stringToBytes(bytesToCharCode(bytes));
    }
    case 'xor_brute_force': {
      return stringToBytes(
        '[Mock Backend Stub] XOR Brute Force requires the real backend engine. Replace src/services/backend/index.ts with an HTTP backend to run brute-force cryptanalysis.'
      );
    }
    default:
      throw new Error(`Unknown operation: ${step.operationId}`);
  }
}

// ---------------------------------------------------------------------------
// Heuristic Scoring & Input Encoding Detection (Mock Magic Engine)
// ---------------------------------------------------------------------------

export function computeEntropy(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  const counts = new Uint32Array(256);
  for (let i = 0; i < bytes.length; i++) {
    counts[bytes[i]]++;
  }
  let entropy = 0;
  const len = bytes.length;
  for (let i = 0; i < 256; i++) {
    if (counts[i] === 0) continue;
    const p = counts[i] / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

export function computePrintableRatio(text: string): number {
  if (text.length === 0) return 0;
  let printable = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const isAsciiPrintable = code >= 32 && code <= 126;
    const isWhitespace = code === 9 || code === 10 || code === 13;
    // Allow non-control Unicode characters (e.g., accented letters, emojis)
    const isUnicodePrintable = code >= 160 && code !== 0xfffd;
    if (isAsciiPrintable || isWhitespace || isUnicodePrintable) {
      printable++;
    }
  }
  return printable / text.length;
}

const COMMON_ENGLISH_WORDS = new Set([
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'it', 'for',
  'not', 'on', 'with', 'he', 'as', 'you', 'do', 'at', 'this', 'but', 'by',
  'from', 'they', 'we', 'say', 'her', 'she', 'or', 'an', 'will', 'my', 'one',
  'all', 'would', 'there', 'their', 'what', 'hello', 'world', 'secret',
  'message', 'flag', 'data', 'true', 'false', 'null', 'http', 'https',
  'magic', 'chef', 'test', 'key', 'user', 'name', 'value', 'status', 'code',
]);

const COMMON_BIGRAMS = [
  'th', 'he', 'in', 'er', 'an', 're', 'on', 'at', 'en', 'nd', 'ti', 'es',
  'or', 'te', 'of', 'ed', 'is', 'it', 'al', 'ar', 'st', 'to', 'nt', 'ng',
];

function computeLanguageScore(text: string): number {
  if (text.length < 3) return 0.3;

  const trimmed = text.trim();
  // Detect structured JSON / XML / URLs as high-confidence readable text
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      JSON.parse(trimmed);
      return 1.0;
    } catch {
      // Fall through to natural-language scoring
    }
  }

  const lower = trimmed.toLowerCase();
  const letters = lower.replace(/[^a-z]/g, '');
  if (letters.length === 0) return 0.25;

  // Vowel ratio in typical English prose is ~32% - 45%
  const vowels = (letters.match(/[aeiouy]/g) || []).length;
  const vowelRatio = vowels / letters.length;
  const vowelScore =
    vowelRatio >= 0.24 && vowelRatio <= 0.55
      ? 1.0
      : vowelRatio >= 0.15 && vowelRatio <= 0.65
        ? 0.5
        : 0.1;

  // Common English bigrams
  let bigramHits = 0;
  const totalBigrams = Math.max(1, letters.length - 1);
  for (let i = 0; i < letters.length - 1; i++) {
    const bg = letters.slice(i, i + 2);
    if (COMMON_BIGRAMS.includes(bg)) bigramHits++;
  }
  const bigramScore = Math.min(1, (bigramHits / totalBigrams) * 3.5);

  // Common English words
  const words = lower.split(/[^a-z]+/).filter(Boolean);
  let wordHits = 0;
  for (const w of words) {
    if (COMMON_ENGLISH_WORDS.has(w)) wordHits++;
  }
  const wordScore = words.length > 0 ? Math.min(1, (wordHits / words.length) * 2.5) : 0;

  // Penalize strings that still look like raw encoded payloads (long unbroken base64/hex)
  const looksStillEncoded =
    !trimmed.includes(' ') &&
    trimmed.length >= 16 &&
    (/^[A-Za-z0-9+/]+=*$/.test(trimmed) || /^[0-9a-fA-F]+$/.test(trimmed));
  const encodedPenalty = looksStillEncoded ? -0.3 : 0;

  return Math.max(
    0,
    Math.min(1, vowelScore * 0.35 + bigramScore * 0.4 + wordScore * 0.25 + encodedPenalty)
  );
}

/**
 * Scores a candidate output on a 0–100 scale based on:
 * - UTF-8 validity (strong signal)
 * - Printable character ratio
 * - Low/moderate Shannon entropy
 * - Linguistic / structural readability (separates ROT13 plaintext from ciphertext)
 * - Small penalty for deeper chains to prefer minimal recipes
 */
export function scoreCandidate(
  bytes: Uint8Array,
  depth: number
): {
  confidence: number;
  text: string;
  isValidUtf8: boolean;
  printableRatio: number;
  entropy: number;
} {
  const entropy = computeEntropy(bytes);
  const { valid: isValidUtf8, text } = tryDecodeUtf8(bytes);
  const printableRatio = computePrintableRatio(text);

  if (bytes.length === 0) {
    return { confidence: 0, text: '', isValidUtf8: false, printableRatio: 0, entropy: 0 };
  }

  if (!isValidUtf8) {
    // Non-UTF-8 binary data (e.g., intermediate compressed/encrypted stream) scores low
    const binaryScore = Math.max(5, Math.min(20, Math.round(printableRatio * 20)));
    return {
      confidence: binaryScore,
      text,
      isValidUtf8: false,
      printableRatio,
      entropy,
    };
  }

  // 1. Valid UTF-8 base (32 pts)
  let score = 32;

  // 2. Printable ratio (up to 28 pts)
  score += printableRatio * 28;

  // 3. Entropy score (up to 16 pts — natural text/JSON sits around 2.0–5.3 bits/byte)
  if (entropy <= 5.2) {
    score += 16;
  } else if (entropy <= 6.0) {
    score += 16 * (1 - (entropy - 5.2) / 0.8);
  } else {
    score -= Math.min(15, (entropy - 6.0) * 8);
  }

  // 4. Language / structure score (up to 24 pts)
  const langScore = computeLanguageScore(text);
  score += langScore * 24;

  // 5. Mild depth penalty so simpler exact solutions win ties
  score -= Math.max(0, depth - 1) * 1.5;

  // Heavy penalty if control characters appear inside UTF-8
  if (printableRatio < 0.85) {
    score *= printableRatio;
  }

  const confidence = Math.max(0, Math.min(100, Math.round(score)));
  return {
    confidence,
    text,
    isValidUtf8,
    printableRatio,
    entropy,
  };
}

/**
 * Lightweight heuristic to label the raw input's likely encoding in the UI.
 */
export function detectInputEncoding(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return 'Empty';

  const compactHex = trimmed.replace(/0x/gi, '').replace(/[\s:,\-_]+/g, '');
  if (
    compactHex.length >= 4 &&
    compactHex.length % 2 === 0 &&
    /^[0-9a-fA-F]+$/.test(compactHex) &&
    /[0-9]/.test(compactHex)
  ) {
    return 'Hexadecimal (probable)';
  }

  if (/%[0-9a-fA-F]{2}/.test(trimmed)) {
    return 'URL-Encoded (probable)';
  }

  if (
    /^(\s*(0x[0-9a-fA-F]{1,2}|\d{2,3})\s*[\s,;]+){2,}(0x[0-9a-fA-F]{1,2}|\d{2,3})\s*$/i.test(
      trimmed
    )
  ) {
    return 'Char Codes (probable)';
  }

  const compactB64 = trimmed.replace(/\s+/g, '');
  if (
    compactB64.length >= 8 &&
    compactB64.length % 4 !== 1 &&
    /^[A-Za-z0-9+/_-]+={0,2}$/.test(compactB64) &&
    (/[+/=_-]/.test(compactB64) || /[A-Z]/.test(compactB64))
  ) {
    return 'Base64 (probable)';
  }

  return 'UTF-8 Text';
}

// ---------------------------------------------------------------------------
// Candidate Generator for Recursive Mock Magic Search
// ---------------------------------------------------------------------------

function looksLikeBase64(text: string): boolean {
  const cleaned = text.replace(/\s+/g, '');
  if (cleaned.length < 4 || cleaned.length % 4 === 1) return false;
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(cleaned)) return false;
  // Avoid mistaking plain short lowercase English words for Base64 unless padded/long
  if (cleaned.length < 8 && !cleaned.includes('=') && /^[a-z]+$/.test(cleaned)) {
    return false;
  }
  return true;
}

function looksLikeHex(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 4) return false;
  const cleaned = trimmed.replace(/0x/gi, '').replace(/[\s:,\-_]+/g, '');
  if (cleaned.length < 4 || cleaned.length % 2 !== 0) return false;
  return /^[0-9a-fA-F]+$/.test(cleaned);
}

function looksLikeUrlEncoded(text: string): boolean {
  return /%[0-9a-fA-F]{2}/.test(text);
}

function looksLikeCharCodes(text: string): boolean {
  const trimmed = text.trim();
  const tokens = trimmed.split(/[\s,;]+/).filter(Boolean);
  if (tokens.length < 3) return false;
  return tokens.every((t) => /^(0x[0-9a-fA-F]{1,4}|\d{1,4})$/i.test(t));
}

function looksLikeRot13Candidate(text: string): boolean {
  const letters = text.match(/[A-Za-z]/g);
  return Boolean(letters && letters.length >= 3);
}

function getCandidateOperationIds(
  bytes: Uint8Array,
  previousOpId: string | null
): string[] {
  const candidates: string[] = [];

  // 1. Binary magic bytes check (Gzip: 1F 8B)
  if (isGzipBytes(bytes)) {
    candidates.push('gunzip');
    return candidates;
  }

  // 2. Text-based encoding & cipher checks
  const { valid, text } = tryDecodeUtf8(bytes);
  if (!valid || text.trim().length === 0) {
    return candidates;
  }

  if (looksLikeUrlEncoded(text) && previousOpId !== 'url_decode') {
    candidates.push('url_decode');
  }
  if (looksLikeHex(text)) {
    candidates.push('from_hex');
  }
  if (looksLikeBase64(text)) {
    candidates.push('from_base64');
  }
  if (looksLikeCharCodes(text)) {
    candidates.push('from_charcode');
  }
  // Never chain ROT13 twice in a row (self-inverse)
  if (previousOpId !== 'rot13' && looksLikeRot13Candidate(text)) {
    candidates.push('rot13');
  }

  return candidates;
}

// ---------------------------------------------------------------------------
// MockBackendService Implementation
// ---------------------------------------------------------------------------

/**
 * Simulated backend service.
 * Includes a tiny artificial delay option in browser UX if desired,
 * while keeping execution deterministic and fast for unit tests.
 */
export class MockBackendService implements BackendService {
  public readonly mode = 'mock' as const;
  private readonly simulatedDelayMs: number;

  constructor(simulatedDelayMs = 180) {
    this.simulatedDelayMs = simulatedDelayMs;
  }

  private async delay(): Promise<void> {
    if (this.simulatedDelayMs <= 0) return;
    await new Promise((resolve) => setTimeout(resolve, this.simulatedDelayMs));
  }

  async checkHealth(): Promise<BackendHealth> {
    return {
      status: 'degraded',
      service: 'guptlekh-local-mock',
      backendMode: 'mock',
      runtime: 'Browser JavaScript (Fallback Mock)',
      calculatorFile: 'src/services/backend/mockBackend.ts',
      libraries: {
        pako: true,
        pycryptodome: false,
        zstandard: false,
        lz4: false,
        brotli: false,
      },
      issues: [
        {
          severity: 'warning',
          source: 'Backend Connection',
          message:
            'Running in local browser mock mode. Python backend (/api) is not currently active.',
        },
      ],
      checkedAt: new Date().toISOString(),
    };
  }

  async getOperations(): Promise<Operation[]> {
    // MOCK: Replace with `GET /api/operations`
    return MOCK_OPERATIONS.map((op) => ({ ...op }));
  }

  async classify(request: ClassifyRequest): Promise<ClassifyResponse> {
    const started = performance.now();
    const detected = detectInputEncoding(request.input);
    const magic = await this.runMagic({
      input: request.input,
      depth: 2,
      intensive: false,
    });
    const top = magic.results[0];
    const verdict = top
      ? `Mock Classifier: ${detected} (Decoded: ${top.fullOutput})`
      : `Mock Classifier: ${detected}`;
    return {
      verdict,
      decoded: top ? top.fullOutput : request.input,
      algorithm: detected,
      elapsedMs: Math.round(performance.now() - started),
      backendMode: this.mode,
    };
  }

  async decode(request: DecodeRequest): Promise<DecodeResponse> {
    const started = performance.now();
    const magic = await this.runMagic({
      input: request.input,
      depth: request.depth ?? 3,
      intensive: false,
    });
    const top = magic.results[0];
    const elapsedMs = Math.round(performance.now() - started);
    if (top) {
      const steps = top.recipe.steps.map((s) => s.operationName);
      return {
        decoded: top.fullOutput,
        algorithm: steps.join(' -> '),
        steps,
        confidence: top.confidence,
        key_used: request.key ?? null,
        key_required: false,
        identified_only: false,
        summary: `Mock Decode: ${steps.join(' -> ')} (Decoded: ${top.fullOutput})`,
        elapsedMs,
        backendMode: this.mode,
      };
    }
    return {
      decoded: request.input,
      algorithm: magic.detectedEncoding,
      steps: [],
      confidence: 0,
      key_used: request.key ?? null,
      key_required: false,
      identified_only: true,
      summary: `Mock Classifier: ${magic.detectedEncoding}`,
      elapsedMs,
      backendMode: this.mode,
    };
  }

  async executeRecipe(
    input: string,
    recipe: Recipe,
    _cryptoParams?: CryptoParams
  ): Promise<string> {
    // MOCK: Replace with `POST /api/execute`
    if (!recipe || recipe.steps.length === 0) {
      return input;
    }

    let currentBytes = stringToBytes(input);
    for (const step of recipe.steps) {
      currentBytes = executeOperationBytes(currentBytes, step);
    }

    const { text } = tryDecodeUtf8(currentBytes);
    return text;
  }

  async runMagic(request: MagicRequest): Promise<MagicResponse> {
    // MOCK: Replace with `POST /api/magic`
    const started = performance.now();
    await this.delay();

    const trimmed = request.input.trim();
    const detectedEncoding = detectInputEncoding(request.input);

    if (!trimmed) {
      return {
        results: [],
        detectedEncoding,
        elapsedMs: Math.round(performance.now() - started),
        backendMode: this.mode,
      };
    }

    const maxDepth = Math.max(1, Math.min(5, Math.floor(request.depth || 3)));
    const initialBytes = stringToBytes(request.input);
    const initialFingerprint = fingerprintBytes(initialBytes);

    interface SearchNode {
      bytes: Uint8Array;
      steps: RecipeStep[];
    }

    // Track best result per output text to avoid duplicate outputs
    const bestByOutput = new Map<string, Omit<MagicResult, 'rank'>>();
    const visitedDepth = new Map<string, number>([[initialFingerprint, 0]]);

    const queue: SearchNode[] = [{ bytes: initialBytes, steps: [] }];
    const MAX_EXPLORED_NODES = 180;
    let explored = 0;

    while (queue.length > 0 && explored < MAX_EXPLORED_NODES) {
      const node = queue.shift()!;
      if (node.steps.length >= maxDepth) continue;

      const lastOpId =
        node.steps.length > 0
          ? node.steps[node.steps.length - 1].operationId
          : null;

      const candidateOps = getCandidateOperationIds(node.bytes, lastOpId);

      for (const opId of candidateOps) {
        if (explored >= MAX_EXPLORED_NODES) break;
        explored++;

        const opMeta = OPERATION_MAP.get(opId);
        if (!opMeta) continue;

        const nextStep: RecipeStep = {
          operationId: opMeta.id,
          operationName: opMeta.name,
        };

        let nextBytes: Uint8Array;
        try {
          nextBytes = executeOperationBytes(node.bytes, nextStep);
        } catch {
          // Operation failed on this input; skip branch
          continue;
        }

        // Skip no-op transformations
        if (nextBytes.length === 0 || bytesEqual(nextBytes, node.bytes)) {
          continue;
        }

        const nextSteps = [...node.steps, nextStep];
        const nextDepth = nextSteps.length;
        const fp = fingerprintBytes(nextBytes);

        // Skip if we already reached this exact byte state at an equal or shallower depth
        const prevDepth = visitedDepth.get(fp);
        if (prevDepth !== undefined && prevDepth <= nextDepth) {
          continue;
        }
        visitedDepth.set(fp, nextDepth);

        const scored = scoreCandidate(nextBytes, nextDepth);

        // Record valid UTF-8 human-readable outputs as candidate recipes
        if (scored.isValidUtf8 && scored.text.trim().length > 0) {
          const outputKey = scored.text;
          const existing = bestByOutput.get(outputKey);

          const candidateResult: Omit<MagicResult, 'rank'> = {
            recipe: {
              id: nextSteps.map((s) => s.operationId).join('__'),
              steps: nextSteps,
            },
            confidence: scored.confidence,
            preview:
              scored.text.length > 200
                ? `${scored.text.slice(0, 200)}…`
                : scored.text,
            fullOutput: scored.text,
            metrics: {
              isValidUtf8: scored.isValidUtf8,
              printableRatio: Number(scored.printableRatio.toFixed(3)),
              entropy: Number(scored.entropy.toFixed(3)),
            },
          };

          if (
            !existing ||
            candidateResult.confidence > existing.confidence ||
            (candidateResult.confidence === existing.confidence &&
              candidateResult.recipe.steps.length < existing.recipe.steps.length)
          ) {
            bestByOutput.set(outputKey, candidateResult);
          }
        }

        // Continue exploring deeper layers (even through binary intermediates like Gzip!)
        if (nextDepth < maxDepth) {
          queue.push({ bytes: nextBytes, steps: nextSteps });
        }
      }
    }

    const sorted = Array.from(bestByOutput.values())
      .filter((r) => r.confidence >= 25)
      .sort((a, b) => {
        if (b.confidence !== a.confidence) return b.confidence - a.confidence;
        return a.recipe.steps.length - b.recipe.steps.length;
      })
      .slice(0, 5)
      .map((item, idx) => ({
        ...item,
        rank: idx + 1,
      }));

    return {
      results: sorted,
      detectedEncoding,
      elapsedMs: Math.round(performance.now() - started),
      backendMode: this.mode,
    };
  }
}
