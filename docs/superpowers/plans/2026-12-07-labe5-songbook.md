# Labe5 – zpěvník: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Offline-first PWA zpěvník (vanilla SPA) nad Markdown daty se zašifrovanými texty ChordPro v české notaci, včetně migrace 98 písní z `export-playlist.xml` a skillů pro přidávání dat.

**Architecture:** Adaptace `../abduh`: `labe5-data/**/*.md` → `npm run build` → `public/data.json` (frontmatter + šifrované bloby) → hash-router SPA. Sdílené moduly (`app/crypto.js`, `app/chord/*`) běží v Node i prohlížeči. Texty se dešifrují v prohlížeči klíčem odvozeným z gesta, klíč se drží jako neextrahovatelný `CryptoKey` v IndexedDB. Service worker precachuje vše.

**Tech Stack:** Node ≥ 20 (`node --test`, ESM), vanilla JS/CSS/HTML, Web Crypto, IndexedDB, Service Worker; závislosti jen `yaml` (+ volitelně XML parser jen pro migraci).

**Spec:** `docs/superpowers/specs/2026-12-07-labe5-songbook-design.md` (zadání: `instructions/zadani.md`; reference: `../abduh`; data: `instructions/export-playlist.xml`)

## Global Constraints

- vanilla JS/CSS/HTML, bez frameworku a bundleru; ESM; testy `node --test`
- žádný čitelný text písně nesmí být v gitu, v `public/data.json` ani v `public/`; build nikdy nečte `songs-src/`
- notace akordů česká: kořeny `C C# D Es E F F# G As A B H` (H = anglické B, B = Bb), moll `mi`
- PBKDF2-SHA256 300 000 iterací → AES-256-GCM; pevná sůl v `labe5-data/_meta/salt`; blob `v2.<iv>.<šifra>` (base64url); klíč se odvodí jednou
- gesto: 9bodová mřížka, kanonický zápis `0-1-2-5-8`, min. 4 body, v lokálním `.env` jako `LABE5_KEY`, nikdy v repu, nikdy ve výpisech
- `localStorage` klíče: `labe5.t.<slug>` (transpozice, celé číslo −11…+11), `labe5.theme`, `labe5.fontSize`, `labe5.chords`
- skill/import nic neopravuje ve zdrojových textech a akordech nad rámec převodu formátu a notace
- hash routy: `#/`, `#/songs/:slug`, `#/authors[/:slug]`, `#/playlists[/:slug]`, `#/tags[/:slug]`; homepage stav v hashi `#/?q=&l=&g=`
- řazení `Intl.Collator('cs')`; písmeno `Ch` jen pro názvy začínající „ch“; číslice/ostatní → `#`
- WCAG 2.2 AA, kontrast textu i akordů ≥ 4.5:1 v obou tématech; akord se liší i jinak než barvou
- reference k opisu z abduh: `scripts/lib/slug.js`, `scripts/lib/entity-file.js`, `scripts/serve.js`, `public/app/article-crypto.js`, `public/app/ui/gesture.js`, `public/app/text.js`

## Review Focus

Vstupy, které spec předpokládá, ale žádný úkol je výslovně nezadává; každý má test v úkolu, který je vlastní.

1. Píseň bez akordů / jen s akordy / prázdný text → parser i vykreslení nespadnou (Task 3, 14)
2. Akord za koncem textového řádku, tabulátory, akordový řádek na konci souboru bez textu pod ním (Task 4)
3. Špatné gesto nebo poškozený blob → appka znovu požádá o gesto, nikdy nezobrazí šum ani nespadne; uložený klíč po změně soli se zahodí (Task 5, 13)
4. Názvy začínající „Ch“, „Č“, číslicí, malým písmenem a s diakritikou v hledání i v liště písmen; víc písní se stejným názvem → unikátní slug (Task 1, 11)
5. Poškozená hodnota `labe5.t.<slug>` v `localStorage`, transpozice přes hranici (`H`+1 → `C`, `C`−1 → `H`), nedostupný Wake Lock/IndexedDB → appka funguje s výchozími hodnotami (Task 2, 14)

---

## Task 1: Scaffold, slug a načítání entit

**Files:**
- Create: `package.json`, `.gitignore`, `.env.example`, `scripts/lib/slug.js`, `scripts/lib/entity-file.js`, `labe5-data/_templates/song.md`, `labe5-data/_meta/salt` (vygeneruje Task 5), `tests/slug.test.js`, `tests/entity-file.test.js`
- Modify: `README.md`

