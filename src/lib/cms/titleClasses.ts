/** Classes das palavras com aspeto de título no meio do texto. A API aceita as mesmas (core/sanitize.py). */
export const TITLE_CLASSES = { 2: 'texto-h2', 3: 'texto-h3' } as const;

export type TitleLevel = keyof typeof TITLE_CLASSES;
