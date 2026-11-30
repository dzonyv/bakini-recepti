# ADR 0020 — Rad bez interneta

- Status: Prihvaćeno
- Datum: 2026-11-29

## Kontekst

Članovi kuvaju sa telefonom u kuhinji, gde je signal često slab. Aplikacija je imala manifest i
ikonice, ali bez service workera se bez mreže nije otvarala. Prijava (Clerk) i podaci (Convex
WebSocket) zahtevaju mrežu, a uređaj ponekad deli više članova porodice.

## Odluka

- Service worker pišemo sami (`src/serviceWorker/sw.ts`, oko 100 redova), a ne preko
  `vite-plugin-pwa`/Workbox. Potrebna pravila su mala (keš verzije, mreža prvo za stranicu,
  fotografije, `version.json` nikad iz keša), a sami ih lako pratimo kroz Vite 8 i rolldown bez
  četiri nove zavisnosti. Pravila su u `rules.ts` i imaju testove.
- Plugin u `vite.config.ts` gradi `sw.js` sa oznakom verzije i spiskom fajlova za keš. Svaka verzija
  ima svoj keš; nova se odmah aktivira i briše prethodni, pa postojeći baner „Osveži” i
  `reloadOnStaleChunk` rade kao i ranije.
- Recepti se čuvaju u IndexedDB onako kako ih vraća `recipes.get`: poslednjih 30 otvorenih,
  najduže 30 dana. Fotografije čuva service worker (najviše 60). Ne čuvamo celu kolekciju unapred,
  da telefon ne troši prostor i podatke na recepte koje član ne otvara.
- Bez mreže aplikacija ne čeka Clerk: otvara se `OfflineApp`, koji prikazuje samo sačuvane recepte
  i ne zove server. Čitanje, porcije, štikliranje, kuvanje korak po korak i tajmeri rade; izmene,
  omiljeni, jelovnik, spisak, dnevnik i AI čekaju vezu.
- Keš pripada jednom nalogu. Odjava, prijava drugog naloga, ekran za prijavu kada ima mreže i nalog
  koji nije aktivan brišu bazu i keš fotografija.

## Posledice

- Ko se ne odjavi, na tom uređaju i bez mreže vidi sačuvane recepte, kao što i sa mrežom ostaje
  prijavljen. Na deljenom uređaju treba se odjaviti; uputstvo to kaže.
- Recept sačuvan pre izmene drugog člana prikazuje se u staroj verziji dok se veza ne vrati.
- Izmene bez mreže se ne čuvaju za kasnije slanje; to bi tražilo rešavanje sukoba i nije deo ove
  odluke.
- Nova spoljna adresa za fotografije morala bi se dodati u pravila service workera i u CSP
  (`connect-src`).