**Interfaces:**
- Produces:
  - `slugify(s: string): string` (bez diakritiky, `a-z0-9-`), `normalizeName(s: string): string` (bez diakritiky, lowercase)
  - `uniqueSlug(base: string, taken: Set<string>, hint?: string): string` – kolize → `base-hint`, pak `base-2`, `-3`
  - `TYPES = ['song','author','playlist','tag']`, `DIRS = {song:'songs', author:'authors', playlist:'playlists', tag:'tags'}`
  - `parseEntity(type, id, text): {type, id, fields, body}`, `serializeEntity({type,fields,body}): string` (pevné pořadí klíčů), `loadAll(dataDir): Entity[]` (čte jen `DIRS`, ne `songs-src`, ne `Clippings`)

- [ ] **Step 1:** Failing testy: `slugify('Boty z kůže toulavejch psů') === 'boty-z-kuze-toulavejch-psu'`; `uniqueSlug('anděl', new Set(['andel']), 'buty') === 'andel-buty'`, pak `'andel-2'`; round-trip `parseEntity(serializeEntity(e))`; `loadAll` ignoruje `songs-src/` a `Clippings/` (temp dir s oběma).
- [ ] **Step 2:** Spustit `node --test tests/slug.test.js tests/entity-file.test.js` → FAIL (moduly neexistují).
- [ ] **Step 3:** Zkopírovat a upravit `slug.js` a `entity-file.js` z abduh na typy výše; `package.json` skripty `test, build, seal, unseal, migrate, serve, add-song`, `"type":"module"`, dep `yaml`; `.gitignore`: `node_modules/ .env labe5-data/songs-src/ labe5-data/Clippings/ .DS_Store .superpowers/`; `.env.example` s `LABE5_KEY=` (bez hodnoty); `_templates/song.md` s polemi ze zadání. `npm install`.
- [ ] **Step 4:** Testy → PASS.
- [ ] **Step 5:** Commit `feat: scaffold, slug, entity files`.

## Task 2: Notace akordů a transpozice

**Files:**
- Create: `public/app/chord/notation.js`, `tests/notation.test.js`

**Interfaces:**
- Produces (sdílený Node/prohlížeč):
  - `ROOTS: string[]` = `['C','C#','D','Es','E','F','F#','G','As','A','B','H']`
  - `parseChord(s: string): {root: string, quality: string, bass: string|null} | null` – **jen kanonický zápis**; `quality` ∈ `''`, `mi`, `7`, `maj7`, `mi7`, `6`, `9`, `sus`, `sus4`, `add9`, `dim`, `aug`, …
  - `formatChord(c): string`
  - `transposeChord(s: string, n: number): string` (kořen i bas; `n` libovolné celé, modulo 12; nerozparsovatelný akord → throw `Error`)
  - `normalizeChord(s: string): string | null` – import-tolerantní: `Am→Ami`, `ami→Ami`, `dmi→Dmi`, `Eb→Es`, `Ab→As`, `Bb→B`, `A#→B`, `Db→C#`, `Gb→F#`, `D#→Es`, `G#` zůstává `G#`; **`B` a `Bmi` se nemění** (nejednoznačné řeší migrace); neznámé → `null`

- [ ] **Step 1:** Failing testy s přesnými hodnotami: `transposeChord('H',1)==='C'`, `transposeChord('C',-1)==='H'`, `transposeChord('B',1)==='H'`, `transposeChord('D7/F#',2)==='E7/G#'`, `transposeChord('Ami7',3)==='Cmi7'`; `transposeChord('F#mi',1)==='Gmi'`; `transposeChord('Cadd9',-12)==='Cadd9'`; `parseChord('Am')===null`; `normalizeChord('Am7/G')==='Ami7/G'`, `normalizeChord('x02210')===null`, `normalizeChord('')===null`, `normalizeChord('B7')==='B7'`.
- [ ] **Step 2:** Spustit → FAIL.
- [ ] **Step 3:** Implementovat podle signatur; jeden regex pro kořen+kvalitu+bas, stupnice jako pole (index = půltón).
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: czech chord notation and transposition`.

## Task 3: ChordPro parser a transpozice těla

**Files:**
- Create: `public/app/chord/chordpro.js`, `tests/chordpro.test.js`

**Interfaces:**
- Consumes: `parseChord`, `transposeChord` z Task 2
- Produces:
  - `type Segment = {chord: string|null, text: string}`; `type Section = {type:'verse'|'chorus'|'bridge'|'plain', lines: Segment[][]} | {type:'comment', text: string}`
  - `parseSong(text: string): {sections: Section[]}`; chyba → `class ChordProError extends Error {line: number}`
  - `chordsIn(text: string): string[]` (všechny akordy v pořadí)
  - `transposeSong(text: string, n: number): string` (přepíše jen obsah `[...]`)

- [ ] **Step 1:** Failing testy: `parseSong('{sov}\nTen[C]krát\n{eov}')` → jedna sekce `verse` s řádkem `[{chord:null,text:'Ten'},{chord:'C',text:'krát'}]`; `{soc}…{eoc}` → `chorus`; `{comment: Capo 2}` → `comment`; text bez direktiv, oddělený prázdným řádkem → sekce `plain`; **prázdný vstup → `{sections: []}`**; **text bez akordů** i **jen akordy `[C] [F]`** nespadnou; `{xyz}` → throw `ChordProError` s `line`; nezavřená `{sov}` → throw; `[Am]` (neparsovatelný) → throw `ChordProError`; `transposeSong('[H]a [C]b',1) === '[C]a [C#]b'`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementovat. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: chordpro parser`.

