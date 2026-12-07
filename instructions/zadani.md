# Labe5 - zpěvník

Osobní zpěvník: písně s texty a akordy, určený k hraní z telefonu/tabletu, **plně funkční offline**.

## Principy (stejně jako abduh)

- SPA: vanilla JS, CSS, HTML, bez frameworku a bez bundleru
- data jsou v repu jako Markdown soubory (YAML frontmatter + tělo), build je slepí do statického webu (`data.json` + app)
- aplikace je jen pro čtení, žádný zápis z UI
- **offline-first**: PWA se service workerem, po první návštěvě běží celá bez sítě (app shell i všechna data jsou v cache; písní jsou stovky, ne tisíce, takže se cachuje všechno najednou)
- vzor architektury: `../abduh` (struktura `scripts/`, build, serve, testy, skill pro přidávání dat)

## Datový model

### song (základní entita)

Soubor `labe5-data/songs/<slug>.md`:

```markdown
---
title: Boty z kůže toulavejch psů
authors: [Michal Tučný]             # odkazy na entity author
key: C                              # původní tónina (volitelné)
capo:                               # volitelné
transpose: 0                        # preferovaný posun v půltónech (volitelné; v XML `step`)
tags: []
source: https://...                 # odkud pochází
youtube:                            # odkaz na nahrávku (volitelné)
---

{sov}
Tenkrát [C]končila [C7]válka, když [F]spatřil jsem svět,
já sotva nohama [Ami]plet, když mně byl [G]jeden rok.
{eov}

{soc}
Tak [Dmi]fidlej a hraj jen pro ty, co maj
{eoc}
```

Jazyk písně se neeviduje (v datech je vše česky).

### author

`labe5-data/authors/<slug>.md`: `name`, `aliases` (varianty zápisu z importů; stejný princip jako `bands` v abduh). Píseň může mít víc autorů/interpretů. Detail autora = seznam jeho písní. Zobrazované jméno ve tvaru „Jméno Příjmení“, řazení podle příjmení (rozhodnutí v designu, dnes jsou data smíšená: „Novák Petr“ vs. „Petr Spálený“).

### playlist

`labe5-data/playlists/<slug>.md`: `name` + uspořádaný seznam odkazů na písně (wikilinky nebo slugy). Playlisty jsou data v repu (ne stav v prohlížeči), tvoří se ručně nebo skillem. Píseň může být ve více playlistech i v žádném.

### tag

Volný štítek na písni. Alba, země, styly jsou mimo rozsah.

## Zápis písně: ChordPro + česká notace

Tělo písně je **ChordPro**: akordy inline v hranatých závorkách těsně před slabikou (`[Ami]`), sekce direktivami `{sov}/{eov}` (sloka), `{soc}/{eoc}` (refrén), případně `{sob}/{eob}` (bridge) a `{comment: ...}`. Metadata (`title`, `key`, `capo`) jsou ve frontmatteru, ne v těle, ať se nedublují. Tělo zůstává kompatibilní s ostatními ChordPro aplikacemi.

**Notace akordů je česká:**

- základní tóny: `C C# D Es E F F# G As A B H` – tedy **H** (anglické B) a **B** (anglické Bb); kanonické jsou křížky a `Es`, `As`, `B` (ne `Eb`, `Ab`, `Bb`)
- moll se píše `mi` (`Ami`, `Hmi`, `F#mi`), ne `m`
- přívěsky: `7`, `maj7`, `6`, `9`, `sus`, `sus4`, `add9`, `dim`, `aug`, `Ami7`, basová nota za lomítkem (`D7/F#`)
- transpozice a rozpoznávání akordů znají přesně tuto notaci; build odmítne neparsovatelný akord

## Zdrojová data: `instructions/export-playlist.xml`

Základ naší databáze, **98 písní** z aplikace Zpěvník (InetSongDb). Zjištěno:

