import { execFileSync } from 'node:child_process';

// Ids of the newest songs, newest first, derived from git history (the commit that first added
// <dataDir>/songs/<id>.md). Songs added in one commit keep git's (alphabetical) order. Returns [] when git
// history is unavailable (no repo, shallow clone), so the app just hides the section.
export function recentSongIds(dataDir, known, { limit = 10, git = defaultGit } = {}) {
  let out;
  try {
    out = git(['log', '--diff-filter=A', '--name-only', '--format=', '--', `${dataDir}/songs`]);
  } catch {
    return [];
  }
  const ids = [];
  for (const line of out.split('\n')) {
    const m = /(?:^|\/)songs\/([^/]+)\.md$/.exec(line.trim());
    if (m && known.has(m[1]) && !ids.includes(m[1])) ids.push(m[1]);
    if (ids.length >= limit) break;
  }
  return ids;
}

function defaultGit(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 16 * 1024 * 1024 });
}
