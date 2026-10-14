# 01 — Analiza lokalnog projekta

> **Istorijski dokument iz Spring Boot faze.** Važeći stek je Clerk + Convex
> ([ADR 0015](adr/0015-clerk-convex-migration.md), [`14-convex-migration.md`](14-convex-migration.md)).
> Spring Boot verzija je sačuvana u grani `spring-boot` i tagu `spring-boot-v1`.

## Obim i metod

Analiza je sprovedena read-only pregledom projekta u `D:\ReceptiApp` pre bilo
kakvih izmena. Nisu pokretani `git init`, commit, push, GitHub API, development
server ni production build. Build nije pokrenut u početnom pregledu zato što bi
kreirao `dist/`; izvor i konfiguracija su analizirani direktno.

## Working directory i struktura

```text
D:\ReceptiApp
├── .figma/
│   └── make/
│       ├── analyze-routes
│       ├── deploy
│       ├── deploy-preview
│       ├── dev
│       ├── dev.json
│       ├── format
│       ├── install
│       ├── langserver
│       └── site.json
├── src/
│   ├── App.tsx
│   ├── index.css
│   ├── main.tsx
│   └── vite-env.d.ts
├── .gitattributes
├── .gitignore
├── .mise.toml
├── AGENTS.md
├── CLAUDE.md
├── index.html
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
└── vite.config.ts
```

Frontend se nalazi direktno u root folderu. Ne postoji poseban `frontend/`
folder.

## Frontend tehnologije

| Oblast | Nalaz |
| --- | --- |
| UI framework | React 19 (`react`, `react-dom`) |
| Jezik | TypeScript, strict mode |
| Build/dev server | Vite 8 |
| Styling | Tailwind CSS 4, global CSS i dominantno inline stilovi |
| React plugin | `@vitejs/plugin-react` |
| Formatiranje | `oxfmt` |
| Package manager | pnpm, potvrđen preko `pnpm-lock.yaml` |
| Lockfile | pnpm lockfile v9 |
| Figma integracija | Custom Vite plugin-i i `.figma/make/site.json` |
| Router | Nije instaliran; ekrani se menjaju React state-om |
| API client | Nije instaliran; nema `fetch`/Axios poziva |
| Test framework | Nije instaliran i nema test fajlova |

`.mise.toml` propisuje Node.js 22 i pnpm 10.34.3. U trenutku analize host je
imao Node.js 24.16.0 i pnpm 11.19.0, pa postoji reproducibility rizik ako se ne
koristi `mise` ili eksplicitno aktivira projektna pnpm verzija.

## Dependency instalacija i komande

Preporučeni setup:

```bash
mise install
pnpm install --frozen-lockfile
```

Ako `mise` nije dostupan, potrebno je ručno koristiti Node 22 i pnpm 10.34.3.

Development server:

```bash
pnpm dev
```

Vite sluša na `0.0.0.0`, a port je `PORT` ili podrazumevano `8443`.

Production build i preview:

```bash
pnpm build
pnpm preview
```

Formatiranje:

```bash
pnpm format
```

Ne postoje `lint`, `typecheck` ili `test` scripts. TypeScript proveru trenutno
implicitno obavlja Vite build samo u obimu koji Vite podržava; zaseban
`tsc --noEmit` CI korak treba razmotriti kada se uvede stabilan frontend test
setup.

## Postojeći frontend ekrani

`src/App.tsx` definiše sledeće vrednosti tipa `Screen`:

| Interni ekran | Funkcija |
| --- | --- |
| `home` | Dashboard, statistika, favorites i recent recipes |
| `recipes` | Grid/list prikaz i filter po kategoriji |
| `add` | Ručni ili simulirani voice unos recepta |
| `search` | Client-side pretraga i filter po vremenu/težini |
| `profile` | Hardkodovan profil, favorites, font opcija i logout dugme |
| `detail` | Detalji, sastojci, koraci i favorite toggle |
| `pantry` | Izbor dostupnih sastojaka i lokalni predlozi recepata |

Ovo nisu URL rute. Refresh uvek vraća `home`; deep link i browser back/forward
navigacija ne postoje.

## API pozivi i spoljne zavisnosti

Ne postoji nijedan backend API poziv. Nisu pronađeni `fetch`, Axios,
`XMLHttpRequest`, `FormData` ni API service fajlovi.

Browser ipak učitava spoljne resurse:

- slike recepata sa `images.unsplash.com`;
- Nunito i Lora fontove sa Google Fonts;
- Google Analytics script samo ako se kasnije unese analytics ID u Figma site
  konfiguraciju; trenutno ID nije prisutan.

Zavisnost od remote slika znači da UI može prikazati prazne slike bez mreže ili
ako provider promeni dostupnost/pravila.

## Mock i hardkodovani podaci

