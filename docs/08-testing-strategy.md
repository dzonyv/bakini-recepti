# 08 — Test strategija

## Cilj

Testovi treba da dokažu poslovna pravila, HTTP contract, PostgreSQL
kompatibilnost, migrations i security granice. Velik broj mock testova nije
zamena za integration test sa stvarnom ciljnom bazom.

## Test piramida

```text
       mali broj end-to-end/contract tokova
          controller + security + database
        repository/migration integration
     controller slice       service unit
```

## Unit testovi — service/application layer

Koriste JUnit 5 i Mockito za pravila koja ne zahtevaju Spring context:

- create/update recipe orchestration;
- title/ingredient normalization;
- continuous ingredient/step positions;
- category active rule;
- ownership odluke;
- favorite idempotency;
- pantry scoring kada bude backend funkcija;
- mapper behavior i enum/localization boundary;
- optimistic lock exception translation na application nivou.

Mockovati repository portove, clock i generator samo kada testu daju
determinističku kontrolu. Ne mockovati value objekte ili jednostavnu domain
logiku.

Test imena opisuju ponašanje, npr.
`createRecipe_rejectsInactiveCategory` i
`addFavorite_isIdempotentForExistingRelation`.

## Controller/API testovi

MockMvc testovi pokrivaju:

- request deserialization;
- Bean Validation i `422` field errors;
- malformed JSON/query kao `400`;
- response status, headers, JSON shape i content type;
- `Location` na create;
- pagination query parsing i allowlist sort;
- Problem Details format;
- `401`, `404` ownership hiding i `409` version konflikt;
- endpoint security annotations/configuration.

Controller slice test može mockovati application service, ali ne sme biti jedini
dokaz da endpoint radi sa security filter chain-om i bazom.

## Repository testovi

Pišu se samo za nestandardne query-je i mapping rizike:

- kombinovani recipe filters;
- ingredient join bez duplicate recipes;
- favorite flag/projection za trenutnog user-a;
- stabilna pagination/sort pravila;
- case-normalized lookup;
- detail fetch bez LazyInitializationException-a;
- unique/check/FK constraints.

Jednostavan inherited `findById` ne zahteva poseban test.

Repository test koristi PostgreSQL Testcontainers, ne H2.

## Integration testovi sa PostgreSQL Testcontainers

`*IT` testovi podižu stvarni PostgreSQL container i izvršavaju application
context sa Flyway migrations. Kritični tokovi:

1. register/login i protected request;
2. create recipe sa category, ingredients i steps;
3. read/list/search/filter/pagination;
4. update sa ispravnom i stale version vrednošću;
5. favorites izolacija između korisnika;
6. delete recipe i cascade children/favorites;
7. validation i global error responses;
8. readiness kada database radi.

Test data se kreira kroz fixture/factory API ili direktan repository setup sa
jasnim ownership-om. Testovi ne zavise od redosleda izvršavanja.

Container image tag se zaključava na verziju kompatibilnu sa lokalnim/production
PostgreSQL-om. Testcontainers reusable mode se ne pretpostavlja u CI-u.

## Migration testovi

Minimalni migration test:

- pokrene praznu PostgreSQL bazu;
- izvrši sve Flyway migrations;
- potvrdi da application context i JPA `validate` prolaze;
- proveri seed categories;
- proveri ključne constraints direktnim invalid insert scenarijima;
- opciono migrira reprezentativnu bazu sa prethodne verzije kada postoji release
  istorija.

Migration checksum se ne „popravlja“ izmenom već deljene migration datoteke.

## Validation testovi

Boundary matrica uključuje:

- blank/min/max title;
- prep time 0, 1, max i max+1;
- servings 0, 1, max i max+1;
- empty/too-many ingredients i steps;
- duplicate/gapped positions;
- quantity null, zero, negative i dozvoljena decimalna vrednost;
- unknown/inactive category;
- invalid difficulty;
- non-HTTPS/oversized image URL;
- email normalization i duplicate email;
- password minimum/maximum i generic auth failure.

