# ADR 0018 — Jedan zapis „skuvano” dnevno

- Status: Prihvaćeno
- Datum: 2026-10-17
- Menja: ADR 0017 (deo o tabeli `cooked`)

## Kontekst

Dugme „Skuvao/la sam danas” je svakim dodirom upisivalo nov red u `cooked`, pa je nekoliko
dodira istog dana davalo „Skuvano 5 puta” i pet istih datuma. Dugme je, uz to, izgledalo kao
već čekirano stanje. Vlasnik projekta je odlučio da se recept beleži najviše jednom dnevno.

## Odluka

- Red u `cooked` dobija polje `day`, lokalni datum člana (`YYYY-MM-DD`), i indeks
  `by_user_recipe_day`. Na jedan dan dolazi najviše jedan red po članu i receptu.
- Datum šalje browser, jer samo on zna lokalni dan člana. Server prihvata samo datum udaljen
  najviše jedan dan od svog UTC datuma, pa se ne može upisati proizvoljan dan. Vreme `at` i dalje
  postavlja server.
- `markCooked` je idempotentan: ponovni poziv za isti dan vraća postojeći red. Poziv bez `day`
  (stara verzija aplikacije) računa dan u vremenskoj zoni porodice (`Europe/Belgrade`).
- Postojeći redovi dobijaju `day` internom migracijom `journal:backfillCookedDays` (zona
  `Europe/Belgrade`). Ona ujedno briše ponovljene redove istog člana, recepta i dana, a zadržava
  najraniji.
- `day` je bilo opciono dok migracija nije prošla na produkciji; od tada je obavezno, a
  migracija je uklonjena iz koda.

## Posledice

- Na ekranu je beleženje radnja („Zabeleži da sam danas skuvao/la”), a zabeležen dan je stanje
  („Danas skuvano”); slučajan zapis briše × pored datuma u istoriji.
- Član koji putuje kroz vremenske zone može za isti trenutak dobiti različit „današnji” dan;
  to je prihvatljivo za porodični dnevnik.
