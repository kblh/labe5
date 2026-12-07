// Obsidian Web Clipper note -> {title, source, author, body}. Pure; the body is never altered.
import YAML from 'yaml';

const wikiText = (s) => String(s).replace(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, id) => id).replace(/^["'\s]+|["'\s]+$/g, '').trim();
const str = (v) => (v === undefined || v === null || String(v).trim() === '' ? null : String(v).trim());

export function parseClipping(markdown) {
  const text = String(markdown);
  const m = text.match(/^﻿?---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)([\s\S]*)$/);
  if (!m) return { title: null, source: null, author: null, body: text };
  let fm = {};
  try {
    fm = YAML.parse(m[1] ?? '') ?? {};
  } catch {
    fm = {};
  }
  if (typeof fm !== 'object' || Array.isArray(fm)) fm = {};
  const first = Array.isArray(fm.author) ? fm.author.map((a) => wikiText(a ?? '')).find(Boolean) : fm.author;
  return {
    title: str(fm.title),
    source: str(fm.source),
    author: first ? str(wikiText(first)) : null,
    body: m[2].replace(/^(?:[ \t]*\r?\n)+/, ''),
  };
}
