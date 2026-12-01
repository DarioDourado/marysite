import { describe, expect, it } from 'vitest';
import { areaPath, canonicalPathFor, cleanPathForHash, pageSlugForPath, scrollTargetFor, sectionPath, SECTION_PATHS } from './sectionPaths.ts';

describe('sectionPaths', () => {
  it('maps clean Portuguese addresses to the home sections', () => {
    expect(SECTION_PATHS).toEqual({
      '/sobre-mim': 'about', '/abordagem': 'approach', '/contactos': 'contacts', '/marcacoes': 'booking-section',
    });
    expect(sectionPath('booking-section')).toBe('/marcacoes');
    expect(areaPath('trauma')).toBe('/areas/trauma');
  });

  it('finds the element to scroll to', () => {
    expect(scrollTargetFor('/sobre-mim')).toBe('about');
    expect(scrollTargetFor('/areas/trauma')).toBe('trauma');
    expect(scrollTargetFor('/areas')).toBeNull();
    expect(scrollTargetFor('/blog/trauma')).toBeNull();
  });

  it('turns old # links into clean ones', () => {
    expect(cleanPathForHash('/', '#about')).toBe('/sobre-mim');
    expect(cleanPathForHash('/', '#booking-section')).toBe('/marcacoes');
    expect(cleanPathForHash('/areas', '#trauma')).toBe('/areas/trauma');
    expect(cleanPathForHash('/', '#outra')).toBeNull();
    expect(cleanPathForHash('/blog', '#x')).toBeNull();
  });

  it('points aliases to the canonical page', () => {
    expect(canonicalPathFor('/contactos')).toBe('/');
    expect(canonicalPathFor('/areas/trauma')).toBe('/areas');
    expect(canonicalPathFor('/blog/ansiedade')).toBe('/blog/ansiedade');
  });

  it('ignores malformed old links instead of crashing', () => {
    expect(cleanPathForHash('/', '#%E0%A4%A')).toBeNull();
  });

  it('finds the CMS page of any address, including section addresses', () => {
    expect(pageSlugForPath('/sobre-mim')).toBe('home');
    expect(pageSlugForPath('/areas/trauma')).toBe('areas');
    expect(pageSlugForPath('/privacidade')).toBe('privacy');
    expect(pageSlugForPath('/blog/ansiedade')).toBeUndefined();
  });
});
