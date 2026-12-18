# Clerk + Convex: arhitektura, postavljanje i faze

Status: aplikacija je u upotrebi (Vercel + Convex produkcija). Implementirani su prijava sa
odobravanjem naloga, recepti sa fotografijama, favoriti, pretraga i filteri, administracija,
kuhinja (ostava, spisak za kupovinu, jelovnik), dnevnik recepta, AI nacrt iz diktata i sa
fotografije, jednostavan prikaz i uputstvo. Preostale faze su na kraju dokumenta. Odluka je zabeležena u
[ADR 0015](adr/0015-clerk-convex-migration.md). Prethodna Spring Boot verzija je u grani
`spring-boot` (tag `spring-boot-v1`).

## Kako radi

- `convex/` sadrži šemu i serverske funkcije (TypeScript). Convex ih hostuje; poseban backend
  server ne postoji.
- Clerk vodi naloge, prijavu, verifikaciju email-a i reset lozinke. Convex proverava Clerk
  token u svakoj funkciji (`ctx.auth.getUserIdentity()`).
- Aplikacioni nalog (`users` tabela) nastaje pri prvoj prijavi sa statusom `PENDING`. Recepte
  vidi tek nalog koji administrator odobri (`ACTIVE`). Nalog čija je **verifikovana** adresa
  jednaka `ADMIN_EMAIL` automatski postaje aktivan administrator (najviše dva aktivna).
- Frontend (`src/`) traži `VITE_CONVEX_URL` i `VITE_CLERK_PUBLISHABLE_KEY`; bez njih prikazuje
  poruku o nedostajućoj konfiguraciji.
- Clerk-ov srpski prevod (`sr-RS`) meša ćirilicu i latinicu; aplikacija ga preslovljava u
  latinicu (`src/lib/latin.ts`).
- Recept menja i briše samo autor; demo recepte niko osim administratora, koji može da ukloni
  bilo koji recept (`recipes.adminRemove`, isto kaskadno brisanje kao kod autora). Izmena šalje verziju koju je korisnik
  otvorio, pa izmena sa drugog uređaja u međuvremenu daje poruku i ponudu da se učita najnovija
  verzija umesto tihog prepisivanja. Ako posle čuvanja teksta ne uspe fotografija, ponovni pokušaj
  šalje verziju koju je forma upisala, pa i tada izmena iz druge kartice daje poruku o sukobu.
  Validacija (dužine, opsezi, količine sa najviše tri decimale, aktivna kategorija) je u
  `convex/lib/recipeInput.ts`, sa granicama Spring verzije osim broja porcija: najviše 99, kao
  preračunavanje i spisak (recept sačuvan ranije sa više porcija zadržava svoj broj dok se ne
  promeni). Recept ima ukupno najviše 20.000 znakova teksta (stariji duži recept ne sme da
  poraste ni u znakovima ni u bajtovima), a član dodaje najviše 30 recepata u 24 sata; skeniranja recepata staju posle 12 MiB
  pročitanog, pa ni najduži recepti ne obaraju listu, predloge ni „Iznenadi me”. Lista u
  redosledu indeksa tada vraća kursor (položaj i id-jevi već prikazanih recepata na tom
  položaju) i „Učitaj još” i „Još recepata” u jelovniku nastavljaju od njega; sortiranje po
  nazivu, omiljeni, predlozi i „Moji recepti” po vremenu pripreme kažu članu kada je pregledan
  samo deo. Omiljeni i „Moji recepti” čitaju samo recepte tog člana (omiljeni sortirani
  pre ograničenja, „Moji recepti” u kategoriji preko indeksa `by_owner_category`), a naziv u
  kategoriji samo tu kategoriju. Veze obrisanog recepta brišu se u grupama od 4.000 (beleške po 500) (ADR 0022).
  Opciono polje `origin` beleži od koga je recept („Baka Mila”, najviše 80 znakova, jedan red).
  To je tekst, a ne nalog. Ulazi u ograničenje od 20.000 znakova, a pretraga ga poredi kao
  naziv. Izmena koja ne pošalje polje (starija verzija aplikacije) ga ne briše (ADR 0023).
  Pravila za količine i porcije su na jednom mestu (`convex/lib/quantity.ts`): tri
  decimale u podacima, a preračunata količina nikad ne pada na nulu. Forma prihvata i decimalni
  zarez (`0,5`).
