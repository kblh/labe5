import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHash, buildHash, isRouteHash } from '../public/app/router.js';

test('home variants', () => {
  for (const h of ['', '#', '#/', undefined, null]) assert.equal(parseHash(h).route, 'home');
});

test('song with diacritics', () => {
  const r = parseHash('#/songs/anděl');
  assert.equal(r.route, 'song');
  assert.equal(r.id, 'anděl');
  assert.equal(parseHash('#/songs/' + encodeURIComponent('anděl')).id, 'anděl');
});

test('list and detail routes', () => {
  assert.deepEqual(parseHash('#/authors'), { route: 'authors', id: null, query: {} });
  assert.deepEqual(parseHash('#/authors/jaromir-nohavica'), { route: 'author', id: 'jaromir-nohavica', query: {} });
  assert.equal(parseHash('#/playlists').route, 'playlists');
  assert.equal(parseHash('#/playlists/tabor').route, 'playlist');
  assert.equal(parseHash('#/tags').route, 'tags');
  assert.equal(parseHash('#/tags/vanoce').route, 'tag');
});

test('query parsing', () => {
  assert.deepEqual(parseHash('#/?q=a&l=Ch&g=author'), { route: 'home', id: null, query: { q: 'a', l: 'Ch', g: 'author' } });
  assert.equal(parseHash('#/?q=h%C5%99bitov').query.q, 'hřbitov');
});

test('unknown and malformed', () => {
  assert.equal(parseHash('#/nic').route, 'notfound');
  assert.equal(parseHash('#/songs').route, 'notfound');
  assert.equal(parseHash('#/songs/a/b').route, 'notfound');
  assert.equal(parseHash('#/songs/%E0%A4%A').route, 'notfound');
  assert.equal(parseHash('#/?q=%').route, 'notfound');
});

test('buildHash', () => {
  assert.equal(buildHash('home', { query: { q: '', l: 'A' } }), '#/?l=A');
  assert.equal(buildHash('home'), '#/');
  assert.equal(buildHash('home', { query: { q: null, l: undefined } }), '#/');
  assert.equal(buildHash('authors'), '#/authors');
  assert.equal(buildHash('song', { id: 'anděl' }), '#/songs/' + encodeURIComponent('anděl'));
  assert.equal(buildHash('tag', { id: 'x' }), '#/tags/x');
});

test('round trip', () => {
  for (const [route, opts] of [
    ['song', { id: 'anděl', query: { q: 'a b&c' } }],
    ['author', { id: 'žlutý-kůň' }],
    ['home', { query: { q: 'hřbitov', l: 'Ch' } }],
    ['playlist', { id: 'p1' }],
  ]) {
    const p = parseHash(buildHash(route, opts));
    assert.equal(p.route, route);
    assert.equal(p.id, opts.id ?? null);
    assert.deepEqual(p.query, opts.query ?? {});
  }
});

test('isRouteHash: only empty hash and "#/..." are routes (skip link "#app" is not)', () => {
  for (const h of ['', '#', '#/', '#/authors', '#/songs/x?q=1', undefined, null]) assert.equal(isRouteHash(h), true, String(h));
  for (const h of ['#app', '#main', '#top']) assert.equal(isRouteHash(h), false, h);
});
