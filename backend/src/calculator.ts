/**
 * ============================================================================
 * SINGLE CALCULATION FILE — `backend/src/calculator.ts`
 * ============================================================================
 * DEVELOPER HANDOFF GUIDE:
 * This is the ONLY file you need to edit to implement or customize all
 * cryptographic / decoding calculations, scoring heuristics, and Magic search
 * logic. The HTTP server (`server.ts`) and frontend automatically consume
 * the 3 exported functions below:
 *
 *   1. getOperations()                        -> GET  /api/operations
 *   2. runMagicCalculation(request)           -> POST /api/magic
 *   3. executeRecipeCalculation(input,recipe) -> POST /api/execute
 *
 * Everything below already works as a clean starter implementation so you can
 * test the API immediately and iterate on algorithms in this single file.
 * ============================================================================
 */

import pako from 'pako';
import type {
  ExecuteRecipeResponse,
  MagicRequest,
  MagicResponse,
  MagicResult,
  Operation,
  Recipe,
  RecipeStep,
} from './types.js';

// ---------------------------------------------------------------------------
// 1. Operation Catalog (Edit / Add New Operations Here)
// ---------------------------------------------------------------------------

const OPERATIONS: Operation[] = [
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
    description: 'Decompresses Gzip-compressed binary data (magic bytes 1F 8B).',
    category: 'Compression',
    supportsMagic: true,
  },
  {
    id: 'gzip',
    name: 'Gzip',
    description: 'Compresses input bytes into a Gzip stream.',
    category: 'Compression',
    supportsMagic: false,
  },
  {
    id: 'xor_brute_force',
    name: 'XOR Brute Force',
    description: 'Tests single-byte XOR keys (0x01–0xFF) and returns the highest-scoring plaintext.',
    category: 'Analysis',
    parameters: [
      {
        id: 'keyLength',
        name: 'Key Length',
        type: 'number',
        defaultValue: 1,
        description: 'Byte length of the XOR key to search (1 byte supported by starter).',
      },
    ],
    supportsMagic: false,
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
  OPERATIONS.map((op) => [op.id, op])
);

export function getOperations(): Operation[] {
  return OPERATIONS.map((op) => ({ ...op }));
}

// ---------------------------------------------------------------------------
// 2. Low-Level Transformation Helpers (Edit / Extend Here)
// ---------------------------------------------------------------------------

const textEncoder = new TextEncoder();
const utf8FatalDecoder = new TextDecoder('utf-8', { fatal: true });
const utf8LenientDecoder = new TextDecoder('utf-8', { fatal: false });

function stringToBytes(str: string): Uint8Array {
  return textEncoder.encode(str);
}

