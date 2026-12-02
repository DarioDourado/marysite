import type { Editor } from '@tiptap/react';
import type { TitleLevel } from '@/src/lib/cms/titleClasses.ts';

/** A seleção é só uma parte de um parágrafo (espaços e quebras de linha nas pontas não contam). */
const isPartOfParagraph = (editor: Editor) => {
  const { doc, selection } = editor.state;
  const { $from, $to, empty } = selection;
  if (empty || !$from.sameParent($to) || $from.parent.type.name !== 'paragraph') return false;
  const outside = doc.textBetween($from.start(), selection.from, '', '\n') + doc.textBetween(selection.to, $from.end(), '', '\n');
  return outside.trim() !== '';
};

/**
 * Parte de um parágrafo selecionada: só ela ganha o aspeto do título, na mesma linha.
 * Sem seleção, parágrafo inteiro ou vários blocos: o bloco passa a ser um título verdadeiro.
 */
export const toggleSelectionHeading = (editor: Editor, level: TitleLevel) => {
  const chain = editor.chain().focus();
  if (isPartOfParagraph(editor)) return chain.toggleMark('titleText', { level }).run();
  return chain.unsetMark('titleText').toggleHeading({ level }).run();
};

export const isTitleActive = (editor: Editor, level: TitleLevel) =>
  editor.isActive('heading', { level }) || editor.isActive('titleText', { level });
