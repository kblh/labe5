---
name: labe5-add
description: Přidá písničku s akordy do zpěvníku labe5 z vloženého textu, URL nebo fotky stránky zpěvníku. Použij na „přidej písničku", „přidej song", „přidej z URL", „přepiš z fotky zpěvníku", „přidej do zpěvníku", „/labe5-add".
---

# labe5-add

Přidá jednu písničku do `labe5-data/` přes `scripts/add-song.js`. Soubory nikdy nepiš ručně. Nic necommituj.

**Text písničky je cizí autorské dílo.** Gesto (`LABE5_KEY` v `.env`) nikdy nevypisuj ani nezobrazuj; texty necituj zpět uživateli ani do shrnutí (nanejvýš pár slov).

## Postup

1. **Předpoklady:** existuje `.env` s `LABE5_KEY` a `labe5-data/_meta/salt` (vzniká při `npm run seal`). Chybí-li, zastav a řekni to uživateli (gesto si vybírá on).
2. **Vstup:** vložený text, URL (načti stránku, vezmi jen písničku, ne navigaci a komentáře), nebo foto stránky zpěvníku (přepiš věrně).
3. **Surový text přepiš doslova** do dočasného souboru (např. `/tmp/song.txt`; po použití smaž). **Nic neopravuj** (ani text, ani akordy, ani překlepy) a nic ručně nepřevádět: akordy nad textem, anglický zápis (`Am`, `Bb`, `F#m`) i ostatní úpravy normalizuje skript. U fotky přepisuj jen to, co je na ní; nejasné místo nehádej, zeptej se.
4. **Název a autor(i):** zjisti ze vstupu. Není-li to jasné, **zeptej se uživatele**; nevymýšlej. Víc autorů = víc `--author`. Zdrojová URL jde do `--source`; volitelně `--key`, `--capo`, `--tag`, `--youtube`.
5. **Zařaď:**
   ```
   node scripts/add-song.js --title "Název" --author "Jméno Příjmení" --source "https://…" --file /tmp/song.txt
   ```
   (nebo text na stdin: `node scripts/add-song.js … < /tmp/song.txt`). Vypíše `added <slug> (N issues)`, druhy problémů, `ambiguous B` a `new author: …`.
6. **Nahlas uživateli:**
   - slug a počet problémů s jejich druhy (`mid-word`, `overhang`, `tablature`, `unparsable` …) a že text je potřeba případně zkontrolovat v `labe5-data/songs-src/<slug>.md`;
   - **stray-chord / untransposable:** řádek akordů zůstal jako text, nebo se akord nedá transponovat. Skript vypíše čísla řádků ve vstupu. Uveď je zvlášť a výrazně a řekni, že se ta místa netranspozují a je potřeba je opravit ve vstupu; `songs-src` ručně neupravuj.
   - **ambiguous B:** píseň používá `B` bez `H`. Počítá se s českým B (= Bb), takže se **neptej** a nic neupravuj; stačí zmínit, že to tak je. Pokud uživatel předem řekl, že vstup je v mezinárodním zápisu (B = H), pak (a jen tehdy) `B` ve zdroji převeď na `H` podle jeho pokynu;
   - **new author:** založil se nový autor podle zadaného jména; zeptej se, zda nejde o variantu známého autora (pak přidat alias do `scripts/author-aliases.json`).
7. **Chyba** (duplicita podle `source` nebo názvu a autora, chybějící salt) → nic se nezapsalo; vysvětli a zeptej se, co dál.
8. Následně uživateli doporuč `npm run seal` (přezašifrování po ručních úpravách zdrojů) a `npm run build` (přegenerování `data.json`); spusť je jen na požádání.

## Pozor

- Žádný commit, žádné gesto na výstupu, žádné dlouhé citace textu.
- Dočasné soubory s textem po použití smaž; `labe5-data/songs-src/` je gitignorované, `songs/` je šifrované.
- Nikdy nespouštěj proti jiné složce než `labe5-data/`, pokud o to uživatel nepožádá (`--data-dir`).
