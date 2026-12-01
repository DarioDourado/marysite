import DOMPurify from 'dompurify';

const INLINE_TAGS = ['strong', 'em', 'u', 'a', 'br'];
const RICH_TAGS = [...INLINE_TAGS, 'p', 'ul', 'ol', 'li', 'h2', 'h3'];
const ATTRS = ['href', 'target', 'rel'];

// O servidor já sanitiza; isto é a segunda barreira antes de qualquer HTML chegar ao DOM
export const sanitizeInline = (html: string): DocumentFragment =>
  DOMPurify.sanitize(html, { ALLOWED_TAGS: INLINE_TAGS, ALLOWED_ATTR: ATTRS, RETURN_DOM_FRAGMENT: true });

export const sanitizeRich = (html: string): string =>
  DOMPurify.sanitize(html, { ALLOWED_TAGS: RICH_TAGS, ALLOWED_ATTR: ATTRS });

const POST_TAGS = [...RICH_TAGS, 'img'];
const POST_ATTRS = [...ATTRS, 'src', 'srcset', 'width', 'height', 'alt', 'loading'];

/** Corpo de um artigo do blog: texto rico + imagens da biblioteca (sem atributos `data-*` nem eventos). */
export const sanitizePost = (html: string): string =>
  DOMPurify.sanitize(html, { ALLOWED_TAGS: POST_TAGS, ALLOWED_ATTR: POST_ATTRS, ALLOW_DATA_ATTR: false });
