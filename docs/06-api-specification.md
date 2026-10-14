# 06 — API specifikacija

## Demo sadržaj (2. 10. 2026.)

V10 dodaje tri recepta na srpskom, u zajedničku zbirku. `GET /api/v1/demo-images/{name}` vraća PNG samo prijavljenim korisnicima za imena `prebranac`, `pita-sa-jabukama` i `punjene-paprike`. Nepoznato ime vraća `404`, zahtev bez autentifikacije `401`. Demo slike su ugrađeni projektni resursi; korisnički upload i dalje koristi privatni S3 tok.

## Trenutno implementirano — dopuna 29. 9. 2026.

Svi prijavljeni korisnici čitaju zajedničku zbirku recepata. `canEdit` u detalju označava autora; samo autor može `PUT`/`DELETE`. Favorites i ostava vezani su za identitet iz tokena. Katalozi `/categories` i `/ingredients` su javni za čitanje. Administrator upravlja stavkama kroz `/admin/catalog/categories` i `/admin/catalog/ingredients`; korišćene stavke se ne brišu. Neaktivna kategorija ostaje u prikazu i može ostati nepromenjena pri izmeni postojećeg recepta, ali nije dozvoljena za nov recept ili promenu kategorije. `GET /admin/users` podržava `page`, `size`, `status`; `GET /admin/users/stats` vraća globalni broj aktivnih administratora.

`GET/PUT/DELETE /pantry/{ingredientId}` čuva katalog ID po korisniku. `GET /pantry/suggestions?page=&size=` rangira recepte po udelu jedinstvenih prisutnih sastojaka, zatim po broju pogodaka i ID-u. Vraća nedostajuće nazive. Količine se ne porede.

`POST /recipes/{id}/image` prima JPEG/PNG `file` do 5 MB posle čuvanja recepta, vraća `{imageUrl}`. `GET` vraća privatne bajtove uz bearer token, `DELETE` uklanja primarnu sliku. Storage greška ostavlja recept sačuvanim i omogućava ponavljanje uploada istog ID-a. Stari HTTPS URL-ovi ostaju prikazivi.

AI nacrt vraća `null` za nepoznatu kategoriju, težinu, vreme i porcije i `unknownFields` sa nazivima polja za dopunu. Limit vraća `429 AI_LIMIT`, nevalidan nacrt `422 AI_INVALID_RESULT`, tekst koji nije recept `422 AI_NOT_A_RECIPE`, timeout `504 AI_TIMEOUT`, a nedostupan servis `503 AI_UNAVAILABLE`. Transkript ostaje u browser formi posle greške. AI poziv ne čuva recept.


## Status i kompatibilnost

Javne `GET /api/v1/categories` i `GET /api/v1/ingredients` rute, auth rute register/login/refresh/logout i `GET /api/v1/me`, kao i zaštićene `POST /api/v1/recipes`, `GET`/`DELETE /api/v1/recipes/{id}` i idempotentni `PUT /api/v1/me/favorites/{recipeId}` su implementirani. Zaštićeni `GET /api/v1/recipes` sa pretragom, filterima, sortiranjem i paginacijom je implementiran. Zaštićeni PUT /api/v1/recipes/{id} sa kontrolom verzije je implementiran. GET /api/v1/me/favorites i DELETE /api/v1/me/favorites/{recipeId} su implementirani; frontend koristi auth, recipe i favorite API preko typed klijenta; pogledati [integraciju](13-frontend-integration.md).

Generisani ugovor trenutno dostupnih ruta je dostupan na `/api-docs`, a interaktivni Swagger UI na `/swagger-ui/index.html` u lokalnom profilu. U `prod` profilu obe rute su isključene. Komitovani [`openapi.yaml`](openapi.yaml) ostaje širi planirani MVP ugovor i zato može sadržati rute koje još nisu implementirane.

