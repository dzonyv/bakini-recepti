# 11 — Implementacioni plan

## Trenutni inkrement (29. 9. 2026.)

Implementirani su admin CRUD kataloga i paginirani pregled korisnika, ograničenja AI nacrta, trajna ostava sa predlozima i S3 kompatibilan tok slike. Stariji fazni opisi ispod ostaju istorija planiranja. Produkcijska S3 konfiguracija i deljena distribuirana AI kvota ostaju operativni naredni koraci.


## Pravila plana

Status je usklađen sa kodom 7. 9. 2026. Istorijske napomene o verifikaciji nisu rezultat novog pokretanja testova. Ciljevi i testovi ispod opisuju acceptance kriterijume, uključujući preostali rad.
Svaka faza dobija zaseban mali PR gde je praktično. Sledeća faza ne počinje dok
zavisnosti i verification prethodne faze nisu zadovoljeni.

## Provera frontend integracije (7. 9. 2026)

- `pnpm typecheck`, `pnpm test` (17 testova) i `pnpm build` prolaze.
- `pnpm test:e2e` prolazi na desktop i mobilnom Chromium prikazu sa stvarnim backendom i privremenom PostgreSQL bazom.
- `backend/mvnw.cmd -B verify` prolazi: 133 testa, 0 failures/errors/skipped, uključujući V7 na praznoj bazi i nadogradnju sa V6 bez prepisivanja postojećih sastojaka.
- Relevantni TypeScript fajlovi su obrađeni projektnim `oxfmt` formatterom; njegove greške kod inline type deklaracija su ispravljene i potvrđene typecheck-om. Formatter 0.2 ne podržava sve CSS/JSON/Markdown/YAML/Java ciljeve.
- REST ugovor i schema nisu menjani; V7 dodaje početne podatke. Sesija, UX i granice opisani su u [dokumentu 13](13-frontend-integration.md) i [ADR 0011](adr/0011-frontend-api-integration.md).
- Lokalni browser tok je verifikovan; produkcijska CORS/cookie/CSRF topologija, multi-tab koordinacija i required GitHub checks nisu deo ove provere.

## Sledeći koraci

1. Uskladiti dokumentaciju sa kodom — implementirano.
2. Ispraviti `isFavorite` u recipe detail odgovoru i dodati regresioni test — implementirano.
3. Recipe list/search/filter/sort/pagination kroz service i API sloj — implementirano, uz PostgreSQL testove i proveru broja upita.
4. Recipe update sa ownership proverom, kontrolom verzije i PostgreSQL testom istovremenih upisa — implementirano.
5. Favorites list i idempotent remove — implementirano, uz proveru vlasništva i konkurentne idempotentnosti dodavanja.
6. Povezati frontend: API klijent, auth, recipe/favorite tokovi, loading/error stanja i testovi — implementirano; detalji u [frontend integraciji](13-frontend-integration.md).
7. Proveriti kompletne MVP tokove i završiti security hardening.
8. Pripremiti deployment, backup/restore, rollback i release.

Testove i API dokumentaciju dopunjavati uz svaki PR. Upload slika, trajni pantry,
pravi voice input i napredne preporuke ostaju kasniji scope.
Numeracija faza ispod čuva prvobitni plan.

## 1. Potvrda lokalne strukture

> Status: Implementirano; frontend je u root-u, backend u backend/.

- **Cilj:** zaključati odluku da frontend ostaje u root-u, a backend ide u
  `backend/`.
- **Fajlovi:** `docs/01-local-project-analysis.md`, `README.md`, `AGENTS.md`.
- **Zavisnosti:** postojeći Figma Make/Vite projekat.
- **Testovi:** nema code testa; read-only strukturalna provera.
- **Verifikacija:** `pnpm install --frozen-lockfile` i `pnpm build` sa Node 22
  kada se odobri generisanje build output-a.
- **Commit:** `docs(project): confirm local repository structure`.

## 2. Git inicijalizacija

> Status: Implementirano; Git repository i GitHub origin postoje, uz PR integraciju u main.

