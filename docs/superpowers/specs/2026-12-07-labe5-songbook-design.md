# Labe5 – zpěvník: design

Vychází ze schváleného zadání `instructions/zadani.md` (co aplikace dělá a proč). Tento dokument říká, **jak** se postaví. Kde jsem se rozhodl já, je to označeno **[moje volba]**.

## Záměr

Osobní zpěvník pro hraní z telefonu/tabletu, který funguje offline. Data (písně, autoři, playlisty) jsou v repu jako Markdown, build z nich dělá statickou SPA. Repo je veřejné, ale texty a akordy jsou cizí díla, proto jsou v repu zašifrované a odemykají se gestem (jako články v `../abduh`).

**Cíl:** písně se přidávají třemi cestami (ručně, skill, Web Clipper→skill), 98 písní z `export-playlist.xml` se migruje, appka běží na telefonu bez sítě.
**Mimo rozsah:** viz zadání (editace v UI, účty, synchronizace, audio, tabulatury, uživatelské playlisty).
**Anti-cíl:** v gitu nesmí skončit nic čitelného z textů; aplikace nesmí po aktualizaci dat tiše ztratit offline cache; skill nesmí „opravovat“ zdroj.

## Přístupy (zvážené)

| | Přístup | Výhody | Nevýhody |
|---|---|---|---|
| **A** | **Adaptace abduh**: vanilla SPA + hash router + `data.json`, k tomu service worker | ověřená architektura, stejný stack a skripty, sdílený kryptomodul, jde to rychle | abduh nemá PWA, SW je nový |
| B | Předrenderované HTML stránky per píseň | rychlý první vykreslení | nesedí s šifrováním (text se musí dešifrovat v prohlížeči), víc buildu bez přínosu |
| C | Backend/DB | dynamika | zadání chce statiku, offline a jen čtení |

**Zvoleno A** (zadání říká „velmi podobné jako abduh“). B a C kolidují s šifrováním a se statickým hostingem.

## Struktura repa

```
labe5-data/
  songs/<slug>.md          # COMMIT: frontmatter + zašifrovaný text (pole `text`)
  authors/<slug>.md        # name, aliases, sort
  playlists/<slug>.md      # name + seznam slugů písní
  tags/<slug>.md           # name
  _templates/song.md
  _meta/salt               # COMMIT: pevná sůl pro odvození klíče (není tajná)
  songs-src/<slug>.md      # GITIGNORE: čitelný originál (frontmatter + ChordPro)
  Clippings/               # GITIGNORE: surové clipy z Obsidian Web Clipperu
public/
  index.html, css/, fonts/, icons/, manifest.webmanifest
  app/                     # SPA moduly (main, router, store, search, views/, ui/)
  app/chord/               # sdílené moduly běžící v Node i prohlížeči
  data.json, sw.js, precache.json   # generuje build
scripts/
  build.js seal.js unseal.js migrate.js serve.js add-song.js
  lib/ (entity-file, validate, build-data, slug, chordpro-align, notation, clipping …)
tests/                     # node --test
.claude/skills/labe5-add, labe5-clippings
docs/superpowers/{specs,plans}
```

Čitelný originál je jen lokální (gitignore). Z veřejného repa jde kdykoli obnovit příkazem `npm run unseal` (vyžaduje gesto), takže ztráta stroje neznamená ztrátu textů.

## Zápis písně a akordy

### Soubor písně

Zdroj `songs-src/<slug>.md` je frontmatter podle zadání + tělo v ChordPro. `npm run seal` z něj vyrobí `songs/<slug>.md`: stejný frontmatter + `text: v2.<iv>.<šifra>`. Seal přepisuje jen změněné písně (porovnání s `unseal` výsledkem), aby diffy v gitu byly malé. **[moje volba]**

Slug = slug titulku; při kolizi přípona podle prvního autora, pak číslo.

### Notace akordů (modul `app/chord/notation.js`, sdílený)

- rozpoznání: kořen `C C# D Es E F F# G As A B H` (+ přijímá `Eb Ab Bb Db Gb`, `Cis`… jen při importu → normalizace), moll `mi`, přívěsky `7 maj7 6 9 sus sus4 add9 dim aug`, basová nota `/F#`; složené (`Ami7`, `D7/F#`, `Cadd9`, `F#mi7`)
- kanonický zápis: křížky a `Es As B H`, moll vždy `mi`
- `parseChord(s)` → `{root, quality, bass}` nebo `null`; `formatChord`; `transposeChord(chord, n)` (kořen i bas, stupnice `C C# D Es E F F# G As A B H`)
- build odmítne akord, který se nerozparsuje

### Parsování těla (`app/chord/chordpro.js`, sdílený)

Vstup text, výstup `[{type:'verse'|'chorus'|'bridge'|'plain', lines:[[{chord?, text}]]}]` + `{comment}`. Podporované direktivy: `sov/eov`, `soc/eoc`, `sob/eob`, `comment`. Neznámá direktiva je chyba buildu. Vykreslení segmentů `akord nad slabikou` řeší CSS (inline-block dvojice), zalamuje se po segmentech.

