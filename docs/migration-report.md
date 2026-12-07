# Migrace z XML – report

Vygenerováno `npm run migrate`. Obsahuje jen názvy písní, jména autorů, akordy a počty – žádné texty.

## Počty

| | |
|---|---|
| písně | 98 |
| autoři (soubory) | 56 |
| nenamapovaní autoři | 0 |
| písně bez autora | 3 |
| písně s transpozicí | 11 |
| písně s YouTube | 5 |
| písně s problémy importu | 71 |
| nejednoznačné B | 5 |
| písně se ztracenými akordy | 0 |
| zapečetěno (zapsáno / beze změny) | 98 / 0 |

## Nenamapovaní autoři

Nejsou v `scripts/author-aliases.json`; založeni podle zápisu v XML.

_žádné_

## Vyřazení pseudo-autoři

Kategorie nebo názvy písní v poli autor; píseň autora nemá (skutečný autor se nedomýšlí).

- Rock (Nothing else matters)
- Balada pro banditu (Zabili, zabili)
- Táborová klasika (Zelený pláně)

## Sloučení a přejmenování autorů

- `michal-tucny` Michal Tučný ← „Tučný, Michal / Fešáci“, „Michal Tučný“, „Tučný Michal“
- `miroslav-zbirka` Miroslav Žbirka ← „Žbirka Miro“, „Žbirka, Miroslav“
- `karel-kryl` Karel Kryl ← „Kryl Karel“
- `petr-novak` Petr Novák ← „Novák Petr“
- `greenhorns` Greenhorns ← „Greenhorns (Zelenáči)“
- `petr-kalandra` Petr Kalandra ← „Kalandra Petr“
- `vlasta-redl` Vlasta Redl ← „Redl“, „Vlasta Redl“
- `pavel-bobek` Pavel Bobek ← „Bobek Pavel“
- `r-e-m` R.E.M. ← „R.E.M“
- `alexandra-burke` Alexandra Burke ← „Burke Alexandra“
- `marta-kubisova` Marta Kubišová ← „Kubišová Marta“
- `jiri-schelinger` Jiří Schelinger ← „Schelinger Jiří“
- `ricchi-e-poveri` Ricchi e Poveri ← „Ricchi e poveri“, „Ricci e Poveri“
- `jakub-smolik` Jakub Smolík ← „Smolík, Jakub“
- `janek-ledecky` Janek Ledecký ← „Ledecký Janek“
- `hana-zagorova` Hana Zagorová ← „Zagorová Hana“
- `vladimir-misik` Vladimír Mišík ← „Mišík, Vladimír“
- `simon-garfunkel` Simon & Garfunkel ← „Simon + Garfunkel“
- `eric-clapton` Eric Clapton ← „Clapton Eric“
- `karel-cernoch` Karel Černoch ← „Černoch Karel“

## Rozdělení společných autorů

- „Křesťan, Radůza“ → `robert-krestan`, `raduza` (Dobrý lidi)
- „Simonová, Chladil“ → `yvetta-simonova`, `milan-chladil` (Sladké hlouposti)

## Nejednoznačné B

Píseň používá B, ale nikde H – nelze rozhodnout, zda jde o české B (= Bb) nebo anglické B (= H). Akordy ponechány beze změny.

- `everybody-hurts` Everybody Hurts: Bmi
- `everything-i-do-it-for-you` Everything I do it for you: B
- `jeste-jedno-kafe` Ještě jedno kafe: B7
- `pisen-co-me-ucil-listopad` Písen co mě učil listopad: B
- `tears-in-heaven` Tears In Heaven: B

## Problémy importu podle písní

### Boty z kůže toulavejch psů (`boty-z-kuze-toulavejch-psu`)

- overhang (25×, akord za koncem textu, připojen na konec řádku): ř. 1 \[F\], ř. 3 \[G\], ř. 5 \[C7\], ř. 5 \[F\], ř. 7 \[G\], ř. 7 \[G7\], ř. 10 \[Dmi\], ř. 12 \[C\], ř. 12 \[G7\], ř. 14 \[Dmi\], ř. 16 \[C\], ř. 16 \[G7\], ř. 19 \[C7\], ř. 19 \[F\], ř. 21 \[G\], ř. 23 \[C7\], ř. 23 \[F\], ř. 25 \[G\], ř. 25 \[G7\], ř. 29 \[Dmi\], ř. 31 \[C\], ř. 31 \[G7\], ř. 33 \[Dmi\], ř. 35 \[C\], ř. 35 \[G7\]
- mid-word (akord uvnitř slova, informativní): 15×: ř. 3 \[Ami\], ř. 7 \[C\], ř. 7 \[Ami\], ř. 10 \[C\], ř. 12 \[G\], ř. 14 \[C\], ř. 16 \[G\], ř. 19 \[C\], ř. 23 \[C\], ř. 25 \[C\], ř. 25 \[Ami\], ř. 29 \[C\], ř. 31 \[G\], ř. 33 \[C\], ř. 35 \[G\]

