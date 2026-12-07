const EMOJI = /[\p{Extended_Pictographic}\p{Regional_Indicator}️‍]/gu;

export function stripEmoji(s) {
  return s.replace(EMOJI, '').replace(/\s+/g, ' ').trim();
}

function stripDiacritics(s) {
  return s.normalize('NFD').replace(/\p{M}/gu, '');
}

export function slugify(s) {
  return stripDiacritics(stripEmoji(s))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeName(s) {
  return stripDiacritics(s)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// On collision: base-hint first, then base-2, base-3, ...
export function uniqueSlug(base, taken, hint) {
  const b = slugify(base);
  if (!taken.has(b)) return b;
  const h = hint ? slugify(hint) : '';
  if (h && !taken.has(`${b}-${h}`)) return `${b}-${h}`;
  let n = 2;
  while (taken.has(`${b}-${n}`)) n++;
  return `${b}-${n}`;
}
