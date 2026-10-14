# 03 — Izbor backend tehnologije

> **Istorijski dokument iz Spring Boot faze.** Važeći stek je Clerk + Convex
> ([ADR 0015](adr/0015-clerk-convex-migration.md), [`14-convex-migration.md`](14-convex-migration.md)).
> Spring Boot verzija je sačuvana u grani `spring-boot` i tagu `spring-boot-v1`.

Status: **Accepted for planning; dependency versions potvrditi pri kreiranju
skeleton-a.**

## Kontekst

Frontend je React/Vite SPA bez postojećeg API contract-a. Backend treba da
obezbedi REST API, PostgreSQL persistence, validaciju, migrations, testabilnost,
OpenAPI dokumentaciju i jasan akademski demonstracioni kvalitet. Očekivani obim
je dovoljno mali za jedan deployable servis, ali sadrži više poslovnih oblasti.

Analiza nije koristila spoljne servise niti live proveru najnovijih verzija.
Tačne Spring Boot i dependency verzije moraju se proveriti iz zvanične
dokumentacije u implementation fazi, uz zasebno odobrenje za mrežni pristup ako
je potreban.

## Kriterijumi

- kompatibilnost sa React frontend-om;
- brzina razvoja;
- dugoročno održavanje;
- kvalitet unit, API i integration testova;
- dokumentacija i ecosystem;
- početna i operativna složenost;
- vrednost za akademski projekat;
- jednostavnost deployment-a.

## Poređenje

Ocene su relativne za ovaj projekat: 1 = slabo, 5 = odlično.

| Kriterijum | Spring Boot | NestJS | FastAPI | ASP.NET Core |
| --- | :---: | :---: | :---: | :---: |
| React/API kompatibilnost | 5 | 5 | 5 | 5 |
| Brzina prvog prototipa | 3 | 5 | 5 | 4 |
| Struktura većeg projekta | 5 | 4 | 3 | 5 |
| Compile-time sigurnost | 5 | 4 | 3 | 5 |
| JPA/relacioni ecosystem | 5 | 4 | 4 | 5 |
| Test tooling | 5 | 4 | 4 | 5 |
| PostgreSQL/Testcontainers | 5 | 4 | 4 | 5 |
| Akademska demonstrativnost | 5 | 4 | 4 | 5 |
| Minimalna runtime složenost | 3 | 4 | 5 | 4 |
| Hosting na malom resursu | 3 | 4 | 5 | 4 |

### Spring Boot / Java

Prednosti:

- jasni controller/service/repository obrasci;
- Bean Validation, transakcije i security su dobro integrisani;
- zreo JPA/Flyway/PostgreSQL ecosystem;
- JUnit, MockMvc i Testcontainers daju jak test portfolio;
- OpenAPI i production observability imaju standardne integracije;
- pogodno za prikaz arhitekture i inženjerskih praksi u akademskom radu.

Nedostaci:

- više početnog boilerplate-a;
- sporiji startup i veća memorija od FastAPI/NestJS rešenja;
- JPA zahteva disciplinu zbog lazy loading-a i N+1 problema;
- Spring Security povećava MVP obim ako se auth uključi odmah.

### NestJS / Node.js

Prednosti su isti TypeScript jezik kroz stack, brz razvoj i poznat dependency
model. Nedostaci su još jedan Node runtime, ORM izbor sa različitim tradeoff-ima
i nešto slabija standardizacija persistence sloja nego u ciljnom Spring/JPA
stack-u. Bio bi dobar izbor ako je brzina full-stack TypeScript razvoja glavni
kriterijum.

### FastAPI / Python

Najbrži je za mali API, ima odličan developer experience i automatski OpenAPI.
Za rastuću domen logiku zahteva više timskih odluka oko slojeva, ORM-a,
migrations i typing discipline. Pogodan je ako su budući recommendation/ML
zahtevi dominantni, što trenutno nije potvrđeno.

### ASP.NET Core

Tehnički je približno jednako sposoban kao Spring Boot: jak typing, EF Core,
odličan testing i deployment tooling. Nema projektni razlog koji bi opravdao
promenu primarno traženog Java stack-a, osim ako tim već standardizuje C#/.NET.

## Odluka

Preporučuje se **Java 21 LTS + Spring Boot + Maven** i modularni monolith.

Java 21 se bira kao konzervativna LTS osnova sa zrelim library support-om. Ne
pretpostavlja se da je najnoviji LTS automatski najbolji izbor; upgrade se može
razmotriti kada se potvrde Spring Boot i deployment matrice.

Planirani stack:

- Spring Web;
- Spring Data JPA;
- Bean Validation;
- Spring Security kada auth scope bude potvrđen;
- PostgreSQL;
- Flyway;
- Maven Wrapper;
- JUnit 5, Mockito i MockMvc;
- Testcontainers PostgreSQL;
- springdoc-openapi;
- Docker Compose za lokalni PostgreSQL;
- Spring Boot Actuator za health/readiness.

## Zašto Maven

Maven je preporučen zbog predvidljive convention-driven strukture, lake
reprodukcije u akademskom/CI okruženju i jednostavnog `verify` lifecycle-a za
unit i integration testove. Gradle je fleksibilniji, ali dodatna DSL i build
složenost ovde ne donose jasnu korist.

## Posledice

- Backend dobija nešto sporiji početak, ali konzistentnu strukturu i test
  strategiju.
- Potreban je jasan DTO boundary; JPA entity se ne sme izlagati kao API model.
- Testcontainers i Docker postaju razvojni/CI preduslov za potpun `verify`.
- Frontend mora dobiti mali API adapter jer trenutni presentation model ne
  odgovara normalizovanom backend contract-u.
- Verzije framework-a i image tagovi moraju se zaključati pri implementaciji,
  nakon zvanične compatibility provere.