- **Cilj:** kreirati lokalni Git repository sa `main` granom i čistim initial
  snapshot-om.
- **Fajlovi:** `.gitignore`, `.gitattributes`, svi odobreni source/docs fajlovi.
- **Zavisnosti:** potvrda korisnika, Git LFS odluka i secret pregled.
- **Testovi:** `git diff --cached --check`; ručna secret/build-artifact provera.
- **Verifikacija:** `git status --short`, branch `main`, bez remote-a dok nije
  posebno odobren.
- **Commit:** `chore: initialize BakiniRecepti repository`.

## 3. Osnovna dokumentacija

> Status: Postoji; ova revizija usklađuje status i preostali rad. Početne analize ostaju istorijski kontekst.

- **Cilj:** omogućiti onboarding i jasan contribution/security proces.
- **Fajlovi:** `README.md`, `AGENTS.md`, `CONTRIBUTING.md`, `CHANGELOG.md`,
  `docs/*`, `.github/*`.
- **Zavisnosti:** potvrđeni product/repository naziv i license odluka.
- **Testovi:** link/path pregled i Markdown lint tek ako se odobri tooling.
- **Verifikacija:** sve komande/status tvrdnje odgovaraju stvarnom repository-ju.
- **Commit:** `docs: add project planning and contribution guides`.



## 4. Spring Boot backend skeleton

> Status: Implementirano na grani `feature/backend-skeleton`; provereno kroz `mvnw.cmd -B verify` i Actuator smoke test.

- **Cilj:** minimalna buildable aplikacija bez poslovne implementacije.
- **Fajlovi:** `backend/pom.xml`, `backend/mvnw*`, `.mvn/wrapper/*`, application
  class, minimalni `application.yml`, početni context test.
- **Zavisnosti:** potvrđena Spring Boot/Java compatibility matrica i groupId.
- **Testovi:** context load bez spoljne produkcione baze; Maven Wrapper smoke.
- **Verifikacija:** `backend/mvnw verify`, reproducibilno na čistoj mašini.
- **Commit:** `feat(backend): initialize Spring Boot service`.

## 5. PostgreSQL i Docker Compose

> Status: Implementirano i provereno lokalno 23. 8. 2026: Docker Compose healthcheck i SQL smoke provera su uspešni.

- **Cilj:** lokalna ciljna baza sa healthcheck-om.
- **Fajlovi:** `docker-compose.yml`, `.env.example`, backend datasource config.
- **Zavisnosti:** Docker, potvrđen PostgreSQL image/version.
- **Testovi:** connection smoke kroz integration test, ne ručni credential u kodu.
- **Verifikacija:** `docker compose config`, `up -d postgres`, healthy status i
  kontrolisano `down` bez brisanja volume-a.
- **Commit:** `chore(dev): configure local PostgreSQL service`.

## 6. Environment konfiguracija

> Status: Implementirano na grani `feature/environment-config`; lokalni, testni i produkcioni profil imaju odvojene datasource/CORS ugovore.

- **Cilj:** `local`, `test`, `prod` profili bez tajni u repository-ju.
- **Fajlovi:** `application.yml`, profile fajlovi, typed configuration properties,
  `.env.example`, config testovi.
- **Zavisnosti:** datasource, CORS i deployment pretpostavke.
- **Testovi:** missing required prod variable; local defaults; config binding.
- **Verifikacija:** startup po profilima, logovi bez credentials.
- **Commit:** `chore(config): add application profiles and environment contract`.

## 7. Database migrations

> Status: Implementirano na grani `feature/flyway-schema`; inicijalne V1–V5 migracije dopunjene su V6 migracijom za auth sesije. Postoje PostgreSQL Testcontainers provere migracija.

- **Cilj:** Flyway schema za users, categories, ingredients, recipes, steps,
  ingredient lines i favorites.
