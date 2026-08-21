# ADR 0007 — Testcontainers za PostgreSQL integration testove

## Status

Accepted.

## Kontekst

Repository query-ji, Flyway migrations, constraints i PostgreSQL types ne mogu
biti pouzdano dokazani isključivo mockovima ili H2 bazom. CI treba ponovljiv
integration test bez ručno provision-ovane shared baze.

## Odluka

Koristi se Testcontainers PostgreSQL za repository, migration i critical API
integration testove. Maven Failsafe pokreće `*IT` tokom `verify`. Container
version odgovara podržanom local/production PostgreSQL major-u.

## Razmotrene alternative

- **H2:** brz, ali ponašanje nije dovoljno kompatibilno.
- **Shared development PostgreSQL:** može biti brz, ali uvodi state leakage,
  credentials i test interference.
- **Docker Compose ručno u CI-u:** moguće, ali lifecycle/isolation je više
  proceduralan od Testcontainers pristupa.
- **Samo mocks:** ne testiraju SQL, migrations ni constraints.

## Posledice

- Docker/container runtime je potreban za potpuni test suite.
- CI može biti sporiji; container reuse se ne pretpostavlja u CI-u.
- Dobija se realniji dokaz schema/query kompatibilnosti.
- Test fixtures moraju biti izolovane i nezavisne od izvršnog redosleda.
