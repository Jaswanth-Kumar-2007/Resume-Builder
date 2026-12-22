// Lazy-loaded exporters: the heavy PDF/DOCX libraries are only downloaded when the user exports.

export function exportFileName(data, ext, resumeName) {
  const source = resumeName?.trim() || `${data.profile.name || 'Resume'}_Resume`;
  const base = source.replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '') || 'Resume';
  return `${base}.${ext}`;
}

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

let pdfReady = null;
async function loadPdf() {
  if (!pdfReady) {
    pdfReady = Promise.all([import('@react-pdf/renderer'), import('../pdf/PdfResume.jsx'), import('../pdf/fonts.js')])
      .then(([r, p, f]) => { p.registerFonts(f.FONT_URLS); return { pdf: r.pdf, PdfResume: p.PdfResume }; })
      .catch((e) => { pdfReady = null; throw e; });
  }
  return pdfReady;
}

export async function pdfBlob(data) {
  const { pdf, PdfResume } = await loadPdf();
  return pdf(<PdfResume data={data} />).toBlob();
}
export async function downloadPdf(data, resumeName) {
  save(await pdfBlob(data), exportFileName(data, 'pdf', resumeName));
}

export async function downloadDocx(data, resumeName) {
  const { docxBlob } = await import('./docx.js');
  save(await docxBlob(data), exportFileName(data, 'docx', resumeName));
}
