// Hash router: pure functions, no DOM access.
const LISTS = { songs: 'song', authors: 'author', playlists: 'playlist', tags: 'tag' };
const PLURAL = { song: 'songs', author: 'authors', playlist: 'playlists', tag: 'tags' };
const NOTFOUND = { route: 'notfound', id: null, query: {} };

/** True for app routes: empty hash or "#/...". In-page anchors like the skip link's "#app" are not routes. */
export function isRouteHash(hash) {
  const h = String(hash ?? '');
  return h === '' || h === '#' || h.startsWith('#/');
}

export function parseHash(hash) {
  const raw = String(hash ?? '').replace(/^#\/?/, '');
  const qi = raw.indexOf('?');
  const path = qi < 0 ? raw : raw.slice(0, qi);
  const qs = qi < 0 ? '' : raw.slice(qi + 1);
  try {
    const query = {};
    for (const pair of qs.split('&').filter(Boolean)) {
      const eq = pair.indexOf('=');
      const k = eq < 0 ? pair : pair.slice(0, eq);
      const v = eq < 0 ? '' : pair.slice(eq + 1);
      query[decodeURIComponent(k.replace(/\+/g, ' '))] = decodeURIComponent(v.replace(/\+/g, ' '));
    }
    const seg = path.split('/').filter(Boolean).map(decodeURIComponent);
    if (seg.length === 0) return { route: 'home', id: null, query };
    const head = seg[0];
    if (Object.hasOwn(LISTS, head)) {
      if (seg.length === 2) return { route: LISTS[head], id: seg[1], query };
      // '#/songs' alone has no list view; only authors/playlists/tags do.
      if (seg.length === 1 && head !== 'songs') return { route: head, id: null, query };
    }
    return NOTFOUND;
  } catch {
    return { ...NOTFOUND };
  }
}

export function buildHash(route, { id, query } = {}) {
  let path = '';
  if (route === 'home') path = '';
  else if (PLURAL[route]) path = `${PLURAL[route]}/${encodeURIComponent(id ?? '')}`;
  else path = route; // authors, playlists, tags
  const qs = Object.entries(query ?? {})
    .filter(([, v]) => v !== '' && v != null)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  return `#/${path}${qs ? `?${qs}` : ''}`;
}
