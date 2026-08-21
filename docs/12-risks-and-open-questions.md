# 12 — Rizici, pretpostavke i otvorena pitanja

## Potvrđene činjenice

- Frontend je React/Vite/Figma Make projekat u repository root-u.
- Backend ne postoji.
- Git repository i GitHub remote ne postoje.
- Frontend nema API pozive, router ni automatizovane testove.
- Podaci, user, favorites, voice rezultat i pantry su mock/in-memory.
- Nisu pronađene `.env` datoteke ni očigledne tajne.

## Radne pretpostavke

Pretpostavke nisu potvrđeni zahtevi i mogu promeniti plan:

1. Product naziv i preporučeni repository naziv su `BakiniRecepti` /
   `bakini-recepti`.
2. Backend je Java 21 LTS/Spring Boot modularni monolith sa Maven-om.
3. PostgreSQL je jedina ciljna baza; Flyway upravlja schema-om.
4. Aplikacija će biti multi-user jer postoje profile/logout/favorites elementi.
5. Recipe je privatan i pripada jednom owner-u dok sharing nije potvrđen.
6. Jedan recipe ima jednu primary category; tags nisu MVP.
7. Authentication i per-user favorites pripadaju ciljnom MVP-u, iako frontend
   auth UI još ne postoji.
8. MVP prihvata opcioni HTTPS image URL; upload/object storage je kasniji scope.
9. Ingredient količina može biti decimalna ili odsutna („po ukusu“), a unit je
   kratka tekstualna vrednost dok se ne potvrdi katalog/conversion.
10. Backend i frontend će se deploy-ovati kao odvojeni procesi, uz konfigurisani
    CORS.

## Tehnički rizici

| Rizik | Verovatnoća | Uticaj | Mitigacija |
| --- | --- | --- | --- |
| Monolitni `App.tsx` otežava API integraciju | visoka | srednji | postepen component/API adapter refactor u posebnom odobrenom PR-u |
| Nema frontend test setup-a | visoka | visok pri integraciji | dodati minimalne mapper/component testove pre zamene mock podataka |
| JPA N+1/lazy problemi | srednja | srednji/visok | projections, explicit detail fetch, OSIV off, query-count integration test |
| Auth povećava MVP obim | visoka | visok | potvrditi scope pre skeleton-a; isporučivati vertikalne tokove |
| API i committed OpenAPI divergiraju | srednja | visok | contract validation/diff u CI-u |
| Node/pnpm host verzije odstupaju | visoka | srednji | `mise`, Corepack i zaključane CI verzije |
| Preširok Git LFS config | srednja | srednji | potvrditi LFS pre lokalnih binarnih assets; po potrebi zasebno suziti |

## Rizici reorganizacije frontenda

- `.figma/make` skripte i Vite plugins očekuju root-relative strukturu.
- `package.json`, lockfile, `index.html`, `vite.config.ts` i alias `@` morali bi
  biti koordinisano premešteni/promenenjeni.
- Figma preview/deploy može prestati da radi iako lokalni Vite build prođe.
- Hosting root/base URL pretpostavke mogu postati pogrešne.
- CI working directory i dependency cache path morali bi se promeniti.

Mitigacija: frontend ostaje u root-u. Reorganizacija zahteva zasebnu potvrdu,
backup/clean Git state i preview + production build regression proveru.

## Frontend–backend compatibility rizici

| Razlika | Rizik | Plan |
| --- | --- | --- |
| `time` string vs numeric minutes | parsing/localization bug | API `prepTimeMinutes`, frontend formatter |
| category string vs entity | nestabilan naziv/ID | Category response + adapter `name` |
| ingredient strings vs structured lines | gubitak količine/unit-a | typed line + presentation formatter |
| Serbian difficulty vs enum | contract vezan za jezik | `EASY/MEDIUM/HARD` + localization map |
| global `favorite` vs per-user relation | privacy/semantic bug | `isFavorite` iz authenticated context-a |
| local `Date.now()` ID vs DB ID | collision/type problem | server-generated BIGINT |
| nema URL routing-a | refresh/deep-link problem | router je poseban frontend scope |
| UI nema loading/error/auth ekran | loš integration UX | prvo API state model i auth flow |

## Security rizici

- Nejasna token/session i cookie/CSRF strategija.
- Token u `localStorage` povećava posledice XSS-a.
- Wildcard CORS sa credentials je nebezbedan i tehnički neispravan.
- Tuđ resource može biti otkriven različitim `403`/`404` ponašanjem.
- Password/account logging ili validation response može otkriti osetljive podatke.
- Upload donosi MIME spoofing, oversized file, malware i object ownership rizike.
- Auth bez rate limit-a omogućava brute force/credential stuffing.
- Remote Unsplash/Google resursi nose privacy, availability i CSP posledice.

