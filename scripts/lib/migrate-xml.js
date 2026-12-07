// One-time migration of the zpevnik.net XML export (InetSongDb) to labe5 entities.
// Pure functions only: parsing, planning and report rendering. File I/O lives in scripts/migrate.js.
// Deterministic: the same XML + aliases always give the same slugs, files and report.
// The report never contains lyrics: only titles, author names, chord tokens, line numbers and counts.
import { importSong, safeBracket, redactBrackets } from './chordpro-align.js';
import { slugify, uniqueSlug, normalizeName } from './slug.js';
import { resolveAuthor, splitAuthor, isIgnoredAuthor, authorAliases } from './authors.js';
import { normalizeChord, parseChord } from '../../public/app/chord/notation.js';
import { chordsIn } from '../../public/app/chord/chordpro.js';

/** @typedef {{id: string, title: string, authors: string[], authorId: string, songtext: string, groupname: string, step: number|null, youtube: string|null}} RawSong */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => {
    if (e[0] !== '#') return ENTITIES[e.toLowerCase()];
    return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  });

// One scanner over the whole document: a CDATA section is consumed as a unit, so markup-like
// text inside it ("</song>", "<title>") can never be mistaken for structure.
const SCAN_RE = /<(\w+)>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/\1>|<(\w+)>([^<]*)<\/\3>|<(\/?)song>/g;

/** @returns {RawSong[]} songs in document order; playlists are ignored */
export function parseXml(xml) {
  const songs = [];
  let cur = null;
  for (const m of String(xml).matchAll(SCAN_RE)) {
    if (m[5] !== undefined) {
      if (m[5] === '') cur = { authors: [] };
      else if (cur) {
        songs.push(toRaw(cur));
        cur = null;
      }
      continue;
    }
    if (!cur) continue;
    const tag = m[1] ?? m[3];
    const value = m[1] !== undefined ? m[2] : decode(m[4]);
    if (tag === 'author') cur.authors.push(value);
    else cur[tag] = value;
  }
  return songs;
}

function toRaw(s) {
  const step = s.step === undefined || s.step.trim() === '' ? null : Number(s.step.trim());
  const yt = s.youtube?.trim();
  return {
    id: s.ID ?? '',
    title: s.title ?? '',
    authors: s.authors,
    authorId: s.authorId ?? '',
    songtext: s.songtext ?? '',
    groupname: s.groupname ?? '',
    step: Number.isInteger(step) ? step : null,
    youtube: yt ? yt : null,
  };
}

/** Czech B is certain only when the song also uses H somewhere (root or bass). */
export function resolveAmbiguousB(chords) {
  const hasH = chords.some((c) => {
    const p = parseChord(c);
    return p && (p.root === 'H' || p.bass === 'H');
  });
  return hasH ? 'czech-B' : 'ambiguous';
}

const usesB = (c) => {
  const p = parseChord(c);
  return Boolean(p && (p.root === 'B' || p.bass === 'B'));
};

/** Keeps -11..11; anything else is folded modulo 12 (sign kept). */
export function foldStep(step) {
  if (!Number.isInteger(step)) return { transpose: 0, folded: false };
  if (step >= -11 && step <= 11) return { transpose: step, folded: false };
  return { transpose: step % 12 || 0, folded: true };
}

export function normalizeYoutube(url) {
  if (typeof url !== 'string' || !url.trim()) return null;
  const u = url.trim();
  const m = /^(?:https?:)?\/\/(?:www\.)?youtube(?:-nocookie)?\.com\/embed\/([\w-]+)/i.exec(u);
  return m ? `https://www.youtube.com/watch?v=${m[1]}` : u;
}

const sourceOf = (groupname) => groupname.trim().replace(/^\[+|\]+$/g, '').trim() || null;
const cleanTitle = (t) => t.replace(/\s+/g, ' ').trim();

