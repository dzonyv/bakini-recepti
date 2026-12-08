# ADR 0022 — Granice veličine i broja recepata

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
  porcija: izmena prolazi dok recept ne postane duži nego što je bio sačuvan, ni u znakovima ni
  u veličini dokumenta. Veličinu meri `getConvexSize` iz `convex/values`, kao sam Convex, jer
  isti broj znakova sa slovima č, ć, š, ž, đ ili posebnim znakovima zauzima više mesta, a i
  količina ili duža težina dodaju po nekoliko bajtova; skeniranja plaćaju bajtove.
- **Najviše 30 novih recepata po članu u 24 sata** (`MAX_NEW_RECIPES_PER_DAY` u
  `convex/recipes.ts`, kod greške `RECIPE_LIMIT`). Broje se recepti člana koji i dalje postoje,
  preko indeksa `by_owner` i vremena nastanka, pa nova tabela nije potrebna. I ovo brojanje ima
  budžet čitanja: ako recepti člana iz poslednja 24 sata (stari, preveliki) zajedno pređu budžet,
  to se računa kao dostignuta granica, umesto da mutacija padne. Ukucavanje recepta
  traje minutima, pa ni član koji prepisuje celu svesku ne udara u granicu, a skripta staje brzo.
  Ukupan broj recepata nije ograničen: brojanje svih recepata člana čitalo bi cele dokumente.
- **Skeniranja imaju budžet čitanja od 12 MiB** (`readBudget` i `RECIPE_SCAN_BYTES`).
  `recipeReadBytes` procenjuje gornju granicu veličine recepta (UTF-8 tekst i rezerva za id-jeve,
  brojeve i nazive polja) i radi i za stare, prevelike recepte. Kada budžet istekne:
  - `recipes.list` u redosledu indeksa (najnoviji, najstariji, najbrži, najsporiji, sa
    kategorijom ili bez nje) završava stranicu ranije i vraća
    `hasMore` i `cursor`. Kursor je položaj poslednjeg pročitanog recepta (vreme nastanka i, za
    sortiranje po vremenu pripreme, to vreme) i id-jevi recepata na tom položaju koji su već
    prošli: vreme nastanka nije garantovano jedinstveno (uvezeni podaci ga mogu ponoviti), pa
    se sledeća stranica čita od tog položaja uključivo i preskače samo navedene id-jeve.
    „Učitaj još” (`src/lib/usePages.ts`) sledeću stranicu traži od tog kursora, pa pretraga ili
    filter koji retko pogađa i dalje stiže do svakog recepta. Vreme pripreme se nastavlja u dva
    opsega: ostatak istog vremena pripreme, pa duža (ili kraća) vremena. Isto važi za izbor
    recepta u jelovniku („Još recepata”). Ako već prikazani recepti na položaju kursora sami
    potroše ceo budžet (mnogo recepata sa istim vremenom nastanka, moguće samo posle uvoza),
    lista ne može dalje: završava se sa `incomplete` umesto da vrati isti kursor;
  - sortiranje po nazivu, „Omiljeni” i „Moji recepti” po vremenu pripreme sortiraju u memoriji
    i ne mogu da se nastave kursorom, nego se stranice uzimaju preko `offset`; vraćaju ono što
    su našli sa oznakom `incomplete`, kao i `pantry.suggestions`. Oznaka stoji i kada sortiranje
    po nazivu stane na 2.000 pogodaka, a iza njih ima još nepročitanih recepata. Lista, kuvar, jednostavan
    prikaz, jednostavni kuvar i ostava tada članu kažu da je pregledan samo deo kolekcije.
    Ručni izbor za kuvar uz to obaveštenje nudi „Prikaži od najnovijih”, koje se nastavlja
    kursorom, a već izabrani recepti ostaju izabrani.
    Sortiranje po nazivu u izabranoj kategoriji čita samo tu kategoriju (indeks `by_category`);
  - „Moji recepti” (`mineOnly`) čitaju preko indeksa `by_owner`, a sa kategorijom preko novog
    indeksa `by_owner_category` (najnoviji i najstariji se nastavljaju kursorom kroz te
    indekse), pa ni dugački recepti istog člana iz drugih kategorija ne troše budžet;
  - „Omiljeni” (`favoritesOnly`) čitaju samo recepte iz omiljenih tog člana, svaki zasebno, i
    sortiraju ih u memoriji, pa tuđi recepti ne troše njihov budžet. Da se redosled ne bi
    primenio tek na deo omiljenih, za sortiranja po vremenu omiljeni se čitaju svi (najviše
    2.000, jer Convex dozvoljava 4.096 čitanja po funkciji) u polovini budžeta. Član sa više
    omiljenih, ili sa omiljenima dužim od te polovine, ide kroz redosled indeksa (drugom
    polovinom budžeta i dalje kursorom): stranica tada može biti kraća, ali u ispravnom
    redosledu. Po nazivu se čita najviše 2.000 omiljenih, uz `incomplete` kada ih ima više;
  - `recipes.random` bira među receptima pročitanim do tada;
  - `recipes.cookbook` traži da član izabere manje recepata (60 recepata u granici je najviše
    oko 5,3 MiB, pa se ovo dešava samo sa starim, prevelikim receptima). Greška ostaje na
    ekranu kuvara uz dugme „Promeni izbor”, a u jednostavnom kuvaru uz „Napravi od manje
    recepata”, koje prepolovi broj omiljenih u knjižici. Jednostavni kuvar čita omiljene
    stranicu po stranicu od kursora (najviše 10 stranica, pa još 10 na „Traži dalje”, koje
    ostaje uz napomenu dok knjižica nije puna i server ima još), a kada do tada ne nađe
    nijedan, kaže „Omiljeni još nisu pronađeni” umesto „Još nema omiljenih”. Ručni izbor za
    kuvar posle prazne stranice kaže da je pregledan deo recepata i ostavlja „Učitaj još”;
  - `catalogAdmin.deleteIngredient` odbija brisanje jer ne može da potvrdi da se sastojak ne
    koristi.
  Preostala 4 MiB pokrivaju kategorije, katalog sastojaka, favorite i jedan recept pročitan
  preko budžeta (najviše 1 MiB). Stvarna kolekcija od oko 5 KB po receptu staje do oko 2.400
  recepata, više nego što ijedno skeniranje gleda.
