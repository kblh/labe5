// One song line with chords above syllables. DOM built with createElement/textContent only (lyrics are
// user data).
//
// renderLine(segments, {chordsVisible}) -> <div class="song-line">
//   A segment with a chord becomes an inline-block pair, chord on top, lyric below:
//     <span class="seg"><span class="chord">Ami</span><span class="lyric">sla</span></span>
//   The pair holds only the chord's first word (leading spaces + word + trailing spaces); the rest of the
//   segment follows as plain inline `.lyric` text, so a long tail can wrap normally at 320px instead of
//   forcing the whole inline-block onto a line of its own (or overflowing). Text before the first chord and
//   chord-less lines are plain inline `.lyric` spans. Chords stay in the accessibility tree.
//   chordsVisible false -> no chord spans at all, lyrics joined into one span.
// Alignment holds with proportional fonts: each pair is an inline-block whose baseline is its lyric
// (see .seg in app.css); an empty lyric (chord-only segment) gets a no-break space via CSS so the chord
// still sits above the lyric baseline, and .chord padding keeps adjacent chords from colliding.

function span(className, text) {
  const s = document.createElement('span');
  s.className = className;
  s.textContent = text;
  return s;
}

// "  word  rest of text" -> ["  word  ", "rest of text"]
export function splitHead(text) {
  const m = /^\s*\S*\s*/.exec(text);
  const head = m ? m[0] : '';
  return [head, text.slice(head.length)];
}

export function renderLine(segments, { chordsVisible = true } = {}) {
  const line = document.createElement('div');
  line.className = 'song-line';
  if (!chordsVisible) {
    line.append(span('lyric', segments.map((g) => g.text).join('')));
    return line;
  }
  // A line of chords only (intro, interlude) needs no empty lyric row under it.
  if (segments.length && segments.every((g) => g.chord != null && g.text.trim() === '')) {
    line.classList.add('song-line--chords');
  }
  for (const g of segments) {
    if (g.chord === null || g.chord === undefined) {
      if (g.text) line.append(span('lyric', g.text));
      continue;
    }
    const [head, tail] = splitHead(g.text);
    const seg = document.createElement('span');
    seg.className = 'seg';
    seg.append(span('chord', g.chord), span('lyric', head));
    line.append(seg);
    if (tail) line.append(span('lyric', tail));
  }
  return line;
}
