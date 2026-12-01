import { describe, expect, it } from 'vitest';
import { formatLongDate } from './formatDate.ts';

describe('formatLongDate', () => {
  it('writes the date in full Portuguese', () => {
    expect(formatLongDate('2026-11-12')).toBe('12 de novembro de 2026');
    expect(formatLongDate('2026-01-01')).toBe('1 de janeiro de 2026');
  });
});
