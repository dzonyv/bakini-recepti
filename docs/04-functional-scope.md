# 04 — Funkcionalni scope

> **Istorijski dokument iz Spring Boot faze.** Važeći stek je Clerk + Convex
> ([ADR 0015](adr/0015-clerk-convex-migration.md), [`14-convex-migration.md`](14-convex-migration.md)).
> Spring Boot verzija je sačuvana u grani `spring-boot` i tagu `spring-boot-v1`.

> Istorijska analiza početnog prototipa. Opisi stanja frontenda i planirani
> nivo scope-a ispod nisu opis današnje implementacije; za stvarno ponašanje
> pogledati kod, README i uvod u `06-api-specification.md`.

## Polazne činjenice

Frontend trenutno koristi isključivo podatke u memoriji i nema stvarne API
pozive. Scope je izveden iz vidljivih ekrana i handler-a, a ne iz postojećeg
backend contract-a.

## Predloženi nivoi scope-a

### MVP

1. Recipe list/detail/create/update/delete.
2. Ingredients sa quantity/unit/note i uređeni preparation steps.
3. Jedna category po receptu.
4. Search, filtering, sorting i pagination.
5. Users/authentication i recipe ownership.
6. Per-user favorites.
7. Health/readiness endpoint-i.
8. URL-based recipe image kao opciono polje.

Authentication je uključen u ciljnom MVP-u zato što frontend prikazuje profil,
logout i favorites. Međutim, frontend još nema login/register ekrane. Backend
auth može biti implementiran i testiran pre UI integracije, ali MVP aplikacija
nije završena dok se ne doda odgovarajući frontend flow.

### Kasnija faza

- image upload i object storage;
- trajni pantry po korisniku;
- backend recipe suggestions;
- pravi voice-to-text/recipe parsing;
- tags pored jedne primary category;
- external identity provider (refresh token rotation je već implementiran);
- sharing/public recipes, ratings i comments;
- full-text/fuzzy search ako dataset opravda složenost.

### Trenutno nije potrebno

- microservices;
- event streaming/message broker;
- AI recommendation servis;
- real-time collaboration;
- social feed;
- multi-region deployment;
- admin panel pre potvrđenog operativnog zahteva.

## Funkcionalnosti

### 1. Recipes

**Poslovni cilj:** korisnik kreira i upravlja svojim receptima i otvara potpune
detalje tokom pripreme.

**Entiteti:** `Recipe`, `RecipeStep`, `RecipeIngredient`, `Category`, `User`.

**Endpoint-i:** `GET/POST /api/v1/recipes`,
`GET/PUT/DELETE /api/v1/recipes/{id}`.

**Validacije:** title obavezan i ograničene dužine; prep time i servings
pozitivni; difficulty iz enum-a; najmanje jedan ingredient i step; positions
jedinstvene i kontinuirane; image URL dozvoljenog formata/dužine; category mora
postojati.

**Statusi:** `200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`, `422`.
`409` je rezervisan za potvrđene konflikte, npr. optimistic locking; duplicate
title nije konflikt dok poslovno pravilo ne bude potvrđeno.

**Testovi:** create happy path; svaka validation granica; not found; ownership;
update version konflikt; cascade children; delete; response mapping; N+1 query
kontrola za list/detail.

**Zavisnosti:** category, ingredient catalog, auth/ownership, migrations,
pagination i global error handling.

### 2. Ingredients i recipe lines

**Poslovni cilj:** standardizovan ingredient katalog omogućava pretragu i
pantry matching, dok recipe line čuva konkretnu količinu i način upotrebe.

**Entiteti:** `Ingredient`, `RecipeIngredient`.

**Endpoint-i:** `GET /api/v1/ingredients`; ingredients se u MVP-u povezuju kroz
recipe create/update payload. Administrativni CRUD nije potreban bez admin UI-ja.

**Validacije:** normalized ingredient name jedinstven; quantity pozitivna kada
je navedena; unit iz kontrolisane liste ili kratka dozvoljena custom vrednost;
note ograničene dužine; recipe line position jedinstvena.

**Statusi:** `200`, `400`, `401` kada je katalog privatan, `422`.

**Testovi:** case/whitespace normalizacija; duplicate ingredient; decimalna
količina; null quantity za „po ukusu“; očuvan redosled.

**Zavisnosti:** database constraints, unit odluka, recipe mapper.

### 3. Categories

**Poslovni cilj:** konzistentno grupisanje i filtriranje recepata.

**Entitet:** `Category` sa `id`, `name`, `slug`, `active`.

**Endpoint:** `GET /api/v1/categories`. Category management je inicijalno kroz
Flyway seed migration, bez javnog CRUD-a.

**Validacije:** unique slug i case-normalized name; inactive category se ne
može dodeliti novom receptu.

**Statusi:** `200`; `422` pri recipe dodeli nevažeće category.

**Testovi:** seed podaci; stabilan redosled; inactive ponašanje; unknown ID.

**Zavisnosti:** migration i recipe filter.

### 4. Search, filtering, sorting i pagination

**Poslovni cilj:** brzo pronalaženje recepata bez učitavanja cele baze u browser.

**Entiteti:** nema novih; query koristi `Recipe`, `Category`, `Ingredient`.

**Endpoint:** `GET /api/v1/recipes` sa `q`, `category`, `difficulty`,
`minPrepTime`, `maxPrepTime`, `ingredient`, `favorite`, `sort`, `page`, `size`.

