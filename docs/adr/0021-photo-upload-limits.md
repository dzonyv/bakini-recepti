# ADR 0021 — Ograničenje otpremanja fotografija

- Status: Prihvaćeno
- Datum: 2026-12-07

## Kontekst

Fotografija recepta ide u dva koraka: `images.generateUploadUrl` daje Convex upload URL, browser
na njega šalje fajl, a `images.setRecipeImage` ga vezuje za recept uz proveru tipa i veličine
(JPEG, PNG ili WebP do 5 MB). Bezbednosni pregled od 7. 12. 2026. pokazao je da:

- upload URL može da zatraži svaki aktivan nalog, koliko god puta želi;
- Convex upload URL ne ograničava veličinu fajla (POST ima samo rok od 2 minuta) i prihvata bilo
  koji deklarisani `Content-Type`;
- odbijen fajl ostaje u storage-u, jer mutacija koja baci grešku poništava i brisanje;
- dnevno čišćenje briše najviše 200 fajlova i pre toga učitava sve recepte, pa sa mnogo ili
  velikim receptima može da probije limit čitanja i pada svake noći.

Odobren član sa ukradenim nalogom ili skriptom tako može da napuni storage i digne troškove.

## Odluka

- Svaki izdat upload URL upisuje se u tabelu `imageUploads` (`userId`, `at`; indeksi
  `by_user_at` i `by_at`), po uzoru na `aiUsage`. Podrazumevano član dobija najviše 20 URL-ova
  na sat i 60 na dan, a cela porodica 300 na dan. Convex promenljive
  `IMAGE_UPLOADS_PER_USER_PER_HOUR`, `IMAGE_UPLOADS_PER_USER_PER_DAY` i
  `IMAGE_UPLOADS_GLOBAL_PER_DAY` menjaju granice bez novog deploy-a. Prekoračenje je greška
  `UPLOAD_LIMIT` sa porukom na srpskom, koju forme prikazuju. Redovi stariji od dva dana brišu se
  noću (`images.forgetOldUploads`).
- `setRecipeImage` odbijen fajl briše odmah i vraća razlog (`{ code, message }`) umesto da baci
  grešku, jer bi greška poništila i brisanje. `uploadRecipeImage` u browser-u od tog razloga
  pravi `ConvexError`, pa forme poruku prikazuju kao i ranije. Fajl koji je već prikačen za neki
  recept se ne briše.
- `cleanupOrphans` čita fajlove starije od 24 h stranicu po stranicu (`by_creation_time`, 100 po
  pokretanju) i za svaki proverava indeks `recipes.by_image`; ne učitava sve recepte. Dok ima
  fajlova, zakazuje sledeće pokretanje sa kursorom, najviše 200 pokretanja (20 000 fajlova) za
  jednu noć; ostatak čeka sledeću noć.

## Razmotreno i odloženo: otpremanje preko HTTP akcije (predlog, nije implementirano)

HTTP akcija (`convex/http.ts`) mogla bi da primi fajl, proveri `Content-Length`, tip (i prve
bajtove fajla) i veličinu pre `ctx.storage.store`, pa odmah i da ga veže za recept. Tada u
storage-u ne bi ostajali ni preveliki ni neprikačeni fajlovi. Odloženo je jer:

- traži novi ulaz na `*.convex.site`, CORS sa preflight zahtevom i Clerk token u zaglavlju
  `Authorization` iz browser-a, kao i `connect-src https://*.convex.site` u CSP-u (`vercel.json`);
- telo zahteva HTTP akcije ograničeno je na 20 MB i cela fotografija prolazi kroz akciju, što
  troši vreme i propusni opseg akcija;
- kvota i trenutno brisanje već uklanjaju najveći deo rizika za porodičnu aplikaciju.

## Posledice

- Preostali rizik: u okviru kvote član i dalje može da pošalje fajl proizvoljne veličine, koji ne
  veže za recept. Takav fajl ostaje do prvog noćnog čišćenja posle 24 h (do oko 48 h). Najgori
  slučaj je 300 takvih fajlova dnevno; veličinu svakog ograničava samo rok od 2 minuta za upload.
  Ako se to pokaže kao problem, sledeći korak je HTTP akcija iz predloga iznad.
- Tip fajla i dalje deklariše browser, pa je provera tipa samo provera razumnosti; veličina se
  uvek proverava.
- Stara verzija frontenda, otvorena tokom deploy-a, ne čita vraćen razlog: odbijenu fotografiju
  ne prijavljuje, ali je server ipak briše i recept ostaje bez nje.
