# 09 — Dokumentacija i Codex/agent uputstva

> **Istorijski dokument iz Spring Boot faze.** Važeći stek je Clerk + Convex
> ([ADR 0015](adr/0015-clerk-convex-migration.md), [`14-convex-migration.md`](14-convex-migration.md)).
> Spring Boot verzija je sačuvana u grani `spring-boot` i tagu `spring-boot-v1`.

## Cilj

Dokumentacija treba da omogući novom saradniku ili coding agent-u da razume
projekat, pokrene relevantne komande, napravi bezbednu promenu i proveri je bez
oslanjanja na neizgovorene pretpostavke.

## Dokumenti u repository root-u

### `README.md`

Publika: novi developer, reviewer i evaluator projekta.

Sadrži:

- svrhu i trenutni status;
- postojeći frontend i planirani backend stack;
- lokalne prerequisites i komande;
- environment i Docker Compose uputstva;
- strukturu projekta;
- linkove ka planu, contribution pravilima i security napomenama.

README ne treba da tvrdi da backend endpoint ili test postoji pre
implementacije. Status se ažurira pri svakoj većoj fazi.

### `AGENTS.md`

Publika: Codex i drugi automatizovani coding agent-i, ali pravila su korisna i
ljudima.

Sadrži:

- opis i lokalnu strukturu;
- razlog zbog kojeg frontend ostaje u root-u;
- frontend i planirani backend stack;
- install/dev/build/test komande;
- TypeScript i Java conventions;
- modularne i DTO granice;
- Flyway pravila;
- PostgreSQL/Testcontainers test pravila;
- dokumentacione obaveze;
- Conventional Commits i branch pravila;
- security zabrane;
- checklist za verifikaciju završenog rada.

Uputstva treba da ostanu konkretna i izvršiva. Nakon kreiranja backend-a
placeholder komande treba zameniti potvrđenim Maven wrapper komandama.

### `CONTRIBUTING.md`

Sadrži branch/commit/PR workflow, lokalne provere, test pravila i Definition of
Done. Ažurira se kada branch protection, test scripts ili review pravila postanu
stvarno konfigurisani na GitHub-u.

### `CHANGELOG.md`

Koristi `Unreleased` sekciju i Keep a Changelog kategorije. User-visible,
security, migration i deployment promene se beleže u istom PR-u. Automatsko
generisanje release notes-a može se uvesti kasnije, ali ne zamenjuje jasan opis
važnih posledica.

### `.env.example`

Predstavlja dokumentaciju konfiguracionog contract-a. Svaka nova obavezna
environment promenljiva mora biti dodata sa bezbednim placeholder-om i
objašnjena u README/config dokumentaciji. Nikada ne sadrži realne secrets.

## Planning dokumenti

| Fajl | Autoritet za | Ažurirati kada |
| --- | --- | --- |
| `01-local-project-analysis.md` | početno zatečeno stanje | struktura bude namerno reorganizovana |
| `02-git-initialization-plan.md` | Git/GitHub početak | repository/branch odluka bude potvrđena |
| `03-backend-technology-decision.md` | stack poređenje | stack odluka se menja; promena dobija ADR |
| `04-functional-scope.md` | MVP i later scope | product acceptance kriterijumi se menjaju |
| `05-architecture.md` | module/layer pravila | arhitektonska granica se menja |
| `06-api-specification.md` | čitljiv API contract | endpoint/schema/auth promena |
| `openapi.yaml` | mašinski API contract | ista promena kao gore, u istom PR-u |
| `07-database-design.md` | ciljna schema | migration/model odluka |
| `08-testing-strategy.md` | test nivoi i gates | tooling/quality gate promena |
| `09-documentation-plan.md` | dokumentaciona odgovornost | dokumenti/workflow se promene |
| `10-github-workflow.md` | branch/PR/CI proces | GitHub settings ili CI promena |
| `11-implementation-plan.md` | redosled rada | faza završena ili dependency promenjen |
| `12-risks-and-open-questions.md` | rizici i odluke korisnika | pitanje se potvrdi ili rizik promeni |

## ADR pravila

- ADR beleži trajnu ili skupu odluku sa razmotrenim alternativama.
- Statusi su `Proposed`, `Accepted`, `Superseded` ili `Rejected`.
- Accepted ADR se ne prepisuje da sakrije istoriju; nova odluka ga supersede-uje
  novim ADR-om.
- Svaki ADR navodi context, decision, alternatives i consequences.
- API detalj ili mali coding izbor koji se lako menja ne zahteva automatski ADR.

## API dokumentacija

Planning faza održava ručni `docs/openapi.yaml`. Nakon implementacije:

1. annotation/config generated OpenAPI mora odgovarati committed contract-u;
2. CI treba da validira spec;
3. breaking change mora biti eksplicitno označen;
4. frontend client/type generation mora koristiti zaključanu spec verziju;
5. primeri ne smeju sadržati realne email adrese, tokene ili produkcione URL-ove.

## Database dokumentacija

`07-database-design.md` opisuje nameru, a Flyway migration postaje izvršivi
autoritet kada backend postoji. Svaki schema PR mora sadržati:

- novu migration datoteku;
- ažuriran model/dokument kada se menja namera;
- migration/integration test;
- rollback/forward-compatibility objašnjenje za rizičnu promenu.

## Definition of documented work

Promena je dokumentovana kada su korisnička uputstva, API contract, schema
namere, ADR istorija, CHANGELOG i verification komande usklađeni sa stvarnim
ponašanjem. Dokumentacija koja opisuje budući rad mora biti jasno označena kao
plan, a ne implementirana funkcionalnost.
