# Doprinos projektu BakiniRecepti

## Pre početka

1. Pročitati `README.md`, relevantne dokumente iz `docs/` i `AGENTS.md`.
2. Proveriti da nema tajni u lokalnim `.env` fajlovima.
3. Koristiti verzije alata iz `.mise.toml` kada je moguće.
4. Otvoriti ili povezati GitHub issue za promenu koja nije trivijalna.

## Branch strategija

- `main` je stabilna i zaštićena grana.
- Funkcionalnosti: `feature/<kratak-opis>`.
- Ispravke: `fix/<kratak-opis>`.
- Dokumentacija: `docs/<kratak-opis>`.
- Održavanje: `chore/<kratak-opis>`.

Grane treba da budu kratkog veka i redovno usklađene sa `main`.

## Commit poruke

Koristiti Conventional Commits:

```text
feat(recipe): add recipe creation endpoint
fix(search): handle blank ingredient query
test(recipe): cover duplicate title validation
docs(api): clarify pagination contract
chore(ci): cache Maven dependencies
```

Jedan commit treba da predstavlja jednu logičku promenu. Ne uključivati build
artefakte, lokalne baze, IDE metadata ili tajne.

## Frontend workflow

```bash
pnpm install --frozen-lockfile
pnpm format
pnpm typecheck
pnpm test
pnpm build
```

CI pokreće typecheck, Vitest testove i build. Posle `pnpm format` proveriti da
typecheck i dalje prolazi: trenutna `oxfmt` verzija ume da ukloni `;` iz inline
tipova objekata (npr. `{ id: number; name: string }`), pa takve tipove pisati u
više redova.

## Backend workflow

Integracioni testovi koriste PostgreSQL Testcontainers, pa Docker mora biti pokrenut:

```bash
cd backend
./mvnw verify
```

Na Windows-u koristiti `mvnw.cmd verify`.

Backend pravila:

- REST entiteti se ne izlažu direktno; koristiti DTO i mapper sloj.
- Poslovna pravila testirati u service layer-u.
- API testirati preko MockMvc-a.
- PostgreSQL ponašanje i migracije testirati Testcontainers-om.
- Ne koristiti H2 kao jedini dokaz kompatibilnosti.
- Svaka schema promena dobija novu Flyway migraciju.

## Pull Request

Pull Request mora:

- imati jasan cilj i povezani issue kada postoji;
- biti dovoljno mali za pouzdan review;
- navesti testove i ručnu verifikaciju;
- ažurirati API, database i korisničku dokumentaciju kada je relevantno;
- proći sve required CI checks;
- ne sadržati tajne ili neočekivane generisane fajlove;
- dobiti najmanje jedno odobrenje pre merge-a.

Preferiran je squash merge, pri čemu finalna poruka prati Conventional Commits.

## Definition of Done

Promena je završena kada su implementacija, relevantni testovi, migracije,
OpenAPI contract, dokumentacija i CI usklađeni, a svi poznati rizici ili namerna
odlaganja eksplicitno zabeleženi.
