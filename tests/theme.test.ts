import { describe, expect, it } from 'vitest';
import { filmTint, mixHex } from '../web/src/theme';

describe('胶卷配色', () => {
  const roll = { title: '', process: 'C-41', color: '#c8892e' };
  it('跟着暗盒走，乐凯用实物的红色，黑白用暖灰', () => {
    expect(filmTint({ ...roll, film: 'Gold 200' })).toBe('#c8892e');
    expect(filmTint({ ...roll, film: '乐凯 C200' })).toBe('#d8392d');
    expect(filmTint({ ...roll, film: 'HP5', process: 'BW' })).toBe('#8c8075');
  });
  it('mixHex', () => {
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixHex('#f1e6d5', '#c8892e', 0)).toBe('#f1e6d5');
  });
});