Recipe detail polje `isFavorite` odražava favorite stanje prijavljenog vlasnika.
Čitanje tuđeg recepta i dalje vraća `404`.

Base path: `/api/v1`

Content types:

- request/response: `application/json`;
- error: `application/problem+json`;
- budući image upload: `multipart/form-data`.

Privatni endpoint-i koriste `Authorization: Bearer <access-token>`. Konačna
token/cookie topologija ostaje uslovljena deployment odlukom.

## Frontend mapping

Backend contract koristi jezički neutralne vrednosti. Frontend koristi DTO tipove
iz `src/api/types.ts` i formatira ih pri prikazu. Tabela beleži prelaz sa prototipa:

| Prethodni prototip | API | Prikaz u integrisanom frontendu |
| --- | --- | --- |
| `id: number` | `id: int64` | direktno dok ID ostaje unutar JS safe integer opsega |
| `category: string` | `category: {id,name,slug}` | `category.name` |
| `time: "45 min"` | `prepTimeMinutes: 45` | formatirati `${n} min` u UI-ju |
| `image` | `imageUrl` | rename/null fallback |
| `ingredients: string[]` | structured ingredient lines | format quantity + unit + name + note |
| `steps: string[]` | `{position,instruction}[]` | sortirati po position i uzeti instruction |
| `favorite` | `isFavorite` | rename |
| `Lako/Srednje/Teško` | `EASY/MEDIUM/HARD` | localization mapa |

Direktno vraćanje trenutnog presentation modela iz backend-a nije preporučeno,
jer bi database i API trajno vezalo za srpski tekst i nestrukturisane sastojke.

## Zajednički modeli

### CategoryResponse

```json
{ "id": 1, "name": "Glavno jelo", "slug": "glavno-jelo" }
```

### RecipeIngredientResponse

```json
{
  "ingredientId": 12,
  "name": "beli pasulj",
  "quantity": 500.000,
  "unit": "g",
  "note": "potopljen preko noći",
  "position": 1
}
```

`quantity`, `unit` i `note` mogu biti `null`, na primer „so po ukusu“.

### RecipeStepResponse

```json
{ "position": 1, "instruction": "Potopiti pasulj preko noći." }
```

### RecipeDetailResponse

```json
{
  "id": 42,
  "title": "Pasulj sa suvim mesom",
  "description": null,
  "category": { "id": 1, "name": "Glavno jelo", "slug": "glavno-jelo" },
  "prepTimeMinutes": 90,
  "servings": 6,
  "difficulty": "MEDIUM",
  "imageUrl": "https://images.example.test/pasulj.jpg",
  "ingredients": [],
  "steps": [],
  "isFavorite": true,
  "createdAt": "2026-08-22T10:00:00Z",
  "updatedAt": "2026-08-22T10:00:00Z",
  "version": 0
}
```

### CreateRecipeRequest

```json
{
  "title": "Pasulj sa suvim mesom",
  "description": null,
  "categoryId": 1,
  "prepTimeMinutes": 90,
  "servings": 6,
  "difficulty": "MEDIUM",
  "imageUrl": null,
  "ingredients": [
    { "ingredientId": 12, "quantity": 500, "unit": "g", "note": null, "position": 1 }
  ],
  "steps": [
    { "position": 1, "instruction": "Potopiti pasulj preko noći." }
  ]
}
```

### UpdateRecipeRequest

Ima ista poslovna polja kao create i obavezno `version` polje. `PUT` predstavlja
potpunu zamenu editabilnog recipe sadržaja. Izostavljen obavezan atribut je
validation greška, ne zahtev da se zadrži stara vrednost.

### PageResponse

```json
{
  "content": [],
  "page": 0,
  "size": 20,
  "totalElements": 0,
  "totalPages": 0,
  "first": true,
  "last": true,
  "sort": "createdAt,desc"
}
```

### Problem Details