- na píseň: `ID`, `title`, `author` (+ `authorId`), `songtext`, `groupname`, volitelně `step` (16×, posun -12…+24) a `youtube` (5×); `lang` je všude `cz`
- `groupname` / `source_type` je zdroj písně (akordy_texty 30, supermusic 22, velky_zpevnik 21, zpevnikwz 10, agama 7, pisnicky_akordy 5, brnkni 3) → půjde do `source`
- jediný playlist `Export` obsahuje všech 98 písní, takže nenese žádnou informaci; při migraci ho **nepřenášíme**, playlisty si uděláme znovu
- 62 různých zápisů autora, ale hodně duplicit: *Michal Tučný* / *Tučný Michal* / *Tučný, Michal / Fešáci*, *Žbirka Miro* / *Žbirka, Miroslav*, *Vlasta Redl* / *Redl*, *Ricchi e poveri* / *Ricci e Poveri*; `authorId` sjednocuje jen část (např. `tucny-michal-fesaci`). Pár „autorů“ je ve skutečnosti kategorie (*Rock*, *Táborová klasika*, *Balada pro banditu*). Potřeba tabulka aliasů (`author-aliases.json`) a ruční revize
- **text už obsahuje akordy v závorkách, ale na samostatném řádku nad textem** (`[C]        [F]` nad `1. Kapsy mám,`). Pozice akordu = sloupec, takže převod na inline ChordPro je zarovnání akord→slabika. Čísla slok `1.`, `2.` a `R.` se mění na `{sov}`/`{soc}`
- česká notace je v datech už převážně přítomna (`Ami` 246×, `Emi`, `Hmi`, `H`), ale míchá se s anglickou (`Am` 50×, `Em`, `Dm`, malá písmena `ami`, `dmi`) a s `B7` / `B` / `Bb` / `As` / `Eb`
- šum, který import nesmí slepě převzít: závorky použité jako repetice (`[: ... :]`), čárkou oddělené sledy akordů (`[G,D,Emi,C,D,G]`), tabulatury a hmaty (`[x02210]`, `[D5+(xx4332)]`), prázdné `[]`, text uvnitř závorek, `(D7)`

**Migrace** (`npm run migrate`) je deterministická, bez AI, a vyrobí **report** k ruční revizi (jako `docs/migration-report.md` v abduh):

- normalizace akordů tabulkou: `Am→Ami`, `ami→Ami`, `Eb→Es`, `Ab→As`, `Bb→B`, `Em7→Emi7`…
- **nejednoznačné `B`** (anglické B = české H, nebo české B?): pokud písnička jinde používá `H`, bere se jako české B, jinak jde do reportu
- neparsovatelné závorky a řádky s nejistým zarovnáním do reportu, ne do dat
- slučování autorů podle aliasů, `step` → `transpose`

## Funkce aplikace

### Homepage

- **velké vyhledávací pole** nahoře, hned zaměřené; hledá bez ohledu na diakritiku a velikost písmen v názvu a autorovi (v textu až po odemknutí, viz Hostování)
- pod ním **lišta písmen A B C D … (včetně Č, Š, Ž, Ch dle české abecedy)** pro rychlé filtrování podle začátku názvu; klepnutí znovu zruší; písmena bez písní jsou potlačená
- **přepínač seskupení**: *Název* (abecedně, výchozí) / *Autor* / *Playlist*; skupiny mají hlavičku, v módu *Playlist* se zachovává pořadí z playlistu a píseň se může objevit ve více skupinách
- řazení podle české kolace (`Intl.Collator('cs')`)
- filtr písmen a hledání se kombinují se seskupením

### Transpozice

- v detailu písně tlačítka −1 / +1 půltón, zobrazení aktuální tóniny (z `key` + posun) a reset na původní
- posun se aplikuje na všechny akordy včetně basů (`D7/F#`) v české notaci (kanonický zápis `Es`, `As`, `B`, `H`; viz výše)
- **zařízení si pamatuje poslední transpozici každé písně** lokálně (`localStorage`, klíč podle slug písně); při dalším otevření se obnoví
- výchozí hodnota, když zařízení nic nemá: `transpose` ze dat (v XML `step`), jinak 0
- lokální posun je jen stav zařízení, do dat se nikdy nezapisuje; reset vrací na `transpose` z dat a lokální záznam maže
- změna slugu písně lokální posun osiří, což je přijatelné

### Ostatní stránky

