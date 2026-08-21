# 05 — Backend arhitektura

## Arhitektonski stil

Početna arhitektura je **modularni monolith**: jedan Spring Boot deployable
artifact i jedna PostgreSQL baza, sa eksplicitnim granicama između poslovnih
modula. Trenutni obim ne opravdava mrežnu, deployment i consistency složenost
microservices pristupa.

```text
React SPA
   │ HTTPS / JSON
   ▼
Spring Boot /api/v1
   ├── auth + user
   ├── recipe
   ├── ingredient
   ├── category
   └── common infrastructure
           │ JPA + Flyway
           ▼
       PostgreSQL
```

Moduli se organizuju po poslovnoj capability oblasti, ne kao globalni folderi
`controller/`, `service/` i `repository/` za ceo sistem.

## Predložena package struktura

```text
backend/src/main/java/rs/bakinirecepti/
├── BakiniReceptiApplication.java
├── recipe/
│   ├── api/              # controller, request/response DTO
│   ├── application/      # use-case services, transactions
│   ├── domain/           # entities, value/enum types, domain rules
│   └── infrastructure/   # JPA repositories, persistence adapters
├── ingredient/
│   ├── api/
│   ├── application/
│   ├── domain/
│   └── infrastructure/
├── category/
│   ├── api/
│   ├── application/
│   ├── domain/
│   └── infrastructure/
├── user/
│   ├── api/
│   ├── application/
│   ├── domain/
│   └── infrastructure/
├── auth/
│   ├── api/
│   ├── application/
│   └── infrastructure/
└── common/
    ├── api/              # Problem Details, pagination
    ├── config/           # profiles, CORS, Jackson, OpenAPI
    ├── security/
    ├── persistence/
    └── observability/
```

`domain` ovde ne znači pun Domain-Driven Design framework. Cilj je jednostavno
sprečiti mešanje HTTP, persistence i poslovnih odgovornosti.

## Odgovornosti modula

| Modul | Controller/API | Service/application | Repository | Entity/domain | DTO/mapper | Validation |
| --- | --- | --- | --- | --- | --- | --- |
| `recipe` | Recipe CRUD, list/search, favorites view | ownership, recipe assembly, update/delete, search orchestration | recipe, step, recipe-ingredient, favorite queries | Recipe, RecipeStep, RecipeIngredient, Difficulty, Favorite | Recipe request/summary/detail; ručni mapper | title, time, servings, ordered lines, ownership |
| `ingredient` | catalog search | normalize/find-or-create policy | ingredient queries | Ingredient | IngredientSummary mapper | normalized unique name, unit/quantity rule |
| `category` | read-only category list | active category lookup | category queries | Category | CategoryResponse mapper | slug/name uniqueness, active rule |
| `user` | `/me` | profile and account status | user queries | User, Role, Status | UserResponse mapper | display name/email |
| `auth` | register/login/refresh/logout | credentials, tokens/session, password policy | user plus token/session store if selected | auth-specific value types | auth request/response | email/password, rate limits |
| `common` | shared Problem Details/pagination | nema poslovnih use-case-ova | base persistence utilities only | clock/ID abstractions only when justified | shared page/error DTO | global validation translation |

Ne kreirati generički `BaseService`, `BaseController` ili repository abstraction
bez najmanje dve konkretne, stabilne potrebe. Takve baze često skrivaju domen i
otežavaju testove.

## Dependency pravila

1. `api` zavisi od `application` i DTO mapping-a, ne direktno od repository-ja.
2. `application` otvara transakcije i koordinira domain/repository operacije.
3. `domain` ne zavisi od HTTP DTO-a niti Spring MVC-a.
4. Infrastructure implementira persistence/security detalje.
5. Modul komunicira sa drugim modulom kroz javni application API, ne direktnim
   pristupom tuđim tabelama/repository interfejsima iz controller-a.
6. `common` ne sme postati odlagalište nepovezanih helper klasa.

Ova pravila se kasnije mogu proveravati ArchUnit testovima, ali dependency se ne
dodaje dok struktura ne postoji i vrednost testa nije konkretna.

## REST API versioning

- Svi poslovni endpoint-i koriste path prefix `/api/v1`.
- Actuator endpoint-i ostaju pod `/actuator` i nisu deo poslovne API verzije.
- Breaking promena zahteva `/api/v2` ili kontrolisanu migraciju contract-a.
- Dodavanje opcionog response polja ili novog opcionog query parametra obično
  nije breaking promena.
- OpenAPI fajl je contract source u planning fazi; nakon implementacije generated
  spec mora se porediti sa committed contract-om.

## DTO pristup i mapping

JPA entities se nikad ne serijalizuju direktno. Razlozi su lazy proxy problemi,
slučajno curenje kolona, rekurzivne veze i vezivanje API-ja za schema dizajn.

Koriste se odvojeni modeli:

- `CreateRecipeRequest`;
- `UpdateRecipeRequest` sa optimistic-lock `version`;
- `RecipeSummaryResponse` za listu;
- `RecipeDetailResponse` za detalj;
- `PageResponse<T>`;
- auth i error DTO-i.

Početna preporuka je ručni, eksplicitni mapper. MapStruct se dodaje samo ako
ponavljanje postane dokazano značajno; trenutno nije potreban dodatni dependency.

## Global error handling

`@RestControllerAdvice` prevodi očekivane greške u `application/problem+json`,
u skladu sa RFC 9457 Problem Details pristupom.

Planirana polja:

```json
{
  "type": "https://api.example.test/problems/validation",
  "title": "Validation failed",
  "status": 422,
  "detail": "Request contains invalid fields.",
  "instance": "/api/v1/recipes",
  "code": "VALIDATION_FAILED",
  "fieldErrors": [{ "field": "title", "message": "must not be blank" }],
  "traceId": "...",
  "timestamp": "2026-08-22T10:00:00Z"
}
```