- Deljenje (`convex/shares.ts`, tabela `recipeShares`, ADR 0024): „Podeli” šalje link
  `#/deljeno/<id>/<token>` koji 30 dana otvara taj recept i bez naloga, samo za čitanje
  (`src/components/SharedRecipe.tsx`); članu otvara recept u aplikaciji. `shares.open` je jedina
  funkcija koja vraća porodične podatke bez naloga i nabraja polja koja vraća. Link prekidaju onaj
  ko ga je napravio, autor recepta i administrator. Istekle linkove briše noćni cron.
- Favoriti su privatni za svakog člana (`favorites` tabela) i brišu se zajedno sa receptom.
  Lista filtrira po kategoriji, težini, vremenu pripreme (od–do) i favoritima i sortira po
  vremenu dodavanja, vremenu pripreme (preko indeksa) ili nazivu (abecedno, u memoriji, do 2000
  recepata). Lista i predlozi iz ostave dolaze u stranicama po 24 (`offset` + `limit`, najviše
  100 po pozivu); „Učitaj još” dodaje stranicu kao zaseban živi upit (`src/lib/usePages.ts`).
- Administracija (`convex/adminUsers.ts`, `convex/catalogAdmin.ts`, svaka funkcija počinje sa
  `requireAdmin`): odobravanje i odbijanje naloga, onemogućavanje i ponovno aktiviranje,
  postavljanje za administratora (najviše 2 aktivna); svoj nalog, nalozi drugih administratora
  i sistemski nalog demo recepata se ne menjaju. Katalog: dodavanje, preimenovanje, redosled i
  isključivanje kategorija; dodavanje i preimenovanje sastojaka; brisanje samo onoga što nijedan
  recept ne koristi. Nazivi su jedinstveni bez obzira na velika slova i dijakritike.
- Fotografije (`convex/images.ts`, ADR 0021): browser svaku fotografiju ponovo kodira pre slanja
  (`src/lib/prepareImage.ts`: uklanja EXIF i GPS podatke, primenjuje orijentaciju, smanjuje na
  najviše 2560 px i 5 MB) i šalje je HTTP akciji `POST /images/upload?recipeId=…` na
  `*.convex.site` (`convex/http.ts`), sa istim Clerk tokenom koji koristi Convex klijent. Akcija
  proverava nalog, vlasništvo nad receptom i kvotu, zatim deklarisan tip, `Content-Length` i
  telo do 5 MB i da prvi bajtovi zaista pokazuju JPEG, PNG ili WebP; tek tada fajl upisuje u
  storage i vezuje ga za recept. Ako vezivanje ne uspe, briše upisan fajl. Upload URL-ova više
  nema: Convex upload URL važi sat vremena za neograničen broj fajlova bilo koje veličine. Kvota
  se vodi u tabeli `imageUploads` po otpremanju, i za odbijene fajlove
  (`IMAGE_UPLOADS_PER_USER_PER_HOUR`, podrazumevano 20, `IMAGE_UPLOADS_PER_USER_PER_DAY`, 60, i
  `IMAGE_UPLOADS_GLOBAL_PER_DAY`, 300; redovi se brišu posle dva dana, u serijama dok ih ima). Adresu akcije frontend
  izvodi iz `VITE_CONVEX_URL` (`.convex.cloud` → `.convex.site`, lokalni port +1);
  `VITE_CONVEX_SITE_URL` je zamenjuje. Zamenjena, uklonjena i fotografija obrisanog recepta se
  brišu odmah. Noćni cron (`convex/crons.ts`) briše fajlove starije od 24 h koje nijedan recept
  ne koristi (ostaci ranijih upload URL-ova ili prekinutog vezivanja): proverava 10 fajlova po
  pokretanju preko indeksa `by_image`, da i najveći recepti ostanu ispod limita čitanja, i
  ponovo se zakazuje dok ne prođe sve. Convex adrese fotografija nisu zaštićene prijavom:
  dugačke su i nepogodive, ali ih može otvoriti svako ko dobije tačan link.
