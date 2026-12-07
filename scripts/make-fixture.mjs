// Generates public/dev/fixture.json: UNENCRYPTED, invented demo data for `?fixture=1` (dev only, so the app
// can be shown without the unlock gesture). Texts are made up for this file; never put real song lyrics here.
// public/dev/ is excluded from precache/sw, so it is never cached on a device. Run: node scripts/make-fixture.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../public/dev/fixture.json', import.meta.url));

const authors = [
  { id: 'anna-vzorova', name: 'Anna Vzorová', sort: 'Vzorová Anna', aliases: [] },
  { id: 'bedrich-ukazkovy', name: 'Bedřich Ukázkový', sort: 'Ukázkový Bedřich', aliases: ['Béďa'] },
  { id: 'trio-nahodne', name: 'Trio Náhodné', sort: 'Náhodné Trio', aliases: [] },
];

const tags = [
  { id: 'tabor', name: 'Tábor' },
  { id: 'ukolebavka', name: 'Ukolébavka' },
];

const song = (id, title, authorIds, text, extra = {}) => ({ id, title, authors: authorIds, tags: extra.tags ?? [], ...extra, text });

const songs = [
  song('abeceda-u-ohne', 'Abeceda u ohně', ['anna-vzorova'], `{sov}
[C]Sedíme u ohně, [G]hvězdy nad námi,
[Ami]písnička se nese [F]nad tichými stráněmi.
{eov}

{soc}
[C]La la la, [G]vymyšlená [Ami]písnička,
[F]zpívej si ji [C]taky, [G]malá [C]chvilička.
{eoc}`, { tags: ['tabor'], key: 'C' }),
  song('bila-kralovna', 'Bílá královna', ['bedrich-ukazkovy'], `[Dmi]Bílá královna [C]nosí korunu z ledu,
[B]nikdo ji nezná, [A]nikdo nejde k ledu zpět.

[Dmi]Ref: [C]Ha ha, [B]jen tak [A]pro nic za nic.`, { key: 'Dmi' }),
  song('cesta-pres-pole', 'Cesta přes pole', ['anna-vzorova'], `[G]Jdu po cestě přes pole,
[D]nikam nespěchám,
[Emi]slunce hřeje do čela, [C]já si broukám.

[G]Pole voní [D]po dešti,
[Emi]je to prostě [C]ukázka [G]textu.`, { transpose: 2, key: 'G', tags: ['tabor'] }),
  song('chata-na-kopci', 'Chata na kopci', ['trio-nahodne'], `[Ami]Na kopci stojí chata,
[G]dveře má dokořán,
[F]kdo přijde, ten tam [E]zůstane do rána.

[Ami]Zpívej, chato, [G]zpívej,
[F]vymyšleno [E]pro zkoušku.`, { key: 'Ami', capo: 2 }),
  song('chrpa-v-zite', 'Chrpa v žitě', ['bedrich-ukazkovy'], `[D]Chrpa v žitě [A]modře kvete,
[Hmi]nikdo o ní [G]neví,
[D]jen ten vítr, [A]co ji hladí,
[G]a pár [A]vymyšlených [D]slov.`, { key: 'D' }),
  song('cizi-hvezdy', 'Cizí hvězdy', ['trio-nahodne'], `[Emi]Cizí hvězdy nad střechou,
[C]neznámé a [D]daleké,
[Emi]každá svítí [C]po svém, [D]jak se to [Emi]hodí.`, { key: 'Emi' }),
  song('cerny-kocour', 'Černý kocour', ['anna-vzorova'], `[A]Černý kocour přešel [E]přes zahradu,
[F#mi]neptal se nikoho [D]na radu.

[A]Mňau, mňau, [E]to je celé,
[D]písnička [A]krátká a vesělá.`, { tags: ['ukolebavka'], key: 'A' }),
  song('dest-na-strese', 'Déšť na střeše', ['bedrich-ukazkovy', 'trio-nahodne'], `[C]Déšť bubnuje na [Ami]střechu,
[F]kapky se honí [G]po okně,
[C]spát se dá [Ami]krásně,
[F]když [G]venku [C]prší.`, { tags: ['ukolebavka'], key: 'C' }),
  song('ukolebavka-pro-medvida', 'Ukolébavka pro medvěda', ['anna-vzorova'], `[F]Spi, medvídku, [C]spi,
[Dmi]zavři očka [B]dvě,
[F]ráno bude [C]nový den,
[B]med a [C]sladké [F]sny.`, { tags: ['ukolebavka'], key: 'F' }),
  song('zimni-vecer', 'Zimní večer', ['trio-nahodne'], `[Gmi]Zimní večer, [Es]sníh se třpytí,
[B]v kamnech [F]praská polínko,
[Gmi]vymyšlená [Es]melodie [B]pro [F]tichou [Gmi]chvíli.`, { key: 'Gmi' }),
];

const playlists = [
  { id: 'u-ohne', name: 'U ohně', songs: ['abeceda-u-ohne', 'cesta-pres-pole', 'chata-na-kopci', 'cizi-hvezdy'] },
  { id: 'na-dobrou-noc', name: 'Na dobrou noc', songs: ['ukolebavka-pro-medvida', 'dest-na-strese', 'cerny-kocour'] },
];

const data = { meta: { salt: '', hash: 'fixture' }, songs, authors, playlists, tags };

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(data, null, 2) + '\n');
console.log(`wrote ${out}: ${songs.length} songs, ${authors.length} authors, ${playlists.length} playlists`);