- **Fajlovi:** `backend/src/main/resources/db/migration/V*__*.sql`.
- **Zavisnosti:** potvrđeni auth/ownership, duplicate title i unit zahtevi.
- **Testovi:** prazna PostgreSQL migracija, seed categories, constraints i JPA
  validation.
- **Verifikacija:** `mvnw verify`; Flyway schema history bez checksum greške.
- **Commit:** `feat(db): add initial PostgreSQL schema migrations`.

## 8. Domain modeli

> Status: Implementirano na grani `feature/domain-models`; Hibernate `validate` mapiranja potvrđena su na PostgreSQL Testcontainers instanci.

- **Cilj:** entities/enums sa invariant-ima i bez HTTP coupling-a.
- **Fajlovi:** `recipe/domain`, `ingredient/domain`, `category/domain`,
  `user/domain`.
- **Zavisnosti:** migrations i JPA mapping odluke.
- **Testovi:** entity/value behavior, normalization, ordered children, version.
- **Verifikacija:** JPA mappings validiraju schema-u na PostgreSQL-u.
- **Commit:** `feat(domain): add recipe and user domain models`.

## 9. Repositories

> Status: Implementirano na grani `feature/persistence-repositories`; PostgreSQL Testcontainers pokriva recipe filter i favorite lookup.

- **Cilj:** persistence queries za ownership, filters, projections i details.
- **Fajlovi:** module `infrastructure/*Repository`, specification/query helpers.
- **Zavisnosti:** entities, indexes, pagination contract.
- **Testovi:** PostgreSQL repository testovi za kombinovane filtere, duplicate
  join rezultat, favorite flag i stable sort.
- **Verifikacija:** query plans/reprezentativni query count; nema N+1 u listi.
- **Commit:** `feat(persistence): add PostgreSQL repositories and recipe queries`.

## 10. Services

> Status: Delimično implementirano: recipe create, ownership read/delete i idempotent add-favorite, uz transakcione granice i testove. List/search/filter/sort/pagination servis je implementiran; update sa kontrolom verzije je implementiran; favorites list/remove su implementirani, uz ownership proveru i konkurentnu idempotentnost dodavanja.

- **Cilj:** application use-case-ovi i transaction boundaries.
- **Fajlovi:** module `application` services, exceptions i public module API.
- **Zavisnosti:** repositories, clock/security principal abstraction.
- **Testovi:** unit testovi za create/update/delete, ownership, categories,
  normalization i favorite idempotency.
- **Verifikacija:** service suite i transakcioni integration scenariji.
- **Commit:** `feat(recipe): implement recipe application services`.

## 11. DTO modeli i mappers

> Status: Implementirano na grani `feature/recipe-dtos`: immutable request/response DTO-i, shared page response i ručni mapperi, uz unit testove.

- **Cilj:** stabilan API boundary nezavisan od JPA entities.
- **Fajlovi:** module `api/*Request`, `*Response`, ručni mapper-i, shared page DTO.
- **Zavisnosti:** OpenAPI schema i service results.
- **Testovi:** null/enum/time/category/ingredient/step mapping; no entity leak.
- **Verifikacija:** response fixtures validiraju OpenAPI contract.
- **Commit:** `feat(api): add recipe DTOs and explicit mappers`.

## 12. Controllers

> Status: Delimično implementirano: javne category i ingredient rute, kao i zaštićeni recipe create/owned detail/delete i add-favorite endpoint-i sa JWT principal-om, DTO mapiranjem i PostgreSQL Testcontainers proverom. Zaštićeni recipe list/search/filter/sort/pagination endpoint je implementiran. Recipe update je implementiran; favorites list i remove-favorite su implementirani. Frontend integracija je implementirana.

- **Cilj:** izložiti `/api/v1` CRUD/list/category/ingredient/favorite endpoint-e.
- **Fajlovi:** module controllers i route config.
- **Zavisnosti:** services, DTOs, security principal.
- **Testovi:** MockMvc happy path, status/header/body, pagination/query parsing.
- **Verifikacija:** OpenAPI primeri prolaze prema stvarnom endpoint-u.
- **Commit:** `feat(api): expose recipe and favorite endpoints`.

