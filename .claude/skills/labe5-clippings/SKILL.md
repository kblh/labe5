---
name: labe5-clippings
description: Zařadí písničky uložené Obsidian Web Clipperem (labe5-data/Clippings/) do zpěvníku labe5. Použij na „zpracuj Clippings", „zařaď clippingy", „zpracuj stažené písničky", „/labe5-clippings".
---

# labe5-clippings

Zpracuje složku `labe5-data/Clippings/` (stránky s písničkami uložené Web Clipperem) a každou zařadí přes `scripts/add-song.js`. Nic necommituj. Soubory nikdy nepiš ručně.

**Text písničky je cizí autorské dílo.** Gesto (`LABE5_KEY`) nikdy nevypisuj; necituj delší části textu.

## Postup

1. **Předpoklady:** `.env` s `LABE5_KEY` a `labe5-data/_meta/salt`. Chybí-li, zastav a řekni to uživateli.
2. **Seznam:** `ls labe5-data/Clippings/*.md`. Prázdná složka = hotovo.
3. **U každého souboru:**
   - Načti ho přes `parseClipping` (`scripts/lib/clipping.js`) → `{title, source, author, body}`. Bez frontmatteru je `title` i `author` `null` a `body` je celý soubor.
   - **Vytáhni jen písničku** (text s akordy) z `body`. Tělo stránky může obsahovat navigaci, reklamy, komentáře, jiné písničky; vezmi jen text písničky. **Nic neopravuj ani nepřepisuj**, jen vyřízni. Výřez ulož do dočasného souboru (např. `/tmp/clip-song.txt`).
   - **Název a autor:** z frontmatteru (`title`, `author`), jinak ze stránky. Název očisti jen od zjevného doplňku webu (např. „– akordy"), jinak ho nech. Není-li to jasné, zeptej se uživatele.
   - **Zařaď:**
     ```
     node scripts/add-song.js --title "Název" --author "Jméno" --source "<source>" --file /tmp/clip-song.txt
     ```
   - **Úspěch** (skript skončil s kódem 0) → clip smaž (`rm`) a dočasný soubor také. Nahlas i případné `issues` a `new author` (viz `labe5-add`); `ambiguous B` se bere jako české B (= Bb), neptej se na něj, jen to uveď. Jen když uživatel předem řekl, že jde o mezinárodní zápis (B = H), řiď se `labe5-add`; clip se smaže i tak, upozornění jsou jen informace pro uživatele.
   - **Chyba** (skript vyhodil chybu, např. duplicita podle `source` nebo názvu a autora) → **clip ponech** a uveď důvod.
4. **Shrň:** co se zařadilo (slug, počet problémů a jejich druhy), co se přeskočilo a proč, noví autoři (u `ambiguous B` jen poznámka, že se počítá s českým B). Doporuč `npm run seal` a `npm run build`.

## Doporučená šablona Web Clipperu

- **Složka:** clipper ukládá do složky `Clippings` uvnitř Obsidian vaultu. Ta musí být `labe5-data/Clippings/` – buď je vaultem přímo `labe5-data/`, nebo je `Clippings` ve vaultu symlink na `labe5-data/Clippings/` (`ln -s /cesta/k/labe5/labe5-data/Clippings <vault>/Clippings`). Jinak clipy skončí jinde a tento skill je nenajde.
- Název šablony: `labe5 písnička`; chování: uložit do složky `Clippings` ve vaultu.
- Vlastnosti (frontmatter):
  - `title` = `{{title}}`
  - `source` = `{{url}}`
  - `author` = `{{author}}`
  - `created` = `{{date}}`
- Obsah: `{{content}}` jako prostý text / Markdown (ne HTML), aby se zachovaly mezery mezi akordy a textem.

## Pozor

- Žádný commit, žádné gesto, žádné dlouhé citace.
- Clip smaž **až po úspěšném** `add-song`; při chybě ho nech.
- `labe5-data/Clippings/` je gitignorované; nespouštěj nic proti jiné složce.
