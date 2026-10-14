# 10 — GitHub workflow

> **Istorijski dokument iz Spring Boot faze.** Važeći stek je Clerk + Convex
> ([ADR 0015](adr/0015-clerk-convex-migration.md), [`14-convex-migration.md`](14-convex-migration.md)).
> Spring Boot verzija je sačuvana u grani `spring-boot` i tagu `spring-boot-v1`.

## Repository i glavna grana

Preporučeni repository: `bakini-recepti`.

Glavna grana je `main`. Repository još nije kreiran niti povezan; ovaj dokument
ne autorizuje GitHub API, commit ili push.

## Radne grane

- `feature/*` — product funkcionalnosti;
- `fix/*` — ispravke;
- `docs/*` — dokumentacija;
- `chore/*` — tooling, CI, dependencies;
- `security/*` — jasno ograničene hardening/ispravke kada privatni disclosure
  proces to dozvoljava.

Ne uvodi se dugovečni `develop`. Feature flags se koriste samo kada postoji
stvarna potreba da incomplete kod bude merge-ovan bez aktiviranja ponašanja.

## Pull Request workflow

1. Issue opisuje cilj i acceptance criteria za netrivijalnu promenu.
2. Kratka radna grana polazi od ažurnog `main`.
3. Commits koriste Conventional Commits.
4. Autor otvara PR preko template-a i navodi komande/rezultate.
5. CI izvršava frontend i, kada postoji, backend provere.
6. Najmanje jedan reviewer proverava contract, testove, migrations i security
   posledice.
7. Svi razgovori se rešavaju pre merge-a.
8. Preferiran je squash merge sa Conventional Commit naslovom.
9. Radna grana se briše nakon merge-a.

## Predložena branch protection pravila

Za `main`:

- require Pull Request before merging;
- najmanje jedno approval;
- dismiss stale approvals kada se promeni kod posle review-a;
- require conversation resolution;
- require branches to be up to date ako tim nema merge queue;
- required status check: `frontend-build`;
- required status check `backend-verify` tek kada backend postoji i job više nije
  uslovno preskočen;
- block force push i deletion;
- administrators ne bi trebalo rutinski da zaobilaze pravila.

GitHub required check ne treba uključiti dok se nije bar jednom pojavio pod
stabilnim imenom na repository-ju.

## Conventional Commits

Dozvoljeni tipovi:

```text
feat, fix, docs, test, refactor, perf, build, ci, chore, revert
```

Scope primeri: `frontend`, `recipe`, `ingredient`, `auth`, `db`, `api`, `ci`,
`docs`. Breaking promena koristi `!` i objašnjenje u footer-u.

## CI predlog

Committed `.github/workflows/ci.yml` trenutno:

1. pokreće se za PR u `main` i push na `main`;
2. koristi read-only `contents` permission;
3. otkazuje zastareli run za isti branch/ref;
4. instalira frontend dependencies, pokreće `test` script ako postoji i gradi
   frontend sa Node 22 i pnpm 10.34.3 (`pnpm/action-setup`);
5. detektuje `backend/pom.xml`;
6. kada backend postoji, postavlja Java 21, koristi Maven cache i pokreće
   `mvnw verify` ili sistemski Maven fallback;
7. čuva Surefire/Failsafe reports 14 dana i pri failure-u.

Backend job je sada aktivan jer postoji `backend/pom.xml`; izvršiće se pri sledećem push-u ili Pull Request-u. Maven Wrapper je obavezan, pa se fallback na sistemski Maven može ukloniti u sledećem CI održavanju radi potpune reproducibility.

`frontend-build` nakon zaključane instalacije izvršava i `pnpm audit --audit-level=high`; high dependency ranjivost zato blokira PR.

`.github/dependabot.yml` otvara nedeljne dependency update PR-ove za npm, Maven i GitHub Actions. CodeQL nije uključen jer privatni repository nema dostupan GitHub Code Security; može se dodati kada se promeni repository visibility ili plan.

## Budući required CI checks

- frontend dependency install + build;
- frontend test/typecheck kada scripts postoje;
- Maven compile/unit tests;
- PostgreSQL/Testcontainers integration tests kroz `verify`;
- Flyway/JPA validation;
- OpenAPI validation/contract diff;
- dependency/container scan nakon skeleton-a;
- secret scanning i dependency update politika prema GitHub planu/repository
  visibility-ju.

Quality gate ne sme proći tako što su testovi preskočeni environment flag-om.

## Artifacts

Test report-i su opravdani pri failure analizi i čuvaju se kratko. Ne uploadovati
`dist/` kao CI artifact dok deployment workflow to ne zahteva. Artifacts ne smeju
sadržati `.env`, token, database dump sa ličnim podacima ili verbose security
logove.

## Code review pravila

Reviewer proverava:

- da acceptance kriterijumi odgovaraju implementaciji;
- API backward compatibility i authorization;
- database constraints, indexe i migration safety;
- unit vs integration test balans;
- error handling i observability bez curenja tajni;
- dependency opravdanost;
- documentation/CHANGELOG usklađenost;
- da frontend i backend mapping ostaju kompatibilni.

Autor ne odobrava sopstveni PR kao jedini reviewer. Hitna security ispravka može
imati ubrzan proces, ali dobija naknadni review i test evidence.

## Issue labels

Predloženi label set:

| Grupa | Labels |
| --- | --- |
| Tip | `bug`, `enhancement`, `documentation`, `security`, `maintenance` |
| Oblast | `area:frontend`, `area:backend`, `area:database`, `area:ci` |
| Prioritet | `priority:critical`, `priority:high`, `priority:medium`, `priority:low` |
| Status | `status:needs-triage`, `status:blocked`, `status:ready` |
| Težina | `good-first-issue`, `help-wanted` |

`priority:critical` se koristi za security/data-loss/production outage, ne kao
opšti signal važnosti.

## Milestones

1. **Repository Foundation** — Git, dokumentacija, skeleton i CI.
2. **Backend Core** — PostgreSQL, migrations, recipe/category/ingredient CRUD.
3. **Users & Favorites** — auth, ownership, profile i favorites.
4. **Frontend Integration** — API client, loading/errors, auth UI i persistence.
5. **MVP Release** — hardening, kompletni testovi, deployment i release docs.
6. **Post-MVP Media & Pantry** — upload/storage i backend suggestions ako budu
   potvrđeni.

## Definition of Done

- Acceptance kriterijumi su ispunjeni.
- Relevantni build/test/format checks prolaze lokalno i u CI-u.
- PostgreSQL integration dokaz postoji za persistence promenu.
- Flyway migration je immutable i testirana.
- Security pozitivni/negativni scenariji postoje kada se menja auth/ownership.
- API/OpenAPI/frontend mapping su usklađeni.
- Dokumentacija i CHANGELOG su ažurirani.
- Nema tajni, build output-a ili neočekivanih dependency-ja.
- Reviewer je odobrio promenu i razgovori su rešeni.
- Poznati rizik ili deferred work ima issue, owner-a i jasan status.