### Převod „akordy nad řádkem“ → ChordPro (`scripts/lib/chordpro-align.js`, jen Node)

Společný modul pro migraci a skilly. Algoritmus:

1. řádek je **akordový**, pokud po odstranění mezer sestává jen z tokenů `[...]`
2. akordový řádek + následující textový řádek: každý akord na sloupci `c` se vloží před znak `c` textu (sloupec se měří **před** odříznutím prefixu `1.`/`R.`); `c` za koncem textu → akord na konec; tabulátory se rozbalí na 8
3. akordový řádek následovaný akordovým/prázdným řádkem = instrumentální řádek `[C] [F] [G]`
4. prefix `N.` na začátku zahajuje `{sov}`, `R.`/`Ref.`/`R:` zahajuje `{soc}`; sekce končí prázdným řádkem; bloky bez značky zůstávají bez direktivy
5. repetice `[: … :]` se převedou na text `|: … :|` mimo akordové závorky; čárkové sledy `[G,D,Emi]` se rozdělí na jednotlivé akordy; hmaty/tabulatury (`[x02210]`) a nerozparsovatelné závorky se **nepřevádějí** a jdou do reportu

Modul má golden testy na reálných písních z XML (min. 10 různých vzorů: sloka+refrén, instrumentální řádek, repetice, akord za koncem řádku).

## Migrace z XML

`npm run migrate -- instructions/export-playlist.xml`, jednorázově, deterministicky, bez AI:

1. načte `<song>` (XML parser, např. `fast-xml-parser`, nebo úzká regexová extrakce CDATA; rozhodne builder)
2. autory sjednotí přes `scripts/author-aliases.json` (kanonické jméno, `sort`, aliasy, vyřazené „kategorie“ typu *Rock*)
3. `songtext` → `chordpro-align` → normalizace akordů tabulkou (`Am→Ami`, `ami→Ami`, `Eb→Es`, `Bb→B`, …)
4. nejednoznačné `B`: pokud píseň jinde obsahuje `H`/`Hmi`, bere se jako české B; jinak se **ponechá a jde do reportu** (pozor: anglické B = české H)
5. `groupname` → `source`, `step` → `transpose`, `youtube` → `youtube`; playlist `Export` se ignoruje
6. zapíše `songs-src/` a rovnou zavolá `seal`; vytvoří `docs/migration-report.md` (neparsovatelné závorky, nejednoznačné B, nejisté zarovnání, sloučení autorů)

Report se projde ručně; opravy jdou do `songs-src/` a `seal`.

## Šifrování

- modul `app/crypto.js` (sdílený Node/prohlížeč), převzatý z `abduh/public/app/article-crypto.js` (PBKDF2-SHA256, 300 000 iterací → AES-256-GCM, gesto = kanonický zápis `0-1-2-5-8`, min. 4 body)
- **změna proti abduh [moje volba]:** abduh má sůl v každém blobu, takže odemknutí N písní = N× PBKDF2. Zde je jedna pevná sůl repa (`_meta/salt`) a klíč se odvodí **jednou**; blob je `v2.<iv>.<šifra>`. Jinak by odemknutí 98 písní na telefonu trvalo desítky vteřin.
- gesto je v lokálním `.env` (`LABE5_KEY`), v repu není; `seal`/`unseal`/migrace/skilly ho čtou odtud
- ochrana je slabá (≈390 tisíc kombinací), brání jen běžnému čtení a sběru; popsáno v dokumentaci

## Aplikace

### Moduly

`main.js` (start, téma, SW registrace), `router.js` (hash routy: `#/`, `#/songs/:slug`, `#/authors[/:slug]`, `#/playlists[/:slug]`, `#/tags[/:slug]`), `store.js` (data.json + odemčené texty v paměti), `search.js`, `filters.js` (A–Z, seskupení), `views/*`, `ui/*` (gesture mřížka převzatá z abduh, lišta písmen, toast), `chord/*` (sdílené).

### Odemykání a offline data **[moje volba]**

- `data.json` (frontmatter + šifrované bloby) a celá app jsou v cache service workeru; po instalaci je vše offline
- při prvním otevření textu se ukáže mřížka na gesto; klíč se odvodí jednou, dešifrují se všechny písně do paměti
- odvozený klíč se uloží jako **neextrahovatelný `CryptoKey` do IndexedDB** → příští spuštění odemkne tiše, bez gesta (důležité na pódiu); čitelný text se **nikdy nepersistuje**, žije jen v paměti stránky
- „Zamknout“ v hlavičce smaže klíč z IndexedDB a vyčistí paměť
- nová verze dat s jiným gestem/solí: dešifrování selže → zase se zeptá na gesto
- před odemknutím funguje seznam, filtr písmen, seskupení, hledání v názvu/autorovi; po odemknutí i fulltext (index se staví v paměti při startu, stovky písní)

### Service worker a aktualizace

