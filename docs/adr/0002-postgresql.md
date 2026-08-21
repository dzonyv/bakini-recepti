# ADR 0002 — PostgreSQL kao ciljna baza

## Status

Accepted.

## Kontekst

Domen ima jasne relacije i constraints: user ownership, recipes, ordered steps,
ingredients sa količinama, categories i favorites. Potrebni su transactions,
foreign keys, indexes i production-grade migration/test ponašanje.

## Odluka

PostgreSQL je jedina ciljna relaciona baza za development, test i production.
Lokalno se pokreće Docker Compose-om; integration testovi koriste PostgreSQL
Testcontainers. JPA schema generation ne kreira/menja production schema-u.

## Razmotrene alternative

- **H2:** brz za jednostavne testove, ali SQL, types i constraint ponašanje nisu
  dovoljan dokaz PostgreSQL kompatibilnosti.
- **MySQL/MariaDB:** sposobne baze, ali nema potvrđenog zahteva i PostgreSQL
  pruža odlične indexing/search opcije za kasniji rast.
- **SQLite:** jednostavan lokalno, ali nije odgovarajući multi-user/server cilj.
- **Document baza:** recipe dokument deluje pogodno, ali ownership, categories,
  ingredient katalog i favorites imaju snažne relacione potrebe.

## Posledice

- Lokalni potpuni test zahteva Docker/container runtime.
- Test i production ponašanje su bliži nego uz in-memory zamenu.
- Potrebni su connection-pool, backup/restore i migration operativni planovi.
- PostgreSQL-specifične mogućnosti se uvode tek uz merljiv benefit i dokumentuju.
