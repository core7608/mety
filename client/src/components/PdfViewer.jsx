import { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { socket, API_BASE } from '../lib/socket';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export default function PdfViewer({ document: doc, roomId, self }) {
  const canvasRef = useRef(null);
  const overlayRef = useRef(null);
  const pdfDocRef = useRef(null);
  const renderTaskRef = useRef(null);

  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [scale, setScale] = useState(1.2);
  const [highlights, setHighlights] = useState([]);
  const [dragStart, setDragStart] = useState(null);
  const [dragRect, setDragRect] = useState(null);

  // Load the PDF document whenever the file changes.
  useEffect(() => {
    if (!doc) return;
    let cancelled = false;
    const url = `${API_BASE}/uploads/${roomId}/${doc.filename}`;

    pdfjsLib.getDocument(url).promise.then((pdf) => {
      if (cancelled) return;
      pdfDocRef.current = pdf;
      setNumPages(pdf.numPages);
      setPage(1);
    });

    return () => {
      cancelled = true;
    };
  }, [doc, roomId]);

  // Fetch persisted highlights for this document (once) and on new document.
  useEffect(() => {
    if (!doc) return;
    socket.emit('highlight:list', { roomId, documentId: doc.id }, (res) => {
      if (res) setHighlights(res.highlights);
    });
  }, [doc, roomId]);

  // Listen for live highlight broadcasts.
  useEffect(() => {
    function onHighlight(data) {
      if (doc && data.highlight.document_id === doc.id) {
        setHighlights((prev) => [...prev, data.highlight]);
      }
    }
    socket.on('highlight:new', onHighlight);
    return () => socket.off('highlight:new', onHighlight);
  }, [doc]);

  // Render current page to canvas.
  const renderPage = useCallback(async () => {
    const pdf = pdfDocRef.current;
    if (!pdf || !canvasRef.current) return;
    const pageObj = await pdf.getPage(page);
    const viewport = pageObj.getViewport({ scale });
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    canvas.width = viewport.width;
    canvas.height = viewport.height;

    if (renderTaskRef.current) {
      renderTaskRef.current.cancel();
    }
    const task = pageObj.render({ canvasContext: ctx, viewport });
    renderTaskRef.current = task;
    try {
      await task.promise;
    } catch (e) {
      if (e?.name !== 'RenderingCancelledException') console.error(e);
    }
  }, [page, scale]);

  useEffect(() => {
    renderPage();
  }, [renderPage]);

  function handleMouseDown(e) {
    const rect = overlayRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setDragStart({ x, y });
    setDragRect({ x, y, width: 0, height: 0 });
  }

  function handleMouseMove(e) {
    if (!dragStart) return;
    const rect = overlayRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const rx = Math.min(dragStart.x, x);
    const ry = Math.min(dragStart.y, y);
    const w = Math.abs(x - dragStart.x);
    const h = Math.abs(y - dragStart.y);
    setDragRect({ x: rx, y: ry, width: w, height: h });
  }

  function handleMouseUp() {
    if (dragRect && dragRect.width > 0.01 && dragRect.height > 0.005 && doc && self) {
      socket.emit('highlight:add', {
        roomId,
        documentId: doc.id,
        page,
        clientId: self.client_id,
        color: self.color,
        rects: [dragRect],
        textSnippet: null,
      });
    }
    setDragStart(null);
    setDragRect(null);
  }

  if (!doc) {
    return (
      <div style={styles.empty}>
        <p>لا يوجد ملف مفتوح بعد. ارفع ملف PDF للبدء.</p>
      </div>
    );
  }

  const pageHighlights = highlights.filter((h) => h.page === page);

  return (
    <div style={styles.wrap}>
      <div style={styles.toolbar}>
        <button className="btn-ghost" style={styles.iconBtn} onClick={() => setPage((p) => Math.max(1, p - 1))}>
          التالي
        </button>
        <span style={styles.pageInfo}>{page} / {numPages || '...'}</span>
        <button className="btn-ghost" style={styles.iconBtn} onClick={() => setPage((p) => Math.min(numPages, p + 1))}>
          السابق
        </button>
        <div style={{ flex: 1 }} />
        <button className="btn-ghost" style={styles.iconBtn} onClick={() => setScale((s) => Math.max(0.5, s - 0.2))}>-</button>
        <span style={styles.pageInfo}>{Math.round(scale * 100)}٪</span>
        <button className="btn-ghost" style={styles.iconBtn} onClick={() => setScale((s) => Math.min(3, s + 0.2))}>+</button>
      </div>

      <div style={styles.canvasWrap}>
        <div style={{ position: 'relative', display: 'inline-block' }}>
          <canvas ref={canvasRef} style={styles.canvas} />
          <div
            ref={overlayRef}
            style={styles.overlay}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
          >
            {pageHighlights.map((h) =>
              h.rects.map((r, i) => (
                <div
                  key={`${h.id}-${i}`}
                  style={{
                    position: 'absolute',
                    left: `${r.x * 100}%`,
                    top: `${r.y * 100}%`,
                    width: `${r.width * 100}%`,
                    height: `${r.height * 100}%`,
                    background: h.color,
                    opacity: 0.35,
                    borderRadius: 2,
                    pointerEvents: 'none',
                  }}
                  title={h.client_id}
                />
              ))
            )}
            {dragRect && (
              <div
                style={{
                  position: 'absolute',
                  left: `${dragRect.x * 100}%`,
                  top: `${dragRect.y * 100}%`,
                  width: `${dragRect.width * 100}%`,
                  height: `${dragRect.height * 100}%`,
                  background: self?.color || '#7F77DD',
                  opacity: 0.35,
                  borderRadius: 2,
                  pointerEvents: 'none',
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  wrap: { display: 'flex', flexDirection: 'column', height: '100%' },
  toolbar: {
    display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px',
    borderBottom: '1px solid var(--panel-border)',
  },
  iconBtn: { padding: '6px 12px', fontSize: 13 },
  pageInfo: { fontSize: 13, color: 'var(--text-dim)', minWidth: 50, textAlign: 'center' },
  canvasWrap: { flex: 1, overflow: 'auto', display: 'flex', justifyContent: 'center', padding: 20 },
  canvas: { display: 'block', boxShadow: '0 4px 24px rgba(0,0,0,0.4)', borderRadius: 4 },
  overlay: { position: 'absolute', inset: 0, cursor: 'crosshair' },
  empty: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dim)' },
};
