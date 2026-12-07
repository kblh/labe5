import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

// Static server for `root` (default ./public). Never serves anything outside root; everything is no-cache
// (so sw.js is always revalidated).
export function createStaticServer(root = join(process.cwd(), 'public')) {
  const base = resolve(root);
  return createServer(async (req, res) => {
    try {
      let pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (pathname.includes('\0')) throw new Error('bad path');
      if (pathname.split(/[\\/]/).some((seg) => seg.startsWith('.'))) throw new Error('dotfile');
      if (pathname.endsWith('/')) pathname += 'index.html';
      const file = resolve(base, '.' + pathname);
      if (file !== base && !file.startsWith(base + sep)) throw new Error('outside');
      if (!(await stat(file)).isFile()) throw new Error('nofile');
      res.writeHead(200, {
        'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      res.end(await readFile(file));
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('not found');
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT ?? 5173);
  createStaticServer().listen(port, () => console.log(`http://localhost:${port}`));
}
