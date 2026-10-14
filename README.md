# BakiniRecepti

BakiniRecepti je porodična aplikacija za čuvanje i pronalaženje recepata.
Nalozi i prijava idu preko [Clerk](https://clerk.com)-a, a podaci i serverske funkcije
preko [Convex](https://convex.dev)-a; frontend je statički React build.

## Status

- **Gotovo (vertikalni presek):** prijava preko Clerk-a sa srpskim prevodom u latinici,
  nalozi koji čekaju odobrenje administratora, lista recepata sa pretragom (bez obzira na
  dijakritike) i filterom po kategoriji, prikaz recepta, početni katalog i tri demo recepta.
- **U izradi:** unos i izmena recepata, favoriti, admin ekrani, slike, ostava, AI nacrt i
  produkcijski deploy. Faze i procene su u
  [`docs/14-convex-migration.md`](docs/14-convex-migration.md).
- **Prethodna verzija** sa Spring Boot backend-om i PostgreSQL-om je sačuvana u grani
  [`spring-boot`](https://github.com/dzonyv/bakini-recepti/tree/spring-boot) i tagu
  `spring-boot-v1`. Odluka o prelasku: [ADR 0015](docs/adr/0015-clerk-convex-migration.md).

## Lokalno pokretanje

Verzije alata su u `.mise.toml`: Node.js 22 i pnpm 11.19.0.

```bash
mise install
pnpm install --frozen-lockfile
```

Prvo postavljanje Convex projekta i Clerk aplikacije opisano je korak po korak u
[`docs/14-convex-migration.md`](docs/14-convex-migration.md). Posle toga, u dva terminala:

```bash
pnpm convex:dev
```

```bash
pnpm dev
```

Vite koristi `PORT`, odnosno port `8443` kada promenljiva nije postavljena. Za telefon na
istoj mreži otvorite adresu stvarnog mrežnog adaptera računara (npr.
`http://192.168.0.21:8443/`); Windows Firewall mora dozvoliti TCP 8443 na lokalnoj mreži.

## Provere

```bash
pnpm typecheck
pnpm test
pnpm build
```

`pnpm test` pokreće frontend testove (jsdom) i testove Convex funkcija (`convex-test`, u
memoriji, bez Convex naloga).

## Konfiguracija

- `.env.local` (ignorisan): `VITE_CONVEX_URL` i `CONVEX_DEPLOYMENT` upisuje `npx convex dev`;
  `VITE_CLERK_PUBLISHABLE_KEY` se dodaje ručno. Primer je u `.env.example`.
- Convex promenljive (`npx convex env set`): `CLERK_JWT_ISSUER_DOMAIN` i `ADMIN_EMAIL`.
- Tajne ne idu u repozitorijum; u browser stižu samo Clerk publishable key i Convex URL.

## Struktura

```text
.
├── src/                 # React frontend (Figma Make očekuje ga u root-u)
├── convex/              # Convex šema, funkcije, seed i testovi
├── .figma/              # Figma Make konfiguracija
├── docs/                # dokumentacija i ADR-ovi
├── .github/             # PR/issue predlošci i CI workflow
└── package.json
```

## Doprinos

Pravila rada su u [`CONTRIBUTING.md`](CONTRIBUTING.md). Projekat koristi Conventional Commits
i Pull Request integraciju u `main`.