- **Administrator briše bilo koji recept** (`recipes.adminRemove`, `requireAdmin`) sa istim
  kaskadnim brisanjem kao autor (`deleteRecipe` u `convex/recipes.ts`): favoriti, jelovnici,
  `cooked`, `recipeNotes` i otpremljena fotografija. `recipes.get` vraća `canAdminRemove`, a
  stranica recepta administratoru pokazuje „Ukloni recept (administrator)” uz potvrdu.
- **Brisanje veza u grupama.** Jelovnik prima svaki datum od 2000. do 2100. godine, pa jedan član
  može isti recept da zakaže na hiljade dana. Brisanje svih veza u jednoj transakciji tada prelazi
  Convex granicu od 16.000 upisanih dokumenata, i recept ne bi mogao da obriše ni autor ni
  administrator. Zato `deleteRecipe` odmah briše recept i fotografiju (posle toga ništa novo ne
  može da pokazuje na recept, jer svako dodavanje proverava da recept postoji), u istoj
  transakciji briše do 4.000 veza, a ostatak briše zakazana interna mutacija
  `recipes.deleteRecipeLinks`, po 4.000 u svakoj transakciji. Beleške imaju do 2.000 znakova
  (oko 6 KB), pa ih jedna transakcija briše najviše 500, da ostane ispod 16 MiB čitanja.
  Zaostale veze do kraja čišćenja ne smetaju: jelovnik i omiljeni preskaču recepte koji ne
  postoje.

## Posledice

- Pretraga u redosledu indeksa može dati stranicu sa manje recepata, pa i praznu, uz „Učitaj
  još”; lista tada kaže da je pregledan deo recepata. Pri sadašnjoj veličini porodične kolekcije
  budžet se ne troši.
- Sortiranje po nazivu (bez kategorije, i omiljeni po nazivu kada ih je više od 2.000 ili su
  duži od budžeta) i „Moji recepti” po vremenu pripreme i dalje mogu dati nepotpun spisak, uz
  obaveštenje; ručni izbor za kuvar tada može da pređe na redosled od najnovijih.
- Izmena starog, prevelikog recepta koja samo menja slova (na primer „c” u „č”) može biti
  odbijena; član tada skraćuje tekst.
- Brisanje sastojka postaje nemoguće kada recepti zajedno pređu budžet; tada bi trebalo
  prebaciti proveru u više mutacija (paginacija). Za sada je to predlog, nije implementirano.
- Zabrana naloga i dalje ne briše recepte; administrator ih uklanja jedan po jedan.
- `convex/images.ts` (`cleanupOrphans`) i dalje čita sve recepte bez budžeta; to rešava
  posebna izmena za otpremanje fotografija (nalaz 4).