```json
{
  "type": "https://api.example.test/problems/validation",
  "title": "Validation failed",
  "status": 422,
  "detail": "Request contains invalid fields.",
  "instance": "/api/v1/recipes",
  "code": "VALIDATION_FAILED",
  "fieldErrors": [
    { "field": "prepTimeMinutes", "message": "must be greater than 0" }
  ],
  "traceId": "01J...",
  "timestamp": "2026-08-22T10:00:00Z"
}
```

Nepodržan HTTP metod na poznatoj ruti vraća `405 METHOD_NOT_ALLOWED` sa `Allow`
header-om koji navodi dozvoljene metode. Zahtev sa nepodržanim `Content-Type`
header-om (na primer `text/plain` umesto `application/json`, ili upload koji nije
`multipart/form-data`) vraća `415 UNSUPPORTED_MEDIA_TYPE`. Oba odgovora su Problem
Details (`application/problem+json`) sa `code`, `traceId` i `timestamp` poljima.

## Recipe endpoint-i

### `GET /recipes`

Implementirano. Vraća zajedničku porodičnu zbirku svim autentifikovanim korisnicima, sa `isFavorite` stanjem trenutnog korisnika.

Query parametri:

| Parametar | Tip/default | Pravilo |
| --- | --- | --- |
| `q` | string | title/category/ingredient search, max 100 |
| `category` | slug | aktivna kategorija, max 120 |
| `difficulty` | enum | `EASY`, `MEDIUM`, `HARD` |
| `minPrepTime` | integer | 1–10080, uključiva granica |
| `maxPrepTime` | integer | 1–10080; >= min, uključiva granica |
| `ingredient` | string | normalized ingredient search, max 100 |
| `favorite` | boolean | true: omiljeni; false: ostali; izostavljen: oba |
| `sort` | string | allowlist: `createdAt`, `updatedAt`, `title`, `prepTime`; asc/desc |
| `page` | integer, 0 | >= 0 |
| `size` | integer, 20 | 1–100 |

Podrazumevani sort je `createdAt,desc`. Prihvata se tačno jedno polje i smer;
`prepTime` mapira na `prepTimeMinutes`. Svakom sort-u dodaje se `id,asc` radi
stabilne paginacije; response `sort` je npr. `prepTime,asc;id,asc`.

`q`, `ingredient` i `category` se trimuju i pretvaraju u mala slova. Prazan tekst
se tretira kao izostavljen filter. `q` pretražuje naziv recepta, naziv kategorije
i sastojke; `ingredient` pretražuje prikazni i normalizovani naziv sastojka.
Pretraga je case-insensitive literal substring: `%` i `_` nisu wildcard-i.
Filteri se kombinuju sa AND, a polja unutar `q` sa OR. Više pogođenih ingredient
stavki ne duplira recept ili ukupan broj rezultata. Nepostojeći ili neaktivni
category slug daje praznu listu; bez category filtera postojeći recepti u
neaktivnim kategorijama ostaju dostupni autentifikovanim korisnicima.

Response: `200 PageResponse<RecipeSummaryResponse>`. Prazna i vanopsežna stranica
vraćaju prazan `content`. Proizvod `page * size` mora biti <= 2147483647.
Lista učitava kategorije sa receptima i favorite ID-eve jednim upitom po stranici.

Greške: `400 MALFORMED_REQUEST` (Problem Details) za malformed/unsupported query, nevalidne granice ili obrnut vremenski opseg; `401` bez validnog identiteta.

### `GET /recipes/{id}`

Implementirano. Path `id`: positive int64.

Response: `200 RecipeDetailResponse`.

Greške: `400` malformed ID, `401`, `404` ako recipe ne postoji.

### `POST /recipes`

Implementirano. Body: `CreateRecipeRequest`.

Response: `201 RecipeDetailResponse`, header `Location: /api/v1/recipes/{id}`.

Validacije:

