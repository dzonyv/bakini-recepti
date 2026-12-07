# ADR 0021 — Otpremanje fotografija preko HTTP akcije

- Status: Prihvaćeno
- Datum: 2026-12-07

## Kontekst

Fotografija recepta išla je u dva koraka: `images.generateUploadUrl` je davao Convex upload URL,
browser je na njega slao fajl, a `images.setRecipeImage` ga je vezivao za recept uz proveru tipa i
veličine (JPEG, PNG ili WebP do 5 MB). Bezbednosni pregled od 7. 12. 2026. i provera izvornog koda
Convex backenda pokazali su da:

- upload URL je potpisan token bez stanja koji važi sat vremena; server ne pamti da je iskorišćen,
  pa jedan URL prima neograničen broj fajlova (`check_store_file_authorization`,
  `STORE_FILE_AUTHORIZATION_VALIDITY`);
- upload ne ograničava veličinu fajla (svaki POST ima samo rok od 2 minuta) i prihvata bilo koji
  deklarisani `Content-Type`;
- odbijen fajl ostaje u storage-u, jer mutacija koja baci grešku poništava i brisanje;
- dnevno čišćenje briše najviše 200 fajlova i pre toga učitava sve recepte, pa sa velikim
  receptima probija limit čitanja od 16 MiB i pada svake noći.

Kvota na broj izdatih URL-ova zato ne bi ograničila ni broj fajlova ni količinu podataka. Odobren
član sa ukradenim nalogom ili skriptom može da napuni storage i digne troškove.

## Odluka

- Jedini ulaz u storage je HTTP akcija `POST /images/upload?recipeId=…` (`convex/http.ts`,
  `images.uploadRecipeImage`). Browser šalje isti Clerk token koji koristi Convex klijent, u
  zaglavlju `Authorization`. `generateUploadUrl` i javni `setRecipeImage` su uklonjeni.
- Akcija redom proverava: prijavu; deklarisani tip (JPEG, PNG, WebP) i `Content-Length` do 5 MB;
  nalog, vlasništvo nad receptom i kvotu (`images.reserveUpload`); telo, koje čita najviše do 5 MB
  i prekida čim pređe; da prvi bajtovi fajla odgovaraju deklarisanom tipu. Tek tada fajl upisuje
  i vezuje za recept (`images.attachUpload`); ako vezivanje ne uspe, upisan fajl briše. Odbijen
  fajl nikad ne stigne u storage. Greške vraća kao JSON `{ code, message }` sa porukom na srpskom
  (401, 403, 404, 413, 415, 429), a browser od njih pravi `ConvexError` za postojeći prikaz u formi.
- Kvota se troši pri svakom otpremanju koje prođe proveru naloga, recepta i zaglavlja, i kad fajl
  posle bude odbijen, pa se ni ponavljanje lošeg fajla ne može vrteti bez kraja. Redovi su u tabeli
  `imageUploads` (`userId`, `at`; indeksi `by_user_at` i `by_at`), po uzoru na `aiUsage`.
  Podrazumevano član ima 20 otpremanja na sat i 60 na dan, a cela porodica 300 na dan. Convex
  promenljive `IMAGE_UPLOADS_PER_USER_PER_HOUR`, `IMAGE_UPLOADS_PER_USER_PER_DAY` i
  `IMAGE_UPLOADS_GLOBAL_PER_DAY` menjaju granice bez novog deploy-a. Redovi stariji od dva dana
  brišu se noću (`images.forgetOldUploads`), po 1.000 u pokretanju, uz novo pokretanje dok ih ima,
  pa se ne gomilaju ni kad se porodična kvota podigne.
- CORS dozvoljava svaki origin: token ide u zaglavlju, nikad u kolačiću, pa drugi sajt bez tokena
  ne može ništa da pošalje u ime člana. CSP aplikacije dobija `connect-src https://*.convex.site`.
  Frontend adresu akcije izvodi iz `VITE_CONVEX_URL` (`.convex.cloud` → `.convex.site`, za lokalni
  backend sledeći port), a `VITE_CONVEX_SITE_URL` je zamenjuje.
- `cleanupOrphans` čita fajlove starije od 24 h stranicu po stranicu (`by_creation_time`, 10 po
  pokretanju) i za svaki proverava indeks `recipes.by_image`; ne učitava sve recepte. Deset recepata
  je najviše 10 MB čitanja (Convex dokument je najviše 1 MB). Dok ima fajlova, zakazuje sledeće
  pokretanje sa kursorom i vremenskom granicom prvog pokretanja, bez gornje granice broja
  pokretanja, pa stigne i do fajlova iza velikog broja prikačenih fotografija. Čisti ostatke ranijih
  upload URL-ova i retke fajlove čije vezivanje je prekinuto.

## Razmotrene opcije

- Kvota na broj izdatih upload URL-ova (prva verzija ovog PR-a): odbačena, jer jedan URL prima
  neograničen broj fajlova za sat vremena.
- Provera i brisanje posle upload-a (`setRecipeImage` briše odbijen fajl): fajl ipak stigne u
  storage, a fajl koji niko ne veže ostaje do čišćenja.

## Posledice

- Svaka fotografija ima najviše 5 MB pre nego što se upiše, a član u najgorem slučaju pošalje 60
  fajlova dnevno. Storage raste samo sa receptima, jer svaka nova fotografija briše prethodnu.
- Fotografija prolazi kroz HTTP akciju i troši vreme i propusni opseg akcija. Convex ne ograničava
  telo zahteva HTTP akcije (granica od 20 MiB važi samo za `multipart/form-data`), a akcija ima
  64 MiB memorije. Granicu od 5 MB zato sprovodi sama ruta: odbija zahtev po `Content-Length` i
  prestaje da čita telo čim pređe 5 MB, pa veliki zahtev ne iscrpljuje memoriju.
- Tip se proverava po prvim bajtovima, ne dekodiranjem cele slike; fajl koji počinje kao JPEG a
  dalje nije slika može da prođe, ali ostaje u granicama veličine i kvote.
- Stara verzija frontenda, otvorena tokom deploy-a, više ne može da pošalje fotografiju
  (`generateUploadUrl` ne postoji): forma kaže da recept jeste sačuvan, a fotografija nije, dok
  član ne učita novu verziju.
