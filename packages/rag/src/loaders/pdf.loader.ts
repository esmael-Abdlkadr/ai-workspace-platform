import { readFile } from 'fs/promises';
import { extractText, getDocumentProxy } from 'unpdf';
import type { LoadedDocument } from '../types.js';

export async function loadPdf(filePath: string, title: string): Promise<LoadedDocument> {
  const pdf = await getDocumentProxy(new Uint8Array(await readFile(filePath))).catch((cause) => {
    throw new Error('This PDF could not be read. It may be damaged or locked.', { cause });
  });
  const { text, totalPages } = await extractText(pdf, { mergePages: true });

  if (!text.trim()) {
    throw new Error('This PDF has no text in it. It may be a scan.');
  }

  return {
    text: text.trim(),
    metadata: { source: title, title, pageCount: totalPages },
  };
}