// Scan of the raw song text's own [..] tokens, normalized the way importSong does it:
// `nulls` = tokens that cannot become chords (normalizeChord null, also after splitting
// "[C G]"); `valid` = how many chords the source holds ("[C G]" counts 2).
// "[:" / ":]" are repeat signs, not chords.
function sourceChords(songtext) {
  const nulls = [];
  let valid = 0;
  const src = songtext.replaceAll('[:', '|:').replaceAll(':]', ':|');
  const ok = (x) => normalizeChord(x.replace(/7maj$/, 'maj7')) !== null;
  for (const m of src.matchAll(/\[([^\]]*)\]/g)) {
    const t = m[1].trim();
    if (!t) continue;
    if (ok(t)) {
      valid++;
      continue;
    }
    const parts = t.split(/[\s,]+/).filter(Boolean);
    if (parts.length > 1 && parts.every(ok)) valid += parts.length;
    else nulls.push(t);
  }
  return { nulls, valid };
}

// The report must never quote lyrics: bracket content is kept only as a short single token
// (see safeBracket); a mid-word issue keeps only its chord token.
function safeIssue(i) {
  const detail = redactBrackets(i.detail);
  if (i.kind === 'mid-word') return { line: i.line, kind: i.kind, detail: (/^\[[^\]]*\]/.exec(detail) ?? [''])[0] };
  return { line: i.line, kind: i.kind, detail: detail.length > 80 ? detail.slice(0, 77) + '...' : detail };
}

// Null-chord token as shown in the report: the token itself when short, else "(text, N znaků)".
const safeToken = (t) => {
  const s = safeBracket(t);
  return s.startsWith('[') ? s.slice(1, -1) : s;
};

/**
 * @param {RawSong[]} rawSongs
 * @returns {{songs: {slug: string, fields: object, body: string}[], authors: {id: string, fields: object}[], report: object}}
 */
export function planMigration(rawSongs, aliases) {
  const known = new Map(); // id -> {name, sort, variants: string[]}
  const unknown = new Map(); // normalized name -> {raw, id, songs}
  const ignored = new Map(); // normalized name -> {raw, songs}
  const splits = new Map(); // normalized raw -> {raw, ids, songs}
  const takenAuthors = new Set((aliases.authors ?? []).map((a) => a.id));
  const takenSongs = new Set();
  const songs = [];
  const report = {
    counts: {},
    unmappedAuthors: [],
    ignoredAuthors: [],
    mergedAuthors: [],
    splitAuthors: [],
    ambiguousB: [],
    issues: [],
    foldedTransposes: [],
    nullChords: [],
    lostChords: [],
    duplicateSlugs: [],
  };
  const nullCount = new Map();

  for (const raw of rawSongs) {
    const title = cleanTitle(raw.title);
    const ids = [];
    const addId = (id) => ids.includes(id) || ids.push(id);
    for (const credit of raw.authors.map((a) => a.replace(/\s+/g, ' ').trim()).filter(Boolean)) {
      if (isIgnoredAuthor(credit, aliases)) {
        const k = normalizeName(credit);
        if (!ignored.has(k)) ignored.set(k, { raw: credit, songs: [] });
        ignored.get(k).songs.push(title);
        continue;
      }
      const parts = splitAuthor(credit, aliases);
      const partIds = [];
      for (const name of parts ?? [credit]) {
        const r = resolveAuthor(name, aliases);
        if (r) {
          if (!known.has(r.id)) known.set(r.id, { name: r.name, sort: r.sort, variants: [] });
          const v = known.get(r.id).variants;
          if (!parts && !v.includes(credit)) v.push(credit);
          partIds.push(r.id);
        } else {
          const k = normalizeName(name);
          if (!unknown.has(k)) {
            const id = uniqueSlug(slugify(name) || 'autor', takenAuthors);
            takenAuthors.add(id);
            unknown.set(k, { raw: name, id, songs: [] });
          }
          const u = unknown.get(k);
          if (!u.songs.includes(title)) u.songs.push(title);
          partIds.push(u.id);
        }
      }
      if (parts) {
        const k = normalizeName(credit);
        if (!splits.has(k)) splits.set(k, { raw: credit, ids: partIds, songs: [] });
        splits.get(k).songs.push(title);
      }
      partIds.forEach(addId);
    }

    const base = slugify(title) || 'pisen';
    const slug = uniqueSlug(base, takenSongs, ids[0]);
    takenSongs.add(slug);
    if (slug !== base) report.duplicateSlugs.push({ title, slug });

    const { text, issues } = importSong(raw.songtext);
    const chords = chordsIn(text);
    const bChords = [...new Set(chords.filter(usesB))];
    if (bChords.length && resolveAmbiguousB(chords) === 'ambiguous') report.ambiguousB.push({ slug, title, chords: bChords });

    const { nulls, valid } = sourceChords(raw.songtext);
    for (const t of nulls.map(safeToken)) nullCount.set(t, (nullCount.get(t) ?? 0) + 1);
    // invariant: every valid chord of the source survives the import
    if (chords.length < valid) report.lostChords.push({ slug, title, source: valid, imported: chords.length });

    if (issues.length) report.issues.push({ slug, title, issues: issues.map(safeIssue) });

    const { transpose, folded } = foldStep(raw.step);
    if (folded) report.foldedTransposes.push({ slug, title, step: raw.step, transpose });

    const fields = {
      title,
      authors: ids,
      transpose: transpose || undefined,
      source: sourceOf(raw.groupname),
      youtube: normalizeYoutube(raw.youtube),
    };
    songs.push({ slug, fields, body: text + '\n' });
  }

  const authors = [];
  for (const [id, a] of known) authors.push({ id, fields: { name: a.name, sort: a.sort, aliases: authorAliases(id, aliases) } });
  for (const u of unknown.values()) authors.push({ id: u.id, fields: { name: u.raw, sort: u.raw } });
  authors.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  report.unmappedAuthors = [...unknown.values()];
  report.ignoredAuthors = [...ignored.values()];
  report.splitAuthors = [...splits.values()];
  report.mergedAuthors = [...known]
    .filter(([, a]) => a.variants.length > 1 || a.variants.some((v) => v !== a.name))
    .map(([id, a]) => ({ id, name: a.name, variants: a.variants }));
  report.nullChords = [...nullCount]
    .map(([token, count]) => ({ token, count }))
    .sort((a, b) => b.count - a.count || (a.token < b.token ? -1 : a.token > b.token ? 1 : 0));
  report.counts = {
    songs: songs.length,
    authors: authors.length,
    unmappedAuthors: report.unmappedAuthors.length,
    songsWithoutAuthor: songs.filter((s) => s.fields.authors.length === 0).length,
    songsWithTranspose: songs.filter((s) => s.fields.transpose).length,
    songsWithYoutube: songs.filter((s) => s.fields.youtube).length,
    songsWithIssues: report.issues.length,
    ambiguousB: report.ambiguousB.length,
    songsWithLostChords: report.lostChords.length,
  };
  return { songs, authors, report };
}

