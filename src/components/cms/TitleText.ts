import { Mark } from '@tiptap/react';
import { TITLE_CLASSES, type TitleLevel } from '@/src/lib/cms/titleClasses.ts';

/** Palavra ou frase com o aspeto de H2/H3 sem sair da linha (`<span class="texto-h2">`). */
export const TitleText = Mark.create({
  name: 'titleText',
  addAttributes() {
    return {
      level: {
        default: 2,
        parseHTML: (element: HTMLElement) => (element.classList.contains(TITLE_CLASSES[3]) ? 3 : 2),
        renderHTML: (attributes: { level: TitleLevel }) => ({ class: TITLE_CLASSES[attributes.level] }),
      },
    };
  },
  parseHTML() {
    return Object.values(TITLE_CLASSES).map((name) => ({ tag: `span.${name}` }));
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0];
  },
});
