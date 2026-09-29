# Changelog

Sve značajne promene biće dokumentovane u ovom fajlu. Format prati
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) i projekat koristi
Semantic Versioning nakon prvog release-a.

## [Unreleased]

### Added

- Dodata početna administracija korisnika: bezbedan environment bootstrap prvog administratora, limit od dva aktivna administratora, međusobnu zaštitu admin naloga, pregled korisnika, dodela `USER`/`ADMIN` uloga i ban/reaktivacija regularnih naloga kroz zaštićeni API i UI.


- Dodat AI voice-to-recipe tok: browser diktira kompletan recept, backend preko OpenRouter-a vraća pregledni nacrt svih polja, a korisnik ga proverava pre čuvanja. API ključ ostaje isključivo u backend environment-u.

- Povezan React frontend sa autentifikacijom, PostgreSQL receptima i favoritima: serverska pretraga/paginacija, kreiranje/izmena/brisanje, strukturisani sastojci, potvrda brisanja i obrada konflikta verzije.
- API klijent sa tokenom u memoriji, HttpOnly refresh sesijom, zaštitom od zastarelih odgovora i loading/error/retry stanjima; Vitest i desktop/mobile Playwright testovi.
- V7 početni katalog od 32 sastojka za unos prvog recepta na novoj bazi; postojeće stavke se ne prepisuju.


- Dovršene favorite rute: paginirana lista sopstvenih omiljenih recepata i idempotentno uklanjanje, uz PostgreSQL, security i OpenAPI testove.

- Implementiran PUT /api/v1/recipes/{id} sa potpunom zamenom sadržaja, ownership proverom i optimistic locking odgovorom 409, uz validaciju, očuvanje favorita i PostgreSQL testove konkurentnih upisa.

- Implementiran zaštićeni GET /api/v1/recipes sa pretragom, kombinovanim filterima, stabilnim sortiranjem i paginacijom; owner-scoped favorites učitavaju se grupno, uz PostgreSQL, security i OpenAPI testove.

- Dodati zaštićeni recipe endpoint-i za kreiranje, čitanje i brisanje sopstvenog recepta, kao i idempotentno dodavanje u favorite, sa request validacijom, ownership proverama, PostgreSQL Testcontainers i OpenAPI proverom.

- Dodat JWT authentication tok sa rotirajućim refresh sesijama, HttpOnly cookie-jem i endpoint-ima za register, login, refresh, logout i trenutnog korisnika.

- Dodata runtime OpenAPI dokumentacija i Swagger UI za implementirane javne endpoint-e, uz isključivanje dokumentacije u `prod` profilu.

- Dodat centralizovani RFC 9457 Problem Details handler sa validation, malformed-request, not-found i internal-error odgovorima, trace ID-jem i field greškama.

- Dodati javni `/api/v1/categories` i `/api/v1/ingredients` endpoint-i sa DTO odgovorima, paginacijom i MockMvc/PostgreSQL proverom.

- Dodati immutable recipe API DTO modeli, shared page response i ručni mapperi između API ugovora, application komandi i domain modela.

- Dodat recipe application service za kreiranje, ownership read/delete i idempotent favorite use-case-ove, sa validacijom komande, unit i PostgreSQL Testcontainers testovima.

- Dodati Spring Data repository ugovori za user, category, ingredient, recipe, recipe children i favorites, uz PostgreSQL query testove.

- Dodati JPA domain modeli, enum-i i Hibernate `validate` mapiranja za postojeću PostgreSQL schema-u, uz PostgreSQL Testcontainers proveru.

- Dodate inicijalne Flyway PostgreSQL migracije za korisnike, kategorije, sastojke, recepte, korake, ingredient stavke i favorite, uz seed kategorija i Testcontainers proveru.

- Dodata Spring Boot konfiguracija za `local`, `test` i `prod` profile, uz PostgreSQL datasource environment ugovor i typed CORS konfiguraciju.

- Inicijalna planning dokumentacija za frontend analizu, backend arhitekturu,
  API, PostgreSQL model, test strategiju i GitHub workflow.
- Repository metadata, contribution pravila, environment primer i PostgreSQL
  Docker Compose predlog.
- Minimalni Spring Boot backend skeleton sa Java 21, Maven Wrapper-om, Actuator
  health konfiguracijom i context-load testom.

### Changed

- Recepti su sada zajednička porodična zbirka za sve autentifikovane korisnike; izmene i brisanje ostaju ograničeni na autora, a favorites su nezavisni po korisniku.

- Frontend je dobio konzistentan SVG sistem ikonica, unapređenu navigaciju, kartice i responzivnu vizuelnu hijerarhiju u Figma stilu.

- Usklađeni README, backend uputstva, implementacioni plan, rizici i auth scope sa kodom; označeni preostali MVP koraci i status isFavorite ispravke.

- Proširena projektna agent uputstva za budući full-stack razvoj.

### Fixed

- Dodavanje favorita proverava vlasništvo i za postojeće veze; istovremeni PUT zahtevi koriste atomic insert bez duplikata ili unique constraint greške.

- Recipe detail sada vraća stvarno isFavorite stanje prijavljenog vlasnika, uz ownership proveru i regresione testove.

### Security

- Dodata Dependabot ažuriranja za npm, Maven i GitHub Actions zavisnosti. Frontend CI sada prekida PR pri high npm ranjivosti; Vite je ažuriran na 8.0.16 radi otklanjanja postojećih advisories.

- Access i refresh tokeni disabled naloga više ne daju pristup; malformed i expired JWT-ovi ostaju neautentifikovani, uz PostgreSQL-backed integracione provere.

- Dodato konfigurabilno in-memory rate ograničenje za auth rute: register/login po 5 i refresh 10 pokušaja po IP-u i ruti u 15 minuta, uz `429 RATE_LIMITED` i `Retry-After`; register minimum lozinke je usklađen na 5 karaktera za početni porodični MVP.

- Zaštićeni endpoint-i sada vraćaju RFC 9457 `401`/`403` Problem Details bez curenja security detalja; CORS je povezan sa eksplicitnom allowlist konfiguracijom i preflight proverama.

- `.env.example` je eksplicitno dozvoljen u Git-u, dok realni `.env` fajlovi
  ostaju ignorisani.
