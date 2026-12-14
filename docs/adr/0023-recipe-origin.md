# ADR 0023 — Od koga je recept

- Status: Prihvaćeno
- Datum: 2026-12-15

## Kontekst

Porodični recepti često nisu od člana koji ih upisuje: unuka upisuje bakinu sarmu, a tetkina
gibanica stiže preko poruke. Aplikacija je pokazivala samo nalog koji je recept dodao
(„Recept: Mira”), pa se ime osobe od koje recept potiče gubilo ili je završavalo u nazivu i
opisu. Ovo je prvi korak većeg predloga „Porodične varijante i poreklo”; kopija recepta sa
vezom ka originalu („Napravi moju verziju”) nije deo ove odluke.

## Odluka

- Recept dobija opciono polje `origin` (`v.optional(v.string())` u `recipes`): slobodan tekst
  koji autor upiše, na primer „Baka Mila” ili „Tetka Vesna, Valjevo”. To nije veza ka nalogu,
  jer osoba od koje recept potiče najčešće nema nalog. Polje koje nedostaje znači da poreklo nije
  upisano, pa postojeći recepti ne traže migraciju.
- Server (`convex/lib/recipeInput.ts`) poreklo svodi na jedan red: razmaci, tabovi i novi redovi
  u nizu postaju jedan razmak, a krajevi se skraćuju. Prazan tekst briše polje. Najviše je 80
  znakova, a duži unos server odbija porukom na srpskom.
- Poreklo je tekst koji član kuca, pa se uračunava u ukupno ograničenje od 20.000 znakova iz
  ADR 0022 i u procenu čitanja (`recipeReadBytes`). Gornja granica veličine recepta se time ne
  menja.
- U `recipeInput` je poreklo opciono. Verzija aplikacije starija od ovog polja (otvorena ili
  sačuvana na telefonu) ga ne šalje. Ako ga izmena ne pošalje, ostaje sačuvana vrednost, pa
  starija verzija ne briše ono što je autor upisao na drugom uređaju. Nova forma uvek šalje polje,
  a prazno polje briše poreklo.
- `recipes.get`, `recipes.list` i `recipes.cookbook` vraćaju `origin` (`null` kada ga nema).
  Lista ga dobija jer je dokument već pročitan, a tekst je kratak. Pretraga po tekstu poredi i
  poreklo, normalizovano kao naziv (`convex/lib/normalize.ts`), bez novog indeksa.
- AI predlog recepta ne popunjava poreklo i ne menja ono što je član već upisao.
- Kopije recepata na uređaju (`OfflineRecipe`) imaju poreklo kao opciono polje, pa se kopije
  sačuvane pre ovog polja čitaju kao i do sada.

## Posledice

- Recept, kartica, lista u jednostavnom prikazu i knjižica za štampu prikazuju „Od: Baka Mila”
  ispod naziva, a red „Recept: …” i dalje pokazuje ko je recept dodao.
- Isto ime može biti napisano na više načina („Baka Mila”, „baka Mila iz Valjeva”), pa poreklo
  nije pouzdano za grupisanje. Spisak porekla ili filter po poreklu traži dogovoren oblik imena
  ili posebnu tabelu i ostaje otvoreno pitanje.
- Pretraga po poreklu ide kroz isto skeniranje kao naziv i kategorija, pa važe isti budžet čitanja
  i iste napomene o delimičnim rezultatima.
