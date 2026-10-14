# ADR 0009 — Recipe image storage

## Status

Proposed; image upload nije deo prve backend iteracije.

Istorijska napomena (29. 9. 2026): predlog je realizovan i preciziran u ADR 0013; izvorna analiza ispod ostaje sačuvana.

## Kontekst

Frontend trenutno koristi remote Unsplash URL-ove i forma za dodavanje nema file
input. Budući upload mora raditi u container/cloud deployment-u, kontrolisati
veličinu/MIME/ownership i sprečiti da aplikacioni filesystem postane trajno
skladište.

## Predložena odluka

MVP recipe model dozvoljava opcioni validiran HTTPS `imageUrl`. Kada upload bude
potvrđen, binarni sadržaj ide u S3-compatible object storage, a PostgreSQL čuva
metadata (`storage_key`, content type, size, dimensions, timestamps). Storage
key je server-generated i ne koristi originalni filename.

Backend validira ownership, allowlist content type, maksimalnu veličinu i po
potrebi stvarni sadržaj/dimenzije. Public/signed URL strategija zavisi od recipe
visibility odluke.

## Razmotrene alternative

- **PostgreSQL BYTEA:** transactionalno blizu metadata, ali povećava bazu,
  backup i serving opterećenje bez potrebe.
- **Lokalni filesystem:** jednostavan development, ali nije durable u
  ephemeral/container deployment-u i teško se skalira.
- **Samo external URL zauvek:** najmanji backend scope, ali availability,
  privacy i prava nad sadržajem ostaju van kontrole aplikacije.
- **Image CDN/provider upload servis:** može rešiti transformations/CDN, ali
  uvodi konkretnu vendor zavisnost koja nije odabrana.

## Posledice

- Prvi MVP može biti isporučen bez upload infrastrukture.
- Kasniji upload zahteva provider credentials, lifecycle/retention, cleanup i
  security testove.
- Database delete i object delete nisu jedna ACID transakcija; potreban je
  idempotent cleanup/compensation.
- Backup metadata nije backup binarnog sadržaja; object storage ima sopstvenu
  durability/versioning politiku.
