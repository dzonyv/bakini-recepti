# 12 — Rizici, pretpostavke i otvorena pitanja

## Potvrđene činjenice

Status usklađen sa kodom 7. 9. 2026; ovo nije novi security audit.

- Frontend je React/Vite/Figma Make projekat u root-u, bez API poziva, router-a i automatizovanih testova.
- Frontend recepti, profil, favorites, voice rezultat i pantry ostaju mock/in-memory.
- Backend postoji: Java 21/Spring Boot, Maven, PostgreSQL/Flyway, šest migracija, JPA modeli i repozitorijumi.
- Implementirani su catalog i auth endpoint-i, recipe create/owned detail/delete i add-favorite.
- Recipe lista sa pretragom, filterima, sortiranjem, paginacijom i owner-scoped favorite stanjem je izložena kroz API. Update sa kontrolom verzije je implementiran; favorites list/remove još nisu implementirani.
- Recipe detail čita favorite stanje prijavljenog vlasnika; regresioni test pokriva false → true i pristup drugog korisnika.
- Git repository i GitHub origin `dzonyv/bakini-recepti` postoje, kao i CI workflow za frontend build/backend verify.
- Postoje backend unit, MockMvc i PostgreSQL Testcontainers testovi. Backend verify za izmenu recepta prolazi sa 106 uspešnih testova; branch protection nije proveren.

## Postojeći model i granice MVP-a

- Backend podržava više naloga i privatne recepte sa jednim owner-om i jednom kategorijom.
- JWT access token i rotating refresh sesije već su implementirani; [ADR 0008](adr/0008-authentication.md) beleži prihvaćenu auth osnovu.
- MVP uključuje autentifikaciju, CRUD recepata, pretragu i per-user favorites; frontend auth flow tek predstoji.
- Opcioni image URL pripada MVP-u. Upload, trajni pantry, pravi voice input, tags i sharing ostaju kasniji scope.
- Ingredient quantity je decimalna ili odsutna, a unit kratka tekstualna vrednost. Konverzije i složeniji izrazi nisu implementirani.
- Deployment provider, domeni i produkcijska topologija ostaju otvoreni; od njih zavisi finalna CORS/cookie konfiguracija.

## Tehnički rizici

| Rizik | Verovatnoća | Uticaj | Mitigacija |
| --- | --- | --- | --- |
| Monolitni `App.tsx` otežava API integraciju | visoka | srednji | postepen component/API adapter refactor u posebnom odobrenom PR-u |
| Nema frontend test setup-a | visoka | visok pri integraciji | dodati minimalne mapper/component testove pre zamene mock podataka |
| JPA N+1/lazy problemi | srednja | srednji/visok | projections, explicit detail fetch, OSIV off, query-count integration test |
| Auth povećava MVP obim | visoka | visok | povezati postojeći auth backend sa UI-jem kroz testirane tokove |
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

- JWT/refresh strategija je prihvaćena; CSRF je trenutno isključen. Proveriti cookie endpoint-e, CORS i deployment topologiju pre produkcije.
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

- Verzije su definisane u build konfiguraciji; ažurnost i ranjivosti nisu proverene ovom dokumentacionom revizijom.
- Major Node/pnpm drift može promeniti lock/install ponašanje.
- Dodavanje mapper/query/auth biblioteka bez potrebe povećava attack/maintenance
  površinu.
- Docker image floating tag može promeniti bazu bez review-a.

Mitigacija: compatibility provera pri nadogradnji, zaključane verzije,
minimalni dependencies, automated update PR-ovi sa testovima i eksplicitan
PostgreSQL major/minor policy.

## Preostala otvorena pitanja

### Pre frontend integracije

- Login/register UX i ponašanje pri isteku sesije.
- Uvođenje URL/deep-link routing-a.
- Prikaz pantry/voice demonstracija dok su van MVP backend scope-a.
- Edit/delete kontrole i structured ingredient unos.

### Pre produkcije

- Provider, domeni, region i frontend/backend origin-i.
- Upravljanje secrets, backup/restore, retention i rollback procedurama.
- Licenca i željena repository visibility; GitHub owner je već `dzonyv`.
- Rate limit i dodatni security/coverage kriterijumi.
- Potvrda required CI checks i branch protection podešavanja.

### Zaseban budući scope

- Brisanje naloga, retention/anonymization, password reset i email verification.
- Admin/moderator operacije i eventualna promena recipe visibility pravila.
- Odvojeno cooking/preparation vreme, unit konverzije, fractions/ranges i tags.
- Image storage/provider, upload limiti i odgovornost za prava nad slikama.
- Trajni pantry, pravi voice unos, napredne preporuke i external identity provider.

Prihvaćene i implementirane odluke nisu ponovo otvorene ovim spiskom.
Promene trajnog modela zahtevaju novu migraciju i odgovarajući ADR.