- Demo fotografije su statičke datoteke u `public/demo-images/` (JPEG, oko 240 KB), van
  Git LFS-a da hosting ne bi zavisio od LFS podrške; seed ih dodeljuje demo receptima i dopunjuje
  ranije seed-ovane. Posle ažuriranja pokrenuti `pnpm convex:seed`.
- Ikonice aplikacije (`public/icons/`) su iz istog razloga van Git LFS-a: Vercel bi umesto slika
  objavio LFS pokazivače, pa aplikacija ne bi mogla da se instalira. Novi binarni fajl u `public/`
  mora da se izuzme u `.gitattributes`; to proverava `scripts/public-files.test.mjs`.
- Ostava (`convex/pantry.ts`, tabela `pantry`) je privatna i beleži samo da li član ima
  sastojak, bez količina. Predlozi rangiraju recepte (u memoriji, do 2000) po udelu različitih
  sastojaka koji su u ostavi, pa po najmanje nedostajućih, pa po nazivu; predlažu se samo
  recepti sa bar jednim sastojkom iz ostave. Kada admin obriše nekorišćen sastojak, on nestaje i
  iz ostava.
- Kuhinja (`#/spisak`, `#/jelovnik`, `#/ostava`) objedinjuje spisak za kupovinu, nedeljni
  jelovnik i ostavu; sve tri celine su privatne za svakog člana (ADR 0016). Spisak
  (`convex/shopping.ts`, tabela `shoppingItems`, najviše 300 stavki) čuva kopiju naziva sastojka,
  pa preživljava izmene kataloga; sastojke recepta dodaje za izabrani broj porcija, preskače
  ostavu i spaja isti sastojak sa istom jedinicom dok nije kupljen (`convex/lib/shopping.ts`).
  Jelovnik (`convex/mealPlan.ts`, tabela `mealPlan`) ima jedan red po receptu i danu
  (`YYYY-MM-DD`, najviše 6 recepata dnevno) i broj porcija za taj dan (`servings`, 1–99,
  opciono: red bez njega, npr. zakazan pre ove kolone, koristi porcije recepta). „Sve na spisak
  za kupovinu” preračunava sastojke za te porcije; brisanje recepta ga uklanja iz svih jelovnika.
- Dnevnik recepta (`convex/journal.ts`, tabele `cooked` i `recipeNotes`) je privatan: najviše
  jedan zapis „skuvano” po članu, receptu i lokalnom danu (`day`, ADR 0018) i jedna beleška po
  članu i receptu (do 2000 znakova; prazna beleška se briše). Brisanje recepta briše i dnevnike
  svih članova za njega. `day` je obavezno polje; stariji zapisi su ga dobili jednokratnom
  migracijom `journal:backfillCookedDays` (uklonjena kada je polje postalo obavezno).
- Uputstvo je u kodu: teme ekrana „Pomoć” (`#/pomoc`) su u `src/help/topics.ts` (nazivi dugmadi
  moraju odgovarati aplikaciji), a „Šta je novo” u `src/help/whatsNew.ts`. Za izdanje sa novinama
  koje članovi treba da znaju dodaje se nov `id` i stavke; svaki uređaj ga vidi jednom. Jednokratni
  saveti (`src/components/Tip.tsx`) pamte se po uređaju u `localStorage`.