Mitigacija: finalizovati auth ADR sa deployment topologijom, default-deny
authorization, ownership integration testovi, minimalni logovi, exact CORS,
secure secret injection i odlaganje upload-a do object-storage threat model-a.

## Database rizici

- Pogrešna cascade pravila mogu izazvati data loss.
- Duplicate/normalization pravila za email i ingredient mogu biti nedosledna.
- `NUMERIC(10,3)` i string unit možda ne pokrivaju sve buduće recepte.
- `%contains%` search bez trigram index-a neće skalirati.
- Over-indexing usporava write i povećava održavanje.
- Flyway migration promenjena nakon deljenja izaziva checksum failure.
- Produkcioni backup/restore i retention još nisu definisani.

Mitigacija: constraints u migration-ima, Testcontainers, explain/query merenje
pre specijalnih indexa, immutable migrations i testiran managed backup/restore.

## Deployment rizici

- Provider, domen, TLS termination i frontend/backend origin-i nisu poznati.
- Container memory može biti ograničavajući za Spring Boot.
- Ephemeral disk nije prikladan za image storage ili PostgreSQL podatke.
- Migration pokretanje iz više instanci zahteva kontrolu.
- CORS/SameSite cookie ponašanje zavisi od stvarnih domena.
- Nema definisanog rollback-a za schema promene.

Mitigacija: deployment ADR pre produkcije, managed PostgreSQL, resource limits i
merenja, object storage, readiness probes, expand/contract migrations i smoke
test u production-like okruženju.

## Dependency rizici

- Tačne Spring Boot/dependency verzije nisu live proverene u ovoj planning fazi.
- Major Node/pnpm drift može promeniti lock/install ponašanje.
- Dodavanje mapper/query/auth biblioteka bez potrebe povećava attack/maintenance
  površinu.
- Docker image floating tag može promeniti bazu bez review-a.

Mitigacija: zvanična compatibility provera pri skeleton-u, zaključane verzije,
minimalni dependencies, automated update PR-ovi sa testovima i eksplicitan
PostgreSQL major/minor policy.

## Otvorena pitanja koja blokiraju ili menjaju dizajn

### Product i korisnici

1. Da li je aplikacija za jednog korisnika ili više naloga?
2. Da li su recipes privatni, javni ili korisnik bira visibility?
3. Da li su register/login obavezni za prvi MVP?
4. Da li postoje admin/moderator uloge?
5. Da li user može trajno obrisati nalog i koji retention/anonymization važi?

### Recipe model

6. Da li su edit i delete obavezni iako trenutni UI nema te kontrole?
7. Da li isti user sme imati više recipes istog naslova?
8. Da li recipe ima tačno jednu category ili više categories/tags?
9. Da li se čuvaju preparation time i cooking time odvojeno?
10. Da li ingredient units moraju imati konverziju i localization?
11. Da li se podržavaju fractions, ranges i izrazi „po ukusu“?

### Frontend funkcionalnosti

12. Da li stvarni voice input ulazi u scope ili trenutni UI ostaje demonstracija?
13. Da li pantry treba da bude perzistentan po korisniku?
14. Da li recipe suggestions ostaju client-side u MVP-u?
15. Da li URL/deep-link routing treba uvesti tokom integracije?
16. Da li je postojeći hardkodovani profil samo mock ili ciljna persona?

### Slike i storage

17. Da li su dozvoljeni samo remote image URL-ovi ili upload mora biti MVP?
18. Ako postoji upload, koji object storage/provider, limit i retention se
    zahtevaju?
19. Ko je odgovoran za prava/licencu nad recipe slikama?

### GitHub i deployment

20. Da li je repository public ili private i pod kojim owner/organization nalogom?
21. Koju license koristiti?
22. Koji deployment provider, domen i region su planirani?
23. Da li frontend i backend dele parent domen, što utiče na cookie/CORS odluku?
24. Ko upravlja produkcionim secrets i PostgreSQL backup-om?

### Tehnologija

25. Da li je Java 21 obavezna ili treba proceniti noviji LTS pri skeleton-u?
26. Da li akademski zahtev eksplicitno traži JWT, Swagger UI ili određeni coverage?
27. Da li tim ima standard za Maven, package naming ili CI action pinning?

## Predloženi prioritet odgovora

Pre backend skeleton-a odgovoriti na 1–3, 20–23, 25–27. Pre migrations odgovoriti
na 5–11. Pre frontend integracije odgovoriti na 12–16. Pre image implementacije
odgovoriti na 17–19.
