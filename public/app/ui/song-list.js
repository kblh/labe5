// Reusable grouped song list. DOM built with createElement/textContent only (data is untrusted).
import { buildHash } from '../router.js';
import { groupTitle } from './group-title.js';
import { icon } from './icons.js';

export const LARGE_LIST = 300; // above this, groups get content-visibility: auto (see app.css)

/**
 * @param {{key:string,label:string,songs:object[]}[]} groups
 * @param {object} store  from buildStore (uses authorsOf)
 * @param {{headingLevel?:number, showHeadings?:boolean}} [opts]
 * @returns {HTMLElement} <div class="song-groups"> with a <section> per group
 */
export function renderSongList(groups, store, { headingLevel = 2, showHeadings = true } = {}) {
  const root = document.createElement('div');
  root.className = 'song-groups';
  const frag = document.createDocumentFragment();
  let count = 0;
  for (const g of groups) {
    const section = document.createElement('section');
    section.className = 'song-group';
    if (showHeadings) {
      section.append(groupTitle(g.label, headingLevel));
    }
    const ul = document.createElement('ul');
    ul.className = 'song-items';
    for (const song of g.songs) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.className = 'song-link';
      a.href = buildHash('song', { id: song.id });
      const title = document.createElement('span');
      title.className = 'song-title';
      title.textContent = song.title ?? '';
      a.append(title);
      if (song.youtube) {
        const vid = document.createElement('span');
        vid.className = 'song-has-video';
        const hidden = document.createElement('span');
        hidden.className = 'visually-hidden';
        hidden.textContent = 'Má video';
        vid.append(icon('video', 18), hidden);
        a.append(vid);
      }
      const names = store.authorsOf(song).map(x => x.name).join(', ');
      if (names) {
        const by = document.createElement('span');
        by.className = 'song-authors';
        by.textContent = names;
        a.append(by);
      }
      li.append(a);
      ul.append(li);
      count++;
    }
    section.append(ul);
    frag.append(section);
  }
  root.append(frag);
  if (count > LARGE_LIST) root.classList.add('song-groups--large');
  return root;
}