const KINDS = ['tablature', 'unparsable', 'overhang', 'tab-char'];
const MIDWORD_DETAIL_SONGS = 20;
const esc = (s) => String(s).replace(/([|\\`*_[\]<>])/g, '\\$1');

/** Markdown report. Titles, names, chord tokens and counts only – never lyrics. */
export function renderReport(r) {
  const L = [];
  const list = (items, fmt, empty = '_žádné_') => {
    if (!items.length) L.push(empty);
    else for (const x of items) L.push(`- ${fmt(x)}`);
    L.push('');
  };
  L.push('# Migrace z XML – report', '');
  L.push('Vygenerováno `npm run migrate`. Obsahuje jen názvy písní, jména autorů, akordy a počty – žádné texty.', '');

  L.push('## Počty', '');
  const c = r.counts;
  L.push('| | |', '|---|---|');
  L.push(`| písně | ${c.songs} |`, `| autoři (soubory) | ${c.authors} |`, `| nenamapovaní autoři | ${c.unmappedAuthors} |`);
  L.push(`| písně bez autora | ${c.songsWithoutAuthor} |`, `| písně s transpozicí | ${c.songsWithTranspose} |`, `| písně s YouTube | ${c.songsWithYoutube} |`);
  L.push(`| písně s problémy importu | ${c.songsWithIssues} |`, `| nejednoznačné B | ${c.ambiguousB} |`, `| písně se ztracenými akordy | ${c.songsWithLostChords} |`);
  if (r.seal) L.push(`| zapečetěno (zapsáno / beze změny) | ${r.seal.written} / ${r.seal.unchanged} |`);
  L.push('');

  L.push('## Nenamapovaní autoři', '', 'Nejsou v `scripts/author-aliases.json`; založeni podle zápisu v XML.', '');
  list(r.unmappedAuthors, (u) => `${esc(u.raw)} → \`${u.id}\` (${u.songs.map(esc).join(', ')})`);

  L.push('## Vyřazení pseudo-autoři', '', 'Kategorie nebo názvy písní v poli autor; píseň autora nemá (skutečný autor se nedomýšlí).', '');
  list(r.ignoredAuthors, (x) => `${esc(x.raw)} (${x.songs.map(esc).join(', ')})`);

  L.push('## Sloučení a přejmenování autorů', '');
  list(r.mergedAuthors, (m) => `\`${m.id}\` ${esc(m.name)} ← ${m.variants.map((v) => `„${esc(v)}“`).join(', ')}`);

  L.push('## Rozdělení společných autorů', '');
  list(r.splitAuthors, (s) => `„${esc(s.raw)}“ → ${s.ids.map((i) => `\`${i}\``).join(', ')} (${s.songs.map(esc).join(', ')})`);

  L.push('## Nejednoznačné B', '', 'Píseň používá B, ale nikde H – nelze rozhodnout, zda jde o české B (= Bb) nebo anglické B (= H). Akordy ponechány beze změny.', '');
  list(r.ambiguousB, (a) => `\`${a.slug}\` ${esc(a.title)}: ${a.chords.map(esc).join(', ')}`);

  L.push('## Problémy importu podle písní', '');
  if (!r.issues.length) L.push('_žádné_', '');
  let midSongs = 0;
  for (const s of r.issues) {
    const by = groupBy(s.issues);
    const mid = by['mid-word'] ?? [];
    const shown = KINDS.filter((k) => by[k]?.length);
    if (!shown.length && !mid.length) continue;
    L.push(`### ${esc(s.title)} (\`${s.slug}\`)`, '');
    for (const k of shown) {
      const items = by[k];
      if (k === 'tab-char') L.push(`- tab-char (${items.length}×, tabulátor rozvinut na 8 sloupců): ř. ${items.map((i) => i.line).join(', ')}`);
      else if (k === 'overhang') {
        const tok = (i) => (/^\[[^\]]*\]/.exec(i.detail) ?? [i.detail])[0];
        L.push(`- overhang (${items.length}×, akord za koncem textu, připojen na konec řádku): ${items.map((i) => `ř. ${i.line} ${esc(tok(i))}`).join(', ')}`);
      } else for (const i of items) L.push(`- ${k}, ř. ${i.line}: ${esc(i.detail)}`);
    }
    if (mid.length) {
      midSongs++;
      const detail = midSongs <= MIDWORD_DETAIL_SONGS ? ': ' + mid.map((i) => `ř. ${i.line} ${esc(i.detail)}`).join(', ') : '';
      L.push(`- mid-word (akord uvnitř slova, informativní): ${mid.length}×${detail}`);
    }
    L.push('');
  }

  L.push('## Složené transpozice', '', '`step` mimo −11…+11 složen modulo 12.', '');
  list(r.foldedTransposes, (f) => `\`${f.slug}\` ${esc(f.title)}: ${f.step} → ${f.transpose}`);

  L.push('## Nerozpoznané akordy', '', 'Obsah hranatých závorek, který nejde převést na akord (ponechán jako text nebo tabulatura).', '');
  list(r.nullChords, (n) => `\`${n.token.replaceAll('`', "'")}\` ${n.count}×`);

  L.push('## Ztracené akordy', '', 'Písně, kde import vrátil méně platných akordů, než má zdroj (zdroj → import).', '');
  list(r.lostChords, (x) => `\`${x.slug}\` ${esc(x.title)}: ${x.source} → ${x.imported} (chybí ${x.source - x.imported})`);

  L.push('## Duplicitní slugy', '');
  list(r.duplicateSlugs, (d) => `${esc(d.title)} → \`${d.slug}\``);

  return L.join('\n').replace(/\n+$/, '\n');
}

function groupBy(items) {
  const out = {};
  for (const i of items) (out[i.kind] ??= []).push(i);
  return out;
}
