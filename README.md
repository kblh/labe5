# labe5

Offline-first zpěvník jako PWA (vanilla JS, ESM). Písně, autoři, playlisty a štítky jsou markdown soubory s YAML frontmatterem v `labe5-data/`.

Repo je **veřejné**: texty a akordy jsou cizí díla, proto jsou v repu **zašifrované** (odemykají se gestem). Podrobnosti: [docs/jak-to-funguje.md](docs/jak-to-funguje.md).

## Skripty

- `npm test` – testy (`node --test`)
- `npm run build` – sestaví `public/data.json`, `precache.json` a `sw.js`
- `npm run check` – ověří, že `sw.js` a `precache.json` nejsou zastaralé
- `npm run seal` / `npm run unseal` – zašifruje / odšifruje data (klíč `LABE5_KEY` z `.env`)
- `npm run migrate -- <export.xml> [--data <dir>] [--report <file>] [--dry-run]` – jednorázový import ze zpevnik.net XML exportu (`labe5-data/songs-src/`); krok, který spouští vlastník dat jednou nad prázdnými daty (v tomto repu zatím neproběhl, viz [docs/jak-to-funguje.md](docs/jak-to-funguje.md#přidání-písní))
- `npm run serve` – lokální server na `http://localhost:5173` (`PORT` mění port); `?fixture=1` ukáže vymyšlená nešifrovaná data z `public/dev/fixture.json` (`node scripts/make-fixture.mjs` je znovu vygeneruje)
- `npm run add-song` – přidání písně (obvykle přes skill `labe5-add`)

## Nasazení

- `public/sw.js` a `public/precache.json` jsou **generované a v `.gitignore`**. **`npm run build` musí být poslední krok před nasazením** (po jakékoli změně v `public/` nebo v datech); `npm run check` ověří, že nejsou zastaralé.
- `public/data.json` vyrábí také `npm run build`. Zda se commituje, je **rozhodnutí podle způsobu nasazení** (obsahuje jen šifrované texty); `.gitignore` ho záměrně neřeší.
- **GitHub Pages „Deploy from a branch"** nasadí jen commitnuté soubory, tedy **bez `sw.js` a `precache.json`** (a bez `data.json`, není-li commitnutý) – aplikace by nefungovala offline. Je potřeba buď build krok v CI (např. GitHub Actions: `npm ci && npm run build && npm run check` a nasazení složky `public/`), nebo generované soubory před nasazením commitnout. CI workflow v repu zatím není.

## Gesto a `.env`

Zkopíruj `.env.example` do `.env` a doplň `LABE5_KEY` (gesto v kanonickém zápisu, min. 4 body; formát např. `0-1-2-5-8` – **jen příklad, nepoužívej ho jako skutečný klíč**). `.env` se necommituje. V aplikaci se stejné gesto nakreslí v odemykacím dialogu; klíč se pak uloží v prohlížeči a příště se odemyká bez gesta.

## Přidávání písní

- skill `labe5-add` (text, URL, fotka)
- Obsidian Web Clipper → `labe5-data/Clippings/` → skill `labe5-clippings`

### Nastavení Obsidian Web Clipperu

Web Clipper ukládá do složky `Clippings` **uvnitř Obsidian vaultu**. Aby clipy skončily v `labe5-data/Clippings/` (tam je čte skill `labe5-clippings`), musí složka `Clippings` vaultu ukazovat právě sem:

- buď otevři jako vault přímo `labe5-data/` (jeho složka `Clippings/` je pak `labe5-data/Clippings/`),
- nebo ve stávajícím vaultu vytvoř symlink, např. `ln -s /cesta/k/labe5/labe5-data/Clippings ~/Vault/Clippings`, a v šabloně clipperu nastav složku `Clippings`.

Doporučenou šablonu (vlastnosti `title`, `source`, `author`, `created`) popisuje skill [`labe5-clippings`](.claude/skills/labe5-clippings/SKILL.md). `labe5-data/Clippings/` je v `.gitignore`.
