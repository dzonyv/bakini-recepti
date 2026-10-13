# 12 — Rizici, pretpostavke i otvorena pitanja

## Ažuriranje 29. 9. 2026.

AI limit i dnevna kvota su memorijski po backend instanci; resetuju se pri restartu i zbirno ne ograničavaju više instanci. Dnevna kvota meri broj poziva, ne cenu. Provajder mora imati zasebnu finansijsku granicu. Produkcijski S3 provider, privatni bucket, backup, lifecycle i nadzor cleanup zadataka još nisu konfigurisani. Ostava čuva samo prisustvo sastojaka; količine i jedinice nisu deo v1 rangiranja. Raniji rizici o neimplementiranom voice/pantry/upload toku ispod su istorijske procene.


## Potvrđene činjenice

Status usklađen sa kodom 7. 9. 2026; ovo nije novi security audit.

- Frontend je React/Vite/Figma Make projekat u root-u, sa API klijentom, auth/recipe/favorite ekranima i frontend testovima; URL router još nije uveden.
- Recepti, profil i favorites dolaze iz API-ja. Ostava je lokalna beleška; voice demonstracija je uklonjena iz aktivnog toka.
- Backend postoji: Java 21/Spring Boot, Maven, PostgreSQL/Flyway, sedam migracija, JPA modeli i repozitorijumi.
- Implementirani su catalog i auth endpoint-i, recipe create/owned detail/delete i add-favorite.
- Recipe lista sa pretragom, filterima, sortiranjem, paginacijom i owner-scoped favorite stanjem je izložena kroz API. Update sa kontrolom verzije je implementiran; favorites list/remove su implementirani.
- Recipe detail čita favorite stanje prijavljenog vlasnika; regresioni test pokriva false → true i pristup drugog korisnika.
- Git repository i GitHub origin `dzonyv/bakini-recepti` postoje, kao i CI workflow za frontend build/backend verify i Dependabot konfiguracija.
- Postoje backend unit, MockMvc i PostgreSQL Testcontainers testovi. Poslednji lokalni backend verify prolazi sa 137 uspešnih testova; branch protection još nije potvrđen na GitHub-u; CodeQL je odložen jer je repository privatan.

## Postojeći model i granice MVP-a

- Backend podržava više naloga i privatne recepte sa jednim owner-om i jednom kategorijom.
- JWT access token i rotating refresh sesije već su implementirani; [ADR 0008](adr/0008-authentication.md) beleži prihvaćenu auth osnovu.
- MVP uključuje autentifikaciju, CRUD recepata, pretragu i per-user favorites; frontend auth flow je implementiran.
- Opcioni image URL pripada MVP-u. Upload, trajni pantry, pravi voice input, tags i sharing ostaju kasniji scope.
- Ingredient quantity je decimalna ili odsutna, a unit kratka tekstualna vrednost. Konverzije i složeniji izrazi nisu implementirani.
- Deployment provider, domeni i produkcijska topologija ostaju otvoreni; od njih zavisi finalna CORS/cookie konfiguracija.

## Tehnički rizici

| Rizik | Verovatnoća | Uticaj | Mitigacija |
| --- | --- | --- | --- |
| Rast frontend kompleksnosti | srednja | srednji | ekrani su izdvojeni u komponente, transport i auth u API klijent |
| Nepokriveni browser edge-case scenariji | srednja | srednji | Vitest/Testing Library i osnovni desktop/mobile E2E; proširivati acceptance uz razvoj |
| JPA N+1/lazy problemi | srednja | srednji/visok | projections, explicit detail fetch, OSIV off, query-count integration test |
| Cross-origin refresh kolačić i više browser tabova | srednja | visok | proverena same-origin sesija; deployment topologija i koordinacija rotacije među tabovima zahtevaju zasebnu proveru |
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
| Greške i zastareli odgovori | loš integration UX | loading/error/retry stanja, otkazivanje starih upita i session generation provera su implementirani |

## Security rizici

- JWT/refresh strategija je prihvaćena; CSRF je trenutno isključen. Proveriti cookie endpoint-e, CORS i deployment topologiju pre produkcije.
- Access token je samo u memoriji; refresh token je HttpOnly kolačić. XSS zaštita i CSP ostaju obavezni pri produkcijskoj pripremi.
- Wildcard CORS sa credentials je nebezbedan i tehnički neispravan.
- Tuđ resource može biti otkriven različitim `403`/`404` ponašanjem.
- Password/account logging ili validation response može otkriti osetljive podatke.
- Upload donosi MIME spoofing, oversized file, malware i object ownership rizike.
- In-memory auth rate limit ublažava brute force na jednoj instanci, ali nije zajednički između više instanci niti zamena za gateway/distributed limiter.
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

### Posle osnovne frontend integracije

- Uvođenje URL/deep-link routing-a i obnova izabranog ekrana.
- Trajna ostava, glasovni unos i uređivanje zajedničkog kataloga sastojaka.
- Multi-tab refresh koordinacija i cross-origin deployment provere.
- Login/register, istek sesije, edit/delete i structured ingredient unos su implementirani.

### Pre produkcije

- Provider, domeni, region i frontend/backend origin-i.
- Upravljanje secrets, backup/restore, retention i rollback procedurama.
- Licenca i željena repository visibility; GitHub owner je već `dzonyv`.
- Rate limit i dodatni security/coverage kriterijumi.
- Potvrda dostupnih required CI checks i branch protection podešavanja.

### Zaseban budući scope

- Brisanje naloga, retention/anonymization, password reset i email verification.
- Admin/moderator operacije i eventualna promena recipe visibility pravila.
- Odvojeno cooking/preparation vreme, unit konverzije, fractions/ranges i tags.
- Image storage/provider, upload limiti i odgovornost za prava nad slikama.
- Trajni pantry, pravi voice unos, napredne preporuke i external identity provider.

Prihvaćene i implementirane odluke nisu ponovo otvorene ovim spiskom.
Promene trajnog modela zahtevaju novu migraciju i odgovarajući ADR.
