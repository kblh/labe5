# Jak to funguje

Labe5 je osobní zpěvník jako offline PWA (vanilla JS, ESM, žádný framework). Repo je **veřejné**, ale písně jsou cizí autorská díla, takže **texty a akordy jsou v repu zašifrované**. Čitelné jsou jen názvy, autoři, playlisty a štítky.

## Data

Vše je v `labe5-data/` jako Markdown s YAML frontmatterem:

```
labe5-data/
  songs/<slug>.md      # frontmatter + text: v2.<iv>.<šifra>  (zašifrovaný text, commit)
  authors/ playlists/ tags/
  _templates/song.md
  _meta/salt           # pevná sůl pro odvození klíče (není tajná, commit)
  songs-src/<slug>.md  # čitelný originál (frontmatter + ChordPro), GITIGNORE
  Clippings/           # surové clipy z Obsidian Web Clipperu, GITIGNORE
```

Čitelný originál `songs-src/` je jen lokální. Z veřejného repa ho kdykoli obnoví `npm run unseal` (vyžaduje gesto), takže ztráta stroje neznamená ztrátu textů.

Text písně je ChordPro (akordy v hranatých závorkách, `[Am]slovo`). Zápis akordů je český (`H`, `B`, `Es`…); import z jiných zápisů (`Bb`, `Cis`, akordy nad textem) normalizuje skript.

## Gesto a klíč (`LABE5_KEY`)

Klíč se odvozuje z **gesta** (tahy po mřížce bodů, kanonický zápis např. `0-1-2-5-8`, minimálně 4 body). PBKDF2-SHA256 (300 000 iterací) s pevnou solí z `_meta/salt` dá klíč pro AES-256-GCM.

- **Na počítači:** gesto je v lokálním `.env` jako `LABE5_KEY=0-1-2-5-8` (soubor je v `.gitignore`, vzor je `.env.example`). Čtou ho `seal`, `unseal`, `migrate` a skilly. Gesto nikdy nevypisuj ani necommituj.
- **V aplikaci:** při prvním otevření textu (nebo přes lištu „Odemknout fulltext a písně") se ukáže mřížka a nakreslí se gesto. Odvozený klíč se uloží jako **neextrahovatelný `CryptoKey` do IndexedDB**, takže příští spuštění odemkne tiše, bez gesta (důležité na pódiu). Čitelný text se **nikdy nepersistuje**, žije jen v paměti stránky.
- **Zamknout** smaže uložený klíč a texty z paměti. Špatné gesto se jen odmítne. Při nové verzi dat s jiným gestem nebo solí dešifrování selže a aplikace se zase zeptá.

## seal / unseal

- `npm run seal` vezme `songs-src/*.md` a vyrobí `songs/*.md` se šifrovaným textem. Přepisuje jen změněné písně (diffy v gitu zůstávají malé).
- `npm run unseal` obnoví `songs-src/` z `songs/`.

## Build

`npm run build` zvaliduje data (odkazy na autory/štítky/písně, `transpose` −11..11, `capo` 0..12, text musí být šifrovaný blob) a vygeneruje `public/data.json`, `public/precache.json` a `public/sw.js`. `data.json` neobsahuje žádný čitelný text.

`sw.js` a `precache.json` jsou **generované a v `.gitignore`**. Proto:

- **`npm run build` musí být poslední krok před nasazením**, po jakékoli změně v `public/` nebo v datech.
- `npm run check` ověří, že `sw.js` a `precache.json` odpovídají aktuálnímu obsahu `public/` (nejsou zastaralé). Selže-li, spusť znovu `npm run build`.

## Přidání písní

- **Jednorázová migrace z XML** (`npm run migrate -- <export.xml> [--data <dir>] [--report <file>] [--dry-run]`; `--dry-run` nic nezapisuje, nepotřebuje gesto a report vypíše na stdout, jinak ho zapíše do `--report`) proběhla jednou a nepočítá se s jejím opakováním; odmítne běžet nad už existujícími daty. Zdrojový export je lokální (`instructions/export-playlist.xml`, v `.gitignore`).
- **Jedna píseň:** skill `labe5-add` (z vloženého textu, URL nebo fotky) volá `scripts/add-song.js`, který text převede do ChordPro a zašifruje.
- **Obsidian Web Clipper:** stránky s písněmi se uloží clipperem do `labe5-data/Clippings/` (gitignore). Skill `labe5-clippings` každý clip projde, vyřízne písničku a zařadí ji přes `add-song.js`.
- Soubory písní se ručně nepíšou.

## Lokální běh a fixture

`npm run serve` spustí statický server nad `public/` na `http://localhost:5173` (změna přes `PORT`). Server nikdy nevydá nic mimo `public/`.

`?fixture=1` (např. `http://localhost:5173/?fixture=1`) načte `public/dev/fixture.json`: 10 **vymyšlených** nešifrovaných písní (vč. „Ch…" a „Č…", víc autorů, 2 playlisty, píseň s `transpose`), aplikace je rovnou odemčená a tlačítko Zamknout se skryje. Slouží jen k vývoji a ukázkám; složka `public/dev/` je vyloučena z precache. Soubor generuje `node scripts/make-fixture.mjs`. Do fixture patří jen vymyšlené texty, nikdy skutečné písně.

## Aktualizace a offline

Service worker při instalaci stáhne celou aplikaci i `data.json` do cache, takže seznam i detail písně fungují bez sítě. Nová verze se jen ohlásí toastem „Nová verze, obnovit"; k přenačtení dojde až po klepnutí, takže se nikdy nepřeruší hraní. Nainstalovaná aplikace hledá novou verzi vždy, když se zase zobrazí.

## Bezpečnostní limity šifrování

- Gesto má malý prostor (mřížka bodů), takže ho při znalosti soli a šifrovaných dat jde **hrubou silou prolomit**. PBKDF2 to zdržuje, ale nezabrání. Šifrování chrání před náhodným čtením a automatickým stahováním textů, ne před cíleným útočníkem.
- Sůl a názvy, autoři, playlisty, štítky a počty písní jsou veřejné.
- Kdo zná gesto, přečte vše. Při prozrazení nestačí gesto změnit: staré šifrované verze zůstávají v historii gitu.
- Odemčený text je v paměti stránky a na obrazovce; šifrování nechrání zařízení po odemknutí.
