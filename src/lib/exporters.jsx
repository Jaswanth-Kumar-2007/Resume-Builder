// Lazy-loaded exporters: the heavy PDF/DOCX libraries are only downloaded when the user exports.

const fileName = (data, ext) => `${(data.profile.name || 'Resume').trim().replace(/[^\w-]+/g, '_')}_Resume.${ext}`;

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
export async function downloadPdf(data) { save(await pdfBlob(data), fileName(data, 'pdf')); }

export async function downloadDocx(data) {
  const { docxBlob } = await import('./docx.js');
  save(await docxBlob(data), fileName(data, 'docx'));
}
