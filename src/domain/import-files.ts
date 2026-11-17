import { Unzip, UnzipInflate } from 'fflate';
import { parseText } from './parser';
import type { ParsedImport } from './types';

const MAX_INPUT = 20 * 1024 * 1024;
const MAX_EXPANDED = 40 * 1024 * 1024;
const MAX_FILE = 10 * 1024 * 1024;

export function decodeText(bytes: Uint8Array): string {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
  return new TextDecoder(encoding, { fatal: true }).decode(bytes);
}

export function extractZip(bytes: Uint8Array): { name: string; bytes: Uint8Array }[] {
  const files: { name: string; bytes: Uint8Array }[] = [];
  let total = 0, count = 0;
  const archive = new Unzip(file => {
    if (++count > 2_000) throw new Error('Archive contains more than 2,000 entries.');
    if (!/\.txt$/i.test(file.name)) return;
    let size = 0;
    const chunks: Uint8Array[] = [];
    file.ondata = (error, data, final) => {
      if (error) throw error;
      size += data.length; total += data.length;
      if (size > MAX_FILE || total > MAX_EXPANDED) throw new Error('Expanded archive exceeds the 10 MB per-file or 40 MB total limit.');
      chunks.push(data);
      if (final) {
        const merged = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.length; }
        files.push({ name: file.name, bytes: merged });
      }
    };
    file.start();
  });
  archive.register(UnzipInflate);
  // Feeding bounded chunks prevents an individual decompressor push allocating the whole expanded archive.
  for (let offset = 0; offset < bytes.length; offset += 16_384) archive.push(bytes.subarray(offset, offset + 16_384), offset + 16_384 >= bytes.length);
  if (!files.length) throw new Error('No readable .txt files were found in this ZIP archive.');
  return files;
}

async function hash(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy);
  return [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, '0')).join('');
}

export async function importFiles(files: File[], demo = false): Promise<ParsedImport> {
  const result: ParsedImport = { hands: [], sources: [], problems: [] };
  if (!files.length || files.length > 100) throw new Error('Select between 1 and 100 files.');
  if (files.reduce((n, f) => n + f.size, 0) > MAX_INPUT) throw new Error('Select at most 20 MB of source files per import.');
  let expanded = 0;
  for (const file of files) {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const entries = /\.zip$/i.test(file.name) ? extractZip(bytes) : [{ name: file.name, bytes }];
      for (const entry of entries) {
        if (entry.bytes.length > MAX_FILE || (expanded += entry.bytes.length) > MAX_EXPANDED) throw new Error('Import exceeds the 10 MB per-file or 40 MB expanded limit.');
        const name = entries.length === 1 && entry.name === file.name ? file.name : `${file.name}/${entry.name}`;
        try {
          const text = decodeText(entry.bytes), digest = await hash(entry.bytes);
          result.sources.push({ name, text, hash: digest, importedAt: new Date().toISOString(), demo });
          const parsed = parseText(text, name, digest, demo);
          result.hands.push(...parsed.hands); result.problems.push(...parsed.problems);
        } catch (error) { result.problems.push({ source: name, message: error instanceof Error ? error.message : String(error) }); }
      }
    } catch (error) { result.problems.push({ source: file.name, message: error instanceof Error ? error.message : String(error) }); }
  }
  return result;
}
