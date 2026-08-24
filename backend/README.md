# BakiniRecepti Backend

Ovaj folder sadrži Spring Boot osnovu za budući modularni monolith. Trenutno
postoje application bootstrap, Actuator health konfiguracija, environment
profili, Flyway migracije, JPA domain modeli i PostgreSQL Testcontainers testovi.
Repository sloj, poslovni use-case-ovi i REST endpoint-i još nisu implementirani.

## Tehnologije

- Java 21 LTS
- Spring Boot 3.5.0
- Spring Web, Bean Validation i Actuator
- Spring Data JPA, Spring JDBC, PostgreSQL JDBC driver i Flyway
- JUnit 5 kroz `spring-boot-starter-test`
- Maven Wrapper

Mockito, MockMvc i OpenAPI biće dodati kada budu uvedeni stvarni API
use-case-ovi. Hibernate koristi `ddl-auto=validate`; Flyway ostaje jedini
autoritet za schema-u. JPA mapiranja se proveravaju na PostgreSQL Testcontainers
instanci tokom `mvnw verify`.

## Profili i environment promenljive

- `local` je podrazumevani profil. Povezuje se na lokalni PostgreSQL iz
  `docker-compose.yml` i ima samo razvojne fallback vrednosti.
- `test` isključuje datasource auto-konfiguraciju. Budući Testcontainers testovi
  će mu dinamički dati datasource.
- `prod` zahteva `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` i
  `CORS_ALLOWED_ORIGINS`; nijedna od tih vrednosti nema produkcioni fallback.

`CORS_ALLOWED_ORIGINS` može sadržati origin-e odvojene zarezom. Trenutno se
validira i čuva kao typed konfiguracija; stvarni CORS filter dolazi uz Spring
Security fazu.

## Lokalno pokretanje

Prvo, iz root foldera pokrenuti PostgreSQL:

```powershell
docker compose up -d postgres
```

Zatim iz `backend/` na Windows-u:

```powershell
./mvnw.cmd spring-boot:run
```

Test i build:

```powershell
./mvnw.cmd verify
```

Nakon pokretanja Actuator liveness i readiness endpoint-i biće dostupni na:

```text
http://localhost:8080/actuator/health/liveness
http://localhost:8080/actuator/health/readiness
```