function tryDecodeUtf8(bytes: Uint8Array): { valid: boolean; text: string } {
  try {
    return { valid: true, text: utf8FatalDecoder.decode(bytes) };
  } catch {
    return { valid: false, text: utf8LenientDecoder.decode(bytes) };
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64');
}

function base64ToBytes(input: string): Uint8Array {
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
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

function bytesToHex(bytes: Uint8Array, delimiter = ' '): string {
  const parts: string[] = new Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    parts[i] = bytes[i].toString(16).padStart(2, '0');
  }
  return parts.join(delimiter);
}

function hexToBytes(input: string): Uint8Array {
  const cleaned = input
    .trim()
    .replace(/0x/gi, '')
    .replace(/[\s:,\-_]+/g, '');
  if (cleaned.length === 0 || cleaned.length % 2 !== 0) {
    throw new Error('Hex input must have an even number of hexadecimal digits.');
  }
  if (!/^[0-9a-fA-F]+$/.test(cleaned)) {
    throw new Error('Input contains non-hexadecimal characters.');
  }
  return new Uint8Array(Buffer.from(cleaned, 'hex'));
}

function applyRot13(bytes: Uint8Array): Uint8Array {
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

function charCodeToBytes(input: string): Uint8Array {
  const tokens = input
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (tokens.length === 0) throw new Error('Empty char code input.');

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

function isGzipBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 10 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

function xorSingleByteBruteForce(bytes: Uint8Array): Uint8Array {
  // Starter single-byte XOR brute-force: returns best-scoring key (0x01..0xFF)
  let bestKey = 0;
  let bestScore = -1;
  let bestOutput = bytes;

  for (let key = 1; key <= 255; key++) {
    const candidate = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) {
      candidate[i] = bytes[i] ^ key;
    }
    const scored = scoreCandidate(candidate, 1);
    if (scored.isValidUtf8 && scored.confidence > bestScore) {
      bestScore = scored.confidence;
      bestKey = key;
      bestOutput = candidate;
    }
  }

  const { text } = tryDecodeUtf8(bestOutput);
  return stringToBytes(
    `[XOR Key 0x${bestKey.toString(16).padStart(2, '0')} | Score ${bestScore}%]\n${text}`
  );
}

function executeSingleOperation(bytes: Uint8Array, step: RecipeStep): Uint8Array {
  switch (step.operationId) {
    case 'from_base64': {
      const { valid, text } = tryDecodeUtf8(bytes);
      if (!valid) throw new Error('Base64 input must be valid ASCII/UTF-8 text.');
      return base64ToBytes(text);
    }
    case 'to_base64':
      return stringToBytes(bytesToBase64(bytes));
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
      return stringToBytes(decodeURIComponent(text.replace(/\+/g, '%20')));
    }
    case 'url_encode': {
      const { text } = tryDecodeUtf8(bytes);
      return stringToBytes(encodeURIComponent(text));
    }
    case 'rot13':
      return applyRot13(bytes);
    case 'gunzip': {
      if (!isGzipBytes(bytes)) {
        throw new Error('Input does not start with valid Gzip magic bytes (1F 8B).');
      }
      return pako.ungzip(bytes);
    }
    case 'gzip':
      return pako.gzip(bytes);
    case 'from_charcode': {
      const { valid, text } = tryDecodeUtf8(bytes);
      if (!valid) throw new Error('Char code input must be valid ASCII/UTF-8 text.');
      return charCodeToBytes(text);
    }
    case 'to_charcode':
      return stringToBytes(Array.from(bytes).join(' '));
    case 'xor_brute_force':
      return xorSingleByteBruteForce(bytes);
    default:
      throw new Error(`Unknown operation: ${step.operationId}`);
  }
}

// ---------------------------------------------------------------------------
// 3. Scoring Heuristics & Detection (Customize Your Scoring Algorithm Here)
// ---------------------------------------------------------------------------

function computeEntropy(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  const counts = new Uint32Array(256);
  for (let i = 0; i < bytes.length; i++) counts[bytes[i]]++;
  let entropy = 0;
  for (let i = 0; i < 256; i++) {
    if (counts[i] === 0) continue;
    const p = counts[i] / bytes.length;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

function computePrintableRatio(text: string): number {
  if (text.length === 0) return 0;
  let printable = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (
      (code >= 32 && code <= 126) ||
      code === 9 ||
      code === 10 ||
      code === 13 ||
      (code >= 160 && code !== 0xfffd)
    ) {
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
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      JSON.parse(trimmed);
      return 1.0;
    } catch {
      // Fall through
    }
  }

  const lower = trimmed.toLowerCase();
  const letters = lower.replace(/[^a-z]/g, '');
  if (letters.length === 0) return 0.25;

  const vowels = (letters.match(/[aeiouy]/g) || []).length;
  const vowelRatio = vowels / letters.length;
  const vowelScore =
    vowelRatio >= 0.24 && vowelRatio <= 0.55
      ? 1.0
      : vowelRatio >= 0.15 && vowelRatio <= 0.65
        ? 0.5
        : 0.1;

  let bigramHits = 0;
  const totalBigrams = Math.max(1, letters.length - 1);
  for (let i = 0; i < letters.length - 1; i++) {
    if (COMMON_BIGRAMS.includes(letters.slice(i, i + 2))) bigramHits++;
  }
  const bigramScore = Math.min(1, (bigramHits / totalBigrams) * 3.5);

  const words = lower.split(/[^a-z]+/).filter(Boolean);
  let wordHits = 0;
  for (const w of words) {
    if (COMMON_ENGLISH_WORDS.has(w)) wordHits++;
  }
  const wordScore = words.length > 0 ? Math.min(1, (wordHits / words.length) * 2.5) : 0;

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

function scoreCandidate(bytes: Uint8Array, depth: number) {
  const entropy = computeEntropy(bytes);
  const { valid: isValidUtf8, text } = tryDecodeUtf8(bytes);
  const printableRatio = computePrintableRatio(text);

  if (bytes.length === 0) {
    return { confidence: 0, text: '', isValidUtf8: false, printableRatio: 0, entropy: 0 };
  }
  if (!isValidUtf8) {
    return {
      confidence: Math.max(5, Math.min(20, Math.round(printableRatio * 20))),
      text,
      isValidUtf8: false,
      printableRatio,
      entropy,
    };
  }

  let score = 32 + printableRatio * 28;
  if (entropy <= 5.2) score += 16;
  else if (entropy <= 6.0) score += 16 * (1 - (entropy - 5.2) / 0.8);
  else score -= Math.min(15, (entropy - 6.0) * 8);

  score += computeLanguageScore(text) * 24;
  score -= Math.max(0, depth - 1) * 1.5;

  if (printableRatio < 0.85) score *= printableRatio;

  return {
    confidence: Math.max(0, Math.min(100, Math.round(score))),
    text,
    isValidUtf8,
    printableRatio,
    entropy,
  };
}

function detectInputEncoding(input: string): string {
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
  if (/%[0-9a-fA-F]{2}/.test(trimmed)) return 'URL-Encoded (probable)';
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

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function fingerprintBytes(bytes: Uint8Array): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  const head = bytes.length > 0 ? bytes[0] : -1;
  const tail = bytes.length > 0 ? bytes[bytes.length - 1] : -1;
  return `${bytes.length}:${hash >>> 0}:${head}:${tail}`;
}

function getCandidateOperationIds(
  bytes: Uint8Array,
  previousOpId: string | null,
  intensive: boolean
): string[] {
  const candidates: string[] = [];
  if (isGzipBytes(bytes)) {
    candidates.push('gunzip');
    return candidates;
  }

  const { valid, text } = tryDecodeUtf8(bytes);
  if (!valid || !text.trim()) return candidates;

  if (/%[0-9a-fA-F]{2}/.test(text) && previousOpId !== 'url_decode') {
    candidates.push('url_decode');
  }

  const compactHex = text.trim().replace(/0x/gi, '').replace(/[\s:,\-_]+/g, '');
  if (compactHex.length >= 4 && compactHex.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(compactHex)) {
    candidates.push('from_hex');
  }

  const compactB64 = text.replace(/\s+/g, '');
  if (
    compactB64.length >= 4 &&
    compactB64.length % 4 !== 1 &&
    /^[A-Za-z0-9+/_-]+={0,2}$/.test(compactB64) &&
    !(compactB64.length < 8 && !compactB64.includes('=') && /^[a-z]+$/.test(compactB64))
  ) {
    candidates.push('from_base64');
  }

  const tokens = text.trim().split(/[\s,;]+/).filter(Boolean);
  if (tokens.length >= 3 && tokens.every((t) => /^(0x[0-9a-fA-F]{1,4}|\d{1,4})$/i.test(t))) {
    candidates.push('from_charcode');
  }

  const letters = text.match(/[A-Za-z]/g);
  if (previousOpId !== 'rot13' && letters && letters.length >= 3) {
    candidates.push('rot13');
  }

  // Intensive mode can also test single-byte XOR brute-force
  if (intensive && previousOpId !== 'xor_brute_force' && bytes.length >= 4) {
    candidates.push('xor_brute_force');
  }

  return candidates;
}

// ---------------------------------------------------------------------------
// 4. Primary Exported Calculation Functions (Called by server.ts)
// ---------------------------------------------------------------------------

/**
 * Executes a recipe chain step-by-step on `input` and returns the final output.
 */
export function executeRecipeCalculation(
  input: string,
  recipe: Recipe
): ExecuteRecipeResponse {
  const started = performance.now();

  if (!recipe || !Array.isArray(recipe.steps) || recipe.steps.length === 0) {
    return {
      output: input,
      elapsedMs: Math.round(performance.now() - started),
    };
  }

  let currentBytes = stringToBytes(input);
  for (const step of recipe.steps) {
    currentBytes = executeSingleOperation(currentBytes, step);
  }

  const { text } = tryDecodeUtf8(currentBytes);
  return {
    output: text,
    elapsedMs: Math.round(performance.now() - started),
  };
}

/**
 * Runs the recursive Magic engine and returns the top 5 ranked decoding chains.
 */
export function runMagicCalculation(request: MagicRequest): MagicResponse {
  const started = performance.now();
  const detectedEncoding = detectInputEncoding(request.input);

  if (!request.input || !request.input.trim()) {
    return {
      results: [],
      detectedEncoding,
      elapsedMs: Math.round(performance.now() - started),
      backendMode: 'real',
    };
  }

  const maxDepth = Math.max(1, Math.min(5, Math.floor(request.depth || 3)));
  const intensive = Boolean(request.intensive);
  const initialBytes = stringToBytes(request.input);

  const bestByOutput = new Map<string, Omit<MagicResult, 'rank'>>();
  const visitedDepth = new Map<string, number>([[fingerprintBytes(initialBytes), 0]]);
  const queue: Array<{ bytes: Uint8Array; steps: RecipeStep[] }> = [
    { bytes: initialBytes, steps: [] },
  ];

  const maxNodes = intensive ? 400 : 200;
  let explored = 0;

  while (queue.length > 0 && explored < maxNodes) {
    const node = queue.shift()!;
    if (node.steps.length >= maxDepth) continue;

    const lastOpId =
      node.steps.length > 0 ? node.steps[node.steps.length - 1].operationId : null;
    const candidateOps = getCandidateOperationIds(node.bytes, lastOpId, intensive);

    for (const opId of candidateOps) {
      if (explored >= maxNodes) break;
      explored++;

      const opMeta = OPERATION_MAP.get(opId);
      if (!opMeta) continue;

      const nextStep: RecipeStep = {
        operationId: opMeta.id,
        operationName: opMeta.name,
      };

      let nextBytes: Uint8Array;
      try {
        nextBytes = executeSingleOperation(node.bytes, nextStep);
      } catch {
        continue;
      }

      if (nextBytes.length === 0 || bytesEqual(nextBytes, node.bytes)) continue;

      const nextSteps = [...node.steps, nextStep];
      const nextDepth = nextSteps.length;
      const fp = fingerprintBytes(nextBytes);

      const prevDepth = visitedDepth.get(fp);
      if (prevDepth !== undefined && prevDepth <= nextDepth) continue;
      visitedDepth.set(fp, nextDepth);

      const scored = scoreCandidate(nextBytes, nextDepth);
      if (scored.isValidUtf8 && scored.text.trim().length > 0) {
        const existing = bestByOutput.get(scored.text);
        const candidateResult: Omit<MagicResult, 'rank'> = {
          recipe: {
            id: nextSteps.map((s) => s.operationId).join('__'),
            steps: nextSteps,
          },
          confidence: scored.confidence,
          preview:
            scored.text.length > 200 ? `${scored.text.slice(0, 200)}…` : scored.text,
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
          bestByOutput.set(scored.text, candidateResult);
        }
      }

      if (nextDepth < maxDepth) {
        queue.push({ bytes: nextBytes, steps: nextSteps });
      }
    }
  }

  const results: MagicResult[] = Array.from(bestByOutput.values())
    .filter((r) => r.confidence >= 25)
    .sort((a, b) => {
      if (b.confidence !== a.confidence) return b.confidence - a.confidence;
      return a.recipe.steps.length - b.recipe.steps.length;
    })
    .slice(0, 5)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  return {
    results,
    detectedEncoding,
    elapsedMs: Math.round(performance.now() - started),
    backendMode: 'real',
  };
}