Svako pravilo koje postoji i u application-u i u database constraint-u treba da
ima odgovarajući unit/API test i bar jedan database dokaz za constraint grupu.

## Error handling testovi

Za svaki reprezentativan problem potvrditi:

- `Content-Type: application/problem+json`;
- status, stable `code`, title i instance;
- field errors bez rejected password vrednosti;
- trace ID prisutan;
- stack trace, SQL, class name i credential nisu prisutni;
- unknown exception vraća generic `500` i loguje server-side correlation ID.

## Security testovi

Ako auth/users ulaze u MVP, obavezni su:

- public endpoint allowlist i default-deny za ostale;
- missing/malformed/expired token;
- disabled user;
- user A ne može read/update/delete recipe korisnika B;
- user A ne može menjati favorite korisnika B;
- password hash nije vraćen ni logovan;
- duplicate email ne curi više informacija nego što register contract dozvoljava;
- refresh rotation/reuse detection ako se implementira;
- logout revocation;
- CORS preflight sa dozvoljenim i nedozvoljenim origin-om;
- CSRF test ako authentication koristi cookie credential;
- auth rate-limit ponašanje na granici koja ga implementira.

## Frontend–backend contract testovi

Frontend ima typed API klijent i komponente koje koriste postojeće DTO ugovore.
Vitest proverava slanje polja i obradu odgovora, a Playwright proverava realan
PostgreSQL-backed tok. Backend OpenAPI contract testovi ostaju izvor provere schema-e.

Korisni contract testovi:

- API fixture validan prema OpenAPI schema-i;
- frontend mapper prevodi `prepTimeMinutes`, category, difficulty, ingredient
  lines, steps i `isFavorite` u postojeći UI model;
- Problem Details mapper prikazuje validation greške;
- pagination adapter ne gubi metadata;
- null image/description/quantity/unit scenariji.

Ne uvoditi consumer-driven contract platformu dok postoji samo jedan frontend i
jedan backend; schema validation i integration test su dovoljan početak.

## Frontend testovi

Implementirani su Vitest + React Testing Library i Playwright. `pnpm test`
pokriva API sesiju i UI tokove; `pnpm test:e2e` pokreće desktop i mobilni scenario
sa stvarnim backendom. Pokretanje i granice su opisani u [dokumentu 13](13-frontend-integration.md).

Prioritetni UI scenariji:

- loading/error/empty recipe lista;
- search/filter query mapping;
- recipe detail mapping;
- create validation i server field errors;
- favorite se menja tek nakon uspešnog odgovora; neuspeh čuva prethodno stanje;
- auth expiration/logout;
- accessibility keyboard/focus za navigaciju i forme.

## Maven lifecycle i naming

- `*Test` pokreće Maven Surefire u `test` fazi.
- `*IT` pokreće Maven Failsafe u `integration-test`/`verify` fazama.
- `./mvnw verify` je lokalni i CI quality gate.
- Test report-i su `target/surefire-reports` i `target/failsafe-reports`.

## Minimalni kvalitet

- Svi relevantni testovi prolaze lokalno i u CI-u.
- `main` ne prihvata merge sa failing required check-om.
- Recipe CRUD, search/filter, auth/ownership i favorites imaju integration test.
- PostgreSQL/Testcontainers test nije zamenjen samo H2 ili mockovima.
- Svaka migration prolazi na praznoj PostgreSQL bazi.
- Kritične authorization grane imaju pozitivne i negativne testove.
- Preporučeni početni JaCoCo prag je 80% line coverage za application/service
  pakete, uz obavezno pokrivanje kritičnih grana; procenat nije zamena za dobar
  scenario.
- Flaky test se popravlja ili eksplicitno blokira release; ne ignoriše se
  beskonačno.

## Lokalna i CI verifikacija

Planirana komanda:

```bash
cd backend
./mvnw verify
```

CI čuva test report artifacts kada backend postoji. Failure log ne sme sadržati
tajne ili kompletne security tokene.
