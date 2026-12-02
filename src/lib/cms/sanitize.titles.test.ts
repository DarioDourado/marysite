import { describe, expect, it } from 'vitest';
import { sanitizePost, sanitizeRich } from './sanitize.ts';

describe('sanitize: palavras com estilo de título', () => {
  it.each([sanitizeRich, sanitizePost])('keeps only the two title classes, and only on spans', (sanitize) => {
    expect(sanitize('<p><span class="texto-h2">a</span> <span class="texto-h3">b</span></p>'))
      .toBe('<p><span class="texto-h2">a</span> <span class="texto-h3">b</span></p>');
    expect(sanitize('<p class="texto-h2"><span class="fixed inset-0" style="color:red">a</span></p>'))
      .toBe('<p><span>a</span></p>');
  });
});
