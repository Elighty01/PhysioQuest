// Slides from a PDF file. Mozilla's pdf.js (Apache-2.0) is large, so it is fetched only when somebody opens such a file.
// Every page becomes a picture on the device of the person who shows it; the file itself is not sent to anybody.
export async function slides(file, side, each) {
  const pdf = await import('../vendor/pdfjs/pdf.min.js');
  pdf.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.js', import.meta.url).href;
  const doc = await pdf.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const p = await doc.getPage(n),
        v = p.getViewport({ scale: 1 }),
        view = p.getViewport({ scale: side / Math.max(v.width, v.height) }),
        c = document.createElement('canvas');
      c.width = Math.round(view.width);
      c.height = Math.round(view.height);
      await p.render({ canvasContext: c.getContext('2d'), viewport: view, background: '#fff' }).promise;
      p.cleanup();
      if ((await each(c)) === false) break;
    }
  } finally {
    doc.destroy();
  }
}
