import {
  AlignmentType, BorderStyle, Document, ExternalHyperlink, HeadingLevel, LevelFormat, Packer, Paragraph, TabStopType, TextRun,
} from 'docx';
import { buildBlocks } from './blocks.js';

const FONT = 'Times New Roman'; // safe font that exists on every Word install
const PAGE = { letter: [12240, 15840], a4: [11906, 16838] };

export function buildDocx(data) {
  const { settings } = data;
  const b = buildBlocks(data);
  const base = Math.round(settings.fontSize * 2); // half-points
  const margin = Math.round(settings.margin * 1440);
  const [pw, ph] = PAGE[settings.pageSize] || PAGE.letter;
  const rightTab = pw - margin * 2;
  const line = Math.round(240 * 1.1 * settings.lineSpacing);
  const run = (text, o = {}) => new TextRun({ text, font: FONT, size: base, ...o });

  const richRuns = (text, o = {}) => text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((p) =>
    (p.startsWith('**') && p.endsWith('**') && p.length > 4 ? run(p.slice(2, -2), { ...o, bold: true }) : run(p, o)));
  const withTab = [{ type: TabStopType.RIGHT, position: rightTab }];
  const spacing = (before = 0, after = 0) => ({ before, after, line, lineRule: 'auto' });

  const children = [];

  children.push(new Paragraph({
    alignment: AlignmentType.CENTER, spacing: spacing(0, 40),
    children: [run(b.name, { size: Math.round(base * 2.2), smallCaps: true })],
  }));
  const contactRuns = [];
  b.contacts.forEach((c, i) => {
    if (i) contactRuns.push(run('  |  ', { size: Math.round(base * 0.9) }));
    const r = run(c.text, { size: Math.round(base * 0.9), underline: c.url ? {} : undefined });
    contactRuns.push(c.url ? new ExternalHyperlink({ link: c.url, children: [r] }) : r);
  });
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: spacing(0, 60), children: contactRuns }));

  const bullet = (kids, tabs) => new Paragraph({
    numbering: { reference: 'bul', level: 0 }, spacing: spacing(0, 20), tabStops: tabs, children: kids,
  });

  b.sections.forEach((s) => {
    children.push(new Paragraph({
      heading: HeadingLevel.HEADING_2, keepNext: true, spacing: spacing(120, 60),
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, space: 1, color: '000000' } },
      children: [run(s.title, { size: Math.round(base * 1.4), color: '000000', bold: false })],
    }));
    s.rows.forEach((r) => {
      if (r.kind === 'skill') {
        children.push(bullet([run(r.label, { bold: true }), run(r.label && r.value ? ': ' : ''), run(r.value)]));
        return;
      }
      if (r.kind === 'bullet') {
        children.push(bullet([...richRuns(r.text), ...(r.date ? [run('\t'), run(r.date, { italics: true })] : [])], withTab));
        return;
      }
      const h = r.head;
      const headKids = [run(h.left, { bold: true, size: h.big ? Math.round(base * 1.15) : base })];
      if (h.tech) headKids.push(run(`  [${h.tech}]`, { bold: true, italics: true, size: Math.round(base * 0.9) }));
      const rightBits = [];
      (h.links || []).forEach((l, i) => {
        if (i) rightBits.push(run('   '));
        const t = run(l.label, { underline: {} });
        rightBits.push(l.url ? new ExternalHyperlink({ link: l.url, children: [t] }) : t);
      });
      if (h.right) rightBits.push(run(`${rightBits.length ? '   ' : ''}${h.right}`, { bold: true }));
      children.push(new Paragraph({
        keepNext: true, spacing: spacing(60, 0), tabStops: withTab,
        children: rightBits.length ? [...headKids, run('\t'), ...rightBits] : headKids,
      }));
      if (r.sub && (r.sub.left || r.sub.tech || r.sub.right)) {
        const kids = [run(r.sub.left, { italics: true })];
        if (r.sub.tech) kids.push(run(`${r.sub.left ? '  ' : ''}[${r.sub.tech}]`, { bold: true, italics: true, size: Math.round(base * 0.9) }));
        if (r.sub.right) kids.push(run('\t'), run(r.sub.right, { italics: true }));
        children.push(new Paragraph({ keepNext: r.bullets.length > 0, spacing: spacing(0, 20), tabStops: withTab, children: kids }));
      }
      r.bullets.forEach((t) => children.push(bullet(richRuns(t))));
    });
  });

  return new Document({
    creator: 'Resume Builder',
    title: `${b.name || 'Resume'} - Resume`,
    numbering: {
      config: [{
        reference: 'bul',
        levels: [{
          level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 400, hanging: 240 } }, run: { font: FONT } },
        }],
      }],
    },
    sections: [{
      properties: { page: { size: { width: pw, height: ph }, margin: { top: margin, bottom: margin, left: margin, right: margin } } },
      children,
    }],
  });
}

export const docxBlob = (data) => Packer.toBlob(buildDocx(data));
export const docxBuffer = (data) => Packer.toBuffer(buildDocx(data));