## Task 4: Převod „akordy nad řádkem“ → ChordPro

**Files:**
- Create: `scripts/lib/chordpro-align.js`, `tests/chordpro-align.test.js`, `tests/fixtures/align/*.in.txt`, `tests/fixtures/align/*.out.txt`

**Interfaces:**
- Consumes: `normalizeChord` (Task 2), `parseSong` (Task 3, pro ověření výstupu)
- Produces:
  - `type Issue = {line: number, kind: 'tablature'|'unparsable'|'overhang'|'tab-char'|'mid-word', detail: string}`
  - `alignToChordPro(raw: string): {text: string, issues: Issue[]}`
  - `normalizeSong(text: string): {text: string, issues: Issue[]}` – každý `[x]` přes `normalizeChord`; čárkový sled `[G,D,Emi]` rozdělí na `[G] [D] [Emi]`; neznámé zůstane jako `{comment}`-bezpečný text mimo závorky a jde do `issues`
  - `importSong(raw: string): {text: string, issues: Issue[]}` = `normalizeSong(alignToChordPro(raw))`; výstup vždy projde `parseSong` (jinak `issues` + text bez nebezpečných závorek)

Pravidla (z designu): akordový řádek = jen `[..]` tokeny a mezery; akord na sloupci `c` (index `[`) se vloží před znak `c` následujícího textového řádku, sloupec se měří před odříznutím prefixu `1.`/`R.`; `c` za koncem → na konec (`overhang` do issues); akordový řádek před akordovým/prázdným řádkem → `[C] [F] [G]`; `N.` → `{sov}`, `R.`/`Ref.`/`R:` → `{soc}`, sekce končí prázdným řádkem; `[: … :]` → text `|: … :|`; `[x02210]`, `[D5+(xx4332)]` → ne akord, `tablature` do issues; tab → 8 mezer (`tab-char`).

- [ ] **Step 1:** Failing golden testy (fixtures z reálných písní XML, min. 10 vzorů: sloka+refrén, sloka bez čísla, instrumentální řádek, repetice, akord za koncem, hmat v závorce, sled `[G,D,Emi,C]`, prázdná `[]`, akordový řádek jako poslední, `R.` bez čísel). Přesná očekávání v `.out.txt`; jeden inline test: vstup `"[C]   [F]\n1. Kapsy mám"` → výstup obsahuje `{sov}` a každý akord před správným znakem podle pravidla sloupce.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementovat. Před zamčením pravidla sloupce projít ≥ 10 reálných písní z XML a ověřit, že akord padá na začátek slabiky/slova; pokud pravidlo „index `[`“ dává systematicky o 1 znak vedle, upravit pravidlo i fixtures a zapsat zjištění do hlavičky souboru. Nic nesnapovat tiše: vložení doprostřed slova jde do `issues` jako `mid-word` jen informativně.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: align chords-above-text to chordpro`.

## Task 5: Kryptomodul v2

**Files:**
- Create: `public/app/crypto.js`, `scripts/lib/keys.js`, `tests/crypto.test.js`, `labe5-data/_meta/salt`

**Interfaces:**
- Consumes: reference `abduh/public/app/article-crypto.js`
- Produces (Node i prohlížeč):
  - `MIN_POINTS = 4`, `gestureKey(points: number[]): string`, `isBlob(s: string): boolean` (regex `^v2\.[\w-]+\.[\w-]+$`)
  - `deriveKey(gesture: string, salt: Uint8Array): Promise<CryptoKey>` (`extractable:false`, usages `encrypt`,`decrypt`)
  - `encryptWith(key, text): Promise<string>`, `decryptWith(key, blob): Promise<string>` (špatný klíč/poškozený blob → throw `Error('wrong gesture or damaged text')`)
  - `fromB64(s): Uint8Array`, `toB64(bytes): string`
  - `scripts/lib/keys.js`: `loadSalt(dataDir): Uint8Array` (vytvoří `_meta/salt` 16 náhodných bytů, pokud chybí), `gestureFromEnv(): string` (čte `LABE5_KEY` z `.env`/env, chyba bez výpisu hodnoty)

- [ ] **Step 1:** Failing testy: round-trip; dva různé `encryptWith` téhož textu dávají různé bloby (různé IV); jiný klíč → throw; změněný znak blobu → throw; `gestureKey([0,1])` throw, `[0,0,1,2]` throw, `[0,1,2,9]` throw; `isBlob('v1.a.b.c')===false`; `deriveKey` vrací klíč, jehož `extractable===false`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementovat (sůl už není v blobu). **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: shared crypto module v2`.