- AI nacrt (`convex/aiDrafts.ts`, `convex/lib/aiDraft.ts`): član diktira ili kuca ceo recept,
  Convex akcija ga šalje OpenRouter-u i vraća nacrt koji popunjava formu na proveru; ništa se ne
  čuva bez klika na „Sačuvaj”. Tekst koji ne pominje nijedan sastojak iz kataloga ne stiže do
  modela i ne troši kvotu; model mora da vrati `isRecipe`, sme da koristi samo kategorije i
  sastojke iz kataloga koje diktat pominje (svaki sastojak se proverava posebno, uz promenu
  padeža, a nepomenuti se izbacuju uz upozorenje), a nacrt znatno duži od diktata se odbacuje.
  Rok od 90 sekundi po pokušaju važi i za čitanje celog odgovora. Kvote
  (`AI_PER_USER_PER_HOUR`, podrazumevano 5, i `AI_GLOBAL_PER_DAY`, 100) čuvaju se u tabeli
  `aiUsage`. Modeli se probaju redom: `google/gemini-3.5-flash-lite` (plaćen, oko
  $0,0005 po receptu iz OpenRouter kredita, ili preko sopstvenog Google AI Studio ključa povezanog
  u OpenRouter → Integrations, BYOK), pa besplatni `nvidia/nemotron-3.5-super-vl:free` i
  `dots-studio/dots-3-note-preview:free` kao rezerva (svi vraćaju JSON;
  `openrouter/free` se ne koristi jer može izabrati model za kod ili moderaciju). Besplatni
  provajderi često zakažu („Provider returned error”), pa su na listi modeli više provajdera.
  `OPENROUTER_MODEL` ili `OPENROUTER_MODELS` (lista odvojena zarezima) stavljaju druge modele na
  početak bez novog deploy-a. Besplatni modeli „razmišljaju” pre odgovora i to troši isti budžet
  tokena, pa zahtev traži kratko razmišljanje i veliki budžet; prazan, odsečen ili neispravan
  odgovor se jednom ponavlja sa sledećim modelom, uz jednu potrošenu kvotu. Kvota se vraća
  (`aiDrafts.release`) kad nijedan model nije odgovorio jer su provajderi pali (HTTP greška osim
  429, „Provider returned error”, prekinut zahtev); 429, istek vremena i svaki odgovor modela, pa i
  loš, troše kvotu. Ako je jedan pokušaj
  dao nacrt koji nije prošao provere, član dobija tu poruku, a ne grešku provajdera iz drugog
  pokušaja. Log (Convex → Logs, „AI draft attempt” / „AI photo attempt”) beleži model, status i
  kratku poruku OpenRouter-a (najviše 120 znakova), nikad tekst recepta. Ključ: `npx convex env set OPENROUTER_API_KEY …`; besplatni
  provajderi mogu da čuvaju poslat tekst. Diktiranje pojedinačnih polja (opis, koraci) koristi
  prepoznavanje govora iz browser-a (`src/lib/useSpeechRecognition.ts`).
- Recept sa fotografije (`aiDrafts.readPhoto`, ADR 0019): browser fotografiju ponovo kodira u JPEG
  do 3 MB (bez EXIF lokacije) i šalje je akciji, koja je prosleđuje modelu koji čita slike
  (isti modeli kao za diktat, svi čitaju slike;
  `OPENROUTER_VISION_MODELS` stavlja druge na početak). Model samo prepisuje tekst recepta, koji
  mora da pomene sastojak iz kataloga, i tekst se upisuje u polje „Tekst recepta”. Član ispravi
  pogrešno pročitane reči, pa „Napravi predlog” ide istim putem i istim proverama kao diktat.
  Fotografija se ne čuva; čitanje troši jednu AI kvotu, a predlog još jednu.
- Ekran je u hash delu adrese (`#/`, `#/omiljeni`, `#/ostava`, `#/spisak`, `#/jelovnik`, `#/novi-recept`, `#/admin`, `#/pretraga`, `#/kuvar`, `#/recept/<id>`,
  `#/recept/<id>/izmena`; `src/lib/route.ts`), pa refresh i linkovi otvaraju isti ekran bez
  podešavanja servera. Clerk-ova forma za prijavu koristi isti hash za svoje korake, zato se
  traženi ekran pamti pre prijave i otvara posle nje. Nepoznat hash i recept koji ne postoji
  (`NOT_FOUND` iz `recipes.get`) prikazuju stranicu „Ova stranica ne postoji.”
  (`src/components/NotFound.tsx`); Clerk-ov korak koji ostane u hash-u posle prijave otvara
  listu recepata, jer se pre prijave uvek zapamti ekran. Putanju bez hash-a koju server ne nađe
  (`/nesto`) Vercel služi kao `public/404.html` sa statusom 404: statičan HTML sa istom
  ceduljicom, bez JavaScript-a i prijave. Tekst i izgled se održavaju ručno u oba fajla.
