// Group heading: accent-coloured title with a hairline after it. Used for the letter / author / playlist
// separators in song lists and in the authors / tags / playlists indexes.
// groupTitle(text, level = 2) -> <hN class="group-title">
export function groupTitle(text, level = 2) {
  const h = document.createElement(`h${level}`);
  h.className = 'group-title';
  h.textContent = text;
  return h;
}