## Task 6: Seal / unseal

**Files:**
- Create: `scripts/lib/song-src.js`, `scripts/seal.js`, `scripts/unseal.js`, `tests/seal.test.js`

**Interfaces:**
- Consumes: `parseEntity/serializeEntity` (T1), `encryptWith/decryptWith/deriveKey` (T5), `loadSalt/gestureFromEnv` (T5), `parseSong` (T3)
- Produces:
  - `readSource(path): {id, fields, body}` (`songs-src/<slug>.md`)
  - `sealSong({dataDir, id, key}): Promise<'written'|'unchanged'>` – zapíše `songs/<id>.md` s `fields` + `text: <blob>`; **neměnný zdroj = neměněný soubor** (porovná dešifrovaný stávající blob s tělem)
  - `sealAll(dataDir, gesture): Promise<{written:number, unchanged:number}>`, `unsealAll(dataDir, gesture): Promise<number>` (obnoví `songs-src/` z `songs/`)
  - CLI: `npm run seal`, `npm run unseal`

- [ ] **Step 1:** Failing testy (temp dir): seal zapíše blob a `songs/x.md` neobsahuje čitelný řetězec z těla; druhý seal → `unchanged` a soubor byte-identický; po změně těla → `written`; unseal po smazání `songs-src/` obnoví shodný zdroj; seal písně s neparsovatelným ChordPro → chyba s názvem souboru a řádkem.
- [ ] **Step 2:** FAIL. **Step 3:** Implementovat. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: seal and unseal songs`.

## Task 7: Validace a build dat

**Files:**
- Create: `scripts/lib/validate.js`, `scripts/lib/build-data.js`, `scripts/build.js`, `tests/build.test.js`

**Interfaces:**
- Consumes: `loadAll` (T1), `isBlob` (T5)
- Produces:
  - `validate(entities): string[]` (chyby): chybí `title`/`name`, duplicitní slug, `text` není blob, neexistující autor/tag/píseň v playlistu, duplicitní alias autora
  - `buildData(entities, {salt: string}): Data` kde `Data = {meta:{salt, hash}, songs:[{id,title,authors:string[],tags:string[],key,capo,transpose,source,youtube,text}], authors:[{id,name,sort,aliases}], playlists:[{id,name,songs:string[]}], tags:[{id,name}]}`; `meta.hash` = hash obsahu
  - `build.js [dataDir] [out]` → `public/data.json`, exit 1 při chybách

- [ ] **Step 1:** Failing testy: build z fixture adresáře vyrobí `data.json` bez řetězce z čitelného těla (i když existuje `songs-src/` se čitelným textem – test ověří, že se nečetl); chybějící autor → chyba s ID písně; stejný vstup → stejný `meta.hash`; `author.sort` default = `name`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementovat. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: validate and build data.json`.

## Task 8: Migrace z XML

**Files:**
- Create: `scripts/migrate.js`, `scripts/lib/migrate-xml.js`, `scripts/author-aliases.json`, `tests/migrate.test.js`, `tests/fixtures/mini.xml`, `docs/migration-report.md` (výstup)

**Interfaces:**
- Consumes: `importSong` (T4), `hasCzechH` (zde), `uniqueSlug` (T1), `sealAll` (T6)
- Produces:
  - `parseXml(xml: string): RawSong[]`, `RawSong = {id, title, authors: string[], authorId: string, songtext: string, groupname: string, step: number|null, youtube: string|null}`
  - `resolveAuthor(name: string, aliases): {id, name, sort} | null` (null = vyřazená „kategorie“)
  - `resolveAmbiguousB(chords: string[]): 'czech-B'|'ambiguous'` – má-li píseň `H`/`Hmi`/`H7`, `B*` je české B (zůstane), jinak `ambiguous` → report
  - `migrate({xmlPath, dataDir, aliasesPath, gesture}): Promise<Report>`; zapíše `songs-src/`, `authors/`, zavolá `sealAll`, napíše `docs/migration-report.md` (sekce: nejednoznačné B, issues z T4 podle písně, sloučení autorů, vyřazené kategorie, počty)
  - playlist `Export` se **nevytváří**