- seznam autorů a detail autora, seznam playlistů a detail playlistu, tagy
- **detail písně**: text s akordy, zapnutí/vypnutí akordů, velikost písma, zámek obrazovky proti zhasnutí (Wake Lock), volitelný autoscroll, odkaz na YouTube (jen když je síť)
- instalovatelné na plochu telefonu, indikace verze dat a stavu cache offline

### Vzhled a téma

- **dark / light theme**: výchozí podle `prefers-color-scheme`, ruční přepínač v hlavičce, volba v `localStorage`, bez bliknutí při načtení (téma se nastaví před vykreslením)
- obě témata ze sady sémantických tokenů (CSS custom properties), bez hardcoded barev v komponentách
- podklad `instructions/Ryoku-DESIGN.md` (tokenový design, WCAG 2.2 AA, stavy komponent, focus-visible, kontrast); Ryoku popisuje jen tmavou variantu, **světlou je potřeba odvodit** a ověřit kontrast
- priorita je čitelnost textu a akordů na malém displeji za špatného světla (jeviště, táborák); akordy musí být odlišitelné od textu i bez barvy

## Plnění daty

1. **Ručně** – vytvořím `.md` soubor podle šablony `labe5-data/_templates/song.md`.
2. **Skill `labe5-add`** – zadám název/autora/text (vložený, z URL, z fotky), skill ho zformátuje do ChordPro, převede českou notaci a uloží. Zdroj bere doslova, **žádné opravy textu ani akordů** nad rámec převodu notace/formátu.
3. **Obsidian Web Clipper** → `labe5-data/Clippings/` (surový clip). Skill `labe5-clippings` projde složku, z každého clipu vytáhne název, autora, text a akordy, vytvoří `songs/*.md`, ověří duplicity a **zpracovaný clip smaže**.
4. **Jednorázová migrace** z `export-playlist.xml` (viz výše).

Společný převodník (akordy nad řádkem → inline ChordPro, normalizace notace) je jeden modul v `scripts/lib/`, který používá migrace i skilly.

## Build

`npm run build`: validace (povinný `title`, unikátní slug, parsovatelné akordy, odkazy na autory a písně z playlistů) → `public/data.json` + `public/sw.js` s verzí cache odvozenou z hashe dat → každá změna dat vyvolá aktualizaci cache. Dále `npm test`, `npm run serve`, jako v abduh.

## Hostování a autorská práva

- statický hosting (GitHub Pages nebo podobně), repo je **veřejné**
- texty a akordy jsou cizí díla, proto stejný mechanismus jako články v abduh: plný text písně je v repu **zašifrovaný** (PBKDF2-SHA256 → AES-256-GCM, klíč z gesta v 9bodové mřížce, gesto v lokálním `.env`, kryptomodul sdílený mezi Node a prohlížečem – lze převzít z `abduh/public/app/article-crypto.js`)
- při prvním použití appky uživatel zadá gesto, text se odemkne a aby fungoval offline, uloží se do zařízení; v repu zůstává jen frontmatter (název, autoři, tagy…)
- čitelné originály jsou v gitignorované složce (obdoba `articles-text/`)
- ochrana není silná (jen proti běžnému čtení a automatickému sběru), stejně jako v abduh
- důsledek: fulltext v textech funguje až po odemknutí, index se staví na klientu z odemčených dat; seznam, filtr písmen a seskupení fungují vždy
- k doladění v designu: kde odemčená data v zařízení leží (IndexedDB dešifrovaná, nebo šifrovaná a klíč jen v paměti)
- plus: migrace z XML musí čitelný text hned šifrovat, do gitu nesmí nic čitelného

## Mimo rozsah

- editace písní v aplikaci, uživatelské účty, synchronizace mezi zařízeními
- oblíbené a uživatelské playlisty v prohlížeči (později; playlisty jsou zatím data v repu); jediný lokální stav je téma a transpozice písní
- audio přehrávač, tabulatury, diagramy hmatů
- stahování ze stránek na pozadí (jen Clipper → skill)
- opravy chyb ve zdrojových textech a akordech

## Rozhodnutí z konverzace

- hostování: statické; repo veřejné, texty šifrované a odemykané gestem
- zpracované clippingy se mažou
- formát: ChordPro, česká notace akordů (H, B = Bb, `mi`)
- homepage: velké hledání, lišta A–Z, seskupení Název / Autor / Playlist; dark/light theme
