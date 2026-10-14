# 02 — Plan Git inicijalizacije

> **Istorijski dokument iz Spring Boot faze.** Važeći stek je Clerk + Convex
> ([ADR 0015](adr/0015-clerk-convex-migration.md), [`14-convex-migration.md`](14-convex-migration.md)).
> Spring Boot verzija je sačuvana u grani `spring-boot` i tagu `spring-boot-v1`.

## Odluka

Potrebno je izvršiti `git init`, jer `.git` trenutno ne postoji. Ovaj dokument
sadrži samo predlog; nijedna Git komanda nije izvršena.

Frontend ostaje u root folderu. Bezbedna početna struktura je:

```text
.
├── src/                  # postojeći frontend
├── .figma/               # postojeći Figma Make metadata/config
├── backend/              # budući backend
├── docs/
├── .github/
├── package.json
├── docker-compose.yml
└── repository metadata
```

Premeštanje frontenda u `frontend/` nije deo inicijalizacije. Zahtevalo bi
koordinisane promene Figma Make konfiguracije, Vite config-a, skripti, hosting-a
i CI-a, uz zasebnu potvrdu i regression test.

## Ignore pravila

`.gitignore` treba da obuhvati:

- `node_modules/`, `dist/`, `build/`, `.vite/` i cache fajlove;
- sve `.env*` osim `.env.example`;
- Maven `target/`, compiled Java i packaged artefakte;
- logove, debug output i privremene fajlove;
- IDE i OS metadata;
- platform-managed agent/plugin state koji nije project source.

`.env.example` mora biti tracked i sadržati isključivo placeholder vrednosti.

## Fajlovi koje ne treba trackovati

Pošto Git još ne postoji, nema tracked fajlova za uklanjanje. Pre prvog commita
treba proveriti i izostaviti:

```text
.env
.env.*           # osim .env.example
node_modules/
dist/
backend/target/
*.log
lokalne database dump-ove
IDE metadata
privatne ključeve i credential fajlove
```

Ako se takav fajl greškom trackuje pre nego što se repository podeli, predlog
komande je `git rm --cached -- <tačan-fajl>`, uz rotaciju svake kompromitovane
tajne. Brisanje samo iz Git istorije nije dovoljno za već objavljenu tajnu.

## Git LFS napomena

Postojeći `.gitattributes` automatski usmerava veliki broj binarnih ekstenzija u
Git LFS. Pre dodavanja lokalnih slika ili dokumenata treba odlučiti:

1. zadržati pravila i zahtevati `git lfs install` svim saradnicima; ili
2. suziti pravila samo na stvarno velike fajlove.

Za sada nema lokalnih recipe slika, pa odluka ne blokira inicijalni source-only
commit. `.gitattributes` ne treba menjati bez zasebnog pregleda.

## Predlog repository imena

Preporuka: `bakini-recepti`.

Razlozi: naziv odgovara postojećem product name-u u UI-ju, kratak je i ne vezuje
repository samo za frontend ili backend. Alternative su `recepti-app` i
`recipe-manager`.

## Branch strategija

- `main`: zaštićena, uvek buildable.
- `feature/*`: nove funkcionalnosti.
- `fix/*`: ispravke.
- `docs/*`: dokumentacija.
- `chore/*`: build, dependency i CI održavanje.

Za mali/akademski tim nije potreban dugovečni `develop`. Kratke grane i Pull
Request direktno u `main` smanjuju procesnu složenost.

## Predlog prvog commita

```text
chore: initialize BakiniRecepti project planning
```

Commit treba da obuhvati postojeći frontend, planning dokumentaciju i repository
metadata, ali ne `.env`, build output ili lokalne dependency-je.

## Predložene lokalne komande

Sledeće komande nisu izvršene i zahtevaju posebnu potvrdu:

```bash
git init -b main
git status --short
git add --all
git status --short
git diff --cached --check
git commit -m "chore: initialize BakiniRecepti project planning"
```

Pre `git add --all` ručno proveriti da nema `.env`, credential, private-key,
database dump ili neočekivanih velikih fajlova.

## Kasnije povezivanje sa GitHub-om

1. Kreirati prazan repository `bakini-recepti` bez automatskog README-a,
   `.gitignore`-a ili license fajla, kako ne bi nastao divergent initial commit.
2. Kopirati tačan HTTPS ili SSH URL.
3. Dodati remote.
4. Proveriti remote.
5. Push-ovati `main` sa upstream vezom.
6. Uključiti branch protection i required CI checks.

Predlog komandi, bez izvršavanja:

```bash
git remote add origin <GITHUB_REPOSITORY_URL>
git remote -v
git push -u origin main
```

GitHub repository, API, commit i push ne smeju se kreirati/izvršiti bez posebne
eksplicitne potvrde korisnika.

## Pre-first-push checklist

- [ ] `git status` prikazuje samo očekivane fajlove.
- [ ] `.env.example` je tracked, realni `.env` nije.
- [ ] Nema tajni u source-u, dokumentima ili Git diff-u.
- [ ] `pnpm install --frozen-lockfile` i `pnpm build` prolaze sa Node 22.
- [ ] CI YAML je sintaksno validan.
- [ ] Git LFS odluka je potvrđena pre dodavanja binarnih fajlova.
- [ ] Repository visibility, owner/organization i license su potvrđeni.
