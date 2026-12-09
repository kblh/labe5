// Letter filters, ordering and grouping of songs. Pure functions, no DOM.

export const collator = new Intl.Collator('cs');

const KEEP = new Set(['Č', 'Š', 'Ž', 'Ř', 'Ď', 'Ť', 'Ň']);

export function firstLetter(title) {
  const s = String(title ?? '').normalize('NFC');
  const m = /[\p{L}\p{N}]/u.exec(s);
  if (!m) return '#';
  const rest = s.slice(m.index);
  if (/^ch/i.test(rest)) return 'Ch';
  const up = rest[0].toUpperCase();
  if (KEEP.has(up)) return up;
  const base = up.normalize('NFD').replace(/\p{M}+/gu, '');
  return /^[A-Z]$/.test(base) ? base : '#';
}

function compareLetters(a, b) {
  if (a === b) return 0;
  if (a === '#') return 1;
  if (b === '#') return -1;
  return collator.compare(a, b);
}

export function availableLetters(songs) {
  const set = new Set();
  for (const s of songs) set.add(firstLetter(s.title));
  return [...set].sort(compareLetters);
}

export function byLetter(songs, letter) {
  if (letter == null) return [...songs];
  return songs.filter(s => firstLetter(s.title) === letter);
}

export function sortSongs(songs) {
  return [...songs].sort((a, b) => collator.compare(a.title ?? '', b.title ?? ''));
}

export function groupSongs(store, songs, mode) {
  if (!songs.length) return [];
  if (mode === 'author') return groupByAuthor(store, songs);
  if (mode === 'playlist') return groupByPlaylist(store, songs);
  return groupByTitle(songs);
}

function groupByTitle(songs) {
  const m = new Map();
  for (const s of sortSongs(songs)) {
    const l = firstLetter(s.title);
    if (!m.has(l)) m.set(l, []);
    m.get(l).push(s);
  }
  return [...m.keys()].sort(compareLetters).map(l => ({ key: l, label: l, songs: m.get(l) }));
}

// "Pavel Bobek" + sort "Bobek Pavel" -> "Bobek, Pavel". Only when sort is a rotation of name (surname first);
// bands and anything unclear keep the plain name.
export function surnameFirst(name, sort) {
  const n = String(name ?? '').trim().split(/\s+/);
  const t = String(sort ?? '').trim().split(/\s+/);
  if (n.length < 2 || n.length !== t.length) return name;
  for (let k = 1; k < t.length; k++) {
    if (t.slice(k).join(' ') === n.slice(0, t.length - k).join(' ')
      && t.slice(0, k).join(' ') === n.slice(t.length - k).join(' ')) {
      return `${t.slice(0, k).join(' ')}, ${t.slice(k).join(' ')}`;
    }
  }
  return name;
}

function groupByAuthor(store, songs) {
  const m = new Map();
  const none = [];
  for (const s of sortSongs(songs)) {
    const authors = store.authorsOf(s);
    if (!authors.length) {
      none.push(s);
      continue;
    }
    for (const a of authors) {
      if (!m.has(a.id)) m.set(a.id, { key: a.id, label: surnameFirst(a.name, a.sort), sort: a.sort || a.name, songs: [] });
      const g = m.get(a.id);
      if (!g.songs.includes(s)) g.songs.push(s);
    }
  }
  const groups = [...m.values()]
    .sort((x, y) => collator.compare(x.sort, y.sort))
    .map(({ key, label, songs: ss }) => ({ key, label, songs: ss }));
  if (none.length) groups.push({ key: '_none', label: 'Bez autora', songs: none });
  return groups;
}

function groupByPlaylist(store, songs) {
  const present = new Set(songs.map(s => s.id));
  const inAny = new Set();
  const groups = [];
  for (const p of store.playlists) {
    const ss = [];
    for (const id of p.songs ?? []) {
      if (!present.has(id)) continue;
      const song = store.song(id);
      if (!song) continue;
      ss.push(song);
      inAny.add(id);
    }
    if (ss.length) groups.push({ key: p.id, label: p.name, songs: ss });
  }
  const none = songs.filter(s => !inAny.has(s.id));
  if (none.length) groups.push({ key: '_none', label: 'Bez playlistu', songs: sortSongs(none) });
  return groups;
}
