import { Document, Font, Link, Page, Path, Svg, Text, View } from '@react-pdf/renderer';
import { buildBlocks } from '../lib/blocks.js';
import { ICON_PATHS } from '../lib/icons.js';

/** urls: { regular, italic, bold, boldItalic } – browser URLs or file paths. */
export function registerFonts(urls) {
  Font.register({
    family: 'CMU',
    fonts: [
      { src: urls.regular, fontWeight: 400 },
      { src: urls.italic, fontWeight: 400, fontStyle: 'italic' },
      { src: urls.bold, fontWeight: 700 },
      { src: urls.boldItalic, fontWeight: 700, fontStyle: 'italic' },
    ],
  });
  Font.registerHyphenationCallback((w) => [w]); // never split words
}

// Ligatures (fi, fl, ff…) are replaced by a single glyph that many ATS parsers cannot map back to text.
const NO_LIGA = { liga: false, clig: false, dlig: false, rlig: false };

const B = { fontWeight: 700 };
const I = { fontStyle: 'italic' };

/** **bold** markup -> nested Text runs */
function rich(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((p, i) =>
    (p.startsWith('**') && p.endsWith('**') && p.length > 4
      ? <Text key={i} style={B}>{p.slice(2, -2)}</Text>
      : p));
}

export function PdfResume({ data }) {
  const { settings } = data;
  const b = buildBlocks(data);
  const base = settings.fontSize;
  const lh = 1.2 * settings.lineSpacing;
  const sg = settings.sectionGap;
  const m = settings.margin * 72;
  const nameSize = base * 2.55;

  const Row = ({ left, right, style }) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', ...style }}>
      <View style={{ flex: 1 }}>{left}</View>
      {right ? <View style={{ marginLeft: base, flexShrink: 0 }}>{right}</View> : null}
    </View>
  );

  const Bullet = ({ children, right }) => (
    <View style={{ flexDirection: 'row', paddingLeft: base * 0.35, marginTop: base * 0.04 }} wrap={false}>
      <Text style={{ width: base * 1.15 }}>•</Text>
      <Text style={{ flex: 1 }}>{children}</Text>
      {right ? <Text style={{ ...I, marginLeft: base, flexShrink: 0 }}>{right}</Text> : null}
    </View>
  );

  return (
    <Document title={`${b.name || 'Resume'} - Resume`} author={b.name} creator="Resume Builder">
      <Page
        size={settings.pageSize === 'a4' ? 'A4' : 'LETTER'}
        style={{ padding: m, fontFamily: 'CMU', fontSize: base, lineHeight: lh, color: '#000', fontFeatureSettings: NO_LIGA }}
      >
        {/* header */}
        <Text style={{ textAlign: 'center', fontSize: nameSize, lineHeight: 1.15, letterSpacing: base * 0.03 }}>
          {b.name.split(/\s+/).filter(Boolean).map((w, i, a) => (
            <Text key={i}>
              <Text>{w[0].toUpperCase()}</Text>
              <Text style={{ fontSize: nameSize * 0.8 }}>{w.slice(1).toUpperCase()}</Text>
              {i < a.length - 1 ? ' ' : ''}
            </Text>
          ))}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', marginBottom: base * 0.3 }}>
          {b.contacts.map((c, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: base * 0.3 }}>
              <Svg viewBox="0 0 24 24" style={{ width: base * 0.85, height: base * 0.85, marginRight: base * 0.28 }}>
                <Path d={ICON_PATHS[c.icon] || ICON_PATHS.link} fill="#000" />
              </Svg>
              {c.url
                ? <Link src={c.url} style={{ color: '#000', textDecoration: 'underline', fontSize: base * 0.88 }}>{c.text}</Link>
                : <Text style={{ fontSize: base * 0.88 }}>{c.text}</Text>}
            </View>
          ))}
        </View>

        {b.sections.map((s, si) => (
          <View key={si}>
            <View minPresenceAhead={base * 4} style={{ marginTop: base * 0.4 * sg, marginBottom: base * 0.2, borderBottomWidth: base * 0.09, borderBottomColor: '#000' }}>
              <Text style={{ fontSize: base * 1.55, lineHeight: 1.25 }}>{s.title}</Text>
            </View>

            {s.rows.map((r, ri) => {
              if (r.kind === 'skill') {
                return <Bullet key={ri}><Text style={B}>{r.label}</Text>{r.label && r.value ? ': ' : ''}{r.value}</Bullet>;
              }
              if (r.kind === 'bullet') return <Bullet key={ri} right={r.date}>{rich(r.text)}</Bullet>;

              const h = r.head;
              const left = (
                <Text>
                  <Text style={{ ...B, ...(h.big ? { fontSize: base * 1.2 } : {}) }}>{h.left}</Text>
                  {h.tech ? <Text style={{ ...B, ...I, fontSize: base * 0.86 }}>{'  '}[{h.tech}]</Text> : null}
                </Text>
              );
              const right = (h.links && h.links.length) || h.right ? (
                <View style={{ flexDirection: 'row' }}>
                  {(h.links || []).map((l, li) => (l.url
                    ? <Link key={li} src={l.url} style={{ color: '#000', textDecoration: 'underline', marginLeft: li ? base * 1.4 : 0 }}>{l.label}</Link>
                    : <Text key={li} style={{ marginLeft: li ? base * 1.4 : 0 }}>{l.label}</Text>))}
                  {h.right ? <Text style={{ ...B, marginLeft: h.links && h.links.length ? base * 1.4 : 0 }}>{h.right}</Text> : null}
                </View>
              ) : null;
              return (
                <View key={ri} style={{ marginBottom: base * 0.3 }} wrap={r.bullets.length < 7}>
                  <Row left={left} right={right} />
                  {r.sub ? (
                    <Row
                      style={{ marginBottom: base * 0.1 }}
                      left={(
                        <Text style={I}>
                          {r.sub.left}
                          {r.sub.tech ? <Text style={{ ...B, ...I, fontSize: base * 0.86 }}>{r.sub.left ? '  ' : ''}[{r.sub.tech}]</Text> : null}
                        </Text>
                      )}
                      right={r.sub.right ? <Text style={I}>{r.sub.right}</Text> : null}
                    />
                  ) : null}
                  {r.bullets.map((t, bi) => <Bullet key={bi}>{rich(t)}</Bullet>)}
                </View>
              );
            })}
          </View>
        ))}
      </Page>
    </Document>
  );
}
