# labe5

Offline-first zpěvník jako PWA (vanilla JS, ESM). Písně, autoři, playlisty a štítky jsou markdown soubory s YAML frontmatterem v `labe5-data/`.

Repo je **veřejné**: texty a akordy jsou cizí díla, proto jsou v repu **zašifrované** (odemykají se gestem). Podrobnosti: [docs/jak-to-funguje.md](docs/jak-to-funguje.md).

## Skripty

- `npm test` – testy (`node --test`)
- `npm run build` – sestaví `public/data.json`, `precache.json` a `sw.js`
- `npm run check` – ověří, že `sw.js` a `precache.json` nejsou zastaralé
- `npm run seal` / `npm run unseal` – zašifruje / odšifruje data (klíč `LABE5_KEY` z `.env`)
- `npm run migrate -- <export.xml> [--data <dir>] [--report <file>] [--dry-run]` – jednorázový import ze zpevnik.net XML exportu (`labe5-data/songs-src/`); už proběhl, znovu se nepoužívá
- `npm run serve` – lokální server na `http://localhost:5173` (`PORT` mění port); `?fixture=1` ukáže vymyšlená nešifrovaná data z `public/dev/fixture.json` (`node scripts/make-fixture.mjs` je znovu vygeneruje)
- `npm run add-song` – přidání písně (obvykle přes skill `labe5-add`)

## Nasazení

`sw.js` a `precache.json` jsou generované a v `.gitignore`. **`npm run build` musí být poslední krok před nasazením**; `npm run check` ověří, že jsou aktuální.

## Gesto a `.env`

Zkopíruj `.env.example` do `.env` a doplň `LABE5_KEY` (gesto v kanonickém zápisu, např. `0-1-2-5-8`, min. 4 body). `.env` se necommituje. V aplikaci se stejné gesto nakreslí v odemykacím dialogu; klíč se pak uloží v prohlížeči a příště se odemyká bez gesta.

## Přidávání písní

- skill `labe5-add` (text, URL, fotka)
- Obsidian Web Clipper → `labe5-data/Clippings/` → skill `labe5-clippings`
