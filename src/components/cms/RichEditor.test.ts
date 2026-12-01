import { describe, expect, it } from 'vitest';
import { MediaImage } from './RichEditor.tsx';

describe('MediaImage', () => {
  it('only accepts images from the media library (pasted images would vanish on save)', () => {
    const rules = MediaImage.config.parseHTML?.call({} as never) ?? [];
    expect(rules).toEqual([{ tag: 'img[data-media-id]' }]);
  });
});
