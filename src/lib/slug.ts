const SLUG_MAX = 120;

/**
 * Endereço a partir do título (pré-visualização no formulário).
 * Mesmas regras que `app/core/slug.py` na API, que é quem decide.
 */
export const slugify = (title: string): string => {
  const ascii = title.normalize('NFKD').replace(/[^\x00-\x7f]/g, '');
  const slug = ascii.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return slug.slice(0, SLUG_MAX).replace(/-+$/, '') || 'artigo';
};
