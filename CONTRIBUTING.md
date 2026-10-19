# Doprinos projektu BakiniRecepti

## Pre početka

1. Pročitati `README.md`, `docs/14-convex-migration.md` i `AGENTS.md`.
2. Proveriti da nema tajni u lokalnim `.env` fajlovima.
3. Koristiti verzije alata iz `.mise.toml` (Node 22, pnpm 11.19.0), iste kao u CI-ju.
4. Otvoriti ili povezati GitHub issue za promenu koja nije trivijalna.

## Branch strategija

- `main` je stabilna i zaštićena grana (Clerk + Convex verzija).
- `spring-boot` čuva prethodnu Spring Boot verziju; ne razvija se dalje.
- Funkcionalnosti: `feature/<kratak-opis>`.
- Ispravke: `fix/<kratak-opis>`.
- Dokumentacija: `docs/<kratak-opis>`.
- Održavanje: `chore/<kratak-opis>`.

Grane treba da budu kratkog veka i redovno usklađene sa `main`.

## Commit poruke

Koristiti Conventional Commits:

```text
feat(recipe): add recipe creation
fix(search): ignore blank queries
test(recipe): cover pending account access
docs(convex): describe setup steps
chore(ci): cache pnpm store
```

Jedan commit treba da predstavlja jednu logičku promenu. Ne uključivati build
artefakte, lokalne baze, IDE metadata ili tajne.

## Workflow

```bash
pnpm install --frozen-lockfile
pnpm format
pnpm typecheck
pnpm test
pnpm build
```

CI proverava format (`pnpm format:check`), pa pokreće audit zavisnosti, typecheck, testove i
build. Podešavanja formata su u `.oxfmtrc.json`. Da `git blame` preskoči commit-e koji samo
formatiraju kod, jednom pokrenite `git config blame.ignoreRevsFile .git-blame-ignore-revs`.

## Convex pravila

- Svaka funkcija sa porodičnim podacima počinje sa `requireUser` (`convex/lib/access.ts`).
- Argumenti se proveravaju `v` validatorima, a poslovna ograničenja u handler-u.
- Administrativne i održavačke funkcije su `internal*` i ne pozivaju se iz browser-a.
- Svaka funkcija ima `convex-test` testove za uspeh, validaciju i kontrolu pristupa.
- Posle promene šeme ili funkcija pokrenuti `pnpm convex:dev`, da se osveži
  `convex/_generated/`, i commit-ovati te izmene.

## Pull Request

Pull Request mora:

- imati jasan cilj i povezani issue kada postoji;
- biti dovoljno mali za pouzdan review;
- navesti testove i ručnu verifikaciju;
- ažurirati dokumentaciju i CHANGELOG kada je relevantno;
- proći sve required CI checks;
- ne sadržati tajne ili neočekivane generisane fajlove;
- dobiti najmanje jedno odobrenje pre merge-a.

Preferiran je squash merge, pri čemu finalna poruka prati Conventional Commits.

## Definition of Done

Promena je završena kada su implementacija, relevantni testovi, dokumentacija i CI
usklađeni, a svi poznati rizici ili namerna odlaganja eksplicitno zabeleženi.
