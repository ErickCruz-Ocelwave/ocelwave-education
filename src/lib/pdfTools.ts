import { PDFDocument } from 'pdf-lib';

export type PdfMetadata = {
  title: string;
  author: string;
  summary: string;
  pageCount: number;
};

export async function readPdfMetadata(file: File): Promise<PdfMetadata> {
  const document = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
  return {
    title: document.getTitle()?.trim() ?? '',
    author: document.getAuthor()?.trim() ?? '',
    summary: document.getSubject()?.trim() || document.getKeywords()?.trim() || '',
    pageCount: document.getPageCount(),
  };
}

export async function makeFirstPagesPreview(file: File, maxPages = 15) {
  const source = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
  const preview = await PDFDocument.create();
  const pageIndexes = Array.from({ length: Math.min(source.getPageCount(), maxPages) }, (_, index) => index);
  const pages = await preview.copyPages(source, pageIndexes);
  pages.forEach((page) => preview.addPage(page));
  const bytes = await preview.save();
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const baseName = file.name.replace(/\.pdf$/i, '');
  return new File([buffer], `${baseName}-preview.pdf`, { type: 'application/pdf' });
}
