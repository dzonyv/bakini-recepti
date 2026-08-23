# BakiniRecepti Backend

Ovaj folder sadrži minimalni Spring Boot skeleton za budući modularni monolith.
Trenutno postoje application bootstrap, Actuator health konfiguracija i
context-load test; poslovni moduli, persistence i REST endpoint-i još nisu
implementirani.

## Tehnologije u skeleton-u

- Java 21 LTS
- Spring Boot 3.5.0
- Spring Web
- Bean Validation
- Spring Boot Actuator
- JUnit 5 kroz `spring-boot-starter-test`
- Maven Wrapper

Spring Data JPA, PostgreSQL, Flyway, Mockito, MockMvc, Testcontainers i OpenAPI
biće dodati kada budu uvedeni datasource, migrations i stvarni API use-case-ovi.

## Lokalno pokretanje

Na Windows-u:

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
