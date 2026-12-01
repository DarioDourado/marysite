import { describe, expect, it } from 'vitest';
import { slugify } from './slug.ts';

// Mesmos casos que a API (app/core/slug.py): a API é a fonte de verdade
describe('slugify', () => {
  it('strips accents and symbols', () => {
    expect(slugify('Luto: o que ninguém nos diz?')).toBe('luto-o-que-ninguem-nos-diz');
    expect(slugify('  Ansiedade   & Trabalho!! ')).toBe('ansiedade-trabalho');
    expect(slugify('Coração ç Ãõ')).toBe('coracao-c-ao');
  });

  it('falls back and limits length', () => {
    expect(slugify('?!')).toBe('artigo');
    expect(slugify('a'.repeat(300))).toHaveLength(120);
    const cut = slugify('palavra '.repeat(40));
    expect(cut.length).toBeLessThanOrEqual(120);
    expect(cut.endsWith('-')).toBe(false);
  });
});
