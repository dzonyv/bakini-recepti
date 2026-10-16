# ADR 0016 — Lični spisak za kupovinu i nedeljni jelovnik

- Status: Prihvaćeno
- Datum: 2026-10-16

## Kontekst

Članovi žele da sa recepta naprave spisak za kupovinu i da isplaniraju jela za nedelju. Ostava
(ADR 0013) je već lična i zna šta član ima kod kuće. Bilo je moguće napraviti zajednički
porodični spisak ili lični spisak za svakog člana.

## Odluka

- Spisak za kupovinu i jelovnik su **lični**, kao ostava: svaki red nosi `userId`, a svaka
  funkcija čita i menja samo redove pozivaoca (`requireUser`, provera vlasništva).
- `shoppingItems` čuva kopiju naziva, količinu, jedinicu i nazive recepata iz kojih red potiče.
  `ingredientId` je opcion i služi samo za spajanje istog sastojka sa istom jedinicom i za
  preskakanje ostave. Kupljeni redovi se ne spajaju, pa novi recept posle kupovine pravi novi red.
- `mealPlan` ima jedan red po (član, dan, recept); dan je lokalni datum `YYYY-MM-DD` koji šalje
  browser, pa se nedelja ne pomera zbog vremenske zone servera. Brisanje recepta briše i redove
  jelovnika (indeks `by_recipe`), kao i omiljene.
- Granice: najviše 300 stavki na spisku i 6 recepata po danu, da bi upiti ostali ograničeni.

## Posledice

- Nema deljenja spiska sa drugim članom; ako porodica to zatraži, potrebna je nova tabela ili
  polje za deljenje i migracija postojećih redova.
- Izmena kataloga sastojaka ne menja postojeće redove spiska (naziv je kopiran).