- `build` vygeneruje `public/precache.json` (cesty + hash) a `public/sw.js` z šablony; název cache = hash obsahu (`labe5-<hash>`)
- install: precache všeho (shell, fonty, ikony, `data.json`); activate: smaže staré cache; po aktivaci appka ukáže toast „Nová verze, obnovit“ (žádné automatické přerušení hraní)
- strategie: cache-first pro celé precache; síť se používá jen pro kontrolu nové verze (`sw.js` s `updateViaCache: 'none'`) a pro YouTube odkaz
- při startu `navigator.storage.persist()`
- první instalace vyžaduje jednou síť

### Homepage

Velké hledací pole (autofocus, bez diakritiky), pod ním lišta `A B C … Č … Ch … Š … Ž … #`, přepínač seskupení `Název | Autor | Playlist`.

```
[ 🔍  Hledej píseň nebo autora…            ]
 A B C Č D E F G H Ch I J K L M …
 Seskupit: [Název] Autor  Playlist
 ── A ──────────────
  Abych tu žil          Michal Tučný
  Anděl                 …
```

- písmeno = první písmeno normalizovaného názvu; `Ch` jen když název začíná „ch“; číslice a ostatní → `#`; řazení `Intl.Collator('cs')`
- lišta ukazuje jen písmena s písněmi; filtr se kombinuje s hledáním i seskupením; stav (hledání, písmeno, seskupení) je v hashi (`#/?q=&l=&g=`), takže zpět v prohlížeči funguje
- skupiny: *Název* abecedně; *Autor* podle `sort` autora, píseň s víc autory je ve více skupinách; *Playlist* v pořadí playlistu, píseň může být ve více, ostatní v „Bez playlistu“

### Detail písně

Vykreslení z `chordpro.js`, ovládání: transpozice −1/+1 + reset + zobrazení tóniny (z `key` + posun), zapnout/vypnout akordy, velikost písma, Wake Lock, autoscroll, YouTube (jen online).

**Transpozice:** lokální posun se ukládá do `localStorage` klíč `labe5.t.<slug>` (jen celé číslo, −11…+11); výchozí `transpose` ze dat; reset maže lokální záznam. Ostatní lokální nastavení (téma, velikost písma, akordy zap/vyp) taky v `localStorage` pod `labe5.*`.

### Téma

Tokeny jako CSS custom properties na `:root[data-theme]`; inline skript v `<head>` nastaví `data-theme` před vykreslením (z `localStorage`, jinak `prefers-color-scheme`); přepínač v hlavičce. Tmavá varianta z `Ryoku-DESIGN.md`, světlá se odvodí a ověří kontrast WCAG 2.2 AA (text i akord proti pozadí ≥ 4.5:1). Akordy se liší od textu **barvou i tučností/polohou**, ne jen barvou.

## Přidávání dat

- `scripts/add-song.js <soubor|stdin>`: vezme plný zdroj (frontmatter + ChordPro nebo čistý text s akordy nad řádkem), pustí `chordpro-align` + normalizaci, zapíše `songs-src/`, spustí `seal`
- skill **`labe5-add`**: z pasted textu / URL / fotky vyrobí zdroj doslova (bez oprav), zavolá `add-song.js`
- skill **`labe5-clippings`**: pro každý soubor v `Clippings/` vytáhne název, autora, text s akordy, ověří duplicitu (podle slugu a `source`), zavolá `add-song.js`, **smaže clip**; při nejistém převodu clip nesmaže a vypíše důvod
- doporučená šablona Web Clipperu (v dokumentaci): název, `source`, `author`, tělo jako text

## Build a validace

`npm run build`: načte `songs/`, `authors/`, `playlists/`, `tags/`; validace = povinný `title`, unikátní slug, `text` je platný blob, odkazy (autoři, písně v playlistech, tagy) existují, aliasy autorů jsou jednoznačné; `data.json` obsahuje frontmatter + bloby, **žádný čitelný text**; vygeneruje `precache.json` a `sw.js`. Build **nikdy nečte `songs-src/`** (mohl by tak uniknout čitelný text do `public/`); test to hlídá.

## Testy (`node --test`)

notace a transpozice (včetně `H`, `B`, `Es`, basů), `chordpro` parser, `chordpro-align` golden testy z reálných dat, crypto (round-trip, špatné gesto, v2 blob), seal idempotence, build (žádný čitelný text v `data.json`, validace), migrace (nad malým XML vzorkem), router, filtry (A–Z, `Ch`, seskupení, české řazení), generování SW/precache, uložení transpozice.

## Závislosti

Jen `yaml` (+ případně XML parser pro jednorázovou migraci). Bez bundleru, bez frameworku.

## Co je na builderovi

XML parser vs. regex; přesná podoba CSS a tokenů světlého tématu; podrobnosti mřížky gesta (převzít z abduh); formát `author-aliases.json` a jeho naplnění z 62 zápisů; konkrétní ikony PWA; zpracování nestandardních akordů mimo vzor (nahlásit, nepřepisovat).