- [ ] **Step 1:** Failing testy nad `mini.xml` (3 písně, z toho dvě stejného autora v různých zápisech, jedna s `B7` a bez `H`, jedna s `step`): autoři sloučeni na jednoho; `step` → `transpose`; `groupname` → `source`; píseň bez `H` s `B7` je v reportu jako ambiguous; neexistuje `playlists/`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementovat. XML parser dle uvážení (`fast-xml-parser` nebo regex nad CDATA). Naplnit `author-aliases.json` z 62 zápisů v XML (kanonické „Jméno Příjmení“, `sort` „Příjmení Jméno“ u osob, kapely podle názvu, `Rock`/`Táborová klasika`/`Balada pro banditu` jako vyřazené/přeřazené – nejisté do reportu).
- [ ] **Step 4:** PASS; potom reálný běh `npm run migrate -- instructions/export-playlist.xml` (vyžaduje `.env` s gestem; pokud chybí, zeptat se uživatele, gesto nevymýšlet). Ověřit: 98 písní, `npm run build` projde, `grep` na pár čitelných vět z XML v `labe5-data/songs` a `public/data.json` nic nenajde.
- [ ] **Step 5:** Commit kódu a reportu `feat: migrate songs from xml` (čitelné `songs-src/` se necommituje).

## Task 9: add-song, Clippings a skilly

**Files:**
- Create: `scripts/add-song.js`, `scripts/lib/add-song.js`, `scripts/lib/clipping.js`, `.claude/skills/labe5-add/SKILL.md`, `.claude/skills/labe5-clippings/SKILL.md`, `tests/add-song.test.js`, `tests/clipping.test.js`

**Interfaces:**
- Consumes: `importSong` (T4), `uniqueSlug`, `resolveAuthor`-styl aliasy (T8), `sealSong` (T6)
- Produces:
  - `parseClipping(markdown: string): {title: string|null, source: string|null, author: string|null, body: string}` (frontmatter Web Clipperu: `title`, `source`, `author`)
  - `addSong({dataDir, meta: {title, authors: string[], source?, key?, tags?, youtube?}, raw: string, gesture}): Promise<{id, issues: Issue[]}>` – odmítne duplicitu (stejný slug i `source`), založí chybějící autory, zapíše `songs-src/`, zavolá `sealSong`
  - CLI `node scripts/add-song.js --title … --author … [--source …] < text` (surový text na stdin)
  - skill `labe5-add` (ruční vstup/URL/foto → surový text doslova → CLI) a `labe5-clippings` (pro každý soubor v `Clippings/`: `parseClipping`, vytáhnout text s akordy bez oprav, `add-song`, **smazat clip jen při úspěchu**, při `issues` závažnějších než `mid-word` clip ponechat a vypsat důvod); oba skilly zakazují commit, vypisování gesta a delších citací

