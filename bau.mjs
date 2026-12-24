// Baut die fertige Website aus inhalt/, bilder/ und statisch/ nach _site/.
// Aufruf: npm run bau
import { readFileSync, writeFileSync, readdirSync, mkdirSync, cpSync, rmSync, existsSync, copyFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import sharp from 'sharp';

const WURZEL = import.meta.dirname, OUT = join(WURZEL, '_site');
const SITE = 'https://silviasulovsky-kunst.com/';
const hinweis = t => console.log(process.env.GITHUB_ACTIONS ? `::warning::${t}` : `Hinweis: ${t}`);

const lies = p => JSON.parse(readFileSync(join(WURZEL, 'inhalt', p), 'utf8'));
const seiten = Object.fromEntries(['kontakt', 'start', 'jahreszeiten', 'reisen', 'ausstellung', 'profil'].map(n => [n, lies(`seiten/${n}.json`)]));
const werke = Object.fromEntries(readdirSync(join(WURZEL, 'inhalt/werke')).filter(f => f.endsWith('.json')).map(f => [f.slice(0, -5).normalize('NFC'), lies(`werke/${f}`)]));

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'bilder'), { recursive: true });
cpSync(join(WURZEL, 'statisch'), OUT, { recursive: true });

// ---------- Bilder: jede Datei wird zu WebP in 800 und 1600 px Breite ----------
const slug = s => s.normalize('NFC').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'bild';
const bildliste = {}, vergeben = new Set();
for (const datei of readdirSync(join(WURZEL, 'bilder')).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).sort()) {
  const quelle = join(WURZEL, 'bilder', datei), endung = extname(datei).slice(1).toLowerCase();
  let name = slug(basename(datei, extname(datei)));
  for (let n = 2, basis = name; vergeben.has(name); n++) name = `${basis}-${n}`;
  try {
    const meta = await sharp(quelle).metadata();
    const gross = join(OUT, 'bilder', `${name}-1600.webp`);
    let w, h;
    // Bereits passend verkleinerte WebP-Bilder unverändert übernehmen (kein Qualitätsverlust)
    if (endung === 'webp' && meta.width <= 1600 && (meta.orientation ?? 1) === 1 && !meta.exif) { copyFileSync(quelle, gross); w = meta.width; h = meta.height; }
    else { const i = await sharp(quelle).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 82 }).toFile(gross); w = i.width; h = i.height; }
    await sharp(quelle).rotate().resize({ width: 800, withoutEnlargement: true }).webp({ quality: 80 }).toFile(join(OUT, 'bilder', `${name}-800.webp`));
    vergeben.add(name);
    bildliste[datei.normalize('NFC')] = { name, w, h };
  } catch (e) { hinweis(`Bild ${datei} ist nicht lesbar und wird ausgelassen (${e.message})`); }
}
const bild = pfad => {
  if (!pfad) return null;
  const b = bildliste[basename(pfad).normalize('NFC')];
  if (!b) hinweis(`Bild ${pfad} fehlt`);
  return b;
};

