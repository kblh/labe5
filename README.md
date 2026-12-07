# labe5

Offline-first zpěvník jako PWA (vanilla JS, ESM). Písně, autoři, playlisty a štítky jsou markdown soubory s YAML frontmatterem v `labe5-data/`.

## Skripty

- `npm test` – testy (`node --test`)
- `npm run build` – sestaví data a aplikaci
- `npm run seal` / `npm run unseal` – zašifruje / odšifruje data (klíč `LABE5_KEY` z `.env`)
- `npm run migrate` – import ze zdrojových písní (`labe5-data/songs-src/`)
- `npm run serve` – lokální server
- `npm run add-song` – přidání písně

Zkopíruj `.env.example` do `.env` a doplň `LABE5_KEY`.