- [ ] **Step 1:** Failing testy: `addSong` s textem „akordy nad řádkem“ vytvoří `songs/<slug>.md` (blob) i `songs-src/<slug>.md` (ChordPro); duplicitní `source` → throw, nic nezapsáno; neznámý autor se založí; `parseClipping` vytáhne `title`/`source`/`author` z frontmatteru a body bez něj.
- [ ] **Step 2:** FAIL. **Step 3:** Implementovat + napsat oba `SKILL.md` podle vzoru `../abduh/.claude/skills/abduh-articles/SKILL.md`; v `labe5-clippings` doporučená šablona Web Clipperu. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: add-song cli and skills`.

## Task 10: Shell aplikace, router, store, téma

**Files:**
- Create: `public/index.html`, `public/css/tokens.css`, `public/css/app.css`, `public/app/main.js`, `public/app/router.js`, `public/app/store.js`, `public/app/text.js`, `public/app/views/not-found.js`, `tests/router.test.js`, `tests/store.test.js`

**Interfaces:**
- Produces:
  - `parseHash(hash: string): {route: 'home'|'song'|'authors'|'author'|'playlists'|'playlist'|'tags'|'tag'|'notfound', id: string|null, query: Record<string,string>}`, `buildHash(route, {id, query}): string`
  - `loadData(url: string): Promise<Data>`, `buildStore(data): Store` s `store.song(id)`, `store.author(id)`, `store.playlist(id)`, `store.tag(id)`, `store.songs` (pole), `store.songsByAuthor(id)`, `store.authorsOf(song)`
  - `normalize(s: string): string` (bez diakritiky, lowercase)
  - téma: inline skript v `<head>` nastaví `data-theme` na `<html>` z `localStorage['labe5.theme']` jinak `prefers-color-scheme` **před vykreslením**; `setTheme('dark'|'light')`
  - `tokens.css`: `:root[data-theme="dark"]` a `[data-theme="light"]` sémantické tokeny (`--surface`, `--text`, `--text-muted`, `--accent`, `--chord`, `--border`, `--focus`, …), tmavé z `instructions/Ryoku-DESIGN.md`, světlé odvozené, kontrast ≥ 4.5:1 ověřen

- [ ] **Step 1:** Failing testy: `parseHash('#/songs/anděl')` → `{route:'song', id:'anděl'}`; `parseHash('#/?q=a&l=Ch&g=author')` → query; `parseHash('#/nic')` → `notfound`; `buildHash('home',{query:{q:'',l:'A'}}) === '#/?l=A'`; `buildStore` indexuje podle slugu a `songsByAuthor`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementovat; hlavička: logo/název, odkazy Autoři/Playlisty/Tagy, přepínač tématu, tlačítko Zamknout (napojí Task 13). **Step 4:** PASS (+ ruční kontrola kontrastu tokenů skriptem v testu: funkce `contrast(fg,bg)` a aserce pro dvojice `--text/--surface`, `--chord/--surface`, `--text-muted/--surface` v obou tématech).
- [ ] **Step 5:** Commit `feat: app shell, router, store, theme`.

## Task 11: Filtry, hledání a řazení

**Files:**
- Create: `public/app/filters.js`, `public/app/search.js`, `tests/filters.test.js`, `tests/search.test.js`

**Interfaces:**
- Consumes: `normalize` (T10), `Store` (T10)
- Produces:
  - `firstLetter(title: string): string` (`'Ch'`, `'Č'`, `'A'`, `'#'`; řídí se normalizací, ale **Č, Š, Ž, Ř zůstávají samostatná písmena**)
  - `availableLetters(songs): string[]` v české kolaci; `byLetter(songs, letter|null)`
  - `groupSongs(store, songs, mode: 'title'|'author'|'playlist'): {key: string, label: string, songs: Song[]}[]` (`author` podle `sort` autora, víc autorů = víc skupin; `playlist` v pořadí playlistu + „Bez playlistu“)
  - `buildIndex(store, texts?: Map<string,string>): Index`, `search(index, q: string): Song[]` (název+autor vždy, text jen když `texts` dán; bez diakritiky, víc slov = AND)
  - `collator = new Intl.Collator('cs')`

- [ ] **Step 1:** Failing testy: `firstLetter('Ch…')==='Ch'`, `firstLetter('Čechomor')==='Č'`, `firstLetter('1000 mil')==='#'`, `firstLetter('ábel')==='A'` (Á→A, ale Č/Š/Ž/Ř zůstávají); řazení `Cizinec < Čechomor < Ch…`; píseň se dvěma autory je v `groupSongs(...,'author')` dvakrát; píseň v žádném playlistu je v „Bez playlistu“; `search(idx,'andel')` najde „Anděl“; bez `texts` nenajde slovo z textu, s `texts` ano.
- [ ] **Step 2:** FAIL. **Step 3:** Implementovat. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: filters, grouping, search`.

## Task 12: Homepage

**Files:**
- Create: `public/app/views/home.js`, `public/app/ui/letter-bar.js`, `public/app/ui/song-list.js`, `tests/web-home.test.js`
- Modify: `public/css/app.css`

**Interfaces:**
- Consumes: filters/search (T11), `parseHash/buildHash` (T10)
- Produces: `renderHome({store, query, texts, navigate}): HTMLElement` (velké pole autofocus, lišta písmen jen dostupná, přepínač seskupení Název/Autor/Playlist, seznamy po skupinách; změny stavu přes `navigate(buildHash('home',{query}))`)

