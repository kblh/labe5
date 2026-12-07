// Full-text search over title, authors and (optionally) song texts. Pure, no DOM.
import { normalize } from './text.js';
import { collator } from './filters.js';

const COMMENT_RE = /^[ \t]*\{(?:comment|c|comment_italic|ci|comment_box|cb)[ \t]*:[ \t]*([^}]*)\}[ \t]*$/gim;
const DIRECTIVE_RE = /^[ \t]*\{[^}]*\}[ \t]*$/gm;
const CHORD_RE = /\[[^\]\n]*\]/g;

export function stripChordPro(text) {
  return String(text ?? '')
    .replace(COMMENT_RE, '$1')
    .replace(DIRECTIVE_RE, '')
    .replace(CHORD_RE, '');
}

export function buildIndex(store, texts) {
  const entries = store.songs.map((song, order) => {
    const authors = store.authorsOf(song);
    const names = authors.flatMap(a => [a.name, ...(a.aliases ?? [])]);
    const raw = texts?.get(song.id);
    return {
      song,
      order,
      title: normalize(song.title),
      authors: normalize(names.join(' ')),
      text: raw == null ? '' : normalize(stripChordPro(raw)),
    };
  });
  return { entries };
}

export function search(index, query) {
  const words = normalize(query).split(' ').filter(Boolean);
  if (!words.length) return index.entries.map(e => e.song);
  const hits = [];
  for (const e of index.entries) {
    let inTitle = true;
    let inTitleAuthor = true;
    let all = true;
    let best = 3; // 0 title prefix, 1 title word prefix, 2 other
    for (const w of words) {
      const t = e.title.includes(w);
      const a = t || e.authors.includes(w);
      if (!t) inTitle = false;
      if (!a) inTitleAuthor = false;
      if (!a && !(e.text && e.text.includes(w))) {
        all = false;
        break;
      }
    }
    if (!all) continue;
    let tier = 2;
    if (inTitle) {
      tier = 0;
      best = 2;
      for (const w of words) {
        const r = e.title.startsWith(w) ? 0 : e.title.includes(' ' + w) ? 1 : 2;
        if (r < best) best = r;
      }
    } else if (inTitleAuthor) tier = 1;
    hits.push({ e, tier, best: tier === 0 ? best : 0 });
  }
  hits.sort((x, y) =>
    x.tier - y.tier ||
    x.best - y.best ||
    collator.compare(x.e.song.title ?? '', y.e.song.title ?? '') ||
    x.e.order - y.e.order);
  return hits.map(h => h.e.song);
}