- Pretraga ignoriše velika/mala slova, dijakritike (`čorba` = `corba`, `đ` = `dj`) i interpunkciju i traži po
  nazivu, kategoriji i sastojcima.
- Jednostavan prikaz (`src/components/simple/`) je podešavanje uređaja, kao veličina slova
  (`src/lib/simpleMode.ts`, `localStorage`): uključuje se u „Nalog” ili linkom sa
  `?prikaz=jednostavan` (`?prikaz=obican` ga isključuje), a parametar se odmah briše iz adrese.
  Ima samo recepte (omiljeni, pretraga, kategorije `#/kategorije` i `#/kategorija/<slug>`),
  kuvanje i dodavanje recepta korak po korak; ostali ekrani upućuju na običan prikaz. Koristi
  iste upite i mutacije kao običan prikaz, pa server za njega ne zna. Količina se upisuje u
  jednom redu („500 g”, „1/2 kašike”, „po ukusu”) i deli na količinu, jedinicu i napomenu
  (`src/lib/amount.ts`).
- Porodični kuvar (`#/kuvar`, `src/components/Cookbook.tsx`, `CookbookBooklet.tsx`,
  `src/lib/cookbook.ts`): član bira recepte (omiljeni, svoji preko `recipes.list` sa
  `mineOnly`, svi, kategorija, pretraga), a aplikacija slaže knjižicu sa naslovnom stranom,
  sadržajem po kategorijama i po jednim receptom na strani. Štampa i PDF idu preko browser-a
  (`window.print()` i `@media print` u `src/index.css`, A4), bez PDF biblioteke: paket ne raste,
  lokalni fontovi Nunito i Lora daju č, ć, š, ž, đ, a tekst u PDF-u se može pretraživati.
  Brojevi strana se zato ne ispisuju; recepti su numerisani redom u knjižici. `recipes.cookbook`
  (počinje sa `requireUser`) vraća najviše 60 recepata (`convex/lib/cookbook.ts`, ista granica i
  u izboru), odbija prazan izbor i duplikate, a obrisane recepte preskače. Pre štampe browser
  čeka da se fotografije učitaju (najviše 10 s); fotografija koja se ne učita, ili sve uz
  „Sa fotografijama” isključeno, izostaje bez praznog okvira. Izbor, naslov i posveta pamte se u
  `sessionStorage` kartice. Izbor koji je zajedno predugačak za jedan kuvar prikazuje grešku uz
  „Promeni izbor”. Jednostavan prikaz pravi knjižicu od omiljenih
  („Odštampaj omiljene kao knjižicu” na „Moji omiljeni”), bez biranja: najnovijih 60, čitano od
  kursora stranicu po stranicu kada stranica stane ranije, a kada su predugački zajedno,
  „Napravi od manje recepata” uzima upola manje.

## Postavljanje (jednom, lokalno)

Nalozi i ključevi su lični; ništa od ovoga ne ide u git (`.env.local` je ignorisan).

1. **Convex projekat.** U root folderu pokreni `pnpm convex:dev` (isto što i `npx convex dev`).
   Prvi put otvara browser za prijavu, pravi projekat i upisuje `CONVEX_DEPLOYMENT` i
   `VITE_CONVEX_URL` u `.env.local`. Ostavi ga da radi: prati promene u `convex/` i osvežava
   `convex/_generated/` (ako se tu nešto promeni, to treba commit-ovati).
2. **Clerk aplikacija.** Na clerk.com napravi aplikaciju sa prijavom preko email-a i lozinke.
   - U Clerk dashboard-u uključi Convex integraciju (Integrations → Convex). Ona prikazuje
     *Frontend API URL*.
   - Za porodičnu upotrebu uključi registraciju samo uz poziv (u podešavanjima ograničenja
     registracije; naziv opcije u dashboard-u može biti „Restricted” ili „Require invitations”).
   - *Publishable key* upiši u `.env.local` kao `VITE_CLERK_PUBLISHABLE_KEY=pk_test_...`.
   - Clerk-ov session token podrazumevano ne sadrži email ni ime, a Convex ih čita iz tokena.
     U **Sessions → Customize session token** dodaj (bez toga niko ne postaje administrator):

     ```json
     {
       "email": "{{user.primary_email_address}}",
       "email_verified": "{{user.email_verified}}",
       "name": "{{user.full_name}}"
     }
     ```