Pravila:

- malformed JSON/query: `400`;
- authentication failure: `401`;
- potvrđena zabrana: `403`;
- nepostojeći ili korisniku nevidljiv privatni resource: `404` radi smanjenja
  resource enumeration-a;
- optimistic-lock/confirmed uniqueness conflict: `409`;
- Bean Validation/semantički input: `422`;
- rate limit: `429`;
- neočekivana greška: generic `500`, bez stack trace-a ili SQL detalja.

## Pagination i sorting

List endpoint-i koriste zero-based `page`, ograničen `size` i allowlist sort
vrednosti. Default je `page=0`, `size=20`, `sort=createdAt,desc`. Maksimum je
100. Svaki sort dobija stabilan secondary sort po `id` kako rezultat ne bi
preskakao/ponavljao stavke između stranica.

`PageResponse` sadrži `content`, `page`, `size`, `totalElements`, `totalPages`,
`first`, `last` i normalizovanu sort vrednost. Ne izlaže Spring `Page` direktno.

## Transakcije

- Transaction boundary je public application service metoda.
- Create/update recipe, steps i ingredient lines su jedna transakcija.
- Favorite add/remove je kratka idempotentna transakcija.
- Read use-case-ovi koriste `readOnly = true` gde ima smisla.
- Controller i mapper ne otvaraju transakcije.
- Remote image/object-storage poziv se ne drži unutar duge database transakcije;
  potreban je compensating cleanup ili outbox tek kada upload bude uveden.
- `@Version`/version kolona štiti recipe update od lost update problema.

## PostgreSQL constraints i indexes

JPA annotations dokumentuju očekivanja, ali Flyway migration je autoritet za:

- primary/foreign keys;
- `NOT NULL`, `UNIQUE` i `CHECK` pravila;
- cascade/restrict ponašanje;
- indexes za owner/list/filter/search;
- timestamp defaults.

Detalji su u `07-database-design.md`.

## JPA loading i N+1

- Kolekcije (`steps`, `recipeIngredients`, `favorites`) ostaju `LAZY`.
- `@ManyToOne` veze se eksplicitno definišu kao lazy gde provider default nije
  dovoljan za nameru.
- List endpoint vraća projection/poseban query i ne učitava sve ingredient/step
  kolekcije.
- Detail endpoint koristi kontrolisan `EntityGraph`, fetch join ili više
  batch query-ja bez Cartesian multiplication-a.
- `open-in-view` se isključuje; mapper radi unutar application use-case-a sa
  eksplicitno učitanim podacima.
- Integration testovi i SQL logging u development-u proveravaju query count za
  reprezentativnu listu.

## CORS

- Allowed origins dolaze iz `CORS_ALLOWED_ORIGINS`.
- Lokalno očekivanje je `http://localhost:8443`.
- Produkcija koristi tačne HTTPS origin-e, ne `*`.
- Ako se koriste cookies/credentials, `allowCredentials=true` zahteva tačan
  origin i CSRF/SameSite odluku.
- Dozvoliti samo potrebne methods i headers; preflight cache može biti ograničen.

## Configuration profiles

| Profil | Namena | Pravila |
| --- | --- | --- |
| `local` | lokalni backend + Docker PostgreSQL | čitljivi logovi, nema realnih tajni |
| `test` | Testcontainers/integration tests | dinamički datasource, determinističan clock gde treba |
| `prod` | deployment | env/secret manager, minimalni detalji grešaka, secure cookies/HTTPS |

Zajednički `application.yml` ne sadrži credentials. `application-local.yml` može
sadržati samo bezbedne default-e koji nisu tajne. Production config dolazi iz
environment-a.

## Logging i observability

- Strukturisani log format je poželjan u production-u.
- Svaki request dobija correlation/trace ID koji se vraća i u Problem Details.
- Logovati method, route template, status i trajanje; ne logovati password,
  token, authorization header ili kompletan request body.
- SQL parametre ne logovati u production-u.
- Actuator izlaže minimalne health/liveness/readiness informacije.
- Metrics/tracing backend se ne dodaje dok deployment ne definiše collector.

## Security

- Spring Security štiti sve user/recipe/favorite endpoint-e osim eksplicitno
  javnih auth i minimalnih health endpoint-a.
- Password se čuva samo kao adaptivni hash (Argon2id ili BCrypt; odluku potvrditi
  sa dostupnim dependency-jima i operativnim parametrima).
- Authorization proverava ownership u application/security sloju; nikada ne
  prima user ID iz payload-a kao autoritet.
- Access token ne čuvati u `localStorage` ako se može držati u memoriji; refresh
  token je HttpOnly/Secure cookie kada deployment topologija to podrži.
- Rate limiting na auth endpoint-ima je deployment/gateway ili application
  concern koji mora biti testiran.
- Dependency i container scanning uvode se nakon skeleton-a.

## Future deployment

Planirani artifact je stateless backend container sa external PostgreSQL bazom.
Recipe image upload kasnije koristi object storage, ne ephemeral container disk.
Deployment mora obezbediti:

- HTTPS termination;
- secrets injection;
- managed/persistent PostgreSQL sa backup-om;
- Flyway migration kontrolu pre ili tokom jednog instance startup-a;
- readiness/liveness probes;
- CORS i cookie konfiguraciju za stvarni frontend domen;
- rollback koji uzima u obzir forward-compatible migrations.

Horizontal scaling nije MVP zahtev, ali backend ne treba da drži korisničko
stanje u memoriji koje sprečava kasnije skaliranje.