**Validacije:** `page >= 0`; `1 <= size <= 100`; dozvoljena sort polja; validan
enum; min ne sme biti veći od max; blank query se tretira kao odsutan.

**Statusi:** `200`, `400`, `401`.

**Testovi:** pojedinačni i kombinovani filteri; case-insensitive search;
ingredient join bez duplicate rezultata; stabilan secondary sort po ID-u;
granice stranice; nedozvoljeno sort polje.

**Zavisnosti:** indexes, JPA Specification/QueryDSL odluka; preporuka je Spring
Data Specification bez dodatnog dependency-ja u prvoj iteraciji.

### 5. Favorites

**Poslovni cilj:** svaki korisnik održava sopstvenu listu omiljenih recepata.

**Entitet:** `Favorite(user_id, recipe_id, created_at)`.

**Endpoint-i:** `GET /api/v1/me/favorites`,
`PUT /api/v1/me/favorites/{recipeId}` i
`DELETE /api/v1/me/favorites/{recipeId}`.

**Validacije:** recipe mora postojati i biti vidljiv korisniku; add je
idempotent; korisnik ne može manipulisati tuđim identitetom kroz payload.

**Statusi:** `200`, `204`, `401`, `403`, `404`.

**Testovi:** add twice; remove absent; isolation između dva korisnika; favorite
flag u recipe response-u; obrisan ili nedostupan recipe.

**Zavisnosti:** authentication, authorization i recipe visibility pravila.

### 6. Users i authentication

**Poslovni cilj:** identitet, vlasništvo nad receptima i privatne favorites.

**Entitet:** `User`; refresh/session entitet samo ako se izabere stateful token
revocation.

**Endpoint-i:** `POST /api/v1/auth/register`, `POST /api/v1/auth/login`,
`POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/me`.

**Validacije:** normalized unique email; display name; password 5–128 karaktera za početni porodični MVP; generic login failure; rate limiting na auth granici.

**Statusi:** `200`, `201`, `204`, `400`, `401`, `409`, `422`, `429`.

**Testovi:** password hashing; duplicate email; case normalization; invalid
credentials bez account enumeration-a; expired/revoked token; protected route;
ownership; logout/refresh ponašanje.

**Zavisnosti:** potvrda token/session strategije, frontend auth ekran i secure
deployment sa HTTPS.

### 7. Image

**MVP cilj:** recipe može imati opcionu proverenu HTTPS image URL vrednost.

**MVP endpoint:** image URL je deo recipe create/update payload-a.

**Kasnije:** `POST /api/v1/recipes/{id}/image` kao multipart upload i
`DELETE /api/v1/recipes/{id}/image`.

**Validacije:** ownership; content type allowlist; byte/dimension limit; random
storage key; ne verovati originalnom nazivu; malware scan kada threat model to
zahteva.

**Statusi:** `201`, `204`, `400`, `401`, `403`, `404`, `413`, `415`, `422`.

**Testovi:** invalid URL; oversized file; spoofed MIME; unauthorized replace;
storage failure rollback/cleanup.

**Zavisnosti:** object storage/provider i deployment odluka. Local filesystem
nije preporučen za skalabilan/container deployment.

### 8. Pantry i suggestions

**Poslovni cilj:** korisnik bira sastojke koje ima i dobija recepte rangirane po
podudaranju.

MVP može zadržati algoritam na frontendu koristeći recipe podatke. Kasniji
backend endpoint je `POST /api/v1/recipe-suggestions` sa ingredient ID listom.
Trajni pantry zahteva `PantryItem(user_id, ingredient_id, ...)` i odvojen CRUD.

**Validacije:** neprazna, deduplicirana lista postojećih ingredient ID-eva;
ograničen broj stavki; pagination rezultata.

**Statusi:** `200`, `400`, `401`, `422`.

**Testovi:** zero/partial/full match; deterministic tie-break; duplicate input;
nepoznat ingredient; recipe bez ingredient linija.

**Zavisnosti:** normalized ingredients i potvrda da li se pantry trajno čuva.

### 9. Health check

**Poslovni cilj:** deployment platforma i operator mogu proveriti liveness i
readiness bez pristupa poslovnim podacima.

**Endpoint-i:** Spring Boot Actuator `/actuator/health/liveness` i
`/actuator/health/readiness`.

**Validacije:** nema request body-ja; javno izložiti samo minimalan status bez
credential-a ili detalja infrastrukture.

**Statusi:** `200` kada je odgovarajuće stanje `UP`, `503` kada nije spremno.

**Testovi:** application context; database unavailable readiness; endpoint
security; odsustvo osetljivih detalja.

**Zavisnosti:** Actuator i deployment probes.

## Zavisnosti između funkcionalnosti

```text
user/auth ──> ownership ──> recipes ──> favorites
                               │
category ──────────────────────┤
ingredient ─> recipe lines ────┼──> search/filter ──> pantry suggestions
                               └──> image metadata/upload (kasnije)
common ─> validation + errors + pagination + security + health
```

## MVP acceptance granica

MVP je funkcionalan kada autentifikovan korisnik može da kreira, prikaže,
izmeni, obriše, pretraži i favorite-uje sopstvene recipes; podaci ostaju u
PostgreSQL; invalid request dobija konzistentan Problem Details odgovor; ključni
tokovi imaju PostgreSQL integration testove; frontend više ne zavisi od
`INITIAL_RECIPES` za integrisani režim.