- title 1–160 nakon trimovanja;
- description najviše 2000;
- category mora postojati i biti aktivna;
- prep time 1–10080 minuta;
- servings 1–1000;
- validna difficulty;
- image URL null ili HTTPS, najviše 2048;
- 1–200 ingredients i 1–100 steps;
- unique, kontinuirane positions od 1;
- ingredientId mora referencirati postojeći sastojak; quantity > 0 ako postoji; unit najviše 32; note 255;
- instruction 1–2000.

Greške: `400` malformed JSON, `401`, `404` za nepostojeću category ako se taj
stil usvoji, `422` validation/semantic error, `409` samo za potvrđen konflikt.

### `PUT /recipes/{id}`

Implementirano. Body: `UpdateRecipeRequest`, uključujući obavezan nenegativni `version`.
PUT zamenjuje sva editabilna polja, kompletnu listu sastojaka i koraka. Ne menja
ID, owner-a, createdAt ni favorite veze. Opciona description/imageUrl polja se
brišu kada su null ili izostavljena. Pozicije sastojaka i koraka moraju biti
jedinstvene i kontinuirane od 1; redosled u odgovoru prati pozicije.

Validacija prati create granice; null elementi lista nisu dozvoljeni. Pri update-u
quantity mora stati u NUMERIC(10,3) bez zaokruživanja (najviše 9999999.999 i tri
značajne decimale). Svi sastojci i aktivna kategorija moraju postojati.

Response: `200 RecipeDetailResponse`, sa sačuvanim sadržajem, isFavorite stanjem
i novim `version`. Klijent mora koristiti vraćenu verziju za sledeći PUT;
ne treba pretpostavljati konkretan korak povećanja. I izmena samo sastojaka/koraka
ili ponovljeni PUT sa aktuelnom verzijom povećava verziju agregata.

Greške: `400` malformed JSON/ID; `401` bez auth-a; `404` za nepostojeći/tuđ recept
ili nepostojeću referencu; `422` za nevalidan sadržaj, version ili neaktivnu kategoriju;
`409 RECIPE_VERSION_CONFLICT` za zastarelu verziju ili konkurentni upis.
Konflikt vraća Problem Details sa code/traceId/timestamp i ne otkriva SQL detalje.
Neuspešan update poništava sve izmene, uključujući zamenu sastojaka i koraka.

Authorization: samo owner ili buduća eksplicitna admin dozvola. Za tuđ privatni
recipe vraća se `404` radi smanjenja enumeration-a.

### `DELETE /recipes/{id}`

Implementirano. Response: `204`, bez body-ja. Recipe children i favorites brišu se database
cascade pravilima. Image object cleanup, kada upload postoji, mora biti pouzdan i
idempotentan.

Greške: `401`, `404`, opciono `409` ako resource trenutno ne može biti obrisan.

## Category i ingredient endpoint-i

### `GET /categories`

Vraća aktivne kategorije sortirane po display name-u.

Response: `200 CategoryResponse[]`. Javan je za čitanje.

### `GET /ingredients`

Query: `q`, `page`, `size`. Response:
`200 PageResponse<IngredientSummaryResponse>`.

Koristi se za autocomplete i pantry. `q` je max 100, `page` je >= 0, a `size` je 1–100.
Statusi: `200`; `400` za nečitljiv tip parametra; `422` za nevalidne granice parametara.
Katalog je javan za čitanje. Greške su `application/problem+json` sa `code`, `traceId` i `timestamp` poljima.

## Favorite endpoint-i

### `GET /me/favorites`

Implementirano. Query: `page` (default 0), `size` (default 20, 1–100), `sort`
(default `createdAt,desc`). Koristi ista sort polja i validaciju kao recipe lista,
uključujući `id,asc` za stabilan redosled i ograničenje `page * size <= 2147483647`.
Sort polja pripadaju receptu, ne datumu dodavanja u favorite.