// ---------- Bausteine ----------
const text = s => String(s ?? '').trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const esc = s => text(s).replace(/"/g, '&quot;');
const absaetze = s => String(s ?? '').trim().split(/\n\s*\n/).filter(Boolean).map(a => `<p>${text(a).replace(/\n/g, '<br>')}</p>`).join('\n');
const adresse = u => /^(https?:|mailto:|tel:)/i.test(u ?? '') ? esc(u) : '';
const ratio = b => b.w / b.h;
const img = (b, alt, sizes, extra = 'loading="lazy"') =>
  `<img src="bilder/${b.name}-800.webp" srcset="bilder/${b.name}-800.webp ${Math.min(800, b.w)}w, bilder/${b.name}-1600.webp ${b.w}w" sizes="${sizes}" width="${b.w}" height="${b.h}" alt="${esc(alt)}" ${extra}>`;

const kurz = w => basename(String(w ?? '')).replace(/\.json$/, '').normalize('NFC');
const fertig = {};
function hole(verweis) {
  const id = kurz(verweis);
  if (!id) return null;
  if (id in fertig) return fertig[id];
  const w = werke[id];
  if (!w) { hinweis(`Werk „${id}“ gibt es nicht mehr, es wird ausgelassen`); return fertig[id] = null; }
  const bilder = [w.bilder ?? []].flat().map(bild).filter(Boolean);
  if (!bilder.length) { hinweis(`Werk „${w.titel}“ hat kein Bild und wird ausgelassen`); return fertig[id] = null; }
  return fertig[id] = { ...w, bilder };
}
function werk(verweis, sizes = '(max-width: 700px) 92vw, 640px') {
  const w = hole(verweis);
  if (!w) return '';
  const masse = String(w.masse ?? '').replace(/\s*cm\s*$/i, '').trim().replace(/\s*[x×]\s*/gi, '\u00a0×\u00a0');
  const detail = [w.technik, masse && masse + '\u00a0cm'].filter(Boolean).join(', ');
  const summe = w.bilder.reduce((a, b) => a + ratio(b), 0);
  return `<figure class="werk" style="--r:${summe.toFixed(4)};--n:${w.bilder.length}">
<button type="button" class="ansicht" data-titel="${esc(w.titel)}" data-detail="${esc(detail)}" aria-label="${esc(w.titel)} vergrößern">${w.bilder.map((b, i) =>
    `<span style="--r:${ratio(b).toFixed(4)}">${img(b, w.bilder.length > 1 ? `${w.titel}, Teil ${i + 1}` : w.titel, sizes)}</span>`).join('')}</button>
<figcaption><b>${text(w.titel)}</b> ${text(detail)}</figcaption></figure>`;
}
const gefuellt = reihen => (reihen ?? []).map(r => [r.werke ?? []].flat().filter(hole)).filter(r => r.length);
const reihen = (rs, sizes = '(max-width: 700px) 92vw, 720px') => gefuellt(rs).map(r => `<div class="reihe">${r.map(w => werk(w, sizes)).join('\n')}</div>`).join('\n');
const zahl = rs => { const n = gefuellt(rs).flat().length; return n === 1 ? '1 Arbeit' : `${n} Arbeiten`; };
const jahre = (liste, feld) => `<dl class="jahre">${(liste ?? []).map(e => `<div><dt>${text(e.jahr)}</dt><dd>${text(e[feld])}</dd></div>`).join('')}</dl>`;

const { kontakt: k, start, jahreszeiten: jz, reisen, ausstellung: au, profil } = seiten;
const telefon = 'tel:' + String(k.telefon).replace(/[^\d+]/g, '').replace(/^0(?!0)/, '+49');
const telLink = `<a href="${telefon}">${text(k.telefon)}</a>`, mailLink = `<a href="mailto:${esc(k.email)}">${text(k.email)}</a>`;
const anschrift = `${text(k.strasse)}<br>${text(k.ort)}`;

const nav = [['index', 'Galerie'], ['jahreszeiten', 'Jahreszeiten'], ['reisen', 'Reisen'], ['ausstellungen', 'Ausstellung'], ['profil', 'Profil']];

// Vorschaubild für WhatsApp, Facebook und Co. (1200 × 630): zwei Reihen ganzer Gemälde, dazwischen der Schriftzug.
// Der Schriftzug steht in der Mitte und bleibt auch beim quadratischen Zuschnitt (kleine Ansicht) ganz sichtbar.
const T = { b: 1200, h: 630, rand: 14, luecke: 12, zug: 520 };
const zug = await sharp(join(WURZEL, 'statisch/bilder/schriftzug.webp')).trim().resize({ width: T.zug }).png().toBuffer();
const zugHoehe = (await sharp(zug).metadata()).height;
const vorschauen = [];
// Wählt aus den ersten Werken zwei Reihen, die ohne Beschneiden bündig abschließen. Früh genannte Werke haben Vorrang.
function teilReihen(liste, spiel = 22) {
  const hoehe = r => (T.b - 2 * T.rand - (r.length - 1) * T.luecke) / r.reduce((a, i) => a + ratio(liste[i]), 0);
  const ziel = (T.h - 2 * T.rand - zugHoehe - 44) / 2, alle = [];
  const suche = (r, ab) => {
    if (r.length >= 3) { const h = hoehe(r); if (Math.abs(h - ziel) < spiel) alle.push({ r, h, m: r.reduce((a, i) => a | 1 << i, 0), s: r.reduce((a, i) => a + i, 0) }); }
    if (r.length < 6) for (let i = ab; i < liste.length; i++) suche([...r, i], i + 1);
  };
  suche([], 0);
  let best = null;
  for (const o of alle) for (const u of alle) {
    if (o.m & u.m || !(o.m & 1)) continue;
    const wert = Math.abs(o.h + u.h - 2 * ziel) * 1.5 + Math.abs(o.h - u.h) * 0.5 + (o.s + u.s) * 0.4 - (o.r.length + u.r.length) * 6;
    if (!best || wert < best.wert) best = { wert, o, u };
  }
  if (!best && spiel < 50) return teilReihen(liste, 50);
  return best && T.h - 2 * T.rand - best.o.h - best.u.h > zugHoehe + 12 && [best.o, best.u].map(x => x.r.map(i => liste[i]));
}
function vorschau(id, verweise, ersatz) {
  const datei = `bilder/teilen-${id}.jpg`;
  const liste = [...new Set(verweise.map(kurz))].map(hole).filter(Boolean).flatMap(w => w.bilder).slice(0, 18);
  const zwei = teilReihen(liste);
  vorschauen.push((async () => {
    const lagen = [];
    if (zwei) {
      const hoehen = [];
      for (const [n, r] of zwei.entries()) {
        const h = Math.round((T.b - 2 * T.rand - (r.length - 1) * T.luecke) / r.reduce((a, b) => a + ratio(b), 0));
        hoehen.push(h);
        let x = T.rand;
        for (const [i, b] of r.entries()) {
          const w = i === r.length - 1 ? T.b - T.rand - x : Math.round(h * ratio(b));
          lagen.push({ input: await sharp(join(OUT, 'bilder', `${b.name}-800.webp`)).resize(w, h, { fit: 'fill' }).sharpen({ sigma: 0.5 }).toBuffer(), left: x, top: n ? T.h - T.rand - h : T.rand });
          x += w + T.luecke;
        }
      }
      lagen.push({ input: zug, left: Math.round((T.b - T.zug) / 2), top: Math.round((T.rand + hoehen[0] + T.h - T.rand - hoehen[1] - zugHoehe) / 2) });
    } else {
      // Zu wenige Werke für zwei Reihen: ein Gemälde groß, Schriftzug darunter
      lagen.push({ input: await sharp(join(OUT, 'bilder', `${ersatz.name}-1600.webp`)).resize(T.b, 430, { fit: 'cover' }).toBuffer(), left: 0, top: 0 },
        { input: zug, left: Math.round((T.b - T.zug) / 2), top: Math.round(430 + (200 - zugHoehe) / 2) });
    }
    await sharp({ create: { width: T.b, height: T.h, channels: 3, background: '#fff' } }).composite(lagen).jpeg({ quality: 82, mozjpeg: true }).toFile(join(OUT, datei));
  })());
  return SITE + datei;
}

// Angaben für Suchmaschinen (schema.org)
const jsonLd = d => `<script type="application/ld+json">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>`;
const plzOrt = String(k.ort ?? '').trim().match(/^(\d{5})\s+(.*)$/);
const kuenstlerin = {
  '@type': 'Person', '@id': SITE + '#kuenstlerin', name: k.name, jobTitle: 'Malerin', url: SITE, email: k.email, telephone: telefon.slice(4),
  address: { '@type': 'PostalAddress', streetAddress: k.strasse, ...(plzOrt ? { postalCode: plzOrt[1], addressLocality: plzOrt[2] } : { addressLocality: k.ort }), addressCountry: 'DE' },
};
const werkDaten = w => ({
  '@type': 'VisualArtwork', name: w.titel, artform: 'Malerei', ...(w.technik && { artMedium: w.technik }),
  image: w.bilder.map(b => `${SITE}bilder/${b.name}-1600.webp`), creator: { '@id': SITE + '#kuenstlerin' },
});

function seite(id, { titel, beschreibung, akzent, banner, bannerBild, bannerAlt, zitate = [], form = '', inhalt, art = 'WebPage', daten = {}, verborgen = false, teilen }) {
  const url = SITE + (id === 'index' ? '' : id + '.html');
  const w = bannerBild ? null : hole(banner) ?? hole(start.banner) ?? Object.keys(werke).map(hole).find(Boolean);
  const b = bannerBild ?? w.bilder[0], alt = bannerAlt ?? `${w.titel}, Ausschnitt`;
  const teilBild = teilen ? vorschau(id, teilen, b) : `${SITE}bilder/teilen-index.jpg`;
  const schema = { '@context': 'https://schema.org', '@graph': [
    kuenstlerin, { '@type': 'WebSite', '@id': SITE + '#website', url: SITE, name: k.name, inLanguage: 'de', publisher: { '@id': SITE + '#kuenstlerin' } },
    { '@type': art, '@id': url, url, name: titel, description: beschreibung, inLanguage: 'de', isPartOf: { '@id': SITE + '#website' }, primaryImageOfPage: teilBild, ...daten },
  ] };
  writeFileSync(join(OUT, id + '.html'), `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titel}</title>
<meta name="description" content="${esc(beschreibung)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="${verborgen ? 'noindex, follow' : 'index, follow, max-image-preview:large'}">
<meta name="author" content="${esc(k.name)}">
<meta name="theme-color" content="#ffffff">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(k.name)}">
<meta property="og:locale" content="de_DE">
<meta property="og:title" content="${esc(titel)}">
<meta property="og:description" content="${esc(beschreibung)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${teilBild}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Mehrere Gemälde mit dem Schriftzug ${esc(k.name)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" href="icon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="manifest" href="site.webmanifest">
${verborgen ? '' : jsonLd(schema)}
<link rel="preload" href="schrift/alegreya-sans-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="stil.css">
</head>
<body style="--akzent:${akzent}">
<a class="sprung" href="#inhalt">Zum Inhalt</a>
<header>
<div class="banner ${form}">${zitate.map((z, i) => `<p class="zitat z${i + 1}">${text(z)}</p>`).join('')}${img(b, alt, '(max-width: 800px) 100vw, 780px', 'fetchpriority="high"')}</div>
<a class="schriftzug" href="index.html"><img src="bilder/schriftzug.webp" width="1075" height="274" alt="Silvia Sulovsky"></a>
<nav aria-label="Hauptnavigation"><ul>${nav.map(([h, t]) => `<li><a href="${h}.html"${h === id ? ' aria-current="page"' : ''}>${t}</a></li>`).join('')}<li><a href="#kontakt">Kontakt</a></li></ul></nav>
</header>
<main id="inhalt">
${inhalt}
</main>
<footer id="kontakt">
<div><h2>Atelier</h2><p>${text(k.name)}<br>${anschrift}</p></div>
<div><h2>Kontakt</h2><p>${telLink}<br>${mailLink}</p></div>
<div><h2>Besuch</h2><p>${text(k.besuch)}</p></div>
<p class="recht"><a href="impressum.html">Impressum</a> <a href="datenschutz.html">Datenschutz</a></p>
</footer>
<dialog id="lupe" aria-label="Bildansicht" data-mail="${esc(k.email)}">
<div class="buehne"></div>
<div class="leiste"><button type="button" data-schritt="-1">Zurück</button><p aria-live="polite"><b></b> <span></span> <a class="anfrage">Bild anfragen</a></p><button type="button" data-schritt="1">Weiter</button></div>
<button type="button" class="zu">Schließen</button>
</dialog>
<script src="lupe.js" defer></script>
</body>
</html>
`);
}

const werkliste = rs => gefuellt(rs).flat().map((v, i) => ({ '@type': 'ListItem', position: i + 1, item: werkDaten(hole(v)) }));

// ---------- Startseite ----------
const gruppe = (href, verweis, name, zusatz, r) => {
  const b = hole(verweis)?.bilder[0];
  return b ? `<a class="gruppe" href="${href}" style="--r:${(r ?? ratio(b)).toFixed(4)}">${img(b, '', '(max-width: 700px) 46vw, 420px')}<span><b>${name}</b> ${text(zusatz)}</span></a>` : '';
};
seite('index', {
  titel: 'Silvia Sulovsky | Malerei in Acryl, Atelier in Wiesloch',
  beschreibung: 'Bilder von Silvia Sulovsky: Landschaften, Jahreszeiten, Reiseimpressionen und Abstraktes in Acryl auf Leinwand und Holz. Atelier in Wiesloch.',
  akzent: '#a3303a', banner: start.banner,
  teilen: [start.banner, start.gross, start.hoch, ...(start.rand ?? []), start.paar_links, start.paar_rechts, ...(start.unten ?? []), start.kachel_fruehling, start.kachel_reisen, start.kachel_winter, start.kachel_sommer, start.kachel_herbst, start.kachel_ausstellung],
  inhalt: `<section class="auftakt">
<div class="a-links">${werk(start.gross)}<div class="paar">${werk(start.paar_links)}${werk(start.paar_rechts)}</div></div>
<div class="a-text">
<h1>${text(start.ueberschrift)}</h1>
${absaetze(start.text)}
<p><b>Atelier</b><br>${anschrift}</p>
<p>Mobil: ${telLink}<br>E-Mail: ${mailLink}</p>
</div>
<div class="a-hoch">${werk(start.hoch)}</div>
<div class="a-rand">${(start.rand ?? []).map(w => werk(w)).join('')}</div>
</section>
<section class="weit">${(start.unten ?? []).map(w => werk(w, '(max-width: 700px) 92vw, 50vw')).join('')}</section>
${start.zitat ? `<blockquote class="spruch"><p>${text(start.zitat)}</p><footer>${text(start.zitat_von)}</footer></blockquote>` : ''}
<section class="gruppen" aria-labelledby="g"><h2 id="g">Werkgruppen</h2>
<div class="gruppenreihe">${gruppe('jahreszeiten.html#winter', start.kachel_winter, 'Winter', zahl(jz.winter))}${gruppe('jahreszeiten.html#fruehling', start.kachel_fruehling, 'Frühling', zahl(jz.fruehling))}${gruppe('jahreszeiten.html#sommer', start.kachel_sommer, 'Sommer', zahl(jz.sommer))}</div>
<div class="gruppenreihe">${gruppe('jahreszeiten.html#herbst', start.kachel_herbst, 'Herbst', zahl(jz.herbst))}${gruppe('reisen.html', start.kachel_reisen, 'Reiseimpressionen', zahl(reisen.reihen))}${gruppe('ausstellungen.html', start.kachel_ausstellung, 'Ausstellung', start.kachel_ausstellung_text, 1.35)}</div>
</section>`,
});

// ---------- Werkseiten ----------
const zeiten = [['winter', 'Winter'], ['fruehling', 'Frühling'], ['sommer', 'Sommer'], ['herbst', 'Herbst']];
seite('jahreszeiten', {
  titel: 'Jahreszeiten | Silvia Sulovsky', beschreibung: 'Winter, Frühling, Sommer und Herbst: Landschaften und Naturbilder in Acryl von Silvia Sulovsky.',
  akzent: '#b8391c', banner: jz.banner, teilen: [jz.banner, ...zeiten.flatMap(([i]) => gefuellt(jz[i]).flat())], art: 'CollectionPage', daten: { mainEntity: { '@type': 'ItemList', itemListElement: werkliste(zeiten.flatMap(([i]) => jz[i] ?? [])) } },
  inhalt: `<div class="einleitung"><h1>Jahreszeiten</h1><nav class="unter" aria-label="Jahreszeiten">${zeiten.map(([i, t]) => `<a href="#${i}">${t}</a>`).join('')}</nav></div>
${zeiten.map(([i, t]) => `<section class="wand" id="${i}"><h2>${t}</h2>\n${reihen(jz[i])}</section>`).join('\n')}`,
});
seite('reisen', {
  titel: 'Reiseimpressionen | Silvia Sulovsky', beschreibung: 'Reiseimpressionen von Silvia Sulovsky: Oakland, Rio de Janeiro, Elba, Provence, Toscana und der Orient in Acryl.',
  akzent: '#b5401d', banner: reisen.banner, teilen: [reisen.banner, ...gefuellt(reisen.reihen).flat()], art: 'CollectionPage', daten: { mainEntity: { '@type': 'ItemList', itemListElement: werkliste(reisen.reihen) } },
  inhalt: `<div class="einleitung"><h1>Reiseimpressionen</h1>${absaetze(reisen.text)}</div>
<section class="wand">${reihen(reisen.reihen)}</section>`,
});

const a = au.ausstellung ?? {}, ort = adresse(a.link) ? `<a href="${adresse(a.link)}" rel="noopener">${text(a.ort)}</a>` : text(a.ort);
const zeilen = (...z) => { const s = z.filter(Boolean).join('<br>'); return s ? `<p>${s}</p>` : ''; };
const kollektion = gefuellt(au.kollektion);
seite('ausstellungen', {
  titel: 'Ausstellung | Silvia Sulovsky', beschreibung: `Bisherige Ausstellungen, aktuelle Kollektion und weitere Arbeiten von Silvia Sulovsky, zuletzt „${a.titel}“ in ${a.ort}, ${String(a.plz_ort ?? '').replace(/^\d+\s*/, '')}.`,
  akzent: '#4d6b16', banner: au.banner, teilen: [au.banner, au.bild, ...gefuellt(au.reihen).flat()], art: 'CollectionPage', daten: { mainEntity: { '@type': 'ItemList', itemListElement: werkliste([...(au.kollektion ?? []), ...(au.reihen ?? [])]) } },
  inhalt: `<section class="schau"><div class="schau-bild">${werk(au.bild)}</div>
<div class="schau-text"><h1>Bisherige Ausstellungen</h1>
<h2>${text(a.titel)}</h2>
${zeilen(text(a.untertitel), text(a.zeitraum))}
${zeilen(ort, text(a.strasse), text(a.plz_ort))}
${jahre(au.jahre, 'ort')}</div></section>
${kollektion.length ? `<section class="kollektion" id="kollektion"><h2>${text(au.kollektion_titel)}</h2>${kollektion.flat().length === 1 ? werk(kollektion[0][0], '(max-width: 900px) 92vw, 860px') : reihen(au.kollektion)}</section>` : ''}
<section class="wand" id="verschiedenes"><h2>Verschiedenes</h2>
<div class="vorspann">${absaetze(au.text)}</div>
${reihen(au.reihen)}</section>`,
});

// ---------- Profil ----------
const portrait = bild(profil.portrait), atelier = bild(profil.atelierbild);
seite('profil', {
  titel: 'Profil | Silvia Sulovsky', beschreibung: 'Silvia Sulovsky, geboren 1964 in Leutkirch im Allgäu: Vita, Bilder und Technik.',
  akzent: '#4a4a78', banner: start.banner, art: 'ProfilePage', daten: { mainEntity: { '@id': SITE + '#kuenstlerin' } }, ...(portrait && { bannerBild: portrait, bannerAlt: 'Silvia Sulovsky', form: 'portrait', zitate: (profil.zitate ?? []).slice(0, 2) }),
  inhalt: `<h1 class="leise">Profil</h1>
<section class="spalten"><div>
<h2>Meine Bilder</h2>
${absaetze(profil.bilder_text)}
<h2>Meine Technik</h2>
${absaetze(profil.technik_text)}
</div><div>
<h2>Vita</h2>
${jahre(profil.vita, 'text')}
</div></section>
<section class="atelier">${atelier ? img(atelier, 'Arbeitstisch mit Farben, Pinseln und Staffelei im Atelier in Wiesloch', '(max-width: 700px) 92vw, 560px') : ''}
<blockquote>${absaetze(profil.schlusszitat)}</blockquote></section>`,
});

// ---------- Rechtliches ----------
seite('impressum', {
  titel: 'Impressum | Silvia Sulovsky', beschreibung: 'Impressum der Website von Silvia Sulovsky.', akzent: '#a3303a', banner: au.banner, verborgen: true,
  inhalt: `<section class="lesen"><h1>Impressum</h1>
<p>${text(k.name)}<br>${anschrift}</p>
<p>Mobil: ${telLink}<br>E-Mail: ${mailLink}</p>
<h2>Urheberrecht</h2><p>Alle auf dieser Website gezeigten Werke und Fotografien sind urheberrechtlich geschützt. Eine Verwendung ist nur mit schriftlicher Zustimmung von Silvia Sulovsky gestattet.</p></section>`,
});
seite('datenschutz', {
  titel: 'Datenschutz | Silvia Sulovsky', beschreibung: 'Datenschutzhinweise der Website von Silvia Sulovsky.', akzent: '#a3303a', banner: au.banner, verborgen: true,
  inhalt: `<section class="lesen"><h1>Datenschutz</h1>
<h2>Verantwortlich</h2><p>${text(k.name)}, ${text(k.strasse)}, ${text(k.ort)}, ${mailLink}</p>
<h2>Besuch der Website</h2><p>Diese Website setzt keine Cookies, nutzt keine Besucherstatistik und bindet keine Inhalte weiterer Anbieter ein. Schriften und Bilder werden zusammen mit der Website ausgeliefert.</p>
<p>Die Website wird über GitHub Pages bereitgestellt, einen Dienst der GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA. Beim Aufruf erfasst und speichert GitHub die IP-Adresse der Besucher zu Sicherheitszwecken. Dabei können Daten in die USA übertragen werden. Rechtsgrundlage ist das berechtigte Interesse an einer sicheren und zuverlässigen Bereitstellung der Website (Art. 6 Abs. 1 lit. f DSGVO). Näheres steht in der <a href="https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement" rel="noopener">Datenschutzerklärung von GitHub</a>.</p>
<h2>Kontaktaufnahme</h2><p>Wenn Sie anrufen oder eine E-Mail schreiben, werden Ihre Angaben nur verwendet, um Ihre Anfrage zu beantworten (Art. 6 Abs. 1 lit. b und f DSGVO).</p>
<h2>Ihre Rechte</h2><p>Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch sowie das Recht auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde.</p></section>`,
});

// ---------- Alte Adressen, Fehlerseite, Suchmaschinen ----------
const umleitung = { vorstellung: 'profil.html', events: 'ausstellungen.html', abstraktes: 'ausstellungen.html#verschiedenes', reiseimpressionen: 'reisen.html', winter: 'jahreszeiten.html#winter', sommer: 'jahreszeiten.html#sommer', herbst: 'jahreszeiten.html#herbst', fruhling: 'jahreszeiten.html#fruehling', galerie: 'index.html' };
for (const [alt, neu] of Object.entries(umleitung)) {
  mkdirSync(join(OUT, alt));
  writeFileSync(join(OUT, alt, 'index.html'), `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Weiterleitung</title><meta http-equiv="refresh" content="0; url=../${neu}"><link rel="canonical" href="${SITE}${neu.replace('index.html', '').replace(/#.*/, '')}"></head><body><p><a href="../${neu}">Weiter zur Seite</a></p></body></html>\n`);
}
writeFileSync(join(OUT, '404.html'), `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Seite nicht gefunden | Silvia Sulovsky</title><meta name="robots" content="noindex"><link rel="icon" href="${SITE}favicon.ico"><style>body{font:1.2rem/1.5 "Alegreya Sans",sans-serif;max-width:32em;margin:15vh auto;padding:0 16px;color:#1c1c1c}a{color:#a3303a}</style></head><body><h1>Seite nicht gefunden</h1><p>Diese Adresse gibt es nicht (mehr). <a href="${SITE}">Zur Galerie von Silvia Sulovsky</a></p></body></html>\n`);
const ids = ['', ...nav.slice(1).map(n => n[0] + '.html')];
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${ids.map(i => `<url><loc>${SITE}${i}</loc></url>`).join('')}</urlset>\n`);
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
writeFileSync(join(OUT, 'site.webmanifest'), JSON.stringify({
  name: `${k.name}, Malerei`, short_name: k.name, lang: 'de', start_url: './', display: 'browser', background_color: '#ffffff', theme_color: '#ffffff',
  icons: [192, 512].map(n => ({ src: `icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })),
}, null, 2));
await Promise.all(vorschauen);
if (!existsSync(join(OUT, 'index.html'))) throw new Error('Startseite fehlt');
console.log(`fertig: ${Object.keys(werke).length} Werke, ${vergeben.size} Bilder`);
