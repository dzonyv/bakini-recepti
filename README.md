# BakiniRecepti

BakiniRecepti je aplikacija za čuvanje, pronalaženje i organizovanje recepata.
React frontend koristi Spring Boot API za autentifikaciju, recepte i favorite.
Ostava je lokalna beleška; upload slika i glasovni unos još nisu implementirani.

## Status

- Frontend: React aplikacija u root folderu, typed API klijent, auth i recipe/favorite ekrani
- Backend: Spring Boot, JWT auth sa rotirajućim refresh sesijama, javni katalozi, recipe create/owned detail/delete i add-favorite
- Database: PostgreSQL, sedam Flyway migracija (V1–V7), početni katalog od 32 sastojka, JPA modeli i repozitorijumi
- API: delimično implementiran `/api/v1`; [API specifikacija](docs/06-api-specification.md) razlikuje postojeće i planirane rute
- Git/GitHub: [dzonyv/bakini-recepti](https://github.com/dzonyv/bakini-recepti), sa PR integracijom u `main`
- CI: postoje frontend-build i backend-verify workflow poslovi; trenutni CI rezultat i branch protection nisu provereni ovom revizijom

Status usklađen sa kodom 7. 9. 2026. Lista recepata sa filterima, sortiranjem i paginacijom je implementirana. Recipe update sa kontrolom verzije je implementiran. Favorite lista i uklanjanje su implementirani. Frontend auth, CRUD/pretraga i favorite tokovi su povezani. Preostaju security hardening, produkcijska priprema i dodatni acceptance scenariji. Recipe detail vraća stvarno `isFavorite` stanje prijavljenog vlasnika.

Početna analiza opisuje istorijsko stanje prototipa, a ne trenutnu implementaciju. Dokumentacija počinje u
[`docs/01-local-project-analysis.md`](docs/01-local-project-analysis.md), a
redosled buduće implementacije nalazi se u
[`docs/11-implementation-plan.md`](docs/11-implementation-plan.md).

## Tehnologije

Postojeći frontend:

- React 19
- TypeScript 5.7
- Vite 8
- Tailwind CSS 4
- pnpm

Postojeći backend:

- Java 21 LTS i Spring Boot
- Spring Web, Spring Data JPA i Bean Validation
- PostgreSQL i Flyway
- Maven
- JUnit 5, Mockito, MockMvc i Testcontainers
- OpenAPI/Swagger

## Lokalno pokretanje frontenda

Preporučene verzije su definisane u `.mise.toml`: Node.js 22 i pnpm 10.34.3.

```bash
mise install
pnpm install --frozen-lockfile
pnpm dev
```

Vite koristi `PORT`, odnosno port `8443` kada promenljiva nije postavljena.

Production build:

```bash
pnpm build
```

Formatiranje:

```bash
pnpm format
```

Provere: `pnpm typecheck`, `pnpm test` (Vitest/Testing Library) i `pnpm build`.
Browser testovi za desktop i mobilni prikaz: [frontend integracija](docs/13-frontend-integration.md).

## Environment konfiguracija

Kopirati `.env.example` u lokalni `.env` tek kada budu potrebne lokalne
vrednosti. `.env` fajlovi su ignorisani i ne smeju se commit-ovati.

Backend koristi environment konfiguraciju za PostgreSQL, CORS i autentifikaciju.
Frontend podrazumevano poziva `/api/v1` kroz Vite proxy na `http://localhost:8080`.
`API_PROXY_TARGET` menja razvojni backend, a `VITE_API_BASE_URL` menja build-time API osnovu.
Produkcija zahteva reverse proxy za `/api` na istom origin-u ili posebno proverenu CORS/cookie konfiguraciju. Komande i profili su opisani u
[backend README-u](backend/README.md). Primeri nisu produkcione tajne.

## PostgreSQL za lokalni backend

`docker-compose.yml` definiše samo PostgreSQL razvojni servis. Ne predstavlja
backend implementaciju.

```bash
docker compose up -d postgres
docker compose ps
docker compose down
```

Named volume ostaje sačuvan nakon `docker compose down`. Za namerno brisanje
lokalnih podataka potreban je zaseban, eksplicitan korak.

## Struktura

```text
.
├── src/                 # postojeći frontend
├── .figma/              # Figma Make konfiguracija
├── backend/             # Spring Boot API, persistence i testovi
├── docs/                # analiza, arhitektura, API, baza, plan i ADR-ovi
├── .github/             # PR/issue predlošci i CI workflow
├── package.json
└── docker-compose.yml
```

Frontend ostaje u root-u kako se ne bi pokvarile postojeće Vite i Figma Make
pretpostavke.

## Doprinos

Pravila rada, branch strategija, testovi i commit konvencija opisani su u
[`CONTRIBUTING.md`](CONTRIBUTING.md). Projekat koristi Conventional Commits i
Pull Request integraciju u `main`.

## Bezbednost

Ne unositi lozinke, tokene, realne connection stringove ili korisničke podatke
u repository. Sve tajne moraju dolaziti iz environment promenljivih ili
odobrenog secret manager-a.