Response: `200 PageResponse<RecipeSummaryResponse>`. Svaka stavka ima `isFavorite=true`.
Vraćaju se favorite veze prijavljenog korisnika za dostupne recepte iz zajedničke zbirke.
Prazna i vanopsežna stranica
vraćaju prazan `content`. Zahteva auth; greške su `400 MALFORMED_REQUEST` za
nevalidan query i `401` bez validnog identiteta.

### `PUT /me/favorites/{recipeId}`

Implementirano. Idempotentno dodaje dostupan recept iz zajedničke zbirke u favorite. Nema request body.
Response `204`, bez body-ja, i za ponovljene/istovremene zahteve. Postojeća veza
ne menja timestamps. Postojanje recepta proverava se i kada favorite veza već postoji.

Greške: `400` za malformed/nepozitivan recipeId, `401` bez auth-a, `404` za
nepostojeći recept. Atomic PostgreSQL insert sa ON CONFLICT sprečava duplikate.

### `DELETE /me/favorites/{recipeId}`

Implementirano. Idempotentno uklanja samo favorite vezu prijavljenog korisnika.
Response `204`, bez body-ja, i kada veza ili recept ne postoje. Veze drugih korisnika
se ne menjaju.

Greške: `400` za malformed/nepozitivan recipeId; `401` bez validnog identiteta.
Pozitivan ID bez veze nikad ne daje `404`.

## Auth i user endpoint-i

### `POST /auth/register`

```json
{
  "email": "korisnik@example.test",
  "displayName": "Marija Petrović",
  "password": "<user-supplied>"
}
```

Response: `201 AuthResponse`. Statusi: `400`, `409` duplicate normalized email,
`422`, `429`.

Password se nikad ne vraća ili loguje. Za početni porodični MVP register prihvata 5–128 karaktera; kraće lozinke daju `422`. Server mora dozvoliti password manager paste.

### `POST /auth/login`

Body: email + password. Response `200 AuthResponse`; invalid credentials uvek
daju generic `401`; isto važi za disabled nalog. Rate limit je 5 pokušaja po IP-u, po ruti, u fixed 15-minutnom prozoru. Šesti pokušaj vraća `429 RATE_LIMITED` sa `Retry-After` header-om. Odgovor ne sme otkriti da li email postoji.

### `POST /auth/refresh`

Koristi refresh credential po finalnoj cookie/token odluci. Response `200` sa
novim kratkotrajnim access token-om i rotiranim refresh credential-om. Rate limit je 10 zahteva po IP-u u fixed 15-minutnom prozoru; prekoračenje vraća `429 RATE_LIMITED` i `Retry-After`. Greške:
`401`, `429`. Disabled nalog ne može osvežiti postojeću sesiju.

### `POST /auth/logout`

Invalidira refresh session/token kada je server-side revocation podržan i briše
cookie. Response `204`; operacija je idempotentna.

### `GET /me`

Response `200` sa `id`, `email`, `displayName`, `role`, `createdAt`; zahteva
auth aktivnog naloga. Malformed, expired ili token disabled naloga vraća `401`. Ne vraća password hash, token metadata ili interne security flagove.

## Administracija korisnika

Implementirano. Administrator se inicijalno postavlja tako što se nakon registracije željenog naloga aplikacija jednom pokrene sa `ADMIN_BOOTSTRAP_EMAIL` jednakim njegovoj email adresi i `ADMIN_BOOTSTRAP_PASSWORD` jednakim lozinki tog naloga. Lozinka dokazuje vlasništvo nad nalogom jer registracija ne verifikuje email; bez nje ili uz pogrešnu lozinku bootstrap se preskače uz upozorenje u logu. Uloga ostaje sačuvana u bazi; obe promenljive potom treba ukloniti iz environment-a.

### `GET /admin/users`

Vraća paginiranu listu korisnika samo administratoru. Query `page` je >= 0, `size` je 1–100; sort je `createdAt,desc;id,asc`.