### Biely kvet (`biely-kvet`)

- unparsable, ř. 23: empty (text, 0 znaků)
- overhang (3×, akord za koncem textu, připojen na konec řádku): ř. 5 \[Hmi\], ř. 7 \[D\], ř. 19 \[A\]
- mid-word (akord uvnitř slova, informativní): 9×: ř. 1 \[A\], ř. 3 \[A\], ř. 5 \[A\], ř. 7 \[A\], ř. 15 \[D\], ř. 17 \[D\], ř. 19 \[A\], ř. 19 \[Hmi\], ř. 19 \[G\]

### Abych tu žil (`abych-tu-zil`)

- overhang (28×, akord za koncem textu, připojen na konec řádku): ř. 1 \[C\], ř. 3 \[G\], ř. 5 \[E7\], ř. 7 \[F\], ř. 9 \[Dmi\], ř. 9 \[G7\], ř. 11 \[C\], ř. 14 \[C\], ř. 16 \[G\], ř. 18 \[E7\], ř. 20 \[F\], ř. 22 \[Dmi\], ř. 22 \[G7\], ř. 24 \[C\], ř. 34 \[D\], ř. 36 \[A\], ř. 38 \[F#7\], ř. 40 \[G\], ř. 42 \[Emi\], ř. 42 \[A7\], ř. 44 \[D\], ř. 48 \[D\], ř. 50 \[A\], ř. 52 \[F#7\], ř. 54 \[G\], ř. 56 \[Emi\], ř. 56 \[A7\], ř. 58 \[D\]
- mid-word (akord uvnitř slova, informativní): 12×: ř. 1 \[F\], ř. 7 \[Ami\], ř. 9 \[C\], ř. 14 \[C\], ř. 18 \[E\], ř. 22 \[C\], ř. 34 \[D\], ř. 40 \[Hmi\], ř. 42 \[D\], ř. 48 \[D\], ř. 54 \[Hmi\], ř. 56 \[D\]

### Anděl (`andel`)

- overhang (10×, akord za koncem textu, připojen na konec řádku): ř. 3 \[G7\], ř. 3 \[C\], ř. 5 \[G7\], ř. 7 \[G7\], ř. 7 \[C\], ř. 9 \[G7\], ř. 11 \[G7\], ř. 13 \[Ami\], ř. 13 \[G7\], ř. 13 \[C\]
- mid-word (akord uvnitř slova, informativní): 13×: ř. 1 \[G7\], ř. 3 \[C\], ř. 3 \[C\], ř. 5 \[C\], ř. 7 \[C\], ř. 7 \[Ami\], ř. 7 \[C\], ř. 9 \[Ami\], ř. 11 \[Ami\], ř. 13 \[C\], ř. 13 \[Ami\], ř. 13 \[G7\], ř. 13 \[C\]

### Alenka v říši divů (`alenka-v-risi-divu`)

- overhang (9×, akord za koncem textu, připojen na konec řádku): ř. 3 \[G7\], ř. 3 \[C\], ř. 3 \[G\], ř. 9 \[C\], ř. 9 \[G7\], ř. 17 \[C\], ř. 17 \[G7\], ř. 23 \[G7\], ř. 23 \[C\]
- mid-word (akord uvnitř slova, informativní): 8×: ř. 3 \[F\], ř. 7 \[F\], ř. 9 \[G7\], ř. 13 \[C\], ř. 15 \[F\], ř. 17 \[G7\], ř. 21 \[F\], ř. 23 \[G7\]

### Atlantída (`atlantida`)

- overhang (3×, akord za koncem textu, připojen na konec řádku): ř. 7 \[Ami\], ř. 13 \[Ami\], ř. 15 \[Ami\]
- mid-word (akord uvnitř slova, informativní): 11×: ř. 1 \[D\], ř. 3 \[C\], ř. 3 \[E\], ř. 5 \[Ami\], ř. 7 \[C\], ř. 7 \[E\], ř. 13 \[C\], ř. 13 \[G\], ř. 13 \[E\], ř. 15 \[G\], ř. 15 \[E\]

### Až já budu svatý (`az-ja-budu-svaty`)

- overhang (4×, akord za koncem textu, připojen na konec řádku): ř. 5 \[H\], ř. 5 \[E\], ř. 11 \[D\], ř. 11 \[E\]
- mid-word (akord uvnitř slova, informativní): 1×: ř. 9 \[D\]

### Až mě andělé (`az-me-andele`)

- overhang (2×, akord za koncem textu, připojen na konec řádku): ř. 37 \[A\], ř. 41 \[D,A\]
- mid-word (akord uvnitř slova, informativní): 17×: ř. 1 \[Hmi\], ř. 3 \[E\], ř. 3 \[A\], ř. 5 \[Hmi\], ř. 7 \[E\], ř. 7 \[A\], ř. 9 \[C#\], ř. 9 \[F#mi\], ř. 11 \[C#\], ř. 13 \[A\], ř. 37 \[A\], ř. 39 \[Hmi\], ř. 39 \[E\], ř. 39 \[A\], ř. 41 \[F#mi\], ř. 41 \[E\], ř. 43 \[E\]

### Balada o poľných vtákoch (`balada-o-polnych-vtakoch`)

- unparsable, ř. 10: \[d\] is not a chord, kept as text
- unparsable, ř. 14: empty (text, 0 znaků)
- unparsable, ř. 18: empty (text, 0 znaků)
- unparsable, ř. 31: empty (text, 0 znaků)
- overhang (2×, akord za koncem textu, připojen na konec řádku): ř. 12 \[C\], ř. 16 \[C\]
- mid-word (akord uvnitř slova, informativní): 7×: ř. 2 \[G\], ř. 4 \[C\], ř. 8 \[C\], ř. 10 \[d\], ř. 12 \[Fmi/E\], ř. 16 \[G\], ř. 27 \[F\]

### Blues folsomské věznice (`blues-folsomske-veznice`)

- overhang (1×, akord za koncem textu, připojen na konec řádku): ř. 5 \[G\]
- mid-word (akord uvnitř slova, informativní): 2×: ř. 5 \[C\], ř. 7 \[D7\]

### Břímě (`brime`)

- overhang (5×, akord za koncem textu, připojen na konec řádku): ř. 15 \[A\], ř. 15 \[E\], ř. 15 \[F#mi\], ř. 15 \[E\], ř. 15 \[D\]
- mid-word (akord uvnitř slova, informativní): 2×: ř. 11 \[C#mi\], ř. 15 \[C#mi\]

### Byl to Shane (`byl-to-shane`)

- mid-word (akord uvnitř slova, informativní): 4×: ř. 6 \[F\], ř. 8 \[Ami\], ř. 8 \[F\], ř. 10 \[G\]

### Carpe diem (`carpe-diem`)

- overhang (6×, akord za koncem textu, připojen na konec řádku): ř. 2 \[Emi\], ř. 4 \[G\], ř. 6 \[Emi\], ř. 8 \[G\], ř. 11 \[C\], ř. 13 \[G\]
- mid-word (akord uvnitř slova, informativní): 8×: ř. 2 \[G\], ř. 4 \[Ami\], ř. 6 \[Ami\], ř. 6 \[G\], ř. 8 \[Ami\], ř. 8 \[Dmi7\], ř. 11 \[G\], ř. 13 \[Ami\]

### Co je to láska (`co-je-to-laska`)

- overhang (12×, akord za koncem textu, připojen na konec řádku): ř. 1 \[F\], ř. 3 \[F\], ř. 5 \[G\], ř. 7 \[G\], ř. 9 \[F\], ř. 9 \[G\], ř. 20 \[Emi\], ř. 22 \[Ami\], ř. 24 \[C\], ř. 26 \[Emi\], ř. 28 \[Ami\], ř. 30 \[G\]
- mid-word (akord uvnitř slova, informativní): 2×: ř. 5 \[Dmi\], ř. 30 \[F\]

### Co se bude dít (`co-se-bude-dit`)

- overhang (8×, akord za koncem textu, připojen na konec řádku): ř. 3 \[C\], ř. 3 \[G\], ř. 6 \[D7\], ř. 8 \[C\], ř. 8 \[C7\], ř. 12 \[C\], ř. 14 \[G7\], ř. 25 \[G7\]
- mid-word (akord uvnitř slova, informativní): 8×: ř. 3 \[F\], ř. 3 \[G\], ř. 6 \[C\], ř. 12 \[F\], ř. 14 \[D7\], ř. 14 \[G\], ř. 25 \[D7\], ř. 25 \[G\]

### Dobrý lidi (`dobry-lidi`)

- mid-word (akord uvnitř slova, informativní): 18×: ř. 6 \[Hmi\], ř. 8 \[A\], ř. 10 \[D\], ř. 12 \[D\], ř. 19 \[A\], ř. 21 \[D\], ř. 23 \[D\], ř. 30 \[Emi\], ř. 30 \[D\], ř. 35 \[D\], ř. 37 \[Hmi\], ř. 39 \[A\], ř. 41 \[D\], ř. 43 \[D\], ř. 50 \[Emi\], ř. 55 \[A\], ř. 57 \[D\], ř. 59 \[D\]

### El Condor Pasa (`el-condor-pasa`)

- mid-word (akord uvnitř slova, informativní): 1×: ř. 1 \[C\]

### Everybody Hurts (`everybody-hurts`)

- overhang (7×, akord za koncem textu, připojen na konec řádku): ř. 8 (text, 4 znaků) at column 29 is past the end of the text, ř. 19 \[Emi\], ř. 26 \[D\], ř. 29 \[D\], ř. 31 \[Emi\], ř. 38 \[G\], ř. 40 \[G\]
- mid-word (akord uvnitř slova, informativní): 26×: ř. 2 \[G\], ř. 2 \[D\], ř. 6 \[A\], ř. 6 \[Emi\], ř. 8 \[A\], ř. 11 \[D\], ř. 11 \[G\], ř. 11 \[D\], ř. 13 \[G\], ř. 15 \[G\], ř. 17 \[G\], ř. 17 \[D\], ř. 17 \[G\], ř. 19 \[A\], ř. 19 \[A\], ř. 24 \[Bmi\], ř. 29 \[G\], ř. 31 \[G\], ř. 31 \[F#\], ř. 34 \[A\], ř. 36 \[G\], ř. 38 \[G\], ř. 40 \[G\], ř. 42 \[G\], ř. 42 \[D\], ř. 42 \[G\]

### Fram (`fram`)

- mid-word (akord uvnitř slova, informativní): 14×: ř. 2 \[Am\], ř. 2 \[Am6\], ř. 2 \[Am\], ř. 2 \[D\], ř. 4 \[Dm\], ř. 4 \[Am\], ř. 12 \[Am\], ř. 12 \[Am/G\], ř. 12 \[Am/F#\], ř. 12 \[Em\], ř. 14 \[Em\], ř. 14 \[Dm\], ř. 14 \[E7\], ř. 16 \[Am\]

### Hej Jude (`hej-jude`)

- overhang (5×, akord za koncem textu, připojen na konec řádku): ř. 4 \[G\], ř. 18 \[Am7\], ř. 20 \[G\], ř. 22 \[Am7\], ř. 24 \[G\]
- mid-word (akord uvnitř slova, informativní): 12×: ř. 2 \[G\], ř. 4 \[D7\], ř. 6 \[C\], ř. 6 \[G\], ř. 8 \[D7\], ř. 18 \[G7\], ř. 20 \[Am7/G\], ř. 24 \[Am7/G\], ř. 24 \[D7\], ř. 26 \[G7\], ř. 47 \[G\], ř. 47 \[H\]

### Hvězdičko blýskavá (`hvezdicko-blyskava`)

- overhang (1×, akord za koncem textu, připojen na konec řádku): ř. 7 \[E\]
- mid-word (akord uvnitř slova, informativní): 4×

### Já budu chodit po špičkách (`ja-budu-chodit-po-spickach`)

- mid-word (akord uvnitř slova, informativní): 8×

### Já budu žít navěky (`ja-budu-zit-naveky`)

- overhang (11×, akord za koncem textu, připojen na konec řádku): ř. 5 \[C\], ř. 9 \[C\], ř. 9 \[C7\], ř. 13 \[C\], ř. 15 \[C\], ř. 20 \[C\], ř. 24 \[C\], ř. 24 \[C7\], ř. 28 \[C\], ř. 30 \[C\], ř. 35 \[C\]
- mid-word (akord uvnitř slova, informativní): 13×

### Jdem zpátky do lesů (`jdem-zpatky-do-lesu`)

- overhang (7×, akord za koncem textu, připojen na konec řádku): ř. 1 \[G\], ř. 3 \[C\], ř. 3 \[G\], ř. 5 \[Emi\], ř. 7 \[D\], ř. 13 \[D\], ř. 43 \[C,G\]
- mid-word (akord uvnitř slova, informativní): 13×

### Ještě jedno kafe (`jeste-jedno-kafe`)

- overhang (3×, akord za koncem textu, připojen na konec řádku): ř. 14 \[Em\], ř. 30 \[Em\], ř. 46 \[Em\]
- mid-word (akord uvnitř slova, informativní): 23×

### Ještě není tma (Not Dark Yet) (`jeste-neni-tma-not-dark-yet`)

- overhang (6×, akord za koncem textu, připojen na konec řádku): ř. 3 \[E\], ř. 5 \[C#mi\], ř. 5 \[E\], ř. 10 \[C#mi\], ř. 10 \[E\], ř. 12 \[E\]
- mid-word (akord uvnitř slova, informativní): 10×

### Kdo vchází do tvých snů (`kdo-vchazi-do-tvych-snu`)

- mid-word (akord uvnitř slova, informativní): 14×

### Když náš táta hrál (`kdyz-nas-tata-hral`)

- overhang (4×, akord za koncem textu, připojen na konec řádku): ř. 9 \[C\], ř. 9 \[G\], ř. 9 \[D7\], ř. 9 \[G\]
- mid-word (akord uvnitř slova, informativní): 1×

### Když andělé pláčou (`kdyz-andele-placou`)

- overhang (1×, akord za koncem textu, připojen na konec řádku): ř. 18 \[C\]
- mid-word (akord uvnitř slova, informativní): 9×

### Kocábka (`kocabka`)

- overhang (5×, akord za koncem textu, připojen na konec řádku): ř. 5 \[D\], ř. 9 \[D\], ř. 14 \[D\], ř. 30 \[D\], ř. 34 \[D\]
- mid-word (akord uvnitř slova, informativní): 8×

### Kosmickej vandr (`kosmickej-vandr`)

- overhang (2×, akord za koncem textu, připojen na konec řádku): ř. 17 \[F#mi\], ř. 17 \[A\]
- mid-word (akord uvnitř slova, informativní): 10×

### Made In Italy (`made-in-italy`)

- mid-word (akord uvnitř slova, informativní): 6×

### Marsyas a Apollón (`marsyas-a-apollon`)

- overhang (11×, akord za koncem textu, připojen na konec řádku): ř. 1 \[D\], ř. 3 \[G\], ř. 5 \[D\], ř. 7 \[G\], ř. 7 \[G\], ř. 7 \[F#mi\], ř. 11 \[Emi\], ř. 11 \[C\], ř. 13 \[Hmi\], ř. 13 \[Ami\], ř. 13 \[G\]
- mid-word (akord uvnitř slova, informativní): 8×

### Máš chuť majoránky (`mas-chut-majoranky`)

- overhang (5×, akord za koncem textu, připojen na konec řádku): ř. 7 \[G\], ř. 18 \[C\], ř. 18 \[G\], ř. 20 \[C\], ř. 20 \[G\]
- mid-word (akord uvnitř slova, informativní): 10×

### Mávej (`mavej`)

- mid-word (akord uvnitř slova, informativní): 10×

### Měl jsem rád (`mel-jsem-rad`)

- overhang (20×, akord za koncem textu, připojen na konec řádku): ř. 3 \[G\], ř. 5 \[C\], ř. 7 \[C\], ř. 9 \[C\], ř. 9 \[F\], ř. 9 \[C\], ř. 12 \[G\], ř. 14 \[C\], ř. 16 \[C\], ř. 18 \[C,F,C\], ř. 21 \[F\], ř. 21 \[C\], ř. 23 \[C\], ř. 25 \[C\], ř. 27 \[C\], ř. 27 \[F\], ř. 27 \[C\], ř. 38 \[C7\], ř. 44 \[F\], ř. 44 \[C\]
- mid-word (akord uvnitř slova, informativní): 12×

### Na kameni kámen (`na-kameni-kamen`)

- overhang (3×, akord za koncem textu, připojen na konec řádku): ř. 57 \[Ami\], ř. 57 \[G\], ř. 57 \[C\]
- mid-word (akord uvnitř slova, informativní): 8×

### Nad stádem koní (`nad-stadem-koni`)

- overhang (5×, akord za koncem textu, připojen na konec řádku): ř. 3 \[D\], ř. 5 \[Emi\], ř. 47 \[G\], ř. 47 \[D\], ř. 47 \[G\]
- tab-char (54×, tabulátor rozvinut na 8 sloupců): ř. 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 25, 26, 27, 28, 29, 30, 31, 33, 34, 35, 36, 37, 38, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61
- mid-word (akord uvnitř slova, informativní): 8×

### Náhrobní kámen (`nahrobni-kamen`)

- overhang (2×, akord za koncem textu, připojen na konec řádku): ř. 4 \[G\], ř. 10 \[G\]
- mid-word (akord uvnitř slova, informativní): 5×

### Nedělní ráno (`nedelni-rano`)

- overhang (9×, akord za koncem textu, připojen na konec řádku): ř. 2 \[E\], ř. 2 \[A\], ř. 4 \[E\], ř. 6 \[A\], ř. 6 \[F#mi\], ř. 8 \[E\], ř. 14 \[A\], ř. 17 \[A\], ř. 21 \[A\]
- mid-word (akord uvnitř slova, informativní): 9×

### Nezacházej, slunce (`nezachazej-slunce`)

- overhang (5×, akord za koncem textu, připojen na konec řádku): ř. 1 \[Dmi\], ř. 3 \[G\], ř. 5 \[Dmi\], ř. 5 \[G\], ř. 5 \[C\]
- mid-word (akord uvnitř slova, informativní): 6×

### Nothing else matters (`nothing-else-matters`)

- tablature, ř. 1: \[x02210\] is a fingering, not a chord
- tablature, ř. 2: \[x32010\] is a fingering, not a chord
- tablature, ř. 3: \[x32033\] is a fingering, not a chord
- tablature, ř. 4: \[xx0232\] is a fingering, not a chord
- tablature, ř. 5: \[022003\] is a fingering, not a chord
- tablature, ř. 6: \[320033\] is a fingering, not a chord
- overhang (32×, akord za koncem textu, připojen na konec řádku): ř. 9 \[Cadd9\], ř. 11 \[Cadd9\], ř. 15 \[Em7\], ř. 15 \[Emi\], ř. 20 \[Cadd9\], ř. 22 \[Cadd9\], ř. 24 \[Em7\], ř. 24 \[Emi\], ř. 27 \[Cadd9\], ř. 29 \[Cadd9\], ř. 31 \[Cadd9\], ř. 33 \[Em7\], ř. 33 \[Emi\], ř. 37 \[Am\], ř. 39 \[Am\], ř. 41 \[Em7\], ř. 44 \[Cadd9\], ř. 46 \[Cadd9\], ř. 50 \[Em7\], ř. 54 \[Am\], ř. 56 \[Am\], ř. 61 \[Cadd9\], ř. 63 \[Cadd9\], ř. 65 \[Cadd9\], ř. 67 \[Em7\], ř. 76 \[Em7\], ř. 80 \[Am\], ř. 82 \[Am\], ř. 84 \[Am\], ř. 86 \[Am\], ř. 91 \[Cadd9\], ř. 93 \[Cadd9\]
- tab-char (43×, tabulátor rozvinut na 8 sloupců): ř. 1, 2, 6, 9, 11, 13, 15, 18, 20, 22, 24, 27, 29, 31, 33, 36, 37, 39, 41, 44, 46, 48, 50, 53, 54, 56, 61, 63, 65, 67, 70, 72, 74, 76, 79, 80, 82, 84, 86, 91, 93, 95, 97
- mid-word (akord uvnitř slova, informativní): 11×

### Obyčejný muž (`obycejny-muz`)

- overhang (11×, akord za koncem textu, připojen na konec řádku): ř. 1 \[D\], ř. 3 \[F\], ř. 5 \[G\], ř. 5 \[C\], ř. 13 \[Dmi\], ř. 15 \[C\], ř. 17 \[Dmi\], ř. 19 \[C\], ř. 23 \[C\], ř. 25 \[Dmi\], ř. 27 \[C\]
- mid-word (akord uvnitř slova, informativní): 7×

### Pijanovka (Láďa jede autobusem) (`pijanovka-lada-jede-autobusem`)

- overhang (4×, akord za koncem textu, připojen na konec řádku): ř. 24 \[A\], ř. 26 \[A\], ř. 28 \[A\], ř. 30 \[D\]
- mid-word (akord uvnitř slova, informativní): 16×

### Píseň Neznámého vojína (`pisen-neznameho-vojina`)

- overhang (5×, akord za koncem textu, připojen na konec řádku): ř. 8 \[E7\], ř. 20 \[Ami,Dmi,Ami\], ř. 20 \[E,Ami,E\], ř. 47 \[Ami\], ř. 47 \[Ami6\]
- mid-word (akord uvnitř slova, informativní): 17×

### Pojď dál a zpívej (`pojd-dal-a-zpivej`)

- unparsable, ř. 12: \[H+\] is not a chord, kept as text
- overhang (4×, akord za koncem textu, připojen na konec řádku): ř. 1 \[E\], ř. 7 \[A\], ř. 12 \[H+\], ř. 16 \[E\]
- mid-word (akord uvnitř slova, informativní): 11×

### Proklínám (`proklinam`)

- mid-word (akord uvnitř slova, informativní): 18×

### Proměny (`promeny`)

- mid-word (akord uvnitř slova, informativní): 7×

### Ráda se miluje (`rada-se-miluje`)

- mid-word (akord uvnitř slova, informativní): 4×

### Rána v trávě (`rana-v-trave`)

- overhang (7×, akord za koncem textu, připojen na konec řádku): ř. 3 \[Ami\], ř. 5 \[G\], ř. 7 \[Ami\], ř. 9 \[C\], ř. 11 \[C\], ř. 13 \[C\], ř. 15 \[Ami\]
- mid-word (akord uvnitř slova, informativní): 18×

### Rosa na kolejích (`rosa-na-kolejich`)

- overhang (2×, akord za koncem textu, připojen na konec řádku): ř. 37 \[C\], ř. 37 \[Cmaj7\]
- mid-word (akord uvnitř slova, informativní): 17×

### Rovnou (`rovnou`)

- mid-word (akord uvnitř slova, informativní): 5×

### S tím bláznem si nic nezačínej (`s-tim-blaznem-si-nic-nezacinej`)

- overhang (2×, akord za koncem textu, připojen na konec řádku): ř. 35 \[E\], ř. 47 \[E\]
- mid-word (akord uvnitř slova, informativní): 34×

### Sbohem galánečko (`sbohem-galanecko`)

- overhang (5×, akord za koncem textu, připojen na konec řádku): ř. 4 \[G\], ř. 7 \[Dmi\], ř. 7 \[G\], ř. 10 \[G\], ř. 10 \[C\]
- mid-word (akord uvnitř slova, informativní): 4×

### Severní vítr (`severni-vitr`)

- mid-word (akord uvnitř slova, informativní): 3×

### Setkání (`setkani`)

- mid-word (akord uvnitř slova, informativní): 9×

### Sladké hlouposti (`sladke-hlouposti`)

- tablature, ř. 14: \[D5+(xx4332)\] is a fingering, not a chord
- unparsable, ř. 32: \[Ami7D7\] is not a chord, kept as text
- overhang (17×, akord za koncem textu, připojen na konec řádku): ř. 2 \[Ami7\], ř. 2 \[D7\], ř. 7 \[Eb7\], ř. 9 \[G\], ř. 9 \[G6\], ř. 9 \[G7maj\], ř. 14 \[D5+(xx4332)\], ř. 17 \[D7\], ř. 17 \[Ami7\], ř. 17 \[D7\], ř. 21 \[Eb7\], ř. 26 \[Eb7\], ř. 28 \[G6\], ř. 28 \[G7maj\], ř. 28 \[G6\], ř. 28 \[G\], ř. 30 \[G\]
- mid-word (akord uvnitř slova, informativní): 25×

### Slunečný hrob (`slunecny-hrob`)

- overhang (16×, akord za koncem textu, připojen na konec řádku): ř. 3 \[Emi\], ř. 7 \[Emi\], ř. 10 \[Emi\], ř. 12 \[Emi\], ř. 14 \[D\], ř. 17 \[Emi\], ř. 21 \[D\], ř. 21 \[D7\], ř. 35 \[Emi\], ř. 35 \[F#mi\], ř. 35 \[Emi\], ř. 35 \[D\], ř. 49 \[Emi\], ř. 49 \[F#mi\], ř. 49 \[Emi\], ř. 49 \[D\]
- mid-word (akord uvnitř slova, informativní): 33×

### Snad jsem to zavinil já (`snad-jsem-to-zavinil-ja`)

- unparsable, ř. 98: \[...\] is not a chord, kept as text
- overhang (20×, akord za koncem textu, připojen na konec řádku): ř. 10 \[F#\], ř. 22 \[H\], ř. 32 \[A7\], ř. 32 \[Ami\], ř. 34 \[A7\], ř. 34 \[Ami\], ř. 36 \[A7\], ř. 36 \[Ami\], ř. 38 \[A7\], ř. 38 \[Ami\], ř. 40 \[A7\], ř. 40 \[Ami\], ř. 60 \[As\], ř. 69 \[G#mi\], ř. 72 \[G#mi\], ř. 75 \[H\], ř. 75 \[As\], ř. 98 \[C#mi\], ř. 98 \[G#mi\], ř. 98 \[...\]
- mid-word (akord uvnitř slova, informativní): 20×

### Snídaně v trávě (`snidane-v-trave`)

- overhang (6×, akord za koncem textu, připojen na konec řádku): ř. 1 \[G\], ř. 6 \[G\], ř. 8 \[C7\], ř. 10 \[C\], ř. 12 \[C\], ř. 20 \[C\]
- mid-word (akord uvnitř slova, informativní): 3×

### Sound Of Silence (`sound-of-silence`)

- mid-word (akord uvnitř slova, informativní): 15×

### Stará archa (`stara-archa`)

- overhang (5×, akord za koncem textu, připojen na konec řádku): ř. 5 \[D\], ř. 9 \[D\], ř. 14 \[D\], ř. 29 \[D\], ř. 34 \[D\]
- mid-word (akord uvnitř slova, informativní): 8×

### Šípková Růženka (`sipkova-ruzenka`)

- mid-word (akord uvnitř slova, informativní): 9×

### Tears In Heaven (`tears-in-heaven`)

- overhang (14×, akord za koncem textu, připojen na konec řádku): ř. 1 \[D\], ř. 3 \[D\], ř. 5 \[E\], ř. 9 \[D\], ř. 11 \[D\], ř. 13 \[E\], ř. 18 \[Gm\], ř. 20 \[C\], ř. 20 \[Dm\], ř. 20 \[C\], ř. 20 \[F\], ř. 22 \[Gm\], ř. 24 \[D\], ř. 27 \[E\]
- mid-word (akord uvnitř slova, informativní): 33×

### Wayfaring Stranger - To není fér (`wayfaring-stranger-to-neni-fer`)

- overhang (6×, akord za koncem textu, připojen na konec řádku): ř. 1 \[Emi\], ř. 3 \[Ami\], ř. 3 \[Emi\], ř. 7 \[G\], ř. 9 \[H7\], ř. 13 \[Emi\]
- mid-word (akord uvnitř slova, informativní): 3×

### Zabili, zabili (`zabili-zabili`)

- overhang (6×, akord za koncem textu, připojen na konec řádku): ř. 1 \[F\], ř. 1 \[C\], ř. 3 \[F\], ř. 3 \[C\], ř. 11 \[Ami\], ř. 11 \[C\]
- mid-word (akord uvnitř slova, informativní): 5×

### Zachraňte koně (`zachrante-kone`)

- unparsable, ř. 19: \[(D7)\] is not a chord, kept as text
- unparsable, ř. 35: \[(D7)\] is not a chord, kept as text
- overhang (1×, akord za koncem textu, připojen na konec řádku): ř. 4 \[H7\]
- mid-word (akord uvnitř slova, informativní): 21×

### Zelený pláně (`zeleny-plane`)

- overhang (7×, akord za koncem textu, připojen na konec řádku): ř. 3 \[G\], ř. 5 \[Ami\], ř. 7 \[E7\], ř. 9 \[Ami\], ř. 18 \[C\], ř. 20 \[E7\], ř. 24 \[E7\]
- mid-word (akord uvnitř slova, informativní): 12×

### Zrcadlo (`zrcadlo`)

- overhang (2×, akord za koncem textu, připojen na konec řádku): ř. 4 \[G\], ř. 6 \[G\]
- mid-word (akord uvnitř slova, informativní): 10×

### Zrcadla (`zrcadla`)

- overhang (17×, akord za koncem textu, připojen na konec řádku): ř. 3 \[Dmi\], ř. 5 \[G\], ř. 9 \[D\], ř. 11 \[G\], ř. 11 \[C\], ř. 14 \[G\], ř. 14 \[C\], ř. 16 \[G\], ř. 16 \[C\], ř. 18 \[G\], ř. 18 \[C\], ř. 20 \[G\], ř. 39 \[G\], ř. 39 \[G7\], ř. 42 \[G\], ř. 44 \[G\], ř. 46 \[G\]
- mid-word (akord uvnitř slova, informativní): 17×

### Žízeň (`zizen`)

- overhang (5×, akord za koncem textu, připojen na konec řádku): ř. 5 \[C\], ř. 13 \[G\], ř. 17 \[C\], ř. 19 \[F\], ř. 19 \[C\]
- mid-word (akord uvnitř slova, informativní): 19×

## Složené transpozice

`step` mimo −11…+11 složen modulo 12.

- `boty-z-kuze-toulavejch-psu` Boty z kůže toulavejch psů: 24 → 0
- `az-ja-budu-svaty` Až já budu svatý: 12 → 0
- `casy-se-meni` Časy se mění: 12 → 0
- `hvezdicko-blyskava` Hvězdičko blýskavá: -12 → 0
- `kdyz-andele-placou` Když andělé pláčou: 12 → 0

## Nerozpoznané akordy

Obsah hranatých závorek, který nejde převést na akord (ponechán jako text nebo tabulatura).

- `(D7)` 2×
- `...` 1×
- `022003` 1×
- `320033` 1×
- `Ami7D7` 1×
- `D5+(xx4332)` 1×
- `H+` 1×
- `d` 1×
- `x02210` 1×
- `x32010` 1×
- `x32033` 1×
- `xx0232` 1×

## Ztracené akordy

Písně, kde import vrátil méně platných akordů, než má zdroj (zdroj → import).

_žádné_

## Duplicitní slugy

- Carpe diem → `carpe-diem-vlasta-redl`
