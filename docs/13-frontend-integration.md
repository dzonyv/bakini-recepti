# 13 — Frontend integracija

## Trenutna integracija (29. 9. 2026.)

Browser transkript se šalje AI servisu, a dobijeni nacrt ostaje u formi za proveru. Nepoznata obavezna polja ostaju prazna. Ostava čita i menja stavke preko `/pantry`, a predloge preko `/pantry/suggestions`. Admin ekran prikazuje paginirane korisnike i katalog. Slika se bira kao fajl; recept se prvo sačuva, zatim se slika šalje na `/recipes/{id}/image`. Ako upload ne uspe, forma pamti sačuvani ID i dopušta ponovni pokušaj bez dupliranja recepta. Privatna slika se učitava uz bearer token; stari HTTPS URL-ovi se i dalje prikazuju.


## Implementirani tokovi

Frontend više ne prikazuje demo recepte ili fiksni profil. Registracija, prijava,
obnova sesije i odjava koriste postojeći auth API. Liste recepata i favorita imaju
serversku paginaciju i sortiranje; pretraga po nazivu/sastojku/kategoriji i filteri
kategorije, težine i vremena koriste recipe list API.

Detalj prikazuje stvarne količine, jedinice, napomene i korake. Kreiranje i izmena
biraju sastojke iz paginiranog kataloga i šalju njihove ID-jeve. Izmena šalje
trenutnu verziju. Na 409 unos ostaje u formularu; korisnik eksplicitno bira zamenu
poslednjom serverskom verzijom. Brisanje recepta zahteva potvrdu u ekranu.

Promena favorita prikazuje se tek nakon uspešnog API odgovora. Neuspeli zahtev
ne menja lokalno stanje favorita. Stari upiti se otkazuju pri promeni filtera ili
ekrana; odgovor prethodne sesije se ne prikazuje novom korisniku.

## Sesija i konfiguracija

Access token postoji samo u memoriji, a browser upravlja HttpOnly refresh
kolačićem. Osvežavanje stranice poziva `/auth/refresh`. Istovremeni 401 odgovori
dele jedan refresh zahtev, dok kasni odgovor za stari token koristi već obnovljen
token. Ponovljeni 401 završava sesiju. Mrežni problem prikazuje grešku i mogućnost
ponovnog pokušaja; mutation zahtevi se ne ponavljaju automatski posle mrežne greške.

- Lokalni browser poziva `/api/v1`; Vite prosleđuje `/api` na `http://localhost:8080`.
- `API_PROXY_TARGET` menja samo razvojni proxy (environment promenljiva pri pokretanju Vite-a).
- `VITE_API_BASE_URL` je build-time opcija; podrazumevana vrednost je `/api/v1`.
- `pnpm preview` i produkcijski statički hosting ne obezbeđuju razvojni proxy.
  Produkcija treba da prosleđuje `/api` na backend na istom origin-u. Odvojeni
  origin-i zahtevaju stvarnu proveru CORS-a, Secure/SameSite kolačića i CSRF politike.
- Greške sesije i mreže ne prikazuju tokene ni lozinke.

## Pokretanje i testiranje

Pokrenuti PostgreSQL i backend prema [backend uputstvu](../backend/README.md),
zatim `pnpm dev`. V7 migracija dodaje početni zajednički katalog sastojaka.

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

E2E testovi podižu svoj Vite na `127.0.0.1:18443` i očekuju već pokrenut backend
na `localhost:8080` (npr. `mvnw spring-boot:run`, koji koristi `local` profil). `E2E_API_TARGET` može usmeriti test na zaseban lokalni backend.
Koristiti isključivo razvojnu ili privremenu bazu: testovi registruju jedinstvene
probne naloge i kreiraju/obrišu recept, a nalozi ostaju dok se test baza ne ukloni.
Desktop i mobilni test prolaze registraciju, unos, pretragu, favorite, refresh,
izmenu, brisanje, odjavu i ponovnu prijavu. Izlazi su u ignorisanom `test-results/`.

CI izvršava typecheck, Vitest, build i backend verify. Browser E2E je lokalna
provera i ne pokreće se automatski u postojećem CI poslu.

## Granice

Istorijsko stanje prve frontend iteracije: ostava je bila lokalna beleška preko profila. Trenutno stanje je serverom sačuvana ostava, opisana na početku dokumenta.
Glasovni unos, upload, deljenje, trajna ostava, proširivanje kataloga kroz UI i
URL/deep-link routing ostaju naredni scope. Posle reload-a sesija i podaci ostaju,
a ekran se vraća na početnu stranicu. Multi-tab refresh koordinacija i
cross-origin produkcijska topologija nisu deo ove provere.

## Lokalna verifikacija (7. 9. 2026)

Prošlo je 17 frontend testova, 133 backend testa, typecheck, production build i
oba Playwright scenarija (desktop/mobile). Browser test je koristio privremeni
PostgreSQL 16 kontejner i paket backenda sa V7, preko Vite proxy-ja.
Test instance su uklonjene po završetku; produkcijska topologija nije verifikovana.
