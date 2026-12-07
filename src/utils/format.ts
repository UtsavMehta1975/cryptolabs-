/**
 * Lightweight frontend display helpers (byte sizing, encoding hints, clipboard, samples).
 */

const encoder = new TextEncoder();

export function getByteLength(text: string): number {
  return encoder.encode(text).length;
}

export function formatByteCount(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Frontend-only stub hint displayed in the input status bar before Magic runs.
 * Real encoding detection happens inside the backend service.
 */
export function estimateEncodingHint(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return 'Empty';

  const compactHex = trimmed.replace(/0x/gi, '').replace(/[\s:,\-_]+/g, '');
  if (
    compactHex.length >= 4 &&
    compactHex.length % 2 === 0 &&
    /^[0-9a-fA-F]+$/.test(compactHex) &&
    /[0-9]/.test(compactHex)
  ) {
    return 'Hex (estimated)';
  }

  if (/%[0-9a-fA-F]{2}/.test(trimmed)) {
    return 'URL-Encoded (estimated)';
  }

  if (
    /^(\s*(0x[0-9a-fA-F]{1,2}|\d{2,3})\s*[\s,;]+){2,}(0x[0-9a-fA-F]{1,2}|\d{2,3})\s*$/i.test(
      trimmed
    )
  ) {
    return 'Char Codes (estimated)';
  }

  const compactB64 = trimmed.replace(/\s+/g, '');
  if (
    compactB64.length >= 8 &&
    compactB64.length % 4 !== 1 &&
    /^[A-Za-z0-9+/_-]+={0,2}$/.test(compactB64) &&
    (/[+/=_-]/.test(compactB64) || /[A-Z]/.test(compactB64))
  ) {
    return 'Base64 (estimated)';
  }

  return 'UTF-8 Text';
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export interface SampleInput {
  id: string;
  label: string;
  description: string;
  value: string;
}

export const SAMPLE_INPUTS: SampleInput[] = [
  {
    id: 'base64_json',
    label: 'Base64 JSON',
    description: 'Single-layer Base64 encoded JSON payload',
    value: 'eyJhcHAiOiJNYWdpY0NoZWYiLCJzdGF0dXMiOiJyZWFkeSIsIm1lc3NhZ2UiOiJIZWxsbyBmcm9tIENyeXB0b0xla2ghIn0=',
  },
  {
    id: 'url_base64',
    label: 'URL + Base64',
    description: 'Two-layer URL-encoded Base64 message',
    value: 'V2VsY29tZSB0byBNYWdpY0NoZWYhIQ%3D%3D',
  },
  {
    id: 'hex_rot13',
    label: 'Hex + ROT13',
    description: 'Hexadecimal bytes wrapping a ROT13 ciphertext',
    value: '47 75 76 66 20 76 66 20 6e 20 66 72 70 65 72 67 20 7a 72 66 66 6e 74 72 21',
  },
  {
    id: 'b64_gzip',
    label: 'Base64 + Gunzip',
    description: 'Gzip-compressed text encoded in Base64',
    value: 'H4sIAAAAAAAC//NIzcnJ11Eozy/KSVEEAObG5usNAAAA',
  },
  {
    id: 'charcode',
    label: 'Char Codes',
    description: 'Space-separated decimal ASCII character codes',
    value: '77 97 103 105 99 67 104 101 102 32 100 101 99 111 100 101 100 32 116 104 105 115 33',
  },
];