### `PUT /admin/users/{userId}/role`

Body je `{ "role": "USER" | "ADMIN" }`. Administrator može dodeliti ili ukloniti ulogu drugom korisniku. Postoje najviše dva aktivna administratora; promocija trećeg naloga vraća `422`. Sam sebi ne može menjati nalog. Drugom administratoru nije dozvoljeno ukloniti admin ulogu niti menjati status naloga. Statusi: `200`, `401`, `403`, `404`, `422`.
### `PUT /admin/users/{userId}/status`

Body je `{ "status": "DISABLED" | "ACTIVE" }`. Administrator može banovati ili ponovo aktivirati drugi regularan nalog. Banirani nalog odmah gubi pristup: postojeći access i refresh tokeni se odbijaju. Admin nalozi se ne mogu banovati ovim endpoint-om, niti administrator može menjati sopstveni nalog. Statusi: `200`, `401`, `403`, `404`, `422`.
### Admin katalog: `/admin/catalog/categories` i `/admin/catalog/ingredients`

Implementirano. Sve operacije zahtevaju prijavu (`401` bez tokena) i administratorsku
ulogu; korisnik bez nje dobija `403 ACCESS_DENIED`. Odgovori su `CategoryItem`
(`id`, `name`, `slug`, `active`, `displayOrder`) i `IngredientItem` (`id`, `name`).

- `POST` vraća `201`, `PUT` i `PUT .../status` vraćaju `200`, `DELETE` vraća `204`.
- Dupli naziv (ista normalizovana vrednost, odnosno slug za kategorije) pri kreiranju ili izmeni daje `422 VALIDATION_FAILED`.
- Brisanje kategorije koju koriste recepti, odnosno sastojka koji koriste recepti ili ostava, daje `422 VALIDATION_FAILED`; stavka se ne briše.
- `409 REFERENCE_CONFLICT` je samo rezervna zaštita za konkurentni upis koji baza odbije posle provere korišćenja; uobičajen tok ga ne vraća.
- Nepostojeći ID daje `404 RESOURCE_NOT_FOUND`.

## Pantry endpoint-i

Implementirano. Ostava čuva katalog ID-eve po korisniku.

- `GET /pantry`: `200` niz `PantryItemResponse` (`ingredientId`, `name`), sortiran po nazivu, pa po ID-u; `401` bez auth-a.
- `PUT /pantry/{ingredientId}`: idempotentno dodaje sastojak iz kataloga; `204`. Nepoznat sastojak daje `404 RESOURCE_NOT_FOUND`; nevalidan ID daje `400`, a ID manji od 1 daje `422`; `401` bez auth-a.
- `DELETE /pantry/{ingredientId}`: idempotentno uklanja stavku korisnika; `204` i kada stavke nema.
- `GET /pantry/suggestions?page=&size=`: `200` `PageResponse<PantrySuggestion>`, gde je stavka `{recipeId, title, matchedCount, totalCount, matchPercent, missingIngredients[]}`; statusi `400`, `401`, `422`.

## Pantry suggestions — kasnija faza

### `POST /recipe-suggestions`

```json
{
  "ingredientIds": [1, 2, 3],
  "page": 0,
  "size": 20
}
```

Response `200` sa recipe summary, `matchedCount`, `totalCount`, `matchPercent` i
missing ingredients. Statusi: `400`, `401`, `422`. Tie-break mora biti
determinističan.

## Image upload

### `POST /recipes/{id}/image`

Implementirano. Multipart polje `file` (JPEG ili PNG). Uspeh vraća `200` sa
`{imageUrl}`, gde je `imageUrl` putanja `/api/v1/recipes/{id}/image`; odgovor nije `201`.
Authorization je ownership; original filename nije storage key.

Statusi:

- `400 MALFORMED_REQUEST` ako nedostaje `file` deo ili je multipart telo neispravno;
- `401` bez auth-a; `404` ako recept ne postoji ili nije vlasnikov;
- `413 IMAGE_TOO_LARGE` ako fajl prelazi 5 000 000 bajtova ili zahtev prelazi 6 MB (Spring multipart limit);
- `415 UNSUPPORTED_MEDIA_TYPE` ako zahtev nije `multipart/form-data`;
- `422 VALIDATION_FAILED` za prazan fajl, sadržaj koji nije dekodabilan JPEG ili PNG, ili dimenzije preko 6000 piksela po strani ili 20 000 000 piksela ukupno;
- `503 IMAGE_STORAGE_UNAVAILABLE` za privremeni storage problem; recept ostaje sačuvan i upload se može ponoviti sa istim ID-em.

### `DELETE /recipes/{id}/image`

Idempotentno uklanjanje primarne slike: `204`, uz ownership proveru.

## Health endpoint-i

- `GET /actuator/health/liveness`: `200`/`503`.
- `GET /actuator/health/readiness`: `200`/`503`, uključuje database readiness.

Javni response prikazuje samo minimalan status. Detalji component-a nisu javni.

## HTTP i caching pravila

- Timestamp-i su UTC ISO-8601.
- IDs su JSON integers dok se koriste `BIGINT`; backend mora sprečiti vrednosti
  izvan JavaScript safe integer opsega ili preći na string ID contract pre toga.
- `ETag` može kasnije zameniti body `version`, ali se ne uvodi paralelno bez
  jasne client strategije.
- Authenticated user-specific response-i ne smeju biti keširani kao public.
- `Location` je obavezan za create response.
- Collection empty state je `200` sa praznim `content`, ne `404`.
- DELETE/favorite `204` nema response body.
- Zaštićena ruta bez validnog Bearer token-a vraća `401 application/problem+json` sa kodom `AUTHENTICATION_REQUIRED`; odbijena autorizacija vraća `403` sa kodom `ACCESS_DENIED`. Odgovori ne otkrivaju detalje security izuzetka.
- CORS koristi eksplicitnu allowlist iz `CORS_ALLOWED_ORIGINS`, dozvoljava samo `GET`, `POST`, `PUT`, `DELETE` i `OPTIONS` sa `Authorization`/`Content-Type` header-ima, uz credentials za refresh cookie.

## AI recipe draft

POST /api/v1/ai/recipe-drafts je zaštićen endpoint za pretvaranje transkripta u
pregledni nacrt recepta. OpenRouter ključ čita samo backend proces iz environment-a.
Poziv ne kreira niti menja recept; frontend prikazuje rezultat za ručnu proveru.

Samo kategorije i sastojci pronađeni u postojećem katalogu dobijaju ID. Polje
warnings navodi podatke koje korisnik treba ručno da proveri. Statusi: `200` nacrt; `401` bez auth-a; `422 VALIDATION_FAILED` za prazan ili predugačak
transkript (preko 12000 karaktera); `422 AI_INVALID_RESULT` za prekratak transkript,
transkript sa pokušajem zadavanja instrukcija, ili nacrt koji nije upotrebljiv (uključujući
nacrt znatno duži od izgovorenog teksta); `422 AI_NOT_A_RECIPE` ako tekst ne opisuje recept:
transkript koji ne pominje nijedan sastojak iz kataloga odbija se pre poziva modela (ne troši
kvotu), a model za tekst koji nije recept vraća `isRecipe: false`. AI služi isključivo za
izdvajanje recepta iz diktata; ne odgovara na pitanja i ne generiše drugi sadržaj.
`429 AI_LIMIT` za satni ili dnevni limit, za istovremene zahteve ili za prevelik katalog;
`503 AI_UNAVAILABLE` ako OpenRouter nije podešen, vrati HTTP grešku ili prevelik odgovor;
`504 AI_TIMEOUT` ako provider ne odgovori na vreme. Tada korisnik može nastaviti ručno.
