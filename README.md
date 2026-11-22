# BakiniRecepti

BakiniRecepti je porodični kuvar: mesto gde porodica čuva, pronalazi i kuva svoje recepte, sa
velikim slovima i jednostavnim ekranima za sve generacije. Aplikacija je na srpskom (latinica)
i namenjena je jednoj porodici: novi nalog vidi recepte tek kada ga administrator odobri.

Nalozi i prijava idu preko [Clerk](https://clerk.com)-a, a baza, serverske funkcije i
fotografije preko [Convex](https://convex.dev)-a; frontend je statički React build na Vercel-u.

## Šta aplikacija radi

- **Recepti:** unos, izmena i brisanje, sastojci iz zajedničkog kataloga, koraci i fotografija;
  pretraga bez obzira na velika slova i kvačice (`čorba` = `corba`), filteri, favoriti i
  „Iznenadi me”.
- **Kuvanje:** prikaz korak po korak, tajmeri iz koraka i preračunavanje za drugi broj porcija.
- **Kuhinja:** ostava sa predlozima šta se može skuvati, spisak za kupovinu i nedeljni jelovnik
  (lični za svakog člana).
- **Moj dnevnik:** beleška uz recept i zapis kada je jelo skuvano.
- **AI pomoćnik:** od izdiktiranog teksta ili fotografije recepta iz sveske pravi nacrt forme,
  koji član proveri pre čuvanja.
- **Jednostavan prikaz** za članove kojima je obična aplikacija na telefonu previše sitna, i
  ugrađeno uputstvo („Pomoć”, „Šta je novo”).
- **Administracija:** odobravanje naloga i uređivanje kataloga kategorija i sastojaka.

Arhitektura, pravila pristupa i postavljanje su u
[`docs/14-convex-migration.md`](docs/14-convex-migration.md), a odluke u
[`docs/adr/`](docs/adr/README.md). Promene po verzijama su u [`CHANGELOG.md`](CHANGELOG.md).

Prva verzija sa Spring Boot backend-om i PostgreSQL-om je sačuvana u grani
[`spring-boot`](https://github.com/dzonyv/bakini-recepti/tree/spring-boot) i tagu
`spring-boot-v1`. Razlog za prelazak je u [ADR 0015](docs/adr/0015-clerk-convex-migration.md).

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

Vite koristi `PORT`, odnosno port `8443` kada promenljiva nije postavljena, i sluša na svim
mrežnim adapterima. Za telefon na istoj mreži otvorite lokalnu IP adresu računara na tom portu
(npr. `http://<ip-računara>:8443/`); firewall mora dozvoliti TCP 8443 na lokalnoj mreži.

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
- Convex promenljive (`npx convex env set`): `CLERK_JWT_ISSUER_DOMAIN`, `ADMIN_EMAIL` i, za AI
  pomoćnika, `OPENROUTER_API_KEY`.
- Tajne ne idu u repozitorijum; u browser stižu samo Clerk publishable key i Convex URL.

## Struktura

```text
.
├── src/                 # React frontend (Figma Make ga očekuje u root-u)
├── convex/              # Convex šema, funkcije, seed i testovi
├── public/              # statičke datoteke, demo fotografije i 404 stranica
├── scripts/             # release i Vercel build skripte
├── .figma/              # Figma Make konfiguracija
├── docs/                # arhitektura i ADR-ovi
├── .github/             # PR/issue predlošci, CI i Dependabot
└── package.json
```

Fotografije tri demo recepta u `public/demo-images/` su generisane za ovaj projekat.

## Doprinos i bezbednost

Pravila rada su u [`CONTRIBUTING.md`](CONTRIBUTING.md). Ranjivost se ne prijavljuje kroz javni
issue; postupak je u [`SECURITY.md`](SECURITY.md).

## Licenca

[MIT](LICENSE) © Nikola Vlačić
