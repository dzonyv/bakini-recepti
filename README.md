# BakiniRecepti

BakiniRecepti je aplikacija za čuvanje, pronalaženje i organizovanje recepata.
React frontend koristi Spring Boot API za autentifikaciju, zajedničke recepte, favorite,
administraciju, trajnu ostavu, slike i AI nacrte iz browser transkripta.

## Status

- Frontend: React aplikacija u root folderu, typed API klijent, auth i recipe/favorite ekrani
- Backend: Spring Boot, JWT auth sa rotirajućim refresh sesijama, javni katalozi, zajednički recepti sa izmenom samo autora, per-user favorites, admin API, pantry i upload
- Database: PostgreSQL, jedanaest Flyway migracija (V1–V11), početni katalog od 32 sastojka, trajna ostava, metadata slika i tri demo recepta
- API: delimično implementiran `/api/v1`; [API specifikacija](docs/06-api-specification.md) razlikuje postojeće i planirane rute
- Git/GitHub: [dzonyv/bakini-recepti](https://github.com/dzonyv/bakini-recepti), sa PR integracijom u `main`
- CI: postoje frontend-build i backend-verify workflow poslovi; trenutni CI rezultat i branch protection nisu provereni ovom revizijom

Status ažuriran 29. 9. 2026. Recepti su dostupni svim prijavljenim korisnicima; samo autor ih menja i briše. Favorite i ostava pripadaju pojedinačnom nalogu. AI vraća nacrt koji korisnik proverava pre čuvanja. Lokalna S3 konfiguracija i produkcijski provider opisani su niže.

V10 dodaje tri demo recepta na srpskom jeziku: prebranac, pitu sa jabukama i punjene paprike. Njihov autor je onemogućen demo nalog; recepti se vide u zajedničkoj zbirci, a slike su projektni resursi dostupni samo prijavljenima kroz `/api/v1/demo-images/{name}`. Demo slike su odvojene od korisničkog S3 uploada.

Početna analiza opisuje istorijsko stanje prototipa, a ne trenutnu implementaciju. Dokumentacija počinje u
[`docs/01-local-project-analysis.md`](docs/01-local-project-analysis.md), a
redosled buduće implementacije nalazi se u
[`docs/11-implementation-plan.md`](docs/11-implementation-plan.md).

## Clerk + Convex verzija (u izradi)

Aplikacija prelazi na Clerk (nalozi) i Convex (baza i serverske funkcije) radi hostinga bez
servera. Vertikalni presek (prijava, lista i prikaz recepta) je spreman; postavljanje i
preostale faze su opisani u [`docs/14-convex-migration.md`](docs/14-convex-migration.md).

## Slike i AI konfiguracija

Upload zahteva privatni S3 kompatibilni bucket. Primer promenljivih (vrednosti su placeholder-i):

```text
IMAGE_S3_ENDPOINT=http://localhost:9090
IMAGE_S3_BUCKET=recipes
IMAGE_S3_ACCESS_KEY=<local-access-key>
IMAGE_S3_SECRET_KEY=<local-secret-key>
OPENROUTER_API_KEY=<api-key>
AI_PER_USER_PER_HOUR=5
AI_GLOBAL_PER_DAY=100
AI_CONCURRENT=2
AI_MAX_OUTPUT_TOKENS=1200
AI_CONNECT_TIMEOUT_SECONDS=5
AI_READ_TIMEOUT_SECONDS=20
AI_MAX_RESPONSE_BYTES=128000
```

Bucket se kreira zasebno, sa privatnim pristupom. Bez S3 konfiguracije upload vraća grešku, a recept ostaje sačuvan radi ponovnog pokušaja. Produkcijski provider, credentials, bucket politika, backup i monitoring još zahtevaju konfiguraciju operatera. AI kvote su po procesu: restart ih resetuje, a više instanci ih ne deli. `AI_GLOBAL_PER_DAY` broji zahteve, ne stvarni novčani iznos; za strogu finansijsku granicu potrebna je kvota kod provajdera.

Za lokalnu integracionu proveru pokrenite `docker compose -f compose.images.yml up -d`. [Adobe S3Mock](https://github.com/adobe/S3Mock) kreira bucket `recipes` na `http://localhost:9090`; postavite razvojne vrednosti za `IMAGE_S3_ACCESS_KEY` i `IMAGE_S3_SECRET_KEY` u backend procesu. Ovaj emulator služi za testiranje S3 protokola i nije produkcijsko trajno skladište.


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

Preporučene verzije su definisane u `.mise.toml`: Node.js 22 i pnpm 11.19.0.

```bash
mise install
pnpm install --frozen-lockfile
pnpm dev
```

Vite koristi `PORT`, odnosno port `8443` kada promenljiva nije postavljena.

Za telefon na istoj Wi-Fi/LAN mreži otvorite adresu **stvarnog mrežnog adaptera** računara (na primer `http://192.168.0.21:8443/`), a ne `172.30.x.x` adresu virtuelnog Hyper-V/WSL adaptera. Vite sluša na `0.0.0.0`; `/api` ide preko istog origin-a na backend na portu 8080. Ako telefon ne može da otvori stranicu, proverite Windows Firewall za TCP 8443 na lokalnoj mreži. Ako stranica radi, a API ne, proverite da backend odgovara na `http://<LAN-IP>:8443/api/v1/categories` i da `API_PROXY_TARGET` pokazuje na aktivni backend. Pristup preko običnog HTTP-a namenjen je samo lokalnom razvoju.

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