- [ ] **Step 1:** Failing testy (DOM atrapa nebo čisté funkce `homeModel({store,query,texts})` vracející `{letters, groups, active}`): `l=Ch` filtruje jen názvy na „Ch“; `g=playlist` vrací skupiny podle playlistů; `q` + `l` se kombinují; prázdný výsledek → `groups: []`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementovat view tak, aby logiku nesl testovatelný `homeModel`. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: homepage`.

## Task 13: Odemykání, klíč v IndexedDB, zámek

**Files:**
- Create: `public/app/ui/gesture.js` (opis z abduh), `public/app/unlock.js`, `public/app/key-store.js`, `public/app/views/unlock.js`, `tests/web-gesture.test.js`, `tests/unlock.test.js`

**Interfaces:**
- Consumes: `deriveKey/decryptWith/fromB64` (T5), `Data` (T7)
- Produces:
  - `pointsFromPath(hits)`, `gestureGrid({onComplete(points: number[])})` (jako abduh)
  - `key-store.js`: `saveKey(key: CryptoKey): Promise<void>`, `loadKey(): Promise<CryptoKey|null>`, `clearKey(): Promise<void>` (IndexedDB nedostupná → tiše `null`/no-op)
  - `unlock.js`: `createVault({data, keyStore}): {state: 'locked'|'unlocked', tryRestore(): Promise<boolean>, unlockWithGesture(points: number[]): Promise<boolean>, lock(): Promise<void>, text(id: string): string|null, texts(): Map<string,string>, onChange(cb)}`; dešifruje všechny písně jednou; špatné gesto → `false` bez výjimky ven; `tryRestore` s klíčem, který nedešifruje (jiná sůl/gesto) → `clearKey()` a `false`

- [ ] **Step 1:** Failing testy (Node, falešný `keyStore` v paměti): správné gesto → `texts().size === data.songs.length` a klíč uložen; špatné gesto → `false`, stav `locked`, nic uloženo; `tryRestore` po uložení klíče → `true` bez gesta; `tryRestore` s klíčem odvozeným z jiné soli → `false` a klíč smazán; `lock()` → `texts().size===0` a `loadKey()===null`; `pointsFromPath` jako v abduh testech.
- [ ] **Step 2:** FAIL. **Step 3:** Implementovat; view `unlock` je celoobrazovková mřížka s chybovou hláškou „Špatné gesto“; hlavička: Zamknout. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: unlock with gesture, persistent key`.

## Task 14: Detail písně, transpozice a nastavení

**Files:**
- Create: `public/app/views/song.js`, `public/app/prefs.js`, `public/app/ui/chord-line.js`, `tests/prefs.test.js`, `tests/web-song.test.js`
- Modify: `public/css/app.css`

**Interfaces:**
- Consumes: `parseSong`, `transposeChord` (T2–3), `vault.text` (T13), `store` (T10)
- Produces:
  - `prefs.js`: `getTranspose(slug: string, def: number, storage = localStorage): number` (poškozená/chybějící/mimo rozsah hodnota → `def`), `setTranspose(slug, n, storage)` (uloží celé číslo omezené na −11…+11; `n===0` záznam smaže), `resetTranspose(slug, storage)`, `getFontSize/setFontSize`, `getChordsVisible/setChordsVisible`; `storage` může vyhazovat (Safari private) → vše tiše padá na výchozí
  - `songViewModel({song, text, transpose, chordsVisible}): {title, authors, key: string|null, sections}` (klíč = `transposeChord(song.key, transpose)`)
  - `renderSong({store, vault, id, ...}): HTMLElement` – −1/+1/reset, zobrazená tónina, přepínač akordů, velikost písma, Wake Lock (`navigator.wakeLock?.request`, bez podpory tiše vynechat), autoscroll, YouTube odkaz jen když `navigator.onLine`; zamčený vault → mřížka (Task 13); akord nad slabikou přes CSS inline-block dvojice

- [ ] **Step 1:** Failing testy: `getTranspose('x', 3, fakeStorage)` → 3 (výchozí z dat), po `setTranspose('x',-2)` → −2; `fakeStorage.setItem('labe5.t.x','abc')` → vrací `def`; `'99'` → `def`; storage házející výjimky → `def` a `setTranspose` nehodí; `resetTranspose` maže klíč; `songViewModel` s `key:'H'`, transpose 1 → `'C'`; prázdný text → `sections: []` a view se vykreslí bez chyby; text jen s akordy se vykreslí.
- [ ] **Step 2:** FAIL. **Step 3:** Implementovat. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: song detail with transposition`.

## Task 15: Autoři, playlisty, tagy

**Files:**
- Create: `public/app/views/authors.js`, `public/app/views/author.js`, `public/app/views/playlists.js`, `public/app/views/playlist.js`, `public/app/views/tags.js`, `public/app/views/tag.js`, `tests/web-lists.test.js`

**Interfaces:**
- Consumes: `store` (T10), `song-list` (T12)
- Produces: `render*({store, id?, navigate}): HTMLElement`; seznam autorů řazený podle `sort` v české kolaci; detail autora = písně; detail playlistu v pořadí playlistu; nedefinovaný `id` → `renderNotFound`

- [ ] **Step 1:** Failing testy čistých modelů (`authorsModel(store)`, `playlistModel(store,id)`): řazení podle `sort`; playlist zachová pořadí; neznámý id → `null`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementovat. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: author, playlist, tag views`.