## 13. Validation i error handling

> Status: Delimično implementirano: RFC 9457 Problem Details advice pokriva validation, malformed, not-found, conflict i internal greške. Authentication entry point sada vraća `401 application/problem+json` sa `AUTHENTICATION_REQUIRED`, a access-denied handler `403` sa `ACCESS_DENIED`; postoje integracioni testovi. Dalje dopunjavati uz nove rute.

- **Cilj:** Bean Validation i konzistentan RFC 9457 Problem Details.
- **Fajlovi:** validation annotations/validators, `common/api` advice i problem
  model, exception mapping.
- **Zavisnosti:** potvrđen status/code contract.
- **Testovi:** boundary matrica, malformed JSON, 401/404/409/422/500, no leaks.
- **Verifikacija:** svi error response-i imaju content type, code i trace ID.
- **Commit:** `feat(api): add validation and problem details handling`.

## 14. OpenAPI dokumentacija

> Status: Delimično implementirano na grani `feature/openapi-documentation`: Springdoc generiše `/api-docs` i Swagger UI za postojeće catalog, auth i recipe rute; dokumentacija je isključena u `prod` profilu. Komitovani `docs/openapi.yaml` ostaje planirani širi MVP ugovor i proširivaće se paralelno sa implementacijom.

- **Cilj:** generated i committed contract bez divergence-a.
- **Fajlovi:** springdoc config/annotations, `docs/openapi.yaml`, API docs.
- **Zavisnosti:** stabilni controllers/DTOs.
- **Testovi:** schema validation i contract diff; representative example test.
- **Verifikacija:** Swagger UI samo u dozvoljenim profilima; spec bez internih
  modela i tajni.
- **Commit:** `docs(api): publish and verify OpenAPI contract`.

## 15. Frontend–backend integracija

> Status: Implementirano: typed API klijent, register/login/refresh/logout, per-user recipe CRUD/search i favorites, strukturisani unos sastojaka, konflikt verzije i loading/error/empty stanja. Ostava je lokalna beleška; trajni pantry, voice i URL routing ostaju van ovog koraka.

- **Cilj:** zameniti in-memory data sa typed API client-om bez regresije UI-ja.
- **Fajlovi:** `src/api/*`, `src/components/*`, `src/hooks/useResource.ts`,
  `src/App.tsx`, Vitest i Playwright konfiguracija.
- **Zavisnosti:** backend API, CORS, auth UI odluka.
- **Testovi:** mapper/contract, loading/error/empty, favorite rollback, auth
  expiration, create form errors.
- **Verifikacija:** auth/recipe/favorite tokovi koriste PostgreSQL podatke i preživljavaju refresh.
  Pretraga je deo liste; ostava je posebno označena kao lokalna beleška.
- **Commit:** `feat(frontend): integrate versioned recipes API`.

## 16. Unit testovi

> Status: Delimično implementirano; postoje service i mapper testovi. Dopunjavati uz preostale use-case-ove; frontend ima Vitest/Testing Library i Playwright test setup.

- **Cilj:** zatvoriti service i mapper branch-e pre integration finalizacije.
- **Fajlovi:** `backend/src/test/java/**/**/*Test.java`.
- **Zavisnosti:** services i test fixtures.
- **Testovi:** svi business edge cases iz `08-testing-strategy.md`.
- **Verifikacija:** `mvnw test`, JaCoCo service prag i bez flaky testova.
- **Commit:** `test(recipe): cover service and mapper behavior`.

## 17. Integration testovi

> Status: Delimično implementirano; postoje PostgreSQL Testcontainers testovi migracija, JPA/repositories, servisa, auth i recipe endpoint-a, kao i OpenAPI provere. Backend CRUD/search/favorite tokovi su pokriveni; osnovni frontend–backend tok je pokriven desktop i mobilnim Playwright scenarijem. Produkcijski acceptance i hardening preostaju.

