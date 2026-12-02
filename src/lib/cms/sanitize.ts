import DOMPurify from 'dompurify';
import { TITLE_CLASSES } from './titleClasses.ts';

const INLINE_TAGS = ['strong', 'em', 'u', 'a', 'br'];
const RICH_TAGS = [...INLINE_TAGS, 'p', 'ul', 'ol', 'li', 'h2', 'h3', 'span'];
const ATTRS = ['href', 'target', 'rel'];
const RICH_ATTRS = [...ATTRS, 'class'];

// `class` só passa nos `span` e só com as classes das palavras com aspeto de título
const allowedClasses: string[] = Object.values(TITLE_CLASSES);
DOMPurify.addHook('uponSanitizeAttribute', (node, data) => {
  if (data.attrName === 'class' && !(node.nodeName === 'SPAN' && allowedClasses.includes(data.attrValue))) {
    data.keepAttr = false;
  }
});

// O servidor já sanitiza; isto é a segunda barreira antes de qualquer HTML chegar ao DOM
export const sanitizeInline = (html: string): DocumentFragment =>
  DOMPurify.sanitize(html, { ALLOWED_TAGS: INLINE_TAGS, ALLOWED_ATTR: ATTRS, RETURN_DOM_FRAGMENT: true });

export const sanitizeRich = (html: string): string =>
  DOMPurify.sanitize(html, { ALLOWED_TAGS: RICH_TAGS, ALLOWED_ATTR: RICH_ATTRS });

const POST_TAGS = [...RICH_TAGS, 'img'];
const POST_ATTRS = [...RICH_ATTRS, 'src', 'srcset', 'width', 'height', 'alt', 'loading'];

// Como no editor: um bloco vazio, ou acabado em <br>, ocupa uma linha. Sem o <br> extra o browser não a mostra.
const keepBlankLines = (body: DocumentFragment) => {
  // Os parágrafos vazios no fim são do editor (cursor depois de uma lista ou imagem), não são conteúdo
  while (body.lastElementChild?.matches('p:empty')) body.lastElementChild.remove();
  body.querySelectorAll('p, h2, h3').forEach((block) => {
    if (!block.lastChild || block.lastChild.nodeName === 'BR') block.append(document.createElement('br'));
  });
};

/** Corpo de um artigo do blog: texto rico + imagens da biblioteca (sem atributos `data-*` nem eventos). */
export const sanitizePost = (html: string): string => {
  const body = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: POST_TAGS, ALLOWED_ATTR: POST_ATTRS, ALLOW_DATA_ATTR: false, RETURN_DOM_FRAGMENT: true,
  });
  keepBlankLines(body);
  const container = document.createElement('div');
  container.append(body);
  return container.innerHTML;
};
