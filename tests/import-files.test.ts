import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { decodeText, extractZip, importFiles } from '../src/domain/import-files';
import { DEMO_TEXT } from '../src/demo';

describe('file and archive import', () => {
  it('reads plain text and ZIP archives and retains original source contents', async () => {
    const bytes = zipSync({ 'folder/hands.txt': strToU8(DEMO_TEXT), 'readme.md': strToU8('ignored') });
    const data = await importFiles([new File([new Uint8Array(bytes)], 'session.zip')]);
    expect(data.problems).toEqual([]);
    expect(data.hands).toHaveLength(5);
    expect(data.sources[0].text).toBe(DEMO_TEXT);
    expect(data.sources[0].hash).toHaveLength(64);
  });
  it('rejects overlarge expanded entries before accepting the archive', () => {
    const bytes = zipSync({ 'large.txt': new Uint8Array(11 * 1024 * 1024) });
    expect(() => extractZip(bytes)).toThrow('limit');
  });
  it('detects UTF-16LE and rejects invalid UTF-8 instead of replacing bytes', () => {
    expect(decodeText(new Uint8Array([255, 254, 65, 0, 66, 0]))).toBe('AB');
    expect(() => decodeText(new Uint8Array([0xff, 0xff, 0xff]))).toThrow();
  });
  it('reports summary/unknown files without inventing a hand', async () => {
    const data = await importFiles([new File(['Tournament Summary'], 'summary.txt')]);
    expect(data.hands).toEqual([]);
    expect(data.problems).toHaveLength(1);
    expect(data.sources).toHaveLength(1);
  });
});
