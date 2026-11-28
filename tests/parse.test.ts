import { describe, expect, it } from 'vitest';
import { assignFrameNumbers, extractIso, inferProcess, normalizeDate, parseFolderName, prettifyFilm } from '../web/src/lib/parse';

describe('parseFolderName', () => {
  it('空格分隔', () => {
    expect(parseFolderName('2026-10-03 Portra400 上海街头')).toEqual({
      developed: '2026-10-03', film: 'Portra 400', iso: 400, title: '上海街头',
    });
  });
  it('片名和感光度分开写', () => {
    expect(parseFolderName('2026.10.03 Gold 200 冬至 夜')).toMatchObject({ film: 'Gold 200', iso: 200, title: '冬至 夜' });
  });
  it('下划线分隔，片名里可以有空格', () => {
    expect(parseFolderName('20260819_HP5 Plus 400_京都')).toMatchObject({
      developed: '2026-08-19', film: 'HP5 Plus 400', iso: 400, title: '京都',
    });
  });
  it('日期后用短横线、中文片名', () => {
    expect(parseFolderName('2026.11.24-乐凯c200')).toEqual({ developed: '2026-11-24', film: '乐凯 C200', iso: 200, title: '' });
    expect(parseFolderName('2026-11-24-乐凯c200-上海')).toMatchObject({ film: '乐凯 C200', title: '上海' });
  });
  it('没有标题', () => {
    expect(parseFolderName('2026-06 Ektar100')).toMatchObject({ developed: '2026-06', film: 'Ektar 100', title: '' });
  });
  it('没有日期时整个名字当标题', () => {
    expect(parseFolderName('随手拍')).toEqual({ film: '', title: '随手拍' });
    expect(parseFolderName('2026-13-01 Portra400')).toEqual({ film: '', title: '2026-13-01 Portra400' });
  });
});

describe('片名', () => {
  it('prettifyFilm', () => {
    expect(prettifyFilm('HP5Plus400')).toBe('HP5 Plus 400');
    expect(prettifyFilm('CineStill800T')).toBe('CineStill 800T');
  });
  it('extractIso 只认标准感光度', () => {
    expect(extractIso('Vision3 500T')).toBe(500);
    expect(extractIso('HP5')).toBeUndefined();
    expect(extractIso('Kodak 5219')).toBeUndefined();
  });
  it('inferProcess', () => {
    expect(inferProcess('HP5 Plus 400')).toBe('BW');
    expect(inferProcess('Tri-X 400')).toBe('BW');
    expect(inferProcess('Velvia 50')).toBe('E-6');
    expect(inferProcess('Vision3 500T')).toBe('ECN-2');
    expect(inferProcess('CineStill 800T')).toBe('C-41');
    expect(inferProcess('Portra 400')).toBe('C-41');
  });
  it('normalizeDate', () => {
    expect(normalizeDate('2026.1.3')).toBe('2026-01-03');
    expect(normalizeDate('20261003')).toBe('2026-10-03');
  });
});

describe('assignFrameNumbers', () => {
  it('用文件名里的帧号', () => {
    expect(assignFrameNumbers(['00.jpg', '01.jpg', '05.jpg'])).toEqual([0, 1, 5]);
    expect(assignFrameNumbers(['R1-12.tif', 'R1-13.tif'])).toEqual([12, 13]);
  });
  it('冲扫机命名取最后两位', () => {
    expect(assignFrameNumbers(['000018820001.tif', '000018820002.tif', '000018820038.tif'])).toEqual([1, 2, 38]);
  });
  it('相机流水号就按顺序编号', () => {
    expect(assignFrameNumbers(['IMG_4567.jpg', 'IMG_4568.jpg'])).toEqual([1, 2]);
    expect(assignFrameNumbers(['a1.jpg', 'b1.jpg'])).toEqual([1, 2]);
  });
});
