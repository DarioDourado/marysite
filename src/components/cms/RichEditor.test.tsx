import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { Editor } from '@tiptap/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { renderWithCms } from '@/src/test/harness.tsx';
import RichEditor from './RichEditor.tsx';

/** Monta o editor, seleciona `selected` (ou só põe o cursor antes dele) e carrega no botão. */
const press = async (html: string, selected: string, button: 'H2' | 'H3', cursorOnly = false) => {
  const onChange = vi.fn();
  renderWithCms(<RichEditor initialHtml={html} mode="post" onChange={onChange} />, { pages: [] });
  const box = await screen.findByRole('textbox');
  const { editor } = box as unknown as { editor: Editor };
  let from = -1;
  editor.state.doc.descendants((node, pos) => {
    const at = node.isText ? node.text!.indexOf(selected) : -1;
    if (from < 0 && at >= 0) from = pos + at;
  });
  editor.commands.setTextSelection(cursorOnly ? from : { from, to: from + selected.length });
  fireEvent.click(screen.getByText(button));
  await waitFor(() => expect(onChange).toHaveBeenCalled());
  // O editor mantém um parágrafo vazio no fim depois de um título
  return (onChange.mock.lastCall![0] as string).replace(/<p><\/p>$/, '');
};

describe('RichEditor: títulos', () => {
  // O jsdom não mede texto; o editor pede estas medidas ao focar e ao fazer scroll
  beforeAll(() => {
    const rect = () => new DOMRect();
    const rects = () => [] as unknown as DOMRectList;
    Object.assign(Range.prototype, { getClientRects: rects, getBoundingClientRect: rect });
    Object.assign(Text.prototype, { getClientRects: rects, getBoundingClientRect: rect });
  });

  it('styles only the selected word as a title, on the same line', async () => {
    expect(await press('<p>Antes Palavra depois</p>', 'Palavra', 'H2'))
      .toBe('<p>Antes <span class="texto-h2">Palavra</span> depois</p>');
  });

  it('styles only the selected line when lines are separated by line breaks', async () => {
    expect(await press('<p>Algo<br>E agora um teste</p>', 'Algo', 'H3'))
      .toBe('<p><span class="texto-h3">Algo</span><br>E agora um teste</p>');
  });

  it('swaps between sizes and removes the style on a second click', async () => {
    const styled = '<p>Um <span class="texto-h2">dois</span> três</p>';
    expect(await press(styled, 'dois', 'H3')).toBe('<p>Um <span class="texto-h3">dois</span> três</p>');
    document.body.innerHTML = '';
    expect(await press(styled, 'dois', 'H2')).toBe('<p>Um dois três</p>');
  });

  it('makes a real heading when the whole paragraph is selected', async () => {
    expect(await press('<p>Um título inteiro</p>', 'Um título inteiro', 'H2')).toBe('<h2>Um título inteiro</h2>');
  });

  it('turns the whole paragraph into a heading when nothing is selected', async () => {
    expect(await press('<p>Um título inteiro</p>', 'título', 'H2', true)).toBe('<h2>Um título inteiro</h2>');
  });

  it('turns an existing heading back into a paragraph', async () => {
    expect(await press('<h2>Um título</h2>', 'título', 'H2')).toBe('<p>Um título</p>');
  });
});