## Task 16: PWA – service worker, manifest, aktualizace

**Files:**
- Create: `public/manifest.webmanifest`, `public/icons/*` (192/512 + maskable), `scripts/lib/sw-template.js`, `scripts/lib/precache.js`, `public/app/sw-register.js`, `tests/precache.test.js`
- Modify: `scripts/build.js` (generuje `public/precache.json` a `public/sw.js`), `public/index.html`, `public/app/main.js`

**Interfaces:**
- Produces:
  - `buildPrecache(publicDir): {version: string, files: string[]}` (všechny soubory kromě `sw.js`, `precache.json`, `dev/`; `version` = hash obsahu)
  - `renderSw({version, files}): string` – cache `labe5-<version>`, install precache + `skipWaiting` **ne** (čeká na potvrzení), activate maže staré `labe5-*`, fetch cache-first, `navigate` fallback na `index.html`, zpráva `{type:'SKIP_WAITING'}` aktivuje čekající verzi
  - `registerSw({onUpdate(apply: ()=>void)})`: `register('sw.js',{updateViaCache:'none'})`, při čekajícím workeru zavolá `onUpdate` (toast „Nová verze, obnovit“); `navigator.storage?.persist?.()` při startu

- [ ] **Step 1:** Failing testy: stejné soubory → stejná `version`, změna jednoho bajtu → jiná; `files` neobsahuje `sw.js`, `precache.json`, `dev/`; `renderSw` obsahuje název cache s verzí a všechny `files`; vygenerovaný SW parsuje (`new Function`/`vm.Script` bez chyby).
- [ ] **Step 2:** FAIL. **Step 3:** Implementovat; `index.html` odkazuje na manifest a `theme-color`. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: service worker, manifest, update toast`.

## Task 17: Serve, fixture, dokumentace a ověření v prohlížeči

**Files:**
- Create: `scripts/serve.js` (opis z abduh), `scripts/make-fixture.mjs`, `public/dev/fixture.json` (generuje skript; **jen vymyšlené/volné ukázkové texty, žádné cizí písně**), `docs/jak-to-funguje.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: vše výše
- Produces: `npm run serve` na `http://localhost:5173`; `?fixture=1` načte `public/dev/fixture.json` s **nešifrovanými** vymyšlenými daty (jen dev, ať jde appka ukázat bez gesta; fixture a běžný režim sdílejí store, vault ve fixture režimu vrací text rovnou)

- [ ] **Step 1:** Napsat `serve.js` a fixture skript (10 písní vč. „Ch…“, „Č…“, víc autorů, 2 playlisty, píseň s `transpose`).
- [ ] **Step 2:** `npm test` – vše PASS; `npm run build` na migrovaných datech – bez chyb.
- [ ] **Step 3:** V prohlížeči (Claude in Chrome nebo ručně) ověřit a výsledky zapsat do odpovědi: homepage (hledání, lišta písmen vč. Ch, seskupení Název/Autor/Playlist), světlé i tmavé téma, odemknutí gestem a znovu po reloadu bez gesta, špatné gesto, transpozice −1/+1 přežije reload, Zamknout, **offline**: DevTools → Offline → reload → funguje seznam i detail písně; po změně dat toast „Nová verze, obnovit“.
- [ ] **Step 4:** Napsat `docs/jak-to-funguje.md` (data, seal/unseal, migrace, skilly, bezpečnostní limity šifrování, aktualizace a offline) a aktualizovat `README.md`.
- [ ] **Step 5:** Commit `docs: how it works, serve and fixture`.

---

## Self-review

- **Pokrytí specu:** struktura repa (T1, T6, T7), notace (T2), ChordPro (T3), převod (T4), šifrování v2 (T5), seal/unseal (T6), build bez čitelného textu (T7), migrace (T8), add-song + oba skilly (T9), homepage vč. A–Z a seskupení (T11–12), odemykání a klíč v IndexedDB (T13), transpozice v `localStorage` (T14), autoři/playlisty/tagy (T15), téma (T10), SW + toast + persist (T16), dokumentace a offline ověření (T17).
- **Typy:** `Issue`, `Segment/Section`, `Data`, `Store`, `createVault` se používají shodně v navazujících úkolech; `importSong` (T4) je volán z T8 i T9; `deriveKey/encryptWith/decryptWith` (T5) z T6 a T13.
- **Proporce:** plán drží signatury, testy a hodnoty ze specu, těla funkcí nepíše.