3. **Convex promenljive** (vrednosti stoje samo na Convex deployment-u):

   ```bash
   npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<tvoj-frontend-api>.clerk.accounts.dev
   ```

   ```bash
   npx convex env set ADMIN_EMAIL tvoja-adresa@example.com
   ```

4. **Početni podaci:** `pnpm convex:seed` (6 kategorija, 32 sastojka, 3 demo recepta; može se
   pokretati više puta).
5. **Pokretanje:** uz `pnpm convex:dev` u drugom terminalu pokreni `pnpm dev` i prijavi se
   adresom iz `ADMIN_EMAIL`.
6. **Članovi porodice:** pozovi ih iz Clerk dashboard-a; posle njihove prve prijave odobri nalog
   na ekranu **Admin → Korisnici** (stavka „Admin” u navigaciji prikazuje broj naloga koji
   čekaju). Iz komandne linije, npr. dok nijedan administrator ne može da se prijavi:

   ```bash
   npx convex run users:approveByEmail "{\"email\":\"clan@example.com\"}"
   ```

## Testovi

- `pnpm test` pokreće dva Vitest projekta: `web` (jsdom) i `convex` (`convex-test`, u memoriji,
  bez Convex naloga).
- `pnpm typecheck` proverava frontend i `convex/` (zaseban `convex/tsconfig.json`).
- `convex/_generated/` je commit-ovan (Convex preporuka), pa testovi i typecheck rade i bez
  povezanog projekta.

## Objavljivanje (Vercel + Convex prod, Clerk dev instanca)

Prva faza objavljivanja, dok porodica testira: aplikacija je na `*.vercel.app`, Convex koristi
produkcijsku deployment, a Clerk ostaje razvojna instanca (Clerk produkcija traži sopstveni
domen; na prijavi se vidi oznaka „Development mode”).

`vercel.json` određuje build: Vercel instalira zavisnosti sa pnpm 11, a `scripts/vercel-build.mjs`
pokreće `npx convex deploy`, koji objavljuje Convex funkcije i šemu, pa pokreće `pnpm build` sa
`VITE_CONVEX_URL` te Convex deployment-e. Na grani `main` (`VERCEL_ENV=production`) to je produkcija.
Ostale grane dobijaju preview (vidi „Preview okruženja” ispod); skripta u preview build-u odbija
produkcijski ključ, pa grana nikad ne menja porodične podatke. Ista datoteka postavlja bezbednosna zaglavlja, uključujući
obavezni Content-Security-Policy (Clerk dev instanca i njena zaštita od botova, Cloudflare
Turnstile, Convex HTTP/WebSocket i `*.convex.site` u `connect-src` za otpremanje fotografija, Google Fonts). Nova spoljna adresa (npr. Clerk na sopstvenom
domenu) mora se dodati u CSP, inače je browser blokira; prekršaji se vide u konzoli browsera.

Slike su ograničene na ono što aplikacija stvarno prikazuje: `img-src 'self' data: blob:
https://*.convex.cloud https://img.clerk.com`. `'self'` pokriva demo slike i ikonice, `data:` i `blob:`
pregled izabrane fotografije i ugrađene ikonice, `*.convex.cloud` fotografije iz Convex storage-a
(produkcija `posh-narwhal-212.eu-west-1.convex.cloud`, a svaki preview ima svoj deployment, pa je
potreban džoker), a `img.clerk.com` profilne slike koje Clerk vraća u `user.imageUrl` (`AccountMenu`,
`AccountScreen`) i slike u Clerk prozorima. Ranije je bio dozvoljen svaki `https:` izvor.

