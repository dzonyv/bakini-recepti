# ADR 0024 — Deljenje recepta bez naloga

- Status: Prihvaćeno
- Datum: 2026-12-18

## Kontekst

„Podeli” je slao adresu recepta (`#/recept/<id>`), koja radi samo članu sa nalogom. Ko nema nalog
dobio bi ekran za prijavu, pa su članovi recept prekucavali ili slali sliku ekrana. Do sada je
svaka funkcija koja vraća porodične podatke tražila odobren nalog (`requireUser`).

## Odluka

- Jedan dodir na „Podeli” šalje jedan link za sve: `#/deljeno/<id recepta>/<token>`. Pošiljalac ne
  bira da li primalac ima nalog. Token je 128 nasumičnih bitova; ID u linku sam po sebi ne daje
  pristup ničemu i služi da član otvori recept u aplikaciji i kada token više ne važi.
- Dok se proverava postoji li aktivan link, dugme „Podeli” čeka. Pregledač pravi token samo ako
  linka nema. Novi link `shares.create` čuva odmah na dodir, dok se meni otvara: telefoni
  dozvoljavaju meni samo tada, a posle deljenja aplikacija često ode u pozadinu, gde čuvanje može da
  izostane. Ko zatvori meni bez deljenja, ostavlja sačuvan link koji niko nema i koji ne može da se
  pogodi. Postojeći link se produžava tek posle deljenja ili kopiranja, i samo ako još važi, pa
  zakasnelo produženje ne vraća prekinut link. Linku kome je ostalo manje od
  sedam dana (ili je istekao dok je recept bio otvoren) „Podeli” ne čeka produženje, nego odmah pravi
  nov; stari važi do svog roka. Primalac tako uvek dobije link koji radi bar nedelju dana, i kada
  pošiljalac zatvori aplikaciju pre produženja.
- Svaki aktivan član može da podeli svaki recept, jer ga ionako može pročitati i odštampati. Link
  važi 30 dana. Ponovno deljenje šalje isti link i produžava ga, osim u poslednjoj nedelji. Prekidaju ga onaj ko ga je
  napravio, autor recepta i administrator. Link prestaje i kada se recept obriše ili kada nalog
  koji ga je napravio više nije aktivan.
- `shares.open` je jedina funkcija koja vraća porodične podatke bez naloga. Nabraja svako polje koje
  vraća: naziv, poreklo, kategorija, opis, vreme, porcije, težina, fotografija, sastojci i koraci.
  Imena članova, beleške, dnevnik i ID-jevi ne izlaze. Novo polje recepta ostaje privatno dok se
  ovde izričito ne doda, a test proverava tačan spisak polja.
- Nepoznat, istekao i prekinut link i obrisan recept daju isti odgovor (`null`).
- Token je u delu adrese iza `#`, koji browser ne šalje serveru, pa ne ostaje u logovima hostinga.
- Deljena stranica se prikazuje bez Clerk-a. Samo uređaj na kom je član bio prijavljen
  (`bakini-recepti:member` u `localStorage`) prvo proverava sesiju i otvara recept u aplikaciji; ako
  je sesija istekla, prikazuje deljeni recept i briše recepte sačuvane za rad bez interneta, kao i
  ekran za prijavu (ADR 0020).
- Ako dva člana podele recept u istom trenutku, postoje dva linka. Svako vidi i prekida svoj, a
  autor i administrator prekidaju oba.

## Posledice

- Svako ko dobije link, i prosleđen, može da pročita recept dok link važi. Prekid sprečava samo
  nova otvaranja: ko je recept sačuvao ili odštampao, i dalje ga ima.
- Convex adresa fotografije nije zaštićena (kao i do sada), pa ko je sačuva može da je otvori i
  posle prekida.
- Poreklo („Tetka Vesna, Valjevo”) je deo recepta i vidi ga i primalac.
- Izmene recepta se odmah vide i na deljenom linku.
- Pregled linka u Viberu i WhatsApp-u prikazuje samo naziv aplikacije. Naziv i fotografija jela
  tražili bi stranicu koju pravi server i nisu deo ove odluke.
- Stari linkovi (`#/recept/<id>`) rade kao i do sada, samo za članove. Bez interneta se šalje takav
  link, jer novi ne može da se sačuva.
