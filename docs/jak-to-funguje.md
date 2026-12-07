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

Klíč se odvozuje z **gesta** (tahy po mřížce bodů, minimálně 4 body; kanonický zápis např. `0-1-2-5-8` – **jen příklad, nepoužívej ho jako skutečný klíč**). PBKDF2-SHA256 (300 000 iterací) s pevnou solí z `_meta/salt` dá klíč pro AES-256-GCM.

- **Na počítači:** gesto je v lokálním `.env` jako `LABE5_KEY=…` (ve stejném zápisu jako výše, příklad `0-1-2-5-8` jen ilustruje formát; soubor je v `.gitignore`, vzor je `.env.example`). Čtou ho `seal`, `unseal`, `migrate` a skilly. Gesto nikdy nevypisuj ani necommituj.
- **V aplikaci:** při prvním otevření textu (nebo přes lištu „Odemknout fulltext a písně") se ukáže mřížka a nakreslí se gesto. Odvozený klíč se uloží jako **neextrahovatelný `CryptoKey` do IndexedDB**, takže příští spuštění odemkne tiše, bez gesta (důležité na pódiu). Čitelný text se **nikdy nepersistuje**, žije jen v paměti stránky.
- **Zamknout** smaže uložený klíč a texty z paměti. Špatné gesto se jen odmítne. Gesto se ověřuje proti prvním 3 šifrovaným písním: stačí, když se dešifruje kterákoli z nich (jedna poškozená píseň tak nikoho nezamkne). Při nové verzi dat s jiným gestem nebo solí selžou všechny tři, uložený klíč se smaže a aplikace se zase zeptá. Data bez šifrovaných písní uložený klíč nemažou.

## seal / unseal

- `npm run seal` vezme `songs-src/*.md` a vyrobí `songs/*.md` se šifrovaným textem. Přepisuje jen změněné písně (diffy v gitu zůstávají malé).
- `npm run unseal` obnoví `songs-src/` z `songs/`.
- **Kontrola klíče:** `seal`, `unseal` i `add-song` před jakýmkoli zápisem dešifrují jednu existující píseň ze `songs/`. Nesedí-li gesto, skončí chybou „Špatné gesto / klíč neodpovídá existujícím písním" a nic nezapíšou (adresář tak nikdy nemá písně šifrované dvěma klíči). Kontrola se přeskočí jen tehdy, když ještě není zašifrovaná žádná píseň.
- **Sůl:** jakmile existují šifrované písně, sůl se jen čte a musí být platná (chybějící, prázdná nebo poškozená = chyba). Novou sůl vytvoří jen úplně první `seal` (nebo migrace) do prázdného `songs/`.

## Build

`npm run build` zvaliduje data (odkazy na autory/štítky/písně, `key` musí být akord, `transpose` −11..11, `capo` 0..12, text musí být šifrovaný blob) a vygeneruje `public/data.json`, `public/precache.json` a `public/sw.js`. `data.json` neobsahuje žádný čitelný text.

`sw.js` a `precache.json` jsou **generované a v `.gitignore`**. Proto:

- **`npm run build` musí být poslední krok před nasazením**, po jakékoli změně v `public/` nebo v datech.
- `npm run check` ověří, že `sw.js` a `precache.json` odpovídají aktuálnímu obsahu `public/` (nejsou zastaralé). Selže-li, spusť znovu `npm run build`.
- `public/data.json` (jen šifrované texty) se commitovat může i nemusí – je to rozhodnutí podle způsobu nasazení, `.gitignore` ho záměrně neřeší.
- **GitHub Pages „Deploy from a branch"** nasadí jen commitnuté soubory, tedy bez `sw.js` a `precache.json`. Je proto potřeba build v CI (`npm ci && npm run build && npm run check`, nasadit `public/`), nebo generované soubory před nasazením commitnout. CI workflow v repu zatím není.

## Přidání písní

- **Jednorázová migrace z XML** (`npm run migrate -- <export.xml> [--data <dir>] [--report <file>] [--dry-run]`; `--dry-run` nic nezapisuje, nepotřebuje gesto a report vypíše na stdout, jinak ho zapíše do `--report`) je jednorázový krok, který spouští vlastník dat nad prázdnými daty (v tomto repu zatím neproběhl); odmítne běžet nad už existujícími daty. Report migrace nikdy necituje text písní: obsah hranatých závorek ukáže jen jako krátký token (bez mezer, max. 12 znaků), jinak jen „(text, N znaků)". Zdrojový export je lokální (`instructions/export-playlist.xml`, v `.gitignore`).
- **Jedna píseň:** skill `labe5-add` (z vloženého textu, URL nebo fotky) volá `scripts/add-song.js`, který text převede do ChordPro a zašifruje.
- **Obsidian Web Clipper:** stránky s písněmi se uloží clipperem do `labe5-data/Clippings/` (gitignore). Clipper ukládá do složky `Clippings` ve vaultu, proto ta musí být právě `labe5-data/Clippings/` – buď je vaultem přímo `labe5-data/`, nebo je `Clippings` ve vaultu symlink na `labe5-data/Clippings/` (viz README). Skill `labe5-clippings` každý clip projde, vyřízne písničku a zařadí ji přes `add-song.js`.
- Soubory písní se ručně nepíšou.

## Lokální běh a fixture

`npm run serve` spustí statický server nad `public/` na `http://localhost:5173` (změna přes `PORT`). Server nikdy nevydá nic mimo `public/`.

`?fixture=1` (např. `http://localhost:5173/?fixture=1`) načte `public/dev/fixture.json`: 10 **vymyšlených** nešifrovaných písní (vč. „Ch…" a „Č…", víc autorů, 2 playlisty, píseň s `transpose`), aplikace je rovnou odemčená a tlačítko Zamknout se skryje. Slouží jen k vývoji a ukázkám; složka `public/dev/` je vyloučena z precache. Soubor generuje `node scripts/make-fixture.mjs`. Do fixture patří jen vymyšlené texty, nikdy skutečné písně.

## Aktualizace a offline

Service worker při instalaci stáhne celou aplikaci i `data.json` do cache, takže seznam i detail písně fungují bez sítě. Nová verze se jen ohlásí toastem „Nová verze, obnovit"; k přenačtení dojde až po klepnutí, takže se nikdy nepřeruší hraní. Nainstalovaná aplikace hledá novou verzi vždy, když se zase zobrazí.

Stavový řádek dole na stránce ukazuje **verzi dat** (zkrácený `meta.hash` z `data.json`) a stav offline: „offline připraveno", jakmile je service worker aktivní, a „offline", když zařízení nemá síť. V prohlížeči bez service workeru se ukáže jen verze dat.

## Písma a vzhled

- Nadpisy jsou Fraunces, text a ovládání Space Grotesk. Soubory `woff2` (latin + latin-ext, licence OFL, z Google Fonts) jsou ve `public/fonts/` a deklarované v `public/css/fonts.css`. Nic se nenačítá z internetu, vše je v precache a funguje offline.
- Barvy, velikosti písma, prostrkání a rámečky jsou tokeny v `public/css/tokens.css`. V `app.css` nejsou žádné barevné literály (hlídá `tests/design-css.test.js`) a kontrast hlídá `tests/contrast.test.js`.
- Číslované štítky sekcí a rámečky s rohovými značkami dělá `public/app/ui/frame.js` (`sectionLabel`, `frame`).
- Zrno na pozadí je `body::before`. Vypíná se při `prefers-reduced-motion`, `prefers-contrast: more` a `forced-colors`.

## Bezpečnostní limity šifrování

- Gesto má malý prostor (mřížka bodů), takže ho při znalosti soli a šifrovaných dat jde **hrubou silou prolomit**. PBKDF2 to zdržuje, ale nezabrání. Šifrování chrání před náhodným čtením a automatickým stahováním textů, ne před cíleným útočníkem.
- Sůl a názvy, autoři, playlisty, štítky a počty písní jsou veřejné.
- Kdo zná gesto, přečte vše. Při prozrazení nestačí gesto změnit: staré šifrované verze zůstávají v historii gitu.
- Odemčený text je v paměti stránky a na obrazovce; šifrování nechrání zařízení po odemknutí.
