# BakiniRecepti

BakiniRecepti je aplikacija za čuvanje, pronalaženje i organizovanje recepata.
Postojeći React frontend je funkcionalan prototip sa podacima u memoriji. Backend
je trenutno u fazi projektovanja i još nije implementiran.

## Status

- Frontend: React prototip u root folderu
- Backend: minimalni Spring Boot skeleton u `backend/`; poslovne funkcionalnosti
  još nisu implementirane
- Database: planiran PostgreSQL
- API: planiran REST API pod `/api/v1`
- Git/GitHub: repository još nije inicijalizovan niti povezan sa remote-om

Planning dokumentacija počinje u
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

Planirani backend:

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

Frontend trenutno nema automatizovane testove niti `test` script.

## Environment konfiguracija

Kopirati `.env.example` u lokalni `.env` tek kada budu potrebne lokalne
vrednosti. `.env` fajlovi su ignorisani i ne smeju se commit-ovati.

Planirane promenljive uključuju frontend API URL, PostgreSQL parametre i CORS
origin. Vrednosti u `.env.example` su samo lokalni placeholder-i.

## PostgreSQL za budući backend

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
├── backend/             # rezervisano za budući Spring Boot projekat
├── docs/                # analiza, arhitektura, API, baza, plan i ADR-ovi
├── .github/             # Pull Request, issue i CI predlošci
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
