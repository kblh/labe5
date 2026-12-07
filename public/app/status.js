// Status line model (data version + offline state). Pure, no DOM, no browser globals: main.js feeds it.
//
// statusModel({hash, built?, swReady, online}) -> string ('' = nothing to show)
//   hash     meta.hash of data.json, shown shortened (8 chars) as the data version
//   built    optional build date (ISO string); when present it is shown instead, with the hash in brackets
//   swReady  the service worker is active/controlling -> "offline připraveno"
//   online   false -> "offline" (wins over "offline připraveno"); undefined counts as online
const SHORT = 8;

export function statusModel({ hash, built, swReady = false, online = true } = {}) {
  const parts = [];
  const h = typeof hash === 'string' && hash ? hash.slice(0, SHORT) : '';
  const date = typeof built === 'string' && /^\d{4}-\d{2}-\d{2}/.test(built) ? built.slice(0, 10) : '';
  if (date) parts.push(h ? `Data ${date} (${h})` : `Data ${date}`);
  else if (h) parts.push(`Data ${h}`);
  if (online === false) parts.push('offline');
  else if (swReady) parts.push('offline připraveno');
  return parts.join(' · ');
}