- `INITIAL_RECIPES` sadrži šest recepata.
- `CATEGORIES` je fiksna lista kategorija.
- `ALL_PANTRY_INGREDIENTS` je ručno uneta lista sastojaka.
- Korisnik je hardkodovan kao „Marija Petrović“ sa primer email adresom.
- Voice unos je simuliran trosekundnim `setTimeout`-om koji
  popunjava recept „Pita sa spanaćem“; nema speech recognition-a.
- Nova slika recepta je uvek ista Unsplash URL vrednost.
- Dodavanje i favorite toggle menjaju samo React state i nestaju posle refresh-a.
- Pantry izbor, prikaz predloga i podešavanje fonta nisu perzistentni.
- Izabrana veličina fonta se čuva u state-u, ali se stvarna veličina UI-ja ne
  menja.
- Logout dugme nema handler.

## Trenutni frontend model

```ts
interface Recipe {
  id: number;
  title: string;
  category: string;
  time: string;
  servings: number;
  image: string;
  ingredients: string[];
  steps: string[];
  favorite: boolean;
  difficulty: "Lako" | "Srednje" | "Teško";
}
```

Backend model ne treba slepo kopirati ovaj oblik:

- `time` treba čuvati kao pozitivan broj minuta, ne lokalizovan string;
- `category` treba imati stabilan ID/slug;
- ingredient zahteva identitet, količinu, jedinicu, redosled i opcionu napomenu;
- steps zahtevaju stabilan redosled;
- `favorite` pripada relaciji user–recipe, ne samom recipe entitetu;
- `image` treba predstavljati URL ili image metadata, ne proizvoljan obavezan
  string;
- difficulty API vrednosti treba da budu jezički neutralne, uz frontend mapu.

## Environment promenljive i tajne

Pronađene reference:

| Promenljiva | Mesto | Namena |
| --- | --- | --- |
| `PORT` | `vite.config.ts` | Dev/preview port, default 8443 |
| `FIGMA_PUBLIC_URL` | `vite.config.ts` | Vite base URL za Figma deployment |

Nije pronađen nijedan `.env` fajl, password, token, API key, Bearer header,
PostgreSQL connection string ili druga očigledna tajna.

Početni `.gitignore` je ignorisao `.env*`, uključujući bezbedni
`.env.example`. Repository priprema dodaje izuzetak `!.env.example`, dok realni
`.env` fajlovi ostaju ignorisani.

## Git stanje

`.git` folder ne postoji. Zbog toga nema trenutne grane, statusa, istorije,
remote-a ni tracked fajlova. `.gitattributes` već sadrži široka Git LFS pravila
za slike, dokumente, arhive, Java artefakte i druge binarne formate. Pre prvog
commita treba potvrditi da je Git LFS namerno potreban i dostupan saradnicima.

## Potencijalni problemi

1. Sva aplikativna logika i UI nalaze se u jednom `App.tsx` fajlu od približno
   70 KB, što otežava testiranje i kasniju integraciju.
2. Nema persistence-a, API abstraction layer-a ni error/loading stanja.
3. Nema URL routing-a i deep linking-a.
4. `Date.now()` kao recipe ID nije zamena za database-generated ID.
5. `parseInt(time)` zavisi od prezentacionog stringa kao što je `"45 min"`.
6. Ingredient poređenje koristi substring matching, pa može dati lažne rezultate.
7. Nema validacije dužine, praznih koraka, količina, URL-a ni duplicate podataka.
8. Profile/auth UI sugeriše multi-user sistem, ali login/register ne postoje.
9. Favorite je trenutno globalno polje recepta, iako treba da bude per-user.
10. Nema pagination-a ili server-side search-a za veći skup podataka.
11. Host verzije Node/pnpm odstupaju od projektnih.
12. Figma Make konfiguracija čini premeštanje frontenda rizičnim.
13. Nema automatizovanih frontend testova ni accessibility provere.

## Otvorena pitanja

- Da li je aplikacija single-user ili multi-user?
- Da li su recipes privatni po korisniku, javni ili oba?
- Da li authentication mora biti deo prvog MVP release-a?
- Da li recipe title mora biti jedinstven po korisniku?
- Da li recipe može imati jednu category ili više tags?
- Koje units su dozvoljene i da li se podržavaju decimalne/fraction količine?
- Da li su edit i delete recepata obavezni iako trenutno nemaju UI?
- Da li voice unos treba postati stvarna funkcionalnost?
- Da li slike dolaze preko upload-a ili samo spoljnog URL-a?
- Da li pantry treba čuvati trajno po korisniku?
- Da li recommendation algoritam ostaje client-side ili prelazi na backend?
- Koji deployment provider i domen su planirani?
- Da li GitHub repository treba da bude public ili private?
