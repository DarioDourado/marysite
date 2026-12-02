import { describe, expect, it } from 'vitest';
import { sanitizePost } from './sanitize.ts';

describe('sanitizePost: linhas em branco como no editor', () => {
  it('gives an empty paragraph the height of a line', () => {
    expect(sanitizePost('<p>a</p><p></p><h3>b</h3>')).toBe('<p>a</p><p><br></p><h3>b</h3>');
  });

  it('shows the line left by a break at the end of a paragraph or title', () => {
    expect(sanitizePost('<p>a<br></p><h3>b<br></h3><p>c</p>')).toBe('<p>a<br><br></p><h3>b<br><br></h3><p>c</p>');
  });

  it('leaves breaks in the middle of the text alone', () => {
    expect(sanitizePost('<p><br>a<br>b</p>')).toBe('<p><br>a<br>b</p>');
  });

  it('adds no space for the empty paragraphs the editor leaves at the end', () => {
    expect(sanitizePost('<p>a</p><ul><li><p>b</p></li></ul><p></p><p></p>')).toBe('<p>a</p><ul><li><p>b</p></li></ul>');
  });
});
