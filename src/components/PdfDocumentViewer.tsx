import { useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

export function PdfDocumentViewer({ fileUrl, english }: { fileUrl: string; english: boolean }) {
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [outline, setOutline] = useState<{ title: string; dest?: string | unknown[] | null; items?: { title: string; dest?: string | unknown[] | null }[] }[]>([]);
  const [document, setDocument] = useState<Awaited<ReturnType<typeof pdfjs.getDocument>['promise']> | null>(null);
  const readPageForOutline = async (item: { dest?: string | unknown[] | null }) => {
    if (!document || !item.dest) return;
    try {
      const destination = typeof item.dest === 'string' ? await document.getDestination(item.dest) : item.dest;
      if (destination?.[0]) setPage((await document.getPageIndex(destination[0] as Parameters<typeof document.getPageIndex>[0])) + 1);
    } catch {
      // An invalid or unsupported outline destination does not affect the document reader.
    }
  };
  return (
    <>
      <div className="pdf-toolbar">
        <span>{english ? 'DOCUMENT VIEWER' : 'VISOR DEL DOCUMENTO'}</span>
        <div>
          <button type="button" onClick={() => setZoom((value) => Math.max(0.65, Number((value - 0.1).toFixed(2))))} aria-label={english ? 'Zoom out' : 'Reducir zoom'}>−</button>
          <span>{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((value) => Math.min(1.5, Number((value + 0.1).toFixed(2))))} aria-label={english ? 'Zoom in' : 'Aumentar zoom'}>+</button>
          {pages > 0 && <span className="pdf-page-count">{page} / {pages}</span>}
          <button disabled={page <= 1} onClick={() => setPage((value) => value - 1)} type="button" aria-label={english ? 'Previous page' : 'Página anterior'}>↑</button>
          <button disabled={page >= pages} onClick={() => setPage((value) => value + 1)} type="button" aria-label={english ? 'Next page' : 'Página siguiente'}>↓</button>
        </div>
      </div>
      {outline.length > 0 && <nav className="pdf-outline" aria-label={english ? 'Document index' : 'Índice del documento'}>
        <strong>{english ? 'Document index' : 'Índice del documento'}</strong>
        <div>{outline.map((item, index) => <button key={`${item.title}-${index}`} onClick={() => void readPageForOutline(item)} type="button">{item.title}</button>)}</div>
      </nav>}
      <div className="pdf-stage">
        <Document file={fileUrl} onLoadSuccess={async (loaded) => {
          setDocument(loaded);
          setPages(loaded.numPages);
          setPage((current) => Math.min(current, loaded.numPages));
          const entries = await loaded.getOutline();
          if (entries) setOutline(entries.map((entry) => ({ title: entry.title, dest: entry.dest, items: entry.items })));
        }} loading={<p>{english ? 'Opening document…' : 'Abriendo documento…'}</p>} error={<p>{english ? 'The PDF could not be displayed.' : 'No se pudo mostrar el PDF.'}</p>}>
          <Page pageNumber={page} scale={zoom} renderTextLayer renderAnnotationLayer />
        </Document>
      </div>
    </>
  );
}
