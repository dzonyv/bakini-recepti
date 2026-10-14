# BakiniRecepti Backend

Spring Boot modularni monolith sadrži environment profile, Actuator health, jedanaest
Flyway migracija, JPA modele i repozitorijume, javne kataloge, JWT auth,
zajedničke recepte, favorite, administraciju, ostavu i slike.
Postoje unit/MockMvc/PostgreSQL Testcontainers i OpenAPI provere.

Recipe list/search/filter/sort/pagination je implementiran. Recipe update sa kontrolom verzije je implementiran; favorites list/remove su implementirani.
[API specifikacija](../docs/06-api-specification.md) opisuje status ruta.
Frontend je povezan sa auth, recipe i favorite API-jem. V7 dodaje početni katalog od 32 sastojka bez prepisivanja postojećih stavki.
V10 dodaje tri srpska demo recepta sa privatno dostupnim ugrađenim PNG slikama. Demo autor je onemogućen nalog, pa korisnici mogu da čitaju i favorite-uju recepte, ali ne mogu da ih menjaju.
Lokalna integracija koristi Vite proxy; pogledati [uputstvo](../docs/13-frontend-integration.md).

## Tehnologije

- Java 21 LTS
- Spring Boot 3.5.0
- Spring Web, Bean Validation i Actuator
- Spring Data JPA, Spring JDBC, PostgreSQL JDBC driver i Flyway
- JUnit 5 kroz `spring-boot-starter-test`
- Springdoc OpenAPI i Swagger UI
- Maven Wrapper

Mockito i MockMvc se koriste za testiranje postojećih API endpoint-a. Hibernate koristi `ddl-auto=validate`; Flyway ostaje jedini
autoritet za schema-u. JPA mapiranja se proveravaju na PostgreSQL Testcontainers
instanci tokom `mvnw verify`.

## Profili i environment promenljive

- `local` je razvojni profil. Povezuje se na lokalni PostgreSQL iz
  `docker-compose.yml` i ima samo razvojne fallback vrednosti, uključujući javni
  razvojni JWT ključ. Aplikacija nema podrazumevani profil: `mvnw spring-boot:run`
  automatski bira `local`, a pakovani jar ili pokretanje iz IDE-a zahteva
  `SPRING_PROFILES_ACTIVE` (bez njega aplikacija ne startuje).
- `test` isključuje datasource auto-konfiguraciju za testove bez baze. Postojeći
  PostgreSQL integration testovi koriste sopstvenu datasource konfiguraciju.
- `prod` zahteva `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` i
  `CORS_ALLOWED_ORIGINS`, kao i `AUTH_JWT_SECRET` za auth; nijedna od tih vrednosti nema produkcioni fallback.

`CORS_ALLOWED_ORIGINS` može sadržati origin-e odvojene zarezom i čuva se kao typed
konfiguracija. Spring Security uključuje CORS podršku; povezivanje dozvoljenih
origin-a sa efektivnom CORS politikom treba proveriti pre cross-origin deployment-a. Lokalni frontend koristi isti origin kroz razvojni proxy.

## Lokalno pokretanje

Prvo, iz root foldera pokrenuti PostgreSQL:

```powershell
docker compose up -d postgres
```

Zatim iz `backend/` na Windows-u:

```powershell
./mvnw.cmd spring-boot:run
```

Pakovani jar ili pokretanje iz IDE-a mora eksplicitno navesti profil, na primer
`SPRING_PROFILES_ACTIVE=local` ili `--spring.profiles.active=local`. `mvnw spring-boot:run`
uvek bira `local` (i ima prednost nad `SPRING_PROFILES_ACTIVE`); drugi profil se
zadaje sa `-Dspring-boot.run.profiles=<profil>`.

Prvi administrator: registrovati nalog kroz aplikaciju, zatim backend pokrenuti sa
`ADMIN_BOOTSTRAP_EMAIL` i `ADMIN_BOOTSTRAP_PASSWORD` (lozinka tog naloga). Bootstrap
se izvršava pri svakom startu dok su promenljive postavljene, pa ih ukloniti čim
nalog dobije ulogu `ADMIN`. Upload slika zahteva `IMAGE_S3_*` promenljive u
backend procesu (vidi root README).

Test i build:

```powershell
./mvnw.cmd verify
```

Nakon pokretanja Actuator liveness i readiness endpoint-i biće dostupni na:

```text
http://localhost:8080/actuator/health/liveness
http://localhost:8080/actuator/health/readiness
```

OpenAPI JSON i Swagger UI u lokalnom profilu:

```text
http://localhost:8080/api-docs
http://localhost:8080/swagger-ui/index.html
```