Adresa slike recepta (`recipes.imageUrl`) više se ne može postaviti preko API-ja: `recipes.create`
odbija svaku adresu, a `recipes.update` prihvata samo `null` ili nepromenjenu sačuvanu vrednost
(`convex/lib/recipeInput.ts`). Fotografije se dodaju samo uploadom (`convex/images.ts`). Član koji
bi API-jem upisao adresu sa svog servera mogao bi da prati ko otvara recept (IP adresa, uređaj, vreme).
Postojeće adrese ostaju u bazi do sledećeg čuvanja recepta, ali ih upiti više ne vraćaju:
`recipeImageUrl` (`convex/lib/recipeImage.ts`) vraća samo uploadovanu fotografiju ili demo sliku iz
`public/demo-images`, a za sve ostalo `null`, pa recept prikazuje zamenu za sliku. I `externalImageUrl`
u `recipes.get` vraća samo demo sliku, pa forma pri sledećem čuvanju šalje `null` i skrivena adresa se
briše. Kopije recepata sačuvane na uređaju pre ove izmene mogu imati staru adresu, pa ih
`withOwnImages` (`src/lib/offlineRecipes.ts`) pri čitanju propušta samo ako je adresa demo slika ili
fajl iz storage-a ovog deployment-a (`VITE_CONVEX_URL/api/storage/`). CSP-ov džoker `*.convex.cloud`
bi inače propustio sliku iz tuđeg Convex deployment-a.

Svaki build upisuje oznaku verzije (commit `VERCEL_GIT_COMMIT_SHA`, inače vreme build-a) u kod i u
`version.json`, koji `vercel.json` servira bez keširanja. Otvorene kartice proveravaju taj fajl
svakog minuta i pri povratku na karticu (`src/lib/useNewVersion.ts`) i nude „Osveži” kada je objavljena
nova verzija. Ekrani stare verzije se posle deploy-a više ne mogu učitati; `vite:preloadError` tada
jednom osveži stranicu (`src/lib/reloadOnStaleChunk.ts`). Convex funkcije se objavljuju pre
frontenda, pa stari frontend nakratko radi sa novim funkcijama: izmene funkcija treba da ostanu
kompatibilne sa prethodnom verzijom frontenda.

### Rad bez interneta

Odluka je u ADR 0020. Produkcijski build sadrži service worker (`src/serviceWorker/sw.ts`), koji
plugin `serviceWorker` u `vite.config.ts` gradi u `dist/sw.js` sa oznakom verzije i spiskom fajlova
za keš. `src/lib/registerServiceWorker.ts` ga registruje samo u produkciji, pa dev server radi kao
ranije. Pravila (`src/serviceWorker/rules.ts`): stranica ide prvo na mrežu (najviše 4 s), pa iz
keša; fajlovi iz `/assets`, ikonice, demo slike i latinični fontovi dolaze iz keša verzije
(`bakini-shell-<verzija>`); fotografije recepata sa Convex storage-a čuvaju se dok se gledaju (najviše
60, `bakini-photos`). `version.json`, `sw.js`, Clerk i Convex API nikad ne prolaze kroz keš.

Nova verzija service workera se odmah aktivira i briše keš prethodne verzije, pa „Osveži” učitava
novu verziju; `vercel.json` servira `sw.js` sa `Cache-Control: no-cache`. CSP ostaje isti:
`worker-src 'self'` dozvoljava `sw.js`, a fotografije koje service worker preuzima pokriva
`connect-src https://*.convex.cloud`.

Podaci recepata su u IndexedDB `bakini-offline` (`src/lib/offlineStore.ts`): `RecipeDetail` upisuje
svaki recept koji vrati `recipes.get` (poslednjih 30, najduže 30 dana) i prikazuje sačuvan kada
server ne odgovara. Bez interneta Clerk ne može da se učita, pa `App` tada (`navigator.onLine` je
`false` ili `ClerkFailed`) otvara `OfflineApp` sa sačuvanim receptima. Keš pripada nalogu koji ga je
napravio: drugi nalog na istom uređaju ga briše pri prijavi, a „Odjavi se”, ekran za prijavu (kada
ima mreže) i nalog koji nije aktivan brišu bazu i keš fotografija.

Provera lokalno: `pnpm build`, pa `pnpm preview`; service worker se vidi u DevTools → Application,
a rad bez mreže u Network → Offline.

Jednom, ručno:

