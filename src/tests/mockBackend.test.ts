import { describe, expect, it } from 'vitest';
import { MockBackendService } from '../services/backend/mockBackend';
import type { Recipe } from '../services/backend/types';
import { SAMPLE_INPUTS } from '../utils/format';

const backend = new MockBackendService(0);

function makeRecipe(ids: string[]): Recipe {
  return {
    id: ids.join('__'),
    steps: ids.map((id) => ({
      operationId: id,
      operationName: id,
    })),
  };
}

describe('MockBackendService - Operations & Transformations', () => {
  it('returns the expected static operations list', async () => {
    const ops = await backend.getOperations();
    const ids = ops.map((o) => o.id);

    expect(ops.length).toBeGreaterThanOrEqual(12);
    expect(ids).toEqual(
      expect.arrayContaining([
        'from_base64',
        'to_base64',
        'from_hex',
        'to_hex',
        'url_decode',
        'url_encode',
        'rot13',
        'gunzip',
        'gzip',
        'xor_brute_force',
        'from_charcode',
        'to_charcode',
      ])
    );
  });

  it('encodes and decodes Base64 accurately', async () => {
    const plain = 'Hello MagicChef! 🚀';
    const encoded = await backend.executeRecipe(plain, makeRecipe(['to_base64']));
    const decoded = await backend.executeRecipe(encoded, makeRecipe(['from_base64']));
    expect(decoded).toBe(plain);
  });

  it('encodes and decodes Hex accurately (with delimiters)', async () => {
    const plain = 'CryptoLekh';
    const hex = await backend.executeRecipe(plain, {
      id: 'to_hex_space',
      steps: [
        {
          operationId: 'to_hex',
          operationName: 'To Hex',
          args: { delimiter: 'Space' },
        },
      ],
    });
    expect(hex).toBe('43 72 79 70 74 6f 4c 65 6b 68');

    const decoded = await backend.executeRecipe(hex, makeRecipe(['from_hex']));
    expect(decoded).toBe(plain);
  });

  it('applies ROT13 symmetrically', async () => {
    const plain = 'Hello World 123!';
    const cipher = await backend.executeRecipe(plain, makeRecipe(['rot13']));
    expect(cipher).toBe('Uryyb Jbeyq 123!');

    const restored = await backend.executeRecipe(cipher, makeRecipe(['rot13']));
    expect(restored).toBe(plain);
  });

  it('encodes and decodes URL strings', async () => {
    const plain = 'hello world & magic=true?';
    const encoded = await backend.executeRecipe(plain, makeRecipe(['url_encode']));
    expect(encoded).toContain('%20');

    const decoded = await backend.executeRecipe(encoded, makeRecipe(['url_decode']));
    expect(decoded).toBe(plain);
  });

  it('supports binary-safe Gzip + Base64 round-trip', async () => {
    const plain = 'Compressed payload inside Base64 for MagicChef!';
    const b64Gzip = await backend.executeRecipe(
      plain,
      makeRecipe(['gzip', 'to_base64'])
    );
    expect(b64Gzip.startsWith('H4sI')).toBe(true);

    const decoded = await backend.executeRecipe(
      b64Gzip,
      makeRecipe(['from_base64', 'gunzip'])
    );
    expect(decoded).toBe(plain);
  });

  it('converts To Char Code and From Char Code', async () => {
    const plain = 'Magic!';
    const codes = await backend.executeRecipe(plain, makeRecipe(['to_charcode']));
    expect(codes).toBe('77 97 103 105 99 33');

    const decoded = await backend.executeRecipe(codes, makeRecipe(['from_charcode']));
    expect(decoded).toBe(plain);
  });

  it('returns stub message for XOR Brute Force', async () => {
    const out = await backend.executeRecipe(
      'abcd',
      makeRecipe(['xor_brute_force'])
    );
    expect(out).toContain('Mock Backend Stub');
  });
});

describe('MockBackendService - Magic Engine', () => {
  it('detects single-layer Base64 JSON with high confidence', async () => {
    const sample = SAMPLE_INPUTS.find((s) => s.id === 'base64_json')!;
    const res = await backend.runMagic({
      input: sample.value,
      depth: 3,
      intensive: false,
    });

    expect(res.results.length).toBeGreaterThan(0);
    expect(res.results[0].recipe.steps.map((s) => s.operationId)).toEqual([
      'from_base64',
    ]);
    expect(res.results[0].fullOutput).toContain('CryptoLekh');
    expect(res.results[0].confidence).toBeGreaterThanOrEqual(75);
  });

  it('detects two-layer Hex -> ROT13 chain', async () => {
    const sample = SAMPLE_INPUTS.find((s) => s.id === 'hex_rot13')!;
    const res = await backend.runMagic({
      input: sample.value,
      depth: 3,
      intensive: false,
    });

    const match = res.results.find(
      (r) => r.fullOutput === 'This is a secret message!'
    );
    expect(match).toBeDefined();
    expect(match?.recipe.steps.map((s) => s.operationId)).toEqual([
      'from_hex',
      'rot13',
    ]);
    expect(res.results[0].fullOutput).toBe('This is a secret message!');
  });

  it('detects two-layer Base64 -> Gunzip chain', async () => {
    const sample = SAMPLE_INPUTS.find((s) => s.id === 'b64_gzip')!;
    const res = await backend.runMagic({
      input: sample.value,
      depth: 3,
      intensive: false,
    });

    const match = res.results.find((r) => r.fullOutput === 'Hello, world!');
    expect(match).toBeDefined();
    expect(match?.recipe.steps.map((s) => s.operationId)).toEqual([
      'from_base64',
      'gunzip',
    ]);
  });

  it('detects two-layer URL Decode -> From Base64 chain', async () => {
    const sample = SAMPLE_INPUTS.find((s) => s.id === 'url_base64')!;
    const res = await backend.runMagic({
      input: sample.value,
      depth: 3,
      intensive: false,
    });

    const match = res.results.find(
      (r) => r.fullOutput === 'Welcome to MagicChef!!'
    );
    expect(match).toBeDefined();
    expect(match?.recipe.steps.map((s) => s.operationId)).toEqual([
      'url_decode',
      'from_base64',
    ]);
  });

  it('returns empty results for blank input', async () => {
    const res = await backend.runMagic({
      input: '   ',
      depth: 3,
      intensive: false,
    });
    expect(res.results).toEqual([]);
  });
});
