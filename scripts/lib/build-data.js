import { createHash } from 'node:crypto';

const list = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);
const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const OPTIONAL_SONG = ['key', 'capo', 'transpose', 'source', 'youtube'];

function songOut(e) {
  const f = e.fields;
  const o = { id: e.id, title: f.title, authors: list(f.authors), tags: list(f.tags) };
  for (const k of OPTIONAL_SONG) if (f[k] !== undefined && f[k] !== null && f[k] !== '') o[k] = f[k];
  o.text = f.text;
  return o;
}

// Pure: same entities + salt -> identical output (no timestamps).
export function buildData(entities, { salt }) {
  const of = (type) => entities.filter((e) => e.type === type);
  const songs = of('song').map(songOut).sort(byId);
  const authors = of('author')
    .map((e) => ({ id: e.id, name: e.fields.name, sort: e.fields.sort || e.fields.name, aliases: list(e.fields.aliases) }))
    .sort(byId);
  const playlists = of('playlist').map((e) => ({ id: e.id, name: e.fields.name, songs: list(e.fields.songs) })).sort(byId);
  const tags = of('tag').map((e) => ({ id: e.id, name: e.fields.name })).sort(byId);
  const hash = createHash('sha256').update(JSON.stringify({ songs, authors, playlists, tags, salt })).digest('hex').slice(0, 16);
  return { meta: { salt, hash }, songs, authors, playlists, tags };
}