1. Convex dashboard → projekat → Production → Settings → Generate Production Deploy Key.
2. Vrednosti na Convex produkciji (iste kao na dev deployment-u, ključ nikad u repozitorijum):

   ```bash
   npx convex env set --prod CLERK_JWT_ISSUER_DOMAIN https://<frontend-api>.clerk.accounts.dev
   npx convex env set --prod ADMIN_EMAIL <administrator e-mail>
   npx convex env set --prod OPENROUTER_API_KEY <ključ>
   ```

3. Vercel → Add New Project → GitHub repozitorijum; Environment Variables (Production):
   `CONVEX_DEPLOY_KEY` (iz koraka 1) i `VITE_CLERK_PUBLISHABLE_KEY` (`pk_test_…`, isti kao lokalno).
   Ostalo (install, build, izlazni folder) čita se iz `vercel.json`.
4. Posle prvog deploy-a, katalog kategorija i sastojaka (i demo recepti):
   `npx convex run --prod seed:run`.
5. Prvi se prijavljuje administrator (`ADMIN_EMAIL`), pa odobrava ostale članove.

## Rezervne kopije

Noćni izvoz produkcijske baze zajedno sa fotografijama (`npx convex export
--include-file-storage`, 02:30 UTC, 14 dnevnih kopija) radi u zasebnom **privatnom**
repozitorijumu `bakini-recepti-backup`, ne u ovom. ZIP sadrži imena i e-mail adrese članova, a
artefakte workflow-a javnog repozitorijuma može da preuzme svaki GitHub korisnik. Tamo su i
podešavanje ključa (Convex deploy key samo sa `backups` dozvolama, secret `CONVEX_BACKUP_KEY`) i
ručno pokretanje.

Vraćanje iz kopije (briše trenutne podatke na produkciji i zamenjuje ih kopijom; prethodno
napraviti svežu kopiju):

```bash
npx convex import --prod --replace-all bakinirecepti-<datum>.zip
```

Za proveru kopije bez rizika ista komanda bez `--prod` vraća podatke u lični dev deployment.

## Preview okruženja

Svaki PR dobija Vercel preview link sa sopstvenom, praznom Convex bazom (Convex preview
deployment, beta), u koju se pri nastanku upišu demo recepti (`seed:run`). Prijava ide preko iste
Clerk dev instance kao produkcija. Na besplatnom Convex planu preview baza se briše posle 5 dana;
novi push na granu je ponovo napravi.

Jednokratno podešavanje:

1. Convex dashboard → projekat → Settings → **Generate Preview Deploy Key**.
2. Vercel → projekat → Settings → Environment Variables: `CONVEX_DEPLOY_KEY` = taj ključ, samo za
   okruženje **Preview**. Produkcijski ključ ostaje samo u okruženju **Production**.
3. Convex dashboard → projekat → Project Settings → **Default Environment Variables**, okruženje
   **Preview**: `CLERK_JWT_ISSUER_DOMAIN` (ista vrednost kao u produkciji, npr.
   `https://<ime>.clerk.accounts.dev`) i `ADMIN_EMAIL` (da prvi nalog na preview-u postane
   administrator). `OPENROUTER_API_KEY` je opcion; bez njega AI nacrt i čitanje fotografije ne rade.
4. Ponovo pokrenuti deploy PR-a u Vercel-u (Redeploy).

Bez ključa iz koraka 2 preview build pada sa porukom da `CONVEX_DEPLOY_KEY` nije podešen;
produkcija time nije pogođena. Bez promenljivih iz koraka 3 pada sa porukom
„Environment variable CLERK_JWT_ISSUER_DOMAIN is used in auth config file but its value was not set”.
Podrazumevane promenljive dobija samo nova preview baza: bazu nastalu u neuspelom pokušaju treba
obrisati (dashboard → izabrati preview deployment → Settings → Delete deployment) ili joj iste
promenljive upisati ručno; demo recepti se upisuju samo kad baza nastaje.

## Preostale faze (predlog, nije implementirano)

| Faza | Procena |
|---|---|
| Sopstveni domen: Clerk produkcijska instanca, DNS, povezivanje postojećih naloga po potvrđenom e-mailu, Clerk domen u CSP-u | pola dana |

Uklanjanje Spring Boot backend-a sa `main` grane i prelazak `AGENTS.md`, CI-ja i dokumentacije
na Clerk + Convex je završeno.