- **Cilj:** dokazati API + security + Flyway + PostgreSQL tokove.
- **Fajlovi:** `*IT`, Testcontainers config/fixtures, Failsafe config.
- **Zavisnosti:** Docker i kompletni critical endpoint-i.
- **Testovi:** register/login, recipe CRUD/search, ownership, favorites, cascade,
  migrations, readiness.
- **Verifikacija:** `mvnw verify` na čistom Docker okruženju i u CI-u.
- **Commit:** `test(integration): verify critical PostgreSQL API workflows`.

## 18. GitHub Actions CI

> Status: Workflow postoji: frontend-build i backend-verify na PR-u ka main i push-u na main, uz backend test report artifacts. Frontend CI blokira high npm dependency ranjivosti kroz audit; Dependabot prati npm, Maven i GitHub Actions dependencies. CodeQL je odložen jer privatni repository nema dostupan GitHub Code Security. Vlasnik repozitorijuma još treba da uključi stabilne dostupne required checks u branch protection.

- **Cilj:** required reproducible frontend/backend checks.
- **Fajlovi:** `.github/workflows/ci.yml`, eventualni report config.
- **Zavisnosti:** GitHub repository i stabilne scripts/wrapper komande.
- **Testovi:** PR sa namerno failing testom u kontrolisanoj grani; artifact check.
- **Verifikacija:** frontend-build/backend-verify stabilno prolaze i postaju
  branch protection required checks.
- **Commit:** `ci: verify frontend and backend on pull requests`.

## 19. Security hardening

> Status: Delimično implementirano: JWT, rotating refresh sesije, ownership, standardizovani 401/403 Problem Details, CORS allowlist, in-memory auth rate limiting i provera da disabled nalog ne može koristiti postojeći access ili refresh token. Register/login imaju limit 5, refresh 10 pokušaja po IP-u i ruti u 15 minuta, uz `429 RATE_LIMITED` i `Retry-After`; limiter je lokalno isključiv konfiguracijom. Preostaju CSRF/cookie ponašanje za potvrđenu deployment topologiju, distributed/gateway limiter za više instanci i produkcijska verifikacija.

- **Cilj:** finalizovati authentication, authorization, CORS, cookies/tokens,
  rate limiting, headers i secret handling.
- **Fajlovi:** Spring Security config, auth services/store, CORS config, security
  tests, deployment docs.
- **Zavisnosti:** HTTPS/topologija/domen i auth ADR potvrda.
- **Testovi:** pozitivni/negativni auth, cross-user access, refresh reuse, logout,
  CORS/CSRF, disabled account i no-secret logs.
- **Verifikacija:** threat-model checklist, dependency scan i production profile
  smoke bez default password-a.
- **Commit:** `feat(auth): harden authentication and authorization boundaries`.

## 20. Cleanup i release priprema

> Status: Preostaje produkcijska priprema, security hardening i release acceptance. Frontend sada koristi MVP API.

- **Cilj:** ukloniti mock/fallback ponašanje, zatvoriti dokumentacione razlike i
  pripremiti prvi release/deployment.
- **Fajlovi:** README, CHANGELOG, OpenAPI, deployment config/docs, version metadata.
- **Zavisnosti:** svi MVP acceptance kriterijumi i potvrđen deployment.
- **Testovi:** full `pnpm build`, frontend tests, `mvnw verify`, migration/restore
  rehearsal i ručni acceptance smoke.
- **Verifikacija:** clean checkout reproducibility, CI green, nema open critical
  rizika, tagged release plan i rollback uputstvo.
- **Commit:** `chore(release): prepare BakiniRecepti MVP`.

## Predložene tačke potvrde korisnika

Java 21/Spring Boot, Maven, PostgreSQL/Flyway i auth osnova već su implementirani. Model koristi privatne recepte i jednu kategoriju; promene tih pravila zahtevaju zaseban scope.

Faza 15 je odobrena i implementirana; UX i granice opisani su u dokumentu 13.

Pre faze 19/20: deployment provider, domen, secret manager, backup i repository
visibility/license.
