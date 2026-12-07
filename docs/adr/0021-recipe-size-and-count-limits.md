# ADR 0021 — Granice veličine i broja recepata

- Status: Prihvaćeno
- Datum: 2026-12-07

## Kontekst

Bezbednosni pregled od 7. 12. 2026. (nalaz 3) pokazao je da jedan aktivan član može da obori
zajedničku listu recepata svim članovima. Granice po polju (100 koraka po 2000 znakova, 200
sastojaka sa napomenom od 255 i jedinicom od 32 znaka) dozvoljavale su recept od oko 778 KiB.
Convex dozvoljava 1 MiB po dokumentu, ali najviše 16 MiB čitanja u jednom upitu ili mutaciji, a
lista, predlozi iz ostave, „Iznenadi me”, kuvar i brisanje sastojka čitaju cele recepte. Dvadesetak
takvih recepata, ubačenih iz konzole browsera, bilo je dovoljno da glavna lista prestane da radi.
Broj recepata po članu nije bio ograničen, a administrator nije mogao da ukloni tuđi recept, pa je
oporavak bio moguć samo kroz Convex dashboard.

## Odluka

- **Ukupno najviše 20.000 znakova teksta po receptu** (`MAX_RECIPE_TEXT` u
  `convex/lib/recipeInput.ts`): naziv, opis, jedinice, napomene i koraci zajedno. Dug stvaran
  porodični recept (opis od 1.000 znakova i 30 koraka po 300) ima oko 11.000 znakova, pa ostaje
  skoro dvostruka rezerva. Najveći dozvoljen dokument je ispod 100 KiB (najviše 60.000 bajtova
  teksta po 3 bajta, adresa slike od 2.048 znakova i 200 redova sastojaka po oko 100 bajtova).
  Granice po polju ostaju iste, pa se postojeća forma i poruke ne menjaju.
- **Postojeći recepti iznad granice ostaju čitljivi i izmenljivi**, kao recepti sa više od 99
  porcija: izmena prolazi dok recept ne postane duži nego što je bio sačuvan.
- **Najviše 30 novih recepata po članu u 24 sata** (`MAX_NEW_RECIPES_PER_DAY` u
  `convex/recipes.ts`, kod greške `RECIPE_LIMIT`). Broje se recepti člana koji i dalje postoje,
  preko indeksa `by_owner` i vremena nastanka, pa nova tabela nije potrebna. Ukucavanje recepta
  traje minutima, pa ni član koji prepisuje celu svesku ne udara u granicu, a skripta staje brzo.
  Ukupan broj recepata nije ograničen: brojanje svih recepata člana čitalo bi cele dokumente.
- **Skeniranja imaju budžet čitanja od 12 MiB** (`readBudget` i `RECIPE_SCAN_BYTES`).
  `recipeReadBytes` procenjuje gornju granicu veličine recepta (UTF-8 tekst i rezerva za id-jeve,
  brojeve i nazive polja) i radi i za stare, prevelike recepte. Kada budžet istekne:
  - `recipes.list` (filteri, pretraga, sort po nazivu) i `pantry.suggestions` vraćaju ono što su
    našli do tada; glavna lista bez filtera ionako čita samo 25 recepata;
  - `recipes.random` bira među receptima pročitanim do tada;
  - `recipes.cookbook` traži da član izabere manje recepata (60 recepata u granici je najviše
    oko 5,3 MiB, pa se ovo dešava samo sa starim, prevelikim receptima);
  - `catalogAdmin.deleteIngredient` odbija brisanje jer ne može da potvrdi da se sastojak ne
    koristi.
  Preostala 4 MiB pokrivaju kategorije, katalog sastojaka, favorite i jedan recept pročitan
  preko budžeta (najviše 1 MiB). Stvarna kolekcija od oko 5 KB po receptu staje do oko 2.400
  recepata, više nego što ijedno skeniranje gleda.
- **Administrator briše bilo koji recept** (`recipes.adminRemove`, `requireAdmin`) sa istim
  kaskadnim brisanjem kao autor (`deleteRecipe` u `convex/recipes.ts`): favoriti, jelovnici,
  `cooked`, `recipeNotes` i otpremljena fotografija. `recipes.get` vraća `canAdminRemove`, a
  stranica recepta administratoru pokazuje „Ukloni recept (administrator)” uz potvrdu.

## Posledice

- Pretraga sa filterom u ogromnoj kolekciji može vratiti nepotpun rezultat umesto greške;
  `hasMore` je tada `false`. Pri sadašnjoj veličini porodične kolekcije to se ne dešava.
- Brisanje sastojka postaje nemoguće kada recepti zajedno pređu budžet; tada bi trebalo
  prebaciti proveru u više mutacija (paginacija). Za sada je to predlog, nije implementirano.
- Zabrana naloga i dalje ne briše recepte; administrator ih uklanja jedan po jedan.
- `convex/images.ts` (`cleanupOrphans`) i dalje čita sve recepte bez budžeta; to rešava
  posebna izmena za otpremanje fotografija (nalaz 4).